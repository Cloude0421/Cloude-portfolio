'use strict';

const { Client, User, Application, Document, Service } = require('../models');
const { createAuditLog, getAuditInfoFromRequest } = require('../utils/auditHelper');
const { generateClientId, sanitizeObject, getPaginationData, getFullName, formatDate } = require('../utils/helpers');
const { Op } = require('sequelize');
const logger = require('../utils/logger');
const path = require('path');
const fs = require('fs');

const BARANGAYS = [
  'Aguit-it', 'Banocboc', 'Batong Paloway', 'Binawangan', 'Bulala', 'Calangcawan Norte',
  'Calangcawan Sur', 'Guinacutan', 'Guitol', 'Laniton', 'Lastic', 'Mabilo I', 'Mabilo II',
  'Napaod', 'Pag-asa', 'Plaridel', 'Poblacion I', 'Poblacion II', 'Poblacion III',
  'Poblacion IV', 'Salvacion', 'San Antonio', 'San Francisco', 'San Isidro', 'San Jose',
  'San Lorenzo', 'San Marcos', 'San Miguel', 'San Pedro', 'San Rafael', 'San Ramon',
  'San Vicente', 'Santa Cruz', 'Santa Elena', 'Santo Tomas', 'Taguilid', 'Talisay',
  'Tigbinan', 'Tulay na Lupa', 'Vinzons Poblacion'
];

/**
 * GET /clients
 */
exports.index = async (req, res) => {
  try {
    const { page = 1, limit = 15, search = '', status = '', barangay = '', classification = '' } = req.query;
    const where = { deleted_at: null };

    if (search) {
      where[Op.or] = [
        { first_name: { [Op.like]: `%${search}%` } },
        { last_name: { [Op.like]: `%${search}%` } },
        { client_id: { [Op.like]: `%${search}%` } },
        { phone: { [Op.like]: `%${search}%` } }
      ];
    }
    if (status) where.status = status;
    if (barangay) where.barangay = barangay;
    if (classification) where.classification = classification;

    const total = await Client.count({ where });
    const pagination = getPaginationData(page, limit, total);

    const clients = await Client.findAll({
      where,
      limit: pagination.perPage,
      offset: pagination.offset,
      order: [['last_name', 'ASC'], ['first_name', 'ASC']],
      include: [{ model: User, as: 'registeredBy', attributes: ['first_name', 'last_name'] }]
    });

    res.render('clients/index', {
      title: 'Client Management',
      layout: 'layouts/main',
      clients,
      pagination,
      filters: { search, status, barangay, classification },
      barangays: BARANGAYS,
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Client index error:', err);
    req.flash('error', 'Failed to load clients.');
    res.redirect('/dashboard');
  }
};

/**
 * GET /clients/new
 */
exports.showCreate = (req, res) => {
  res.render('clients/form', {
    title: 'Register New Client',
    layout: 'layouts/main',
    client: null,
    barangays: BARANGAYS,
    isEdit: false,
    error: req.flash('error'),
    success: req.flash('success')
  });
};

/**
 * POST /clients
 */
exports.create = async (req, res) => {
  try {
    const data = sanitizeObject(req.body);
    const auditInfo = getAuditInfoFromRequest(req);

    // Generate client ID
    const clientId = await generateClientId();

    const client = await Client.create({
      client_id: clientId,
      first_name: data.first_name,
      middle_name: data.middle_name || null,
      last_name: data.last_name,
      suffix: data.suffix || null,
      date_of_birth: data.date_of_birth,
      place_of_birth: data.place_of_birth || null,
      gender: data.gender,
      civil_status: data.civil_status,
      nationality: data.nationality || 'Filipino',
      religion: data.religion || null,
      educational_attainment: data.educational_attainment,
      occupation: data.occupation || null,
      monthly_income: data.monthly_income ? parseFloat(data.monthly_income) : null,
      philhealth_no: data.philhealth_no || null,
      sss_no: data.sss_no || null,
      tin_no: data.tin_no || null,
      voter_id: data.voter_id || null,
      pwd_id: data.pwd_id || null,
      senior_citizen_id: data.senior_citizen_id || null,
      house_no: data.house_no || null,
      street: data.street || null,
      barangay: data.barangay,
      municipality: data.municipality || 'Vinzons',
      province: data.province || 'Camarines Norte',
      region: data.region || 'Region V',
      zip_code: data.zip_code || null,
      phone: data.phone || null,
      email: data.email || null,
      emergency_contact_name: data.emergency_contact_name || null,
      emergency_contact_phone: data.emergency_contact_phone || null,
      emergency_contact_relationship: data.emergency_contact_relationship || null,
      is_4ps_beneficiary: data.is_4ps_beneficiary === 'on' || data.is_4ps_beneficiary === '1',
      is_pwd: data.is_pwd === 'on' || data.is_pwd === '1',
      is_senior_citizen: data.is_senior_citizen === 'on' || data.is_senior_citizen === '1',
      is_solo_parent: data.is_solo_parent === 'on' || data.is_solo_parent === '1',
      is_indigenous: data.is_indigenous === 'on' || data.is_indigenous === '1',
      classification: data.classification || null,
      household_size: parseInt(data.household_size) || 1,
      household_head: data.household_head || null,
      household_head_relationship: data.household_head_relationship || null,
      notes: data.notes || null,
      registered_by: req.session.user.id
    });

    await createAuditLog({
      ...auditInfo,
      action: 'CLIENT_CREATED',
      module: 'Client Management',
      recordId: client.id,
      recordType: 'Client',
      newValues: { client_id: clientId, name: `${data.first_name} ${data.last_name}` },
      description: `New client registered: ${clientId} - ${data.first_name} ${data.last_name}`
    });

    req.flash('success', `Client registered successfully. Client ID: ${clientId}`);
    res.redirect(`/clients/${client.id}`);

  } catch (err) {
    logger.error('Client create error:', err);
    req.flash('error', 'Failed to register client. Please check the form and try again.');
    res.redirect('/clients/new');
  }
};

/**
 * GET /clients/:id
 */
exports.show = async (req, res) => {
  try {
    const client = await Client.findByPk(req.params.id, {
      include: [
        { model: User, as: 'registeredBy', attributes: ['first_name', 'last_name', 'username'] },
        {
          model: Application,
          as: 'applications',
          include: [{ model: Service, as: 'service', attributes: ['name', 'category'] }],
          order: [['created_at', 'DESC']],
          limit: 10
        },
        { model: Document, as: 'documents', where: { deleted_at: null }, required: false }
      ]
    });

    if (!client) {
      req.flash('error', 'Client not found.');
      return res.redirect('/clients');
    }

    res.render('clients/show', {
      title: `Client: ${client.first_name} ${client.last_name}`,
      layout: 'layouts/main',
      client,
      formatDate,
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Client show error:', err);
    req.flash('error', 'Failed to load client details.');
    res.redirect('/clients');
  }
};

/**
 * GET /clients/:id/edit
 */
exports.showEdit = async (req, res) => {
  try {
    const client = await Client.findByPk(req.params.id);
    if (!client) {
      req.flash('error', 'Client not found.');
      return res.redirect('/clients');
    }
    res.render('clients/form', {
      title: 'Edit Client',
      layout: 'layouts/main',
      client,
      barangays: BARANGAYS,
      isEdit: true,
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Client edit error:', err);
    req.flash('error', 'Failed to load client for editing.');
    res.redirect('/clients');
  }
};

/**
 * PUT /clients/:id
 */
exports.update = async (req, res) => {
  try {
    const client = await Client.findByPk(req.params.id);
    if (!client) {
      req.flash('error', 'Client not found.');
      return res.redirect('/clients');
    }

    const data = sanitizeObject(req.body);
    const oldValues = client.toJSON();
    const auditInfo = getAuditInfoFromRequest(req);

    await client.update({
      first_name: data.first_name,
      middle_name: data.middle_name || null,
      last_name: data.last_name,
      suffix: data.suffix || null,
      date_of_birth: data.date_of_birth,
      place_of_birth: data.place_of_birth || null,
      gender: data.gender,
      civil_status: data.civil_status,
      nationality: data.nationality || 'Filipino',
      religion: data.religion || null,
      educational_attainment: data.educational_attainment,
      occupation: data.occupation || null,
      monthly_income: data.monthly_income ? parseFloat(data.monthly_income) : null,
      philhealth_no: data.philhealth_no || null,
      sss_no: data.sss_no || null,
      tin_no: data.tin_no || null,
      house_no: data.house_no || null,
      street: data.street || null,
      barangay: data.barangay,
      municipality: data.municipality || 'Vinzons',
      phone: data.phone || null,
      email: data.email || null,
      emergency_contact_name: data.emergency_contact_name || null,
      emergency_contact_phone: data.emergency_contact_phone || null,
      is_4ps_beneficiary: data.is_4ps_beneficiary === 'on' || data.is_4ps_beneficiary === '1',
      is_pwd: data.is_pwd === 'on' || data.is_pwd === '1',
      is_senior_citizen: data.is_senior_citizen === 'on' || data.is_senior_citizen === '1',
      is_solo_parent: data.is_solo_parent === 'on' || data.is_solo_parent === '1',
      is_indigenous: data.is_indigenous === 'on' || data.is_indigenous === '1',
      classification: data.classification || null,
      household_size: parseInt(data.household_size) || 1,
      status: data.status || 'Active',
      notes: data.notes || null,
      updated_by: req.session.user.id
    });

    await createAuditLog({
      ...auditInfo,
      action: 'CLIENT_UPDATED',
      module: 'Client Management',
      recordId: client.id,
      recordType: 'Client',
      oldValues: { name: `${oldValues.first_name} ${oldValues.last_name}`, status: oldValues.status },
      newValues: { name: `${data.first_name} ${data.last_name}`, status: data.status },
      description: `Client updated: ${client.client_id}`
    });

    req.flash('success', 'Client information updated successfully.');
    res.redirect(`/clients/${client.id}`);

  } catch (err) {
    logger.error('Client update error:', err);
    req.flash('error', 'Failed to update client information.');
    res.redirect(`/clients/${req.params.id}/edit`);
  }
};

/**
 * DELETE /clients/:id
 */
exports.destroy = async (req, res) => {
  try {
    const client = await Client.findByPk(req.params.id);
    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found.' });
    }

    const auditInfo = getAuditInfoFromRequest(req);
    await client.destroy(); // Soft delete

    await createAuditLog({
      ...auditInfo,
      action: 'CLIENT_DELETED',
      module: 'Client Management',
      recordId: client.id,
      recordType: 'Client',
      description: `Client soft-deleted: ${client.client_id} - ${client.first_name} ${client.last_name}`
    });

    res.json({ success: true, message: 'Client deleted successfully.' });
  } catch (err) {
    logger.error('Client delete error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete client.' });
  }
};

/**
 * GET /clients/search (API)
 */
exports.search = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) return res.json([]);

    const clients = await Client.findAll({
      where: {
        [Op.or]: [
          { first_name: { [Op.like]: `%${q}%` } },
          { last_name: { [Op.like]: `%${q}%` } },
          { client_id: { [Op.like]: `%${q}%` } }
        ],
        status: 'Active',
        deleted_at: null
      },
      limit: 10,
      attributes: ['id', 'client_id', 'first_name', 'middle_name', 'last_name', 'barangay', 'phone']
    });

    res.json(clients.map(c => ({
      id: c.id,
      client_id: c.client_id,
      name: `${c.first_name} ${c.middle_name ? c.middle_name + ' ' : ''}${c.last_name}`,
      barangay: c.barangay,
      phone: c.phone
    })));
  } catch (err) {
    logger.error('Client search error:', err);
    res.status(500).json([]);
  }
};
