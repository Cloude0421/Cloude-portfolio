'use strict';

const express = require('express');
const router = express.Router();
const ApplicationController = require('../controllers/ApplicationController');
const { requireAuth, requireStaff } = require('../middleware/auth');
const { body } = require('express-validator');

const appValidation = [
  body('service_id').notEmpty().withMessage('Service type is required.').isInt(),
  body('purpose').trim().notEmpty().withMessage('Purpose is required.').isLength({ min: 10, max: 1000 }).escape(),
  body('priority').optional().isIn(['normal', 'urgent', 'emergency'])
];

// Public tracking (no auth required)
router.get('/track', ApplicationController.track);

// Authenticated routes
router.get('/', requireAuth, ApplicationController.index);
router.get('/new', requireAuth, ApplicationController.showCreate);
router.post('/', requireAuth, appValidation, ApplicationController.create);
router.get('/:id', requireAuth, ApplicationController.show);
router.post('/:id/status', requireAuth, requireStaff, [
  body('status').notEmpty().isIn(['pending', 'under_review', 'approved', 'rejected', 'completed', 'cancelled'])
], ApplicationController.updateStatus);
router.post('/:id/assign', requireAuth, requireStaff, ApplicationController.assign);

module.exports = router;
