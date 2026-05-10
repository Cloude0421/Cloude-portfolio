'use strict';

const { AuditLog } = require('../models');
const logger = require('./logger');

/**
 * Create an audit log entry
 */
async function createAuditLog({
  userId = null,
  username = null,
  userRole = null,
  action,
  module,
  recordId = null,
  recordType = null,
  oldValues = null,
  newValues = null,
  description = null,
  ipAddress = null,
  userAgent = null,
  sessionId = null,
  status = 'Success'
}) {
  try {
    await AuditLog.create({
      user_id: userId,
      username,
      user_role: userRole,
      action,
      module,
      record_id: recordId ? String(recordId) : null,
      record_type: recordType,
      old_values: oldValues,
      new_values: newValues,
      description,
      ip_address: ipAddress,
      user_agent: userAgent,
      session_id: sessionId,
      status
    });
  } catch (err) {
    logger.error('Failed to create audit log:', err);
  }
}

/**
 * Extract audit info from request
 */
function getAuditInfoFromRequest(req) {
  return {
    userId: req.session?.user?.id || null,
    username: req.session?.user?.username || null,
    userRole: req.session?.user?.role || null,
    ipAddress: req.ip || req.connection?.remoteAddress || null,
    userAgent: req.headers?.['user-agent'] || null,
    sessionId: req.sessionID || null
  };
}

module.exports = { createAuditLog, getAuditInfoFromRequest };
