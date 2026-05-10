'use strict';

const { query } = require('../../config/database');

/**
 * Log an audit event to the database
 */
async function logAudit({
  userId = null,
  username = 'system',
  userRole = null,
  action,
  module = null,
  description = null,
  recordType = null,
  recordId = null,
  oldValues = null,
  newValues = null,
  ipAddress = null,
  userAgent = null,
  sessionId = null,
  status = 'success'
}) {
  try {
    await query(
      `INSERT INTO audit_logs 
        (user_id, username, user_role, action, module, description, record_type, record_id, old_values, new_values, ip_address, user_agent, session_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        username,
        userRole,
        action,
        module,
        description,
        recordType,
        recordId ? String(recordId) : null,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        ipAddress,
        userAgent ? userAgent.substring(0, 500) : null,
        sessionId,
        status
      ]
    );
  } catch (error) {
    // Audit logging should never crash the app
    console.error('Audit log error:', error.message);
  }
}

/**
 * Extract client IP from request
 */
function getClientIP(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.headers['x-real-ip'] ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    '0.0.0.0'
  );
}

/**
 * Middleware: Auto-log page views for sensitive modules
 */
function auditMiddleware(module) {
  return async (req, res, next) => {
    if (req.session && req.session.user && req.method === 'GET') {
      await logAudit({
        userId: req.session.user.id,
        username: req.session.user.username,
        userRole: req.session.user.role,
        action: 'VIEW',
        module,
        description: `Accessed ${module} module: ${req.path}`,
        ipAddress: getClientIP(req),
        userAgent: req.headers['user-agent'],
        sessionId: req.sessionID
      });
    }
    next();
  };
}

module.exports = { logAudit, getClientIP, auditMiddleware };
