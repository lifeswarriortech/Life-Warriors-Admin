'use strict';

const express = require('express');
const bookingController = require('../controllers/bookingController');
const { bookingDetailsValidator } = require('../middleware/validators');
const { bookingLimiter, slotApiLimiter } = require('../middleware/security');
const { verifyCsrf } = require('../middleware/csrf');

const router = express.Router();

router.get('/', bookingController.renderWizard);
router.get('/api/slots', slotApiLimiter, bookingController.getSlotsApi);

router.post('/step-1', verifyCsrf, bookingController.handleStep1);
router.post('/step-2', verifyCsrf, bookingController.handleStep2);
router.post('/step-3', verifyCsrf, bookingController.handleStep3);
router.post('/step-4', verifyCsrf, bookingDetailsValidator, bookingController.handleStep4);
router.post('/confirm', bookingLimiter, verifyCsrf, bookingController.handleConfirm);

router.get('/confirmation/:ref', bookingController.renderConfirmation);
router.get('/confirmation/:ref/invite.ics', bookingController.downloadIcs);

module.exports = router;
