'use strict';

const { Application, Client, Service, User, ApplicationStatusHistory, Document, Notification } = require('../models');
const { createAuditLog, getAuditInfoFromRequest } = require('../utils/auditHelper');
const { generateReferenceNo, sanitizeObject, getPaginationData } = require('../utils/helpers');
const { Op } = require('sequelize');
const logger = require('../utils/logger');

/**
 * GET /applications
 */
exports.index = async (req, res) => {
  try {
    const { page = 1, limit = 15, search = '', status = '', service_id = '', priority = '', date_from = '', date_to = '' } = req.query;
    const where = { deleted_at: null };
    const user = req.session.user;

    // Clients can only see their own applications
    if (user.role === 'client') {
      const clientProfile = await Client.findOne({ where: { user_id: user.id } });
      if (clientProfile) where.client_id = clientProfile.id;
      else where.client_id = -1;
    }

    if (search) {
      where[Op.or] = [
        { reference_no: { [Op.like]: `%${search}%` } },
        { applicant_name: { [Op.like]: `%${search}%` } }
      ];
    }
    if (status) where.status = status;
    if (service_id) where.service_id = service_id;
    if (priority) where.priority = priority;
    if (date_from && date_to) {
      where.submission_date = { [Op.between]: [new Date(date_from), new Date(date_to + ' 23:59:59')] };
    }

    const total = await Application.count({ where });
    const pagination = getPaginationData(page, limit, total);

    const applications = await Application.findAll({
      where,
      limit: pagination.perPage,
      offset: pagination.offset,
      order: [['created_at', 'DESC']],
      include: [
        { model: Client, as: 'client', attributes: ['client_id', 'first_name', 'last_name', 'barangay'] },
        { model: Service, as: 'service', attributes: ['name', 'category'] }
      ]
    });

    const services = await Service.findAll({ where: { is_active: true }, attributes: ['id', 'name'] });

    res.render('applications/index', {
      title: 'Applications',
      layout: 'layouts/main',
      applications,
      pagination,
      services,
      filters: { search, status, service_id, priority, date_from, date_to },
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Application index error:', err);
    req.flash('error', 'Failed to load applications.');
    res.redirect('/dashboard');
  }
};

/**
 * GET /applications/new
 */
exports.showCreate = async (req, res) => {
  try {
    const services = await Service.findAll({ where: { is_active: true }, order: [['name', 'ASC']] });
    const clientId = req.query.client_id || null;
    let client = null;
    if (clientId) {
      client = await Client.findByPk(clientId, { attributes: ['id', 'client_id', 'first_name', 'middle_name', 'last_name', 'barangay', 'phone'] });
    }

    res.render('applications/form', {
      title: 'New Application',
      layout: 'layouts/main',
      application: null,
      services,
      client,
      isEdit: false,
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Application create form error:', err);
    req.flash('error', 'Failed to load application form.');
    res.redirect('/applications');
  }
};

/**
 * POST /applications
 */
exports.create = async (req, res) => {
  try {
    const data = sanitizeObject(req.body);
    const auditInfo = getAuditInfoFromRequest(req);

    const client = await Client.findByPk(data.client_id);
    if (!client) {
      req.flash('error', 'Client not found.');
      return res.redirect('/applications/new');
    }

    const service = await Service.findByPk(data.service_id);
    if (!service) {
      req.flash('error', 'Service not found.');
      return res.redirect('/applications/new');
    }

    const referenceNo = await generateReferenceNo();

    const application = await Application.create({
      reference_no: referenceNo,
      client_id: client.id,
      service_id: service.id,
      applicant_name: `${client.first_name} ${client.last_name}`,
      purpose: data.purpose,
      amount_requested: data.amount_requested ? parseFloat(data.amount_requested) : null,
      priority: data.priority || 'Normal',
      is_online_application: false,
      ip_address: req.ip,
      status: 'Pending'
    });

    // Create initial status history
    await ApplicationStatusHistory.create({
      application_id: application.id,
      old_status: null,
      new_status: 'Pending',
      changed_by: req.session.user.id,
      remarks: 'Application submitted'
    });

    // Create notification for staff
    const staffUsers = await User.findAll({
      include: [{ model: require('../models').Role, as: 'role', where: { name: ['super_admin', 'mswdo_staff'] } }]
    });
    for (const staff of staffUsers) {
      await Notification.create({
        user_id: staff.id,
        type: 'new_application',
        title: 'New Application Received',
        message: `New application ${referenceNo} from ${client.first_name} ${client.last_name} for ${service.name}`,
        data: { application_id: application.id, reference_no: referenceNo }
      });
    }

    await createAuditLog({
      ...auditInfo,
      action: 'APPLICATION_CREATED',
      module: 'Applications',
      recordId: application.id,
      recordType: 'Application',
      newValues: { reference_no: referenceNo, service: service.name, client: client.client_id },
      description: `New application created: ${referenceNo}`
    });

    req.flash('success', `Application submitted successfully. Reference No: ${referenceNo}`);
    res.redirect(`/applications/${application.id}`);

  } catch (err) {
    logger.error('Application create error:', err);
    req.flash('error', 'Failed to submit application.');
    res.redirect('/applications/new');
  }
};

/**
 * GET /applications/:id
 */
exports.show = async (req, res) => {
  try {
    const application = await Application.findByPk(req.params.id, {
      include: [
        { model: Client, as: 'client' },
        { model: Service, as: 'service' },
        { model: User, as: 'reviewer', attributes: ['first_name', 'last_name', 'position'] },
        { model: User, as: 'decider', attributes: ['first_name', 'last_name', 'position'] },
        { model: ApplicationStatusHistory, as: 'statusHistory',
          include: [{ model: User, as: 'changedBy', attributes: ['first_name', 'last_name'] }],
          order: [['created_at', 'DESC']]
        },
        { model: Document, as: 'documents', where: { deleted_at: null }, required: false }
      ]
    });

    if (!application) {
      req.flash('error', 'Application not found.');
      return res.redirect('/applications');
    }

    // Access control for clients
    if (req.session.user.role === 'client') {
      const clientProfile = await Client.findOne({ where: { user_id: req.session.user.id } });
      if (!clientProfile || application.client_id !== clientProfile.id) {
        req.flash('error', 'Access denied.');
        return res.redirect('/applications');
      }
    }

    res.render('applications/show', {
      title: `Application: ${application.reference_no}`,
      layout: 'layouts/main',
      application,
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Application show error:', err);
    req.flash('error', 'Failed to load application details.');
    res.redirect('/applications');
  }
};

/**
 * POST /applications/:id/process
 */
exports.process = async (req, res) => {
  try {
    const { action, remarks, amount_approved, rejection_reason, interview_schedule } = req.body;
    const application = await Application.findByPk(req.params.id);
    const auditInfo = getAuditInfoFromRequest(req);

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    const oldStatus = application.status;
    let newStatus = oldStatus;
    const updateData = {};

    switch (action) {
      case 'review':
        newStatus = 'Under Review';
        updateData.reviewed_by = req.session.user.id;
        updateData.review_date = new Date();
        break;
      case 'schedule_interview':
        newStatus = 'For Interview';
        updateData.interview_schedule = interview_schedule ? new Date(interview_schedule) : null;
        break;
      case 'approve':
        newStatus = 'Approved';
        updateData.decided_by = req.session.user.id;
        updateData.decision_date = new Date();
        updateData.amount_approved = amount_approved ? parseFloat(amount_approved) : null;
        break;
      case 'reject':
        newStatus = 'Rejected';
        updateData.decided_by = req.session.user.id;
        updateData.decision_date = new Date();
        updateData.rejection_reason = sanitizeObject({ rejection_reason }).rejection_reason;
        break;
      case 'release':
        newStatus = 'Released';
        updateData.released_by = req.session.user.id;
        updateData.release_date = new Date();
        break;
      case 'cancel':
        newStatus = 'Cancelled';
        break;
      default:
        return res.status(400).json({ success: false, message: 'Invalid action.' });
    }

    updateData.status = newStatus;
    updateData.remarks = remarks || application.remarks;

    await application.update(updateData);

    // Record status history
    await ApplicationStatusHistory.create({
      application_id: application.id,
      old_status: oldStatus,
      new_status: newStatus,
      changed_by: req.session.user.id,
      remarks: remarks || null
    });

    // Notify client if they have a user account
    const client = await Client.findByPk(application.client_id);
    if (client && client.user_id) {
      await Notification.create({
        user_id: client.user_id,
        type: 'application_update',
        title: 'Application Status Updated',
        message: `Your application ${application.reference_no} status has been updated to: ${newStatus}`,
        data: { application_id: application.id, reference_no: application.reference_no, status: newStatus }
      });
    }

    await createAuditLog({
      ...auditInfo,
      action: `APPLICATION_${action.toUpperCase()}`,
      module: 'Applications',
      recordId: application.id,
      recordType: 'Application',
      oldValues: { status: oldStatus },
      newValues: { status: newStatus, remarks },
      description: `Application ${application.reference_no} status changed from ${oldStatus} to ${newStatus}`
    });

    res.json({ success: true, message: `Application ${newStatus.toLowerCase()} successfully.`, newStatus });

  } catch (err) {
    logger.error('Application process error:', err);
    res.status(500).json({ success: false, message: 'Failed to process application.' });
  }
};
