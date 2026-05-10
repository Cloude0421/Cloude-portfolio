'use strict';

const Application = require('../models/Application');
const Client = require('../models/Client');
const Notification = require('../models/Notification');
const { logAudit, getClientIP } = require('../middleware/audit');
const { validationResult } = require('express-validator');
const appConfig = require('../../config/app');
const { query } = require('../../config/database');

class ApplicationController {
  /**
   * GET /applications
   */
  static async index(req, res) {
    try {
      const { page = 1, search = '', status = '', serviceId = '', priority = '', dateFrom = '', dateTo = '' } = req.query;
      const result = await Application.getAll({
        page: parseInt(page),
        limit: 20,
        search, status, serviceId, priority, dateFrom, dateTo
      });

      const services = await query(`SELECT id, name, category FROM services WHERE is_active = 1 ORDER BY name`);

      res.render('applications/index', {
        title: 'Applications - KALINGA-MSWDO',
        layout: 'main',
        currentUser: req.session.user,
        ...result,
        services,
        filters: { search, status, serviceId, priority, dateFrom, dateTo },
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Application list error:', error);
      req.flash('error', 'Failed to load applications.');
      res.redirect('/dashboard');
    }
  }

  /**
   * GET /applications/new
   */
  static async showCreate(req, res) {
    try {
      const services = await query(`SELECT id, name, category, description, requirements, max_amount FROM services WHERE is_active = 1 ORDER BY name`);
      let clients = [];
      if (req.session.user.role !== appConfig.roles.CLIENT) {
        const result = await Client.getAll({ page: 1, limit: 1000, status: 'active' });
        clients = result.clients;
      }

      res.render('applications/form', {
        title: 'New Application - KALINGA-MSWDO',
        layout: 'main',
        currentUser: req.session.user,
        application: null,
        services,
        clients,
        isEdit: false,
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Show create application error:', error);
      req.flash('error', 'Failed to load application form.');
      res.redirect('/applications');
    }
  }

  /**
   * POST /applications
   */
  static async create(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        req.flash('error', errors.array().map(e => e.msg).join(', '));
        return res.redirect('/applications/new');
      }

      let clientId = req.body.client_id;

      // If client role, get their own client record
      if (req.session.user.role === appConfig.roles.CLIENT) {
        const clients = await query(
          `SELECT id FROM clients WHERE user_id = ? AND deleted_at IS NULL LIMIT 1`,
          [req.session.user.id]
        );
        if (!clients.length) {
          req.flash('error', 'No client profile found. Please contact the MSWDO office.');
          return res.redirect('/client/dashboard');
        }
        clientId = clients[0].id;
      }

      const data = {
        clientId,
        serviceId: req.body.service_id,
        purpose: req.body.purpose,
        amountRequested: parseFloat(req.body.amount_requested) || null,
        priority: req.body.priority || 'normal',
        applicantRemarks: req.body.applicant_remarks,
        submittedVia: req.session.user.role === appConfig.roles.CLIENT ? 'online' : (req.body.submitted_via || 'walk_in'),
        submittedBy: req.session.user.id
      };

      const { insertId, referenceNumber } = await Application.create(data);

      // Get client and service info for notification
      const client = await Client.findById(clientId);
      const service = await query(`SELECT name FROM services WHERE id = ? LIMIT 1`, [data.serviceId]);

      // Notify staff
      if (service.length && client) {
        await Notification.notifyStaff(referenceNumber, client.full_name, service[0].name);
      }

      await logAudit({
        userId: req.session.user.id,
        username: req.session.user.username,
        userRole: req.session.user.role,
        action: appConfig.auditActions.CREATE,
        module: 'APPLICATIONS',
        description: `New application submitted: ${referenceNumber}`,
        recordType: 'applications',
        recordId: insertId,
        newValues: { referenceNumber, clientId, serviceId: data.serviceId },
        ipAddress: getClientIP(req),
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID
      });

      req.flash('success', `Application submitted successfully. Reference Number: ${referenceNumber}`);

      if (req.session.user.role === appConfig.roles.CLIENT) {
        return res.redirect('/client/dashboard');
      }
      res.redirect(`/applications/${insertId}`);
    } catch (error) {
      console.error('Create application error:', error);
      req.flash('error', 'Failed to submit application. Please try again.');
      res.redirect('/applications/new');
    }
  }

  /**
   * GET /applications/:id
   */
  static async show(req, res) {
    try {
      const application = await Application.findById(req.params.id);
      if (!application) {
        req.flash('error', 'Application not found.');
        return res.redirect('/applications');
      }

      // Client can only view their own applications
      if (req.session.user.role === appConfig.roles.CLIENT) {
        const clients = await query(
          `SELECT id FROM clients WHERE user_id = ? LIMIT 1`,
          [req.session.user.id]
        );
        if (!clients.length || clients[0].id !== application.client_id) {
          return res.status(403).render('errors/403', { layout: 'main', currentUser: req.session.user });
        }
      }

      const [statusHistory, documents, staffList] = await Promise.all([
        Application.getStatusHistory(application.id),
        query(`SELECT * FROM documents WHERE application_id = ? ORDER BY created_at DESC`, [application.id]),
        req.session.user.role !== appConfig.roles.CLIENT
          ? query(`SELECT id, CONCAT(first_name, ' ', last_name) as name FROM users u JOIN roles r ON u.role_id = r.id WHERE r.name IN ('super_admin','mswdo_staff') AND u.is_active = 1`)
          : Promise.resolve([])
      ]);

      res.render('applications/show', {
        title: `Application ${application.reference_number} - KALINGA-MSWDO`,
        layout: 'main',
        currentUser: req.session.user,
        application,
        statusHistory,
        documents,
        staffList,
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Show application error:', error);
      req.flash('error', 'Failed to load application details.');
      res.redirect('/applications');
    }
  }

  /**
   * POST /applications/:id/status
   */
  static async updateStatus(req, res) {
    try {
      const { status, remarks, amount_approved, rejection_reason } = req.body;
      const application = await Application.findById(req.params.id);

      if (!application) {
        req.flash('error', 'Application not found.');
        return res.redirect('/applications');
      }

      await Application.updateStatus(req.params.id, status, {
        remarks,
        changedBy: req.session.user.id,
        amountApproved: parseFloat(amount_approved) || null,
        rejectionReason: rejection_reason
      });

      // Notify client if they have a user account
      const clientUser = await query(
        `SELECT u.id FROM users u JOIN clients c ON c.user_id = u.id WHERE c.id = ? LIMIT 1`,
        [application.client_id]
      );
      if (clientUser.length) {
        const statusMessages = {
          under_review: 'Your application is now under review.',
          approved: `Your application has been approved. Amount: ₱${amount_approved || 0}`,
          rejected: `Your application has been rejected. Reason: ${rejection_reason || remarks}`,
          completed: 'Your application has been completed.'
        };
        if (statusMessages[status]) {
          await Notification.create({
            userId: clientUser[0].id,
            title: `Application ${application.reference_number} - ${status.replace('_', ' ').toUpperCase()}`,
            message: statusMessages[status],
            type: status === 'approved' || status === 'completed' ? 'success' : status === 'rejected' ? 'danger' : 'info',
            referenceType: 'application',
            referenceId: application.id
          });
        }
      }

      await logAudit({
        userId: req.session.user.id,
        username: req.session.user.username,
        userRole: req.session.user.role,
        action: status === 'approved' ? appConfig.auditActions.APPROVE : status === 'rejected' ? appConfig.auditActions.REJECT : appConfig.auditActions.UPDATE,
        module: 'APPLICATIONS',
        description: `Application ${application.reference_number} status changed to ${status}`,
        recordType: 'applications',
        recordId: req.params.id,
        oldValues: { status: application.status },
        newValues: { status, remarks },
        ipAddress: getClientIP(req),
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID
      });

      req.flash('success', `Application status updated to ${status.replace('_', ' ')}.`);
      res.redirect(`/applications/${req.params.id}`);
    } catch (error) {
      console.error('Update status error:', error);
      req.flash('error', 'Failed to update application status.');
      res.redirect(`/applications/${req.params.id}`);
    }
  }

  /**
   * POST /applications/:id/assign
   */
  static async assign(req, res) {
    try {
      await Application.assign(req.params.id, req.body.staff_id);
      req.flash('success', 'Application assigned successfully.');
      res.redirect(`/applications/${req.params.id}`);
    } catch (error) {
      req.flash('error', 'Failed to assign application.');
      res.redirect(`/applications/${req.params.id}`);
    }
  }

  /**
   * GET /applications/track - Public tracking
   */
  static async track(req, res) {
    try {
      const { ref } = req.query;
      let application = null;
      let statusHistory = [];

      if (ref) {
        application = await Application.findByReference(ref.trim().toUpperCase());
        if (application) {
          statusHistory = await Application.getStatusHistory(application.id);
        }
      }

      res.render('applications/track', {
        title: 'Track Application - KALINGA-MSWDO',
        layout: 'public',
        application,
        statusHistory,
        ref,
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Track application error:', error);
      res.render('applications/track', {
        title: 'Track Application - KALINGA-MSWDO',
        layout: 'public',
        application: null,
        statusHistory: [],
        ref: req.query.ref,
        messages: { error: ['Failed to track application.'], success: [] }
      });
    }
  }
}

module.exports = ApplicationController;
