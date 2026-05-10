'use strict';

require('dotenv').config();

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT) || 3000,
  appName: process.env.APP_NAME || 'KALINGA-MSWDO',
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  sessionSecret: process.env.SESSION_SECRET,
  sessionTimeout: parseInt(process.env.SESSION_TIMEOUT) || 3600000,
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS) || 12,
  maxLoginAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5,
  lockoutDuration: parseInt(process.env.LOCKOUT_DURATION) || 30, // minutes
  maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 5242880, // 5MB
  allowedFileTypes: (process.env.ALLOWED_FILE_TYPES || 'pdf,jpg,jpeg,png,doc,docx').split(','),
  
  roles: {
    SUPER_ADMIN: 'super_admin',
    MSWDO_STAFF: 'mswdo_staff',
    CLIENT: 'client'
  },

  applicationStatus: {
    PENDING: 'pending',
    UNDER_REVIEW: 'under_review',
    APPROVED: 'approved',
    REJECTED: 'rejected',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled'
  },

  auditActions: {
    LOGIN: 'LOGIN',
    LOGOUT: 'LOGOUT',
    LOGIN_FAILED: 'LOGIN_FAILED',
    ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
    CREATE: 'CREATE',
    UPDATE: 'UPDATE',
    DELETE: 'DELETE',
    VIEW: 'VIEW',
    APPROVE: 'APPROVE',
    REJECT: 'REJECT',
    UPLOAD: 'UPLOAD',
    DOWNLOAD: 'DOWNLOAD',
    EXPORT: 'EXPORT',
    PASSWORD_CHANGE: 'PASSWORD_CHANGE',
    ACCOUNT_CREATED: 'ACCOUNT_CREATED',
    ACCOUNT_UPDATED: 'ACCOUNT_UPDATED'
  }
};
