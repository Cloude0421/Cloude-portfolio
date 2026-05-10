'use strict';

const bcrypt = require('bcryptjs');
const { User, Role } = require('../models');
const { createAuditLog } = require('../utils/auditHelper');
const { sanitizeInput } = require('../utils/helpers');
const logger = require('../utils/logger');
const appConfig = require('../../config/app');
const { Op } = require('sequelize');

const MAX_ATTEMPTS = appConfig.security.maxLoginAttempts;
const LOCKOUT_DURATION = appConfig.security.lockoutDuration;

/**
 * GET /auth/login
 */
exports.showLogin = (req, res) => {
  if (req.session && req.session.user) return res.redirect('/dashboard');
  res.render('auth/login', {
    title: 'Login',
    layout: 'layouts/auth',
    error: req.flash('error'),
    success: req.flash('success'),
    info: req.flash('info')
  });
};

/**
 * POST /auth/login
 */
exports.processLogin = async (req, res) => {
  try {
    const username = sanitizeInput(req.body.username || '');
    const password = req.body.password || '';
    const rememberMe = req.body.remember_me === 'on';

    if (!username || !password) {
      req.flash('error', 'Username and password are required.');
      return res.redirect('/auth/login');
    }

    // Find user with password
    const user = await User.scope('withPassword').findOne({
      where: {
        [Op.or]: [{ username }, { email: username }],
        deleted_at: null
      },
      include: [{ model: Role, as: 'role' }]
    });

    if (!user) {
      await createAuditLog({
        action: 'LOGIN_FAILED',
        module: 'Authentication',
        description: `Failed login attempt for username: ${username} - User not found`,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        status: 'Failed'
      });
      req.flash('error', 'Invalid username or password.');
      return res.redirect('/auth/login');
    }

    // Check if account is locked
    if (user.locked_until && new Date() < new Date(user.locked_until)) {
      const remainingMs = new Date(user.locked_until) - new Date();
      const remainingMins = Math.ceil(remainingMs / 60000);
      await createAuditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role?.name,
        action: 'LOGIN_BLOCKED',
        module: 'Authentication',
        description: `Login blocked - account locked for ${remainingMins} more minutes`,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        status: 'Failed'
      });
      req.flash('error', `Account is temporarily locked. Please try again in ${remainingMins} minute(s).`);
      return res.redirect('/auth/login');
    }

    // Check if account is active
    if (!user.is_active) {
      req.flash('error', 'Your account has been deactivated. Please contact the administrator.');
      return res.redirect('/auth/login');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      const newAttempts = (user.login_attempts || 0) + 1;
      const updateData = { login_attempts: newAttempts };

      if (newAttempts >= MAX_ATTEMPTS) {
        updateData.locked_until = new Date(Date.now() + LOCKOUT_DURATION);
        updateData.login_attempts = 0;
        logger.warn(`Account locked: ${user.username} after ${MAX_ATTEMPTS} failed attempts`);
      }

      await User.update(updateData, { where: { id: user.id } });

      await createAuditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role?.name,
        action: 'LOGIN_FAILED',
        module: 'Authentication',
        description: `Invalid password. Attempt ${newAttempts}/${MAX_ATTEMPTS}`,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        status: 'Failed'
      });

      const remaining = MAX_ATTEMPTS - newAttempts;
      if (remaining > 0) {
        req.flash('error', `Invalid username or password. ${remaining} attempt(s) remaining before lockout.`);
      } else {
        req.flash('error', `Account locked due to too many failed attempts. Please try again in 15 minutes.`);
      }
      return res.redirect('/auth/login');
    }

    // Successful login - reset attempts
    await User.update({
      login_attempts: 0,
      locked_until: null,
      last_login_at: new Date(),
      last_login_ip: req.ip
    }, { where: { id: user.id } });

    // Set session
    req.session.user = {
      id: user.id,
      uuid: user.uuid,
      username: user.username,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      full_name: `${user.first_name} ${user.last_name}`,
      role: user.role?.name,
      role_display: user.role?.display_name,
      role_id: user.role_id,
      position: user.position,
      department: user.department,
      profile_photo: user.profile_photo,
      is_active: user.is_active,
      must_change_password: user.must_change_password
    };
    req.session.lastActivity = Date.now();

    if (rememberMe) {
      req.session.cookie.maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
    }

    await createAuditLog({
      userId: user.id,
      username: user.username,
      userRole: user.role?.name,
      action: 'LOGIN_SUCCESS',
      module: 'Authentication',
      description: `User logged in successfully`,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      sessionId: req.sessionID,
      status: 'Success'
    });

    logger.info(`User logged in: ${user.username} (${user.role?.name})`);

    if (user.must_change_password) {
      req.flash('info', 'You must change your password before continuing.');
      return res.redirect('/auth/change-password');
    }

    req.flash('success', `Welcome back, ${user.first_name}!`);
    res.redirect('/dashboard');

  } catch (err) {
    logger.error('Login error:', err);
    req.flash('error', 'An error occurred during login. Please try again.');
    res.redirect('/auth/login');
  }
};

/**
 * POST /auth/logout
 */
exports.logout = async (req, res) => {
  try {
    const user = req.session?.user;
    if (user) {
      await createAuditLog({
        userId: user.id,
        username: user.username,
        userRole: user.role,
        action: 'LOGOUT',
        module: 'Authentication',
        description: 'User logged out',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID,
        status: 'Success'
      });
    }
    req.session.destroy((err) => {
      if (err) logger.error('Session destroy error:', err);
      res.clearCookie('connect.sid');
      res.redirect('/auth/login');
    });
  } catch (err) {
    logger.error('Logout error:', err);
    res.redirect('/auth/login');
  }
};

/**
 * GET /auth/change-password
 */
exports.showChangePassword = (req, res) => {
  res.render('auth/change-password', {
    title: 'Change Password',
    layout: 'layouts/main',
    error: req.flash('error'),
    success: req.flash('success')
  });
};

/**
 * POST /auth/change-password
 */
exports.processChangePassword = async (req, res) => {
  try {
    const { current_password, new_password, confirm_password } = req.body;
    const userId = req.session.user.id;

    if (!current_password || !new_password || !confirm_password) {
      req.flash('error', 'All fields are required.');
      return res.redirect('/auth/change-password');
    }

    if (new_password !== confirm_password) {
      req.flash('error', 'New passwords do not match.');
      return res.redirect('/auth/change-password');
    }

    // Password strength validation
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(new_password)) {
      req.flash('error', 'Password must be at least 8 characters with uppercase, lowercase, number, and special character.');
      return res.redirect('/auth/change-password');
    }

    const user = await User.scope('withPassword').findByPk(userId);
    const isValid = await bcrypt.compare(current_password, user.password_hash);

    if (!isValid) {
      req.flash('error', 'Current password is incorrect.');
      return res.redirect('/auth/change-password');
    }

    const hashedPassword = await bcrypt.hash(new_password, appConfig.security.bcryptRounds);
    await User.update({
      password_hash: hashedPassword,
      must_change_password: false,
      password_changed_at: new Date()
    }, { where: { id: userId } });

    await createAuditLog({
      userId,
      username: req.session.user.username,
      userRole: req.session.user.role,
      action: 'PASSWORD_CHANGED',
      module: 'Authentication',
      description: 'User changed their password',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      sessionId: req.sessionID
    });

    req.session.user.must_change_password = false;
    req.flash('success', 'Password changed successfully.');
    res.redirect('/dashboard');

  } catch (err) {
    logger.error('Change password error:', err);
    req.flash('error', 'An error occurred. Please try again.');
    res.redirect('/auth/change-password');
  }
};
