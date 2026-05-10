'use strict';

const Client = require('../models/Client');
const Application = require('../models/Application');
const { logAudit, getClientIP } = require('../middleware/audit');
const { validationResult } = require('express-validator');
const appConfig = require('../../config/app');
const { query } = require('../../config/database');

class ClientController {
  /**
   * GET /clients
   */
  static async index(req, res) {
    try {
      const { page = 1, search = '', barangay = '', status = '', category = '' } = req.query;
      const result = await Client.getAll({
        page: parseInt(page),
        limit: 20,
        search,
        barangay,
        status,
        category
      });

      const barangays = await query(`SELECT name FROM barangays WHERE is_active = 1 ORDER BY name`);

      res.render('clients/index', {
        title: 'Client Management - KALINGA-MSWDO',
        layout: 'main',
        currentUser: req.session.user,
        ...result,
        filters: { search, barangay, status, category },
        barangays,
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Client list error:', error);
      req.flash('error', 'Failed to load client list.');
      res.redirect('/dashboard');
    }
  }

  /**
   * GET /clients/new
   */
  static async showCreate(req, res) {
    const barangays = await query(`SELECT name FROM barangays WHERE is_active = 1 ORDER BY name`);
    res.render('clients/form', {
      title: 'Register New Client - KALINGA-MSWDO',
      layout: 'main',
      currentUser: req.session.user,
      client: null,
      barangays,
      isEdit: false,
      messages: {
        error: req.flash('error'),
        success: req.flash('success')
      }
    });
  }

  /**
   * POST /clients
   */
  static async create(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        req.flash('error', errors.array().map(e => e.msg).join(', '));
        return res.redirect('/clients/new');
      }

      const data = {
        firstName: req.body.first_name,
        middleName: req.body.middle_name,
        lastName: req.body.last_name,
        suffix: req.body.suffix,
        dateOfBirth: req.body.date_of_birth,
        placeOfBirth: req.body.place_of_birth,
        gender: req.body.gender,
        civilStatus: req.body.civil_status,
        nationality: req.body.nationality || 'Filipino',
        religion: req.body.religion,
        contactNumber: req.body.contact_number,
        email: req.body.email,
        houseNo: req.body.house_no,
        street: req.body.street,
        barangay: req.body.barangay,
        municipality: req.body.municipality || 'Vinzons',
        province: req.body.province || 'Camarines Norte',
        zipCode: req.body.zip_code || '4608',
        philsysId: req.body.philsys_id,
        philhealthId: req.body.philhealth_id,
        sssId: req.body.sss_id,
        gsisId: req.body.gsis_id,
        tin: req.body.tin,
        votersId: req.body.voters_id,
        educationalAttainment: req.body.educational_attainment,
        employmentStatus: req.body.employment_status,
        monthlyIncome: parseFloat(req.body.monthly_income) || 0,
        occupation: req.body.occupation,
        is4psBeneficiary: req.body.is_4ps_beneficiary === 'on' || req.body.is_4ps_beneficiary === '1',
        isPwd: req.body.is_pwd === 'on' || req.body.is_pwd === '1',
        isSeniorCitizen: req.body.is_senior_citizen === 'on' || req.body.is_senior_citizen === '1',
        isSoloParent: req.body.is_solo_parent === 'on' || req.body.is_solo_parent === '1',
        isIndigenous: req.body.is_indigenous === 'on' || req.body.is_indigenous === '1',
        householdSize: parseInt(req.body.household_size) || 1,
        householdHead: req.body.household_head,
        notes: req.body.notes
      };

      const { insertId, clientId } = await Client.create(data, req.session.user.id);

      await logAudit({
        userId: req.session.user.id,
        username: req.session.user.username,
        userRole: req.session.user.role,
        action: appConfig.auditActions.CREATE,
        module: 'CLIENTS',
        description: `Registered new client: ${data.firstName} ${data.lastName} (${clientId})`,
        recordType: 'clients',
        recordId: insertId,
        newValues: { clientId, name: `${data.firstName} ${data.lastName}` },
        ipAddress: getClientIP(req),
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID
      });

      req.flash('success', `Client registered successfully. Client ID: ${clientId}`);
      res.redirect(`/clients/${insertId}`);
    } catch (error) {
      console.error('Create client error:', error);
      req.flash('error', 'Failed to register client. Please try again.');
      res.redirect('/clients/new');
    }
  }

  /**
   * GET /clients/:id
   */
  static async show(req, res) {
    try {
      const client = await Client.findById(req.params.id);
      if (!client) {
        req.flash('error', 'Client not found.');
        return res.redirect('/clients');
      }

      const applications = await Application.getByClientId(client.id, { page: 1, limit: 10 });
      const documents = await query(
        `SELECT * FROM documents WHERE client_id = ? ORDER BY created_at DESC`,
        [client.id]
      );

      res.render('clients/show', {
        title: `${client.full_name} - KALINGA-MSWDO`,
        layout: 'main',
        currentUser: req.session.user,
        client,
        applications: applications.applications,
        documents,
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Show client error:', error);
      req.flash('error', 'Failed to load client details.');
      res.redirect('/clients');
    }
  }

  /**
   * GET /clients/:id/edit
   */
  static async showEdit(req, res) {
    try {
      const client = await Client.findById(req.params.id);
      if (!client) {
        req.flash('error', 'Client not found.');
        return res.redirect('/clients');
      }
      const barangays = await query(`SELECT name FROM barangays WHERE is_active = 1 ORDER BY name`);
      res.render('clients/form', {
        title: `Edit Client - KALINGA-MSWDO`,
        layout: 'main',
        currentUser: req.session.user,
        client,
        barangays,
        isEdit: true,
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Edit client error:', error);
      req.flash('error', 'Failed to load client for editing.');
      res.redirect('/clients');
    }
  }

  /**
   * POST /clients/:id/edit
   */
  static async update(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        req.flash('error', errors.array().map(e => e.msg).join(', '));
        return res.redirect(`/clients/${req.params.id}/edit`);
      }

      const client = await Client.findById(req.params.id);
      if (!client) {
        req.flash('error', 'Client not found.');
        return res.redirect('/clients');
      }

      const data = {
        firstName: req.body.first_name,
        middleName: req.body.middle_name,
        lastName: req.body.last_name,
        suffix: req.body.suffix,
        dateOfBirth: req.body.date_of_birth,
        placeOfBirth: req.body.place_of_birth,
        gender: req.body.gender,
        civilStatus: req.body.civil_status,
        nationality: req.body.nationality || 'Filipino',
        religion: req.body.religion,
        contactNumber: req.body.contact_number,
        email: req.body.email,
        houseNo: req.body.house_no,
        street: req.body.street,
        barangay: req.body.barangay,
        municipality: req.body.municipality || 'Vinzons',
        province: req.body.province || 'Camarines Norte',
        zipCode: req.body.zip_code || '4608',
        philsysId: req.body.philsys_id,
        philhealthId: req.body.philhealth_id,
        sssId: req.body.sss_id,
        gsisId: req.body.gsis_id,
        tin: req.body.tin,
        votersId: req.body.voters_id,
        educationalAttainment: req.body.educational_attainment,
        employmentStatus: req.body.employment_status,
        monthlyIncome: parseFloat(req.body.monthly_income) || 0,
        occupation: req.body.occupation,
        is4psBeneficiary: req.body.is_4ps_beneficiary === 'on' || req.body.is_4ps_beneficiary === '1',
        isPwd: req.body.is_pwd === 'on' || req.body.is_pwd === '1',
        isSeniorCitizen: req.body.is_senior_citizen === 'on' || req.body.is_senior_citizen === '1',
        isSoloParent: req.body.is_solo_parent === 'on' || req.body.is_solo_parent === '1',
        isIndigenous: req.body.is_indigenous === 'on' || req.body.is_indigenous === '1',
        householdSize: parseInt(req.body.household_size) || 1,
        householdHead: req.body.household_head,
        status: req.body.status || 'active',
        notes: req.body.notes
      };

      await Client.update(req.params.id, data);

      await logAudit({
        userId: req.session.user.id,
        username: req.session.user.username,
        userRole: req.session.user.role,
        action: appConfig.auditActions.UPDATE,
        module: 'CLIENTS',
        description: `Updated client record: ${client.client_id}`,
        recordType: 'clients',
        recordId: req.params.id,
        ipAddress: getClientIP(req),
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID
      });

      req.flash('success', 'Client record updated successfully.');
      res.redirect(`/clients/${req.params.id}`);
    } catch (error) {
      console.error('Update client error:', error);
      req.flash('error', 'Failed to update client record.');
      res.redirect(`/clients/${req.params.id}/edit`);
    }
  }

  /**
   * POST /clients/:id/delete
   */
  static async delete(req, res) {
    try {
      const client = await Client.findById(req.params.id);
      if (!client) {
        req.flash('error', 'Client not found.');
        return res.redirect('/clients');
      }

      await Client.delete(req.params.id);

      await logAudit({
        userId: req.session.user.id,
        username: req.session.user.username,
        userRole: req.session.user.role,
        action: appConfig.auditActions.DELETE,
        module: 'CLIENTS',
        description: `Deleted client record: ${client.client_id} - ${client.full_name}`,
        recordType: 'clients',
        recordId: req.params.id,
        ipAddress: getClientIP(req),
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID
      });

      req.flash('success', 'Client record deleted successfully.');
      res.redirect('/clients');
    } catch (error) {
      console.error('Delete client error:', error);
      req.flash('error', 'Failed to delete client record.');
      res.redirect('/clients');
    }
  }
}

module.exports = ClientController;
