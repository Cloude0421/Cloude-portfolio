'use strict';

const appConfig = require('../../config/app');

/**
 * Middleware: Require authenticated session
 */
function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    req.flash('error', 'Please log in to access this page.');
    return res.redirect('/auth/login');
  }
  // Attach user to res.locals for views
  res.locals.currentUser = req.session.user;
  next();
}

/**
 * Middleware: Redirect authenticated users away from auth pages
 */
function redirectIfAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    return res.redirect('/dashboard');
  }
  next();
}

/**
 * Middleware: Require specific role(s)
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session || !req.session.user) {
      req.flash('error', 'Please log in to access this page.');
      return res.redirect('/auth/login');
    }
    const userRole = req.session.user.role;
    if (!roles.includes(userRole)) {
      return res.status(403).render('errors/403', {
        title: 'Access Denied',
        layout: 'main',
        currentUser: req.session.user
      });
    }
    next();
  };
}

/**
 * Middleware: Require Super Admin role
 */
function requireSuperAdmin(req, res, next) {
  return requireRole(appConfig.roles.SUPER_ADMIN)(req, res, next);
}

/**
 * Middleware: Require Staff or Admin role
 */
function requireStaff(req, res, next) {
  return requireRole(appConfig.roles.SUPER_ADMIN, appConfig.roles.MSWDO_STAFF)(req, res, next);
}

/**
 * Middleware: Check specific permission
 */
function requirePermission(module, action) {
  return (req, res, next) => {
    if (!req.session || !req.session.user) {
      req.flash('error', 'Please log in to access this page.');
      return res.redirect('/auth/login');
    }
    const permissions = req.session.user.permissions;
    if (!permissions || !permissions[module] || !permissions[module][action]) {
      return res.status(403).render('errors/403', {
        title: 'Access Denied',
        layout: 'main',
        currentUser: req.session.user
      });
    }
    next();
  };
}

/**
 * Middleware: Session timeout check
 */
function checkSessionTimeout(req, res, next) {
  if (req.session && req.session.user) {
    const now = Date.now();
    const lastActivity = req.session.lastActivity || now;
    const timeout = appConfig.sessionTimeout;

    if (now - lastActivity > timeout) {
      req.session.destroy();
      req.flash('warning', 'Your session has expired. Please log in again.');
      return res.redirect('/auth/login');
    }
    req.session.lastActivity = now;
  }
  next();
}

module.exports = {
  requireAuth,
  redirectIfAuthenticated,
  requireRole,
  requireSuperAdmin,
  requireStaff,
  requirePermission,
  checkSessionTimeout
};
