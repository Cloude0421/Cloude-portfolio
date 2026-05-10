'use strict';

const express = require('express');
const router = express.Router();
const clientController = require('../controllers/clientController');
const { requireStaff } = require('../middleware/auth');

router.get('/search', clientController.search);
router.get('/', requireStaff, clientController.index);
router.get('/new', requireStaff, clientController.showCreate);
router.post('/', requireStaff, clientController.create);
router.get('/:id', requireStaff, clientController.show);
router.get('/:id/edit', requireStaff, clientController.showEdit);
router.put('/:id', requireStaff, clientController.update);
router.post('/:id/update', requireStaff, clientController.update);
router.delete('/:id', requireStaff, clientController.destroy);
router.post('/:id/delete', requireStaff, clientController.destroy);

module.exports = router;
