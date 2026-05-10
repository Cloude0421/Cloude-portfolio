'use strict';

const express = require('express');
const router = express.Router();
const UserController = require('../controllers/UserController');
const AuditController = require('../controllers/AuditController');
const { requireAuth, requireSuperAdmin, requireStaff } = require('../middleware/auth');
const { body } = require('express-validator');
const { query } = require('../../config/database');

const userValidation = [
  body('username').trim().notEmpty().withMessage('Username is required.').isLength({ min: 3, max: 50 }).matches(/^[a-zA-Z0-9_]+$/).withMessage('Username can only contain letters, numbers, and underscores.').escape(),
  body('email').notEmpty().withMessage('Email is required.').isEmail().withMessage('Invalid email address.').normalizeEmail(),
  body('first_name').trim().notEmpty().withMessage('First name is required.').escape(),
  body('last_name').trim().notEmpty().withMessage('Last name is required.').escape(),
  body('role_id').notEmpty().withMessage('Role is required.').isInt()
];

// User management (Super Admin only)
router.get('/users', requireAuth, requireSuperAdmin, UserController.index);
router.get('/users/new', requireAuth, requireSuperAdmin, UserController.showCreate);
router.post('/users', requireAuth, requireSuperAdmin, [
  ...userValidation,
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/).withMessage('Password must contain uppercase, lowercase, number, and special character.')
], UserController.create);
router.get('/users/:id/edit', requireAuth, requireSuperAdmin, UserController.showEdit);
router.post('/users/:id/edit', requireAuth, requireSuperAdmin, userValidation, UserController.update);
router.post('/users/:id/toggle-status', requireAuth, requireSuperAdmin, UserController.toggleStatus);
router.post('/users/:id/reset-password', requireAuth, requireSuperAdmin, UserController.resetPassword);

// Audit logs (Super Admin only)
router.get('/audit-logs', requireAuth, requireSuperAdmin, AuditController.index);
router.get('/audit-logs/:id', requireAuth, requireSuperAdmin, AuditController.show);

// Profile (all authenticated users)
router.get('/profile', requireAuth, UserController.showProfile);

// Services management
router.get('/services', requireAuth, requireStaff, async (req, res) => {
  try {
    const services = await query(`SELECT * FROM services ORDER BY category, name`);
    res.render('admin/services', {
      title: 'Services Management - KALINGA-MSWDO',
      layout: 'main',
      currentUser: req.session.user,
      services,
      messages: { error: req.flash('error'), success: req.flash('success') }
    });
  } catch (error) {
    req.flash('error', 'Failed to load services.');
    res.redirect('/dashboard');
  }
});

// Notifications
router.get('/notifications', requireAuth, async (req, res) => {
  try {
    const Notification = require('../models/Notification');
    const result = await Notification.getAll(req.session.user.id, { page: 1, limit: 50 });
    const unreadCount = await Notification.countUnread(req.session.user.id);
    res.render('admin/notifications', {
      title: 'Notifications - KALINGA-MSWDO',
      layout: 'main',
      currentUser: req.session.user,
      notifications: result.notifications,
      unreadCount,
      messages: { error: req.flash('error'), success: req.flash('success') }
    });
  } catch (error) {
    req.flash('error', 'Failed to load notifications.');
    res.redirect('/dashboard');
  }
});

router.post('/notifications/mark-all-read', requireAuth, async (req, res) => {
  const Notification = require('../models/Notification');
  await Notification.markAllRead(req.session.user.id);
  res.json({ success: true });
});

module.exports = router;
