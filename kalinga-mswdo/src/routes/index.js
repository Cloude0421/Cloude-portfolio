'use strict';

const express = require('express');
const router = express.Router();

const authRoutes = require('./auth');
const dashboardRoutes = require('./dashboard');
const clientRoutes = require('./clients');
const applicationRoutes = require('./applications');
const reportRoutes = require('./reports');
const auditRoutes = require('./audit');
const adminRoutes = require('./admin');

const { requireAuth, checkSessionTimeout } = require('../middleware/auth');

// Public routes
router.use('/auth', authRoutes);

// Protected routes - require authentication
router.use(requireAuth);
router.use(checkSessionTimeout);

router.use('/dashboard', dashboardRoutes);
router.use('/clients', clientRoutes);
router.use('/applications', applicationRoutes);
router.use('/reports', reportRoutes);
router.use('/audit-logs', auditRoutes);
router.use('/admin', adminRoutes);

// Root redirect
router.get('/', (req, res) => res.redirect('/dashboard'));

module.exports = router;
