'use strict';

const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/AuthController');
const { redirectIfAuthenticated, requireAuth } = require('../middleware/auth');
const { loginRateLimiter } = require('../middleware/security');
const { body } = require('express-validator');

// Login page
router.get('/login', redirectIfAuthenticated, AuthController.showLogin);

// Process login
router.post('/login',
  loginRateLimiter,
  [
    body('username').trim().notEmpty().withMessage('Username is required.').escape(),
    body('password').notEmpty().withMessage('Password is required.')
  ],
  AuthController.processLogin
);

// Logout
router.get('/logout', requireAuth, AuthController.logout);

// Change password
router.get('/change-password', requireAuth, AuthController.showChangePassword);
router.post('/change-password',
  requireAuth,
  [
    body('current_password').notEmpty().withMessage('Current password is required.'),
    body('new_password')
      .isLength({ min: 8 }).withMessage('New password must be at least 8 characters.')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
      .withMessage('Password must contain uppercase, lowercase, number, and special character.'),
    body('password_confirm').custom((value, { req }) => {
      if (value !== req.body.new_password) throw new Error('Passwords do not match.');
      return true;
    })
  ],
  AuthController.processChangePassword
);

module.exports = router;
