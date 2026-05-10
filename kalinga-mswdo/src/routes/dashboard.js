'use strict';

const express = require('express');
const router = express.Router();
const DashboardController = require('../controllers/DashboardController');
const { requireAuth, requireStaff } = require('../middleware/auth');

// Staff/Admin dashboard
router.get('/', requireAuth, requireStaff, DashboardController.index);

// Client dashboard
router.get('/client/dashboard', requireAuth, DashboardController.clientDashboard);

module.exports = router;
