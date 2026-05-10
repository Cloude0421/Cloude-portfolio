'use strict';

require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT) || 3000,
  env: process.env.NODE_ENV || 'development',
  session: {
    secret: process.env.SESSION_SECRET || 'fallback_secret_change_in_production',
    maxAge: parseInt(process.env.SESSION_MAX_AGE) || 3600000,
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'strict'
  },
  security: {
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS) || 12,
    maxLoginAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5,
    lockoutDuration: parseInt(process.env.LOCKOUT_DURATION) || 900000
  },
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 5242880,
    uploadPath: process.env.UPLOAD_PATH || './public/uploads',
    allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
  },
  system: {
    name: process.env.SYSTEM_NAME || 'KALINGA-MSWDO',
    lguName: process.env.LGU_NAME || 'LGU Vinzons, Camarines Norte',
    officeName: process.env.OFFICE_NAME || 'Municipal Social Welfare and Development Office'
  }
};
