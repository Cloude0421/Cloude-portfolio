'use strict';

const User = require('../models/User');
const { logAudit, getClientIP } = require('../middleware/audit');
const { validationResult } = require('express-validator');
const appConfig = require('../../config/app');
const { query } = require('../../config/database');

class UserController {
  /**
   * GET /admin/users
   */
  static async index(req, res) {
    try {
      const { page = 1, search = '', role = '', status = '' } = req.query;
      const result = await User.getAll({ page: parseInt(page), limit: 20, search, role, status });
      const roles = await query(`SELECT * FROM roles WHERE is_active = 1 ORDER BY name`);

      res.render('admin/users', {
        title: 'User Management - KALINGA-MSWDO',
        layout: 'main',
        currentUser: req.session.user,
        ...result,
        roles,
        filters: { search, role, status },
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('User list error:', error);
      req.flash('error', 'Failed to load users.');
      res.redirect('/dashboard');
    }
  }

  /**
   * GET /admin/users/new
   */
  static async showCreate(req, res) {
    const roles = await query(`SELECT * FROM roles WHERE is_active = 1 ORDER BY name`);
    res.render('admin/user-form', {
      title: 'Create User - KALINGA-MSWDO',
      layout: 'main',
      currentUser: req.session.user,
      user: null,
      roles,
      isEdit: false,
      messages: {
        error: req.flash('error'),
        success: req.flash('success')
      }
    });
  }

  /**
   * POST /admin/users
   */
  static async create(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        req.flash('error', errors.array().map(e => e.msg).join(', '));
        return res.redirect('/admin/users/new');
      }

      const userId = await User.create({
        username: req.body.username,
        email: req.body.email,
        password: req.body.password,
        roleId: req.body.role_id,
        firstName: req.body.first_name,
        middleName: req.body.middle_name,
        lastName: req.body.last_name,
        suffix: req.body.suffix,
        contactNumber: req.body.contact_number,
        department: req.body.department,
        position: req.body.position,
        employeeId: req.body.employee_id,
        createdBy: req.session.user.id
      });

      await logAudit({
        userId: req.session.user.id,
        username: req.session.user.username,
        userRole: req.session.user.role,
        action: appConfig.auditActions.ACCOUNT_CREATED,
        module: 'USERS',
        description: `Created user account: ${req.body.username}`,
        recordType: 'users',
        recordId: userId,
        newValues: { username: req.body.username, role: req.body.role_id },
        ipAddress: getClientIP(req),
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID
      });

      req.flash('success', `User account created successfully for ${req.body.first_name} ${req.body.last_name}.`);
      res.redirect('/admin/users');
    } catch (error) {
      console.error('Create user error:', error);
      if (error.code === 'ER_DUP_ENTRY') {
        req.flash('error', 'Username or email already exists.');
      } else {
        req.flash('error', 'Failed to create user account.');
      }
      res.redirect('/admin/users/new');
    }
  }

  /**
   * GET /admin/users/:id/edit
   */
  static async showEdit(req, res) {
    try {
      const user = await User.findById(req.params.id);
      if (!user) {
        req.flash('error', 'User not found.');
        return res.redirect('/admin/users');
      }
      const roles = await query(`SELECT * FROM roles WHERE is_active = 1 ORDER BY name`);
      res.render('admin/user-form', {
        title: 'Edit User - KALINGA-MSWDO',
        layout: 'main',
        currentUser: req.session.user,
        user,
        roles,
        isEdit: true,
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Edit user error:', error);
      req.flash('error', 'Failed to load user for editing.');
      res.redirect('/admin/users');
    }
  }

  /**
   * POST /admin/users/:id/edit
   */
  static async update(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        req.flash('error', errors.array().map(e => e.msg).join(', '));
        return res.redirect(`/admin/users/${req.params.id}/edit`);
      }

      const oldUser = await User.findById(req.params.id);
      await User.update(req.params.id, {
        firstName: req.body.first_name,
        middleName: req.body.middle_name,
        lastName: req.body.last_name,
        suffix: req.body.suffix,
        email: req.body.email,
        contactNumber: req.body.contact_number,
        department: req.body.department,
        position: req.body.position,
        employeeId: req.body.employee_id,
        roleId: req.body.role_id,
        isActive: req.body.is_active === '1' ? 1 : 0
      });

      await logAudit({
        userId: req.session.user.id,
        username: req.session.user.username,
        userRole: req.session.user.role,
        action: appConfig.auditActions.ACCOUNT_UPDATED,
        module: 'USERS',
        description: `Updated user account: ${oldUser.username}`,
        recordType: 'users',
        recordId: req.params.id,
        ipAddress: getClientIP(req),
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID
      });

      req.flash('success', 'User account updated successfully.');
      res.redirect('/admin/users');
    } catch (error) {
      console.error('Update user error:', error);
      req.flash('error', 'Failed to update user account.');
      res.redirect(`/admin/users/${req.params.id}/edit`);
    }
  }

  /**
   * POST /admin/users/:id/toggle-status
   */
  static async toggleStatus(req, res) {
    try {
      const user = await User.findById(req.params.id);
      if (!user) {
        req.flash('error', 'User not found.');
        return res.redirect('/admin/users');
      }
      if (user.id === req.session.user.id) {
        req.flash('error', 'You cannot deactivate your own account.');
        return res.redirect('/admin/users');
      }

      await User.update(req.params.id, { isActive: user.is_active ? 0 : 1 });
      req.flash('success', `User account ${user.is_active ? 'deactivated' : 'activated'} successfully.`);
      res.redirect('/admin/users');
    } catch (error) {
      req.flash('error', 'Failed to update user status.');
      res.redirect('/admin/users');
    }
  }

  /**
   * POST /admin/users/:id/reset-password
   */
  static async resetPassword(req, res) {
    try {
      const tempPassword = `Temp@${Math.random().toString(36).slice(-8)}!`;
      await User.changePassword(req.params.id, tempPassword);
      await query(`UPDATE users SET must_change_password = 1 WHERE id = ?`, [req.params.id]);

      await logAudit({
        userId: req.session.user.id,
        username: req.session.user.username,
        userRole: req.session.user.role,
        action: appConfig.auditActions.PASSWORD_CHANGE,
        module: 'USERS',
        description: `Admin reset password for user ID: ${req.params.id}`,
        recordType: 'users',
        recordId: req.params.id,
        ipAddress: getClientIP(req),
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID
      });

      req.flash('success', `Password reset. Temporary password: ${tempPassword} (User must change on next login)`);
      res.redirect('/admin/users');
    } catch (error) {
      req.flash('error', 'Failed to reset password.');
      res.redirect('/admin/users');
    }
  }

  /**
   * GET /profile
   */
  static async showProfile(req, res) {
    try {
      const user = await User.findById(req.session.user.id);
      const loginHistory = await require('../models/AuditLog').getLoginHistory(req.session.user.id, 10);

      res.render('admin/profile', {
        title: 'My Profile - KALINGA-MSWDO',
        layout: 'main',
        currentUser: req.session.user,
        user,
        loginHistory,
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Profile error:', error);
      req.flash('error', 'Failed to load profile.');
      res.redirect('/dashboard');
    }
  }
}

module.exports = UserController;
