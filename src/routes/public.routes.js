'use strict';

const express = require('express');
const publicController = require('../controllers/publicController');
const { contactInquiryValidator } = require('../middleware/validators');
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

module.exports = router;
