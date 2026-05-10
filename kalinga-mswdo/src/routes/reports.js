'use strict';

const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { requireStaff } = require('../middleware/auth');

router.get('/', requireStaff, reportController.index);
router.get('/data', requireStaff, reportController.getData);
router.get('/generate', requireStaff, reportController.generatePDF);

module.exports = router;
