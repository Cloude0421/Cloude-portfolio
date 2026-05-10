'use strict';

const express = require('express');
const router = express.Router();
const ReportController = require('../controllers/ReportController');
const { requireAuth, requireStaff } = require('../middleware/auth');

router.get('/', requireAuth, requireStaff, ReportController.index);
router.get('/export/pdf', requireAuth, requireStaff, ReportController.exportPDF);
router.get('/export/csv', requireAuth, requireStaff, ReportController.exportCSV);

module.exports = router;
