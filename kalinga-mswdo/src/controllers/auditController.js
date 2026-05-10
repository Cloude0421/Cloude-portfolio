'use strict';

const { AuditLog, User } = require('../models');
const { Op } = require('sequelize');
const { getPaginationData } = require('../utils/helpers');
const logger = require('../utils/logger');

/**
 * GET /audit-logs
 */
exports.index = async (req, res) => {
  try {
    const { page = 1, limit = 20, search = '', action = '', module = '', status = '', date_from = '', date_to = '', user_id = '' } = req.query;
    const where = {};

    if (search) {
      where[Op.or] = [
        { username: { [Op.like]: `%${search}%` } },
        { description: { [Op.like]: `%${search}%` } },
        { ip_address: { [Op.like]: `%${search}%` } }
      ];
    }
    if (action) where.action = { [Op.like]: `%${action}%` };
    if (module) where.module = module;
    if (status) where.status = status;
    if (user_id) where.user_id = user_id;
    if (date_from && date_to) {
      where.created_at = { [Op.between]: [new Date(date_from), new Date(date_to + ' 23:59:59')] };
    }

    const total = await AuditLog.count({ where });
    const pagination = getPaginationData(page, limit, total);

    const logs = await AuditLog.findAll({
      where,
      limit: pagination.perPage,
      offset: pagination.offset,
      order: [['created_at', 'DESC']]
    });

    // Get unique modules for filter
    const modules = await AuditLog.findAll({
      attributes: [[require('sequelize').fn('DISTINCT', require('sequelize').col('module')), 'module']],
      raw: true
    });

    res.render('admin/audit-logs', {
      title: 'Audit Logs',
      layout: 'layouts/main',
      logs,
      pagination,
      modules: modules.map(m => m.module),
      filters: { search, action, module, status, date_from, date_to, user_id },
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Audit log index error:', err);
    req.flash('error', 'Failed to load audit logs.');
    res.redirect('/dashboard');
  }
};

/**
 * GET /audit-logs/:id
 */
exports.show = async (req, res) => {
  try {
    const log = await AuditLog.findByPk(req.params.id);
    if (!log) {
      return res.status(404).json({ success: false, message: 'Log not found.' });
    }
    res.json({ success: true, log });
  } catch (err) {
    logger.error('Audit log show error:', err);
    res.status(500).json({ success: false, message: 'Failed to load log details.' });
  }
};
