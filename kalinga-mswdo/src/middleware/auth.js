'use strict';

const { createAuditLog } = require('../utils/auditHelper');
const logger = require('../utils/logger');

/**
 * Require authentication - redirect to login if not authenticated
 */
function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    req.flash('error', 'Please log in to access this page.');
    return res.redirect('/auth/login');
  }
  if (!req.session.user.is_active) {
    req.session.destroy();
    req.flash('error', 'Your account has been deactivated. Please contact the administrator.');
    return res.redirect('/auth/login');
  }
  res.locals.currentUser = req.session.user;
  next();
}

/**
 * Require specific role(s)
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session || !req.session.user) {
      req.flash('error', 'Please log in to access this page.');
      return res.redirect('/auth/login');
    }
    const userRole = req.session.user.role;
    if (!roles.includes(userRole)) {
      createAuditLog({
        userId: req.session.user.id,
        username: req.session.user.username,
        userRole,
        action: 'UNAUTHORIZED_ACCESS',
        module: 'Security',
        description: `Attempted to access ${req.originalUrl} without required role: ${roles.join(', ')}`,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID,
        status: 'Failed'
      });
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(403).json({ success: false, message: 'Access denied. Insufficient permissions.' });
      }
      req.flash('error', 'Access denied. You do not have permission to access this resource.');
      return res.redirect('/dashboard');
    }
    next();
  };
}

/**
 * Require Super Admin role
 */
function requireSuperAdmin(req, res, next) {
  return requireRole('super_admin')(req, res, next);
}

/**
 * Require Staff or Admin role
 */
function requireStaff(req, res, next) {
  return requireRole('super_admin', 'mswdo_staff')(req, res, next);
}

/**
 * Redirect authenticated users away from auth pages
 */
function redirectIfAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    return res.redirect('/dashboard');
  }
  next();
}

/**
 * Session timeout check
 */
function checkSessionTimeout(req, res, next) {
  if (req.session && req.session.user) {
    const now = Date.now();
    const lastActivity = req.session.lastActivity || now;
    const timeout = 30 * 60 * 1000; // 30 minutes
    if (now - lastActivity > timeout) {
      const username = req.session.user.username;
      req.session.destroy(() => {
        logger.warn(`Session timeout for user: ${username}`);
        req.flash('error', 'Your session has expired. Please log in again.');
        return res.redirect('/auth/login');
      });
      return;
    }
    req.session.lastActivity = now;
  }
  next();
}

/**
 * Set security headers
 */
function setSecurityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
}

module.exports = {
  requireAuth,
  requireRole,
  requireSuperAdmin,
  requireStaff,
  redirectIfAuthenticated,
  checkSessionTimeout,
  setSecurityHeaders
};
