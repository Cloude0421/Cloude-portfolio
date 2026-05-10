'use strict';

const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { requireSuperAdmin, requireStaff } = require('../middleware/auth');

// User management (Super Admin only)
router.get('/users', requireSuperAdmin, adminController.usersIndex);
router.get('/users/new', requireSuperAdmin, adminController.showCreateUser);
router.post('/users', requireSuperAdmin, adminController.createUser);
router.get('/users/:id/edit', requireSuperAdmin, adminController.showEditUser);
router.post('/users/:id', requireSuperAdmin, adminController.updateUser);
router.post('/users/:id/toggle-status', requireSuperAdmin, adminController.toggleUserStatus);

// Service management
router.get('/services', requireStaff, adminController.servicesIndex);
router.post('/services', requireSuperAdmin, adminController.createService);
router.post('/services/:id', requireSuperAdmin, adminController.updateService);

// Notifications
router.get('/notifications', requireStaff, adminController.getNotifications);
router.post('/notifications/:id/read', requireStaff, adminController.markNotificationRead);
router.post('/notifications/read-all', requireStaff, adminController.markAllNotificationsRead);

module.exports = router;
