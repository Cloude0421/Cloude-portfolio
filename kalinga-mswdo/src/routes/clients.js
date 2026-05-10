'use strict';

const express = require('express');
const router = express.Router();
const ClientController = require('../controllers/ClientController');
const { requireAuth, requireStaff } = require('../middleware/auth');
const { body } = require('express-validator');

const clientValidation = [
  body('first_name').trim().notEmpty().withMessage('First name is required.').isLength({ max: 100 }).escape(),
  body('last_name').trim().notEmpty().withMessage('Last name is required.').isLength({ max: 100 }).escape(),
  body('date_of_birth').notEmpty().withMessage('Date of birth is required.').isDate().withMessage('Invalid date format.'),
  body('gender').notEmpty().withMessage('Gender is required.').isIn(['male', 'female', 'other']),
  body('civil_status').notEmpty().withMessage('Civil status is required.'),
  body('barangay').trim().notEmpty().withMessage('Barangay is required.').escape(),
  body('contact_number').optional().isMobilePhone('en-PH').withMessage('Invalid Philippine mobile number.'),
  body('email').optional({ checkFalsy: true }).isEmail().withMessage('Invalid email address.').normalizeEmail()
];

router.get('/', requireAuth, requireStaff, ClientController.index);
router.get('/new', requireAuth, requireStaff, ClientController.showCreate);
router.post('/', requireAuth, requireStaff, clientValidation, ClientController.create);
router.get('/:id', requireAuth, requireStaff, ClientController.show);
router.get('/:id/edit', requireAuth, requireStaff, ClientController.showEdit);
router.post('/:id/edit', requireAuth, requireStaff, clientValidation, ClientController.update);
router.post('/:id/delete', requireAuth, requireStaff, ClientController.delete);

module.exports = router;
