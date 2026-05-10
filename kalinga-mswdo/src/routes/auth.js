'use strict';

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { redirectIfAuthenticated, requireAuth } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many login attempts. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false
});

router.get('/login', redirectIfAuthenticated, authController.showLogin);
router.post('/login', loginLimiter, authController.processLogin);
router.post('/logout', requireAuth, authController.logout);
router.get('/logout', requireAuth, authController.logout);
router.get('/change-password', requireAuth, authController.showChangePassword);
router.post('/change-password', requireAuth, authController.processChangePassword);

module.exports = router;
