'use strict';

const bcrypt = require('bcryptjs');
const { User, Role, Service, Notification } = require('../models');
const { createAuditLog, getAuditInfoFromRequest } = require('../utils/auditHelper');
const { sanitizeObject, getPaginationData } = require('../utils/helpers');
const { Op } = require('sequelize');
const logger = require('../utils/logger');
const appConfig = require('../../config/app');

// ============================================================
// USER MANAGEMENT
// ============================================================

exports.usersIndex = async (req, res) => {
  try {
    const { page = 1, limit = 15, search = '', role_id = '', is_active = '' } = req.query;
    const where = { deleted_at: null };
    if (search) {
      where[Op.or] = [
        { first_name: { [Op.like]: `%${search}%` } },
        { last_name: { [Op.like]: `%${search}%` } },
        { username: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } }
      ];
    }
    if (role_id) where.role_id = role_id;
    if (is_active !== '') where.is_active = is_active === '1';

    const total = await User.count({ where });
    const pagination = getPaginationData(page, limit, total);
    const users = await User.findAll({
      where,
      limit: pagination.perPage,
      offset: pagination.offset,
      order: [['last_name', 'ASC']],
      include: [{ model: Role, as: 'role', attributes: ['name', 'display_name'] }]
    });
    const roles = await Role.findAll({ where: { is_active: true } });

    res.render('admin/users', {
      title: 'User Management',
      layout: 'layouts/main',
      users,
      roles,
      pagination,
      filters: { search, role_id, is_active },
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Users index error:', err);
    req.flash('error', 'Failed to load users.');
    res.redirect('/dashboard');
  }
};

exports.showCreateUser = async (req, res) => {
  const roles = await Role.findAll({ where: { is_active: true } });
  res.render('admin/user-form', {
    title: 'Create User',
    layout: 'layouts/main',
    user: null,
    roles,
    isEdit: false,
    error: req.flash('error'),
    success: req.flash('success')
  });
};

exports.createUser = async (req, res) => {
  try {
    const data = sanitizeObject(req.body);
    const auditInfo = getAuditInfoFromRequest(req);

    // Check duplicates
    const existing = await User.findOne({
      where: { [Op.or]: [{ email: data.email }, { username: data.username }] }
    });
    if (existing) {
      req.flash('error', 'Email or username already exists.');
      return res.redirect('/admin/users/new');
    }

    const passwordHash = await bcrypt.hash(data.password, appConfig.security.bcryptRounds);
    const user = await User.create({
      role_id: data.role_id,
      employee_id: data.employee_id || null,
      first_name: data.first_name,
      middle_name: data.middle_name || null,
      last_name: data.last_name,
      suffix: data.suffix || null,
      email: data.email,
      username: data.username,
      password_hash: passwordHash,
      phone: data.phone || null,
      position: data.position || null,
      department: data.department || null,
      is_active: data.is_active === 'on' || data.is_active === '1',
      is_verified: true,
      email_verified_at: new Date(),
      must_change_password: data.must_change_password === 'on',
      created_by: req.session.user.id
    });

    await createAuditLog({
      ...auditInfo,
      action: 'USER_CREATED',
      module: 'User Management',
      recordId: user.id,
      recordType: 'User',
      newValues: { username: data.username, email: data.email, role_id: data.role_id },
      description: `New user created: ${data.username}`
    });

    req.flash('success', `User ${data.username} created successfully.`);
    res.redirect('/admin/users');
  } catch (err) {
    logger.error('Create user error:', err);
    req.flash('error', 'Failed to create user.');
    res.redirect('/admin/users/new');
  }
};

exports.showEditUser = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id, {
      include: [{ model: Role, as: 'role' }]
    });
    if (!user) {
      req.flash('error', 'User not found.');
      return res.redirect('/admin/users');
    }
    const roles = await Role.findAll({ where: { is_active: true } });
    res.render('admin/user-form', {
      title: 'Edit User',
      layout: 'layouts/main',
      user,
      roles,
      isEdit: true,
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Edit user form error:', err);
    req.flash('error', 'Failed to load user.');
    res.redirect('/admin/users');
  }
};

exports.updateUser = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) {
      req.flash('error', 'User not found.');
      return res.redirect('/admin/users');
    }

    const data = sanitizeObject(req.body);
    const auditInfo = getAuditInfoFromRequest(req);
    const oldValues = { username: user.username, role_id: user.role_id, is_active: user.is_active };

    const updateData = {
      role_id: data.role_id,
      employee_id: data.employee_id || null,
      first_name: data.first_name,
      middle_name: data.middle_name || null,
      last_name: data.last_name,
      phone: data.phone || null,
      position: data.position || null,
      department: data.department || null,
      is_active: data.is_active === 'on' || data.is_active === '1',
      updated_by: req.session.user.id
    };

    if (data.new_password) {
      updateData.password_hash = await bcrypt.hash(data.new_password, appConfig.security.bcryptRounds);
      updateData.must_change_password = true;
    }

    await user.update(updateData);

    await createAuditLog({
      ...auditInfo,
      action: 'USER_UPDATED',
      module: 'User Management',
      recordId: user.id,
      recordType: 'User',
      oldValues,
      newValues: { role_id: data.role_id, is_active: updateData.is_active },
      description: `User updated: ${user.username}`
    });

    req.flash('success', 'User updated successfully.');
    res.redirect('/admin/users');
  } catch (err) {
    logger.error('Update user error:', err);
    req.flash('error', 'Failed to update user.');
    res.redirect(`/admin/users/${req.params.id}/edit`);
  }
};

exports.toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.id === req.session.user.id) {
      return res.status(400).json({ success: false, message: 'Cannot deactivate your own account.' });
    }

    await user.update({ is_active: !user.is_active });
    const auditInfo = getAuditInfoFromRequest(req);
    await createAuditLog({
      ...auditInfo,
      action: user.is_active ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      module: 'User Management',
      recordId: user.id,
      recordType: 'User',
      description: `User ${user.username} ${user.is_active ? 'activated' : 'deactivated'}`
    });

    res.json({ success: true, is_active: user.is_active, message: `User ${user.is_active ? 'activated' : 'deactivated'} successfully.` });
  } catch (err) {
    logger.error('Toggle user status error:', err);
    res.status(500).json({ success: false, message: 'Failed to update user status.' });
  }
};

// ============================================================
// SERVICE MANAGEMENT
// ============================================================

exports.servicesIndex = async (req, res) => {
  try {
    const services = await Service.findAll({ order: [['category', 'ASC'], ['name', 'ASC']] });
    res.render('admin/services', {
      title: 'Service Management',
      layout: 'layouts/main',
      services,
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Services index error:', err);
    req.flash('error', 'Failed to load services.');
    res.redirect('/dashboard');
  }
};

exports.createService = async (req, res) => {
  try {
    const data = sanitizeObject(req.body);
    const auditInfo = getAuditInfoFromRequest(req);
    const service = await Service.create({
      code: data.code,
      name: data.name,
      category: data.category,
      description: data.description || null,
      requirements: data.requirements || null,
      max_amount: data.max_amount ? parseFloat(data.max_amount) : null,
      processing_days: parseInt(data.processing_days) || 7,
      is_active: true,
      created_by: req.session.user.id
    });

    await createAuditLog({
      ...auditInfo,
      action: 'SERVICE_CREATED',
      module: 'Service Management',
      recordId: service.id,
      recordType: 'Service',
      description: `New service created: ${data.name}`
    });

    req.flash('success', 'Service created successfully.');
    res.redirect('/admin/services');
  } catch (err) {
    logger.error('Create service error:', err);
    req.flash('error', 'Failed to create service.');
    res.redirect('/admin/services');
  }
};

exports.updateService = async (req, res) => {
  try {
    const service = await Service.findByPk(req.params.id);
    if (!service) return res.status(404).json({ success: false, message: 'Service not found.' });

    const data = sanitizeObject(req.body);
    await service.update({
      name: data.name,
      category: data.category,
      description: data.description || null,
      requirements: data.requirements || null,
      max_amount: data.max_amount ? parseFloat(data.max_amount) : null,
      processing_days: parseInt(data.processing_days) || 7,
      is_active: data.is_active === 'on' || data.is_active === '1' || data.is_active === true
    });

    res.json({ success: true, message: 'Service updated successfully.' });
  } catch (err) {
    logger.error('Update service error:', err);
    res.status(500).json({ success: false, message: 'Failed to update service.' });
  }
};

// ============================================================
// NOTIFICATIONS
// ============================================================

exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.findAll({
      where: { user_id: req.session.user.id },
      order: [['created_at', 'DESC']],
      limit: 20
    });
    const unreadCount = await Notification.count({
      where: { user_id: req.session.user.id, is_read: false }
    });
    res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load notifications.' });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    await Notification.update(
      { is_read: true, read_at: new Date() },
      { where: { id: req.params.id, user_id: req.session.user.id } }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
};

exports.markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.update(
      { is_read: true, read_at: new Date() },
      { where: { user_id: req.session.user.id, is_read: false } }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
};
