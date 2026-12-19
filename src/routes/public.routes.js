'use strict';

const express = require('express');
const publicController = require('../controllers/publicController');
const { contactInquiryValidator, dataDeletionValidator } = require('../middleware/validators');
const { contactLimiter } = require('../middleware/security');
const { verifyCsrf } = require('../middleware/csrf');

const router = express.Router();

router.get('/', publicController.renderHome);
router.get('/about', publicController.renderAbout);
router.get('/business', publicController.renderBusiness);
router.get('/sustainability', publicController.renderSustainability);
router.get('/media', publicController.renderMedia);
router.get('/careers', publicController.renderCareers);
router.get('/contact', publicController.renderContact);
router.post('/contact', contactLimiter, verifyCsrf, contactInquiryValidator, publicController.submitContact);
router.get('/legal', publicController.renderLegal);

// Standalone Meta-required policy & data deletion endpoints
router.get('/privacy-policy', publicController.renderPrivacyPolicy);
router.get('/terms-of-service', publicController.renderTermsOfService);
router.get('/data-deletion', publicController.renderDataDeletion);
router.post('/data-deletion-request', contactLimiter, verifyCsrf, dataDeletionValidator, publicController.submitDataDeletionRequest);
router.post('/data-deletion-callback', publicController.metaDataDeletionCallback);
router.get('/refund-policy', publicController.renderRefundPolicy);

module.exports = router;
