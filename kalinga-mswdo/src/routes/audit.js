'use strict';

const express = require('express');
const router = express.Router();
const auditController = require('../controllers/auditController');
const { requireSuperAdmin } = require('../middleware/auth');

router.get('/', requireSuperAdmin, auditController.index);
router.get('/:id', requireSuperAdmin, auditController.show);

module.exports = router;
