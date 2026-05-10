'use strict';

const User = require('../models/User');
const { logAudit, getClientIP } = require('../middleware/audit');
const appConfig = require('../../config/app');
const { validationResult } = require('express-validator');

class AuthController {
  /**
   * GET /auth/login
   */
  static showLogin(req, res) {
    if (req.session && req.session.user) {
      return res.redirect('/dashboard');
    }
    res.render('auth/login', {
      title: 'Login - KALINGA-MSWDO',
      layout: 'auth',
      messages: {
        error: req.flash('error'),
        success: req.flash('success'),
        warning: req.flash('warning')
      }
    });
  }

  /**
   * POST /auth/login
   */
  static async processLogin(req, res) {
    const ip = getClientIP(req);
    const userAgent = req.headers['user-agent'];

    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        req.flash('error', errors.array()[0].msg);
        return res.redirect('/auth/login');
      }

      const { username, password } = req.body;

      // Find user
      const user = await User.findByUsername(username);
      if (!user) {
        await logAudit({
          username,
          action: appConfig.auditActions.LOGIN_FAILED,
          module: 'AUTH',
          description: `Failed login attempt for username: ${username}`,
          ipAddress: ip,
          userAgent,
          status: 'failed'
        });
        req.flash('error', 'Invalid username or password.');
        return res.redirect('/auth/login');
      }

      // Check if account is active
      if (!user.is_active) {
        req.flash('error', 'Your account has been deactivated. Please contact the administrator.');
        return res.redirect('/auth/login');
      }

      // Check if account is locked
      const isLocked = await User.isLocked(user);
      if (isLocked) {
        const lockUntil = user.locked_until ? new Date(user.locked_until).toLocaleString('en-PH') : 'unknown';
        await logAudit({
          userId: user.id,
          username: user.username,
          userRole: user.role,
          action: appConfig.auditActions.ACCOUNT_LOCKED,
          module: 'AUTH',
          description: `Login attempt on locked account`,
          ipAddress: ip,
          userAgent,
          status: 'failed'
        });
        req.flash('error', `Account is locked due to multiple failed attempts. Try again after ${lockUntil}.`);
        return res.redirect('/auth/login');
      }

      // Verify password
      const isValidPassword = await User.verifyPassword(password, user.password_hash);
      if (!isValidPassword) {
        const attempts = await User.incrementLoginAttempts(user.id);
        const remaining = appConfig.maxLoginAttempts - attempts;

        await logAudit({
          userId: user.id,
          username: user.username,
          userRole: user.role,
          action: appConfig.auditActions.LOGIN_FAILED,
          module: 'AUTH',
          description: `Invalid password. Attempts: ${attempts}`,
          ipAddress: ip,
          userAgent,
          status: 'failed'
        });

        if (remaining <= 0) {
          req.flash('error', `Account locked due to too many failed attempts. Try again after ${appConfig.lockoutDuration} minutes.`);
        } else {
          req.flash('error', `Invalid username or password. ${remaining} attempt(s) remaining.`);
        }
        return res.redirect('/auth/login');
      }

      // Successful login - reset attempts
      await User.resetLoginAttempts(user.id, ip);

      // Parse permissions
      let permissions = {};
      try {
        permissions = typeof user.permissions === 'string' ? JSON.parse(user.permissions) : (user.permissions || {});
      } catch (e) {
        permissions = {};
      }

      // Create session
      req.session.user = {
        id: user.id,
        uuid: user.uuid,
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        fullName: `${user.first_name} ${user.last_name}`,
        role: user.role,
        roleDisplay: user.role_display,
        department: user.department,
        position: user.position,
        profilePhoto: user.profile_photo,
        permissions,
        mustChangePassword: user.must_change_password
      };
      req.session.lastActivity = Date.now();

      // Log successful login
      await logAudit({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: appConfig.auditActions.LOGIN,
        module: 'AUTH',
        description: `Successful login from ${ip}`,
        ipAddress: ip,
        userAgent,
        sessionId: req.sessionID,
        status: 'success'
      });

      // Redirect based on role
      if (user.must_change_password) {
        req.flash('warning', 'You must change your password before continuing.');
        return res.redirect('/auth/change-password');
      }

      if (user.role === appConfig.roles.CLIENT) {
        return res.redirect('/client/dashboard');
      }
      return res.redirect('/dashboard');

    } catch (error) {
      console.error('Login error:', error);
      req.flash('error', 'An error occurred during login. Please try again.');
      return res.redirect('/auth/login');
    }
  }

  /**
   * GET /auth/logout
   */
  static async logout(req, res) {
    const user = req.session.user;
    const ip = getClientIP(req);

    if (user) {
      await logAudit({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: appConfig.auditActions.LOGOUT,
        module: 'AUTH',
        description: 'User logged out',
        ipAddress: ip,
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID,
        status: 'success'
      });
    }

    req.session.destroy((err) => {
      if (err) console.error('Session destroy error:', err);
      res.clearCookie('connect.sid');
      res.redirect('/auth/login?logout=1');
    });
  }

  /**
   * GET /auth/change-password
   */
  static showChangePassword(req, res) {
    res.render('auth/change-password', {
      title: 'Change Password - KALINGA-MSWDO',
      layout: 'main',
      currentUser: req.session.user,
      messages: {
        error: req.flash('error'),
        success: req.flash('success')
      }
    });
  }

  /**
   * POST /auth/change-password
   */
  static async processChangePassword(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        req.flash('error', errors.array()[0].msg);
        return res.redirect('/auth/change-password');
      }

      const { current_password, new_password } = req.body;
      const userId = req.session.user.id;

      const user = await User.findById(userId);
      const isValid = await User.verifyPassword(current_password, user.password_hash);

      if (!isValid) {
        req.flash('error', 'Current password is incorrect.');
        return res.redirect('/auth/change-password');
      }

      await User.changePassword(userId, new_password);

      await logAudit({
        userId,
        username: req.session.user.username,
        userRole: req.session.user.role,
        action: appConfig.auditActions.PASSWORD_CHANGE,
        module: 'AUTH',
        description: 'Password changed successfully',
        ipAddress: getClientIP(req),
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID
      });

      req.session.user.mustChangePassword = false;
      req.flash('success', 'Password changed successfully.');
      res.redirect('/dashboard');
    } catch (error) {
      console.error('Change password error:', error);
      req.flash('error', 'Failed to change password. Please try again.');
      res.redirect('/auth/change-password');
    }
  }
}

module.exports = AuthController;
