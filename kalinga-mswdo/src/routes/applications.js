'use strict';

const express = require('express');
const router = express.Router();
const applicationController = require('../controllers/applicationController');
const { requireAuth, requireStaff } = require('../middleware/auth');

router.get('/', requireAuth, applicationController.index);
router.get('/new', requireAuth, applicationController.showCreate);
router.post('/', requireAuth, applicationController.create);
router.get('/:id', requireAuth, applicationController.show);
router.post('/:id/process', requireStaff, applicationController.process);

module.exports = router;
