'use strict';

const express = require('express');
const publicController = require('../controllers/publicController');
const { ContactInquiry, InvestorEnquiry, JobApplication } = require('../models');
const {
  contactInquiryValidator,
  dataDeletionValidator,
  investorEnquiryValidator,
  jobApplicationValidator,
} = require('../middleware/validators');
const { contactLimiter } = require('../middleware/security');
const { createAntiSpamGuard } = require('../middleware/antiSpam');
const { verifyCsrf } = require('../middleware/csrf');
const { resumeUpload, verifyPdfBuffer } = require('../middleware/upload');

const router = express.Router();

const contactSpamGuard = createAntiSpamGuard({
  model: ContactInquiry,
  redirectTo: '/contact',
  maxPerWindow: 5,
  windowMinutes: 15,
  dedupMinutes: 10,
});

const deletionSpamGuard = createAntiSpamGuard({
  model: ContactInquiry,
  redirectTo: '/data-deletion',
  maxPerWindow: 4,
  windowMinutes: 15,
  dedupMinutes: 15,
});

const investorSpamGuard = createAntiSpamGuard({
  model: InvestorEnquiry,
  redirectTo: '/investors#investor-enquiry',
  maxPerWindow: 5,
  windowMinutes: 15,
  dedupMinutes: 10,
  isJson: false,
});

const careerSpamGuard = createAntiSpamGuard({
  model: JobApplication,
  redirectTo: '/careers#apply',
  maxPerWindow: 5,
  windowMinutes: 30,
  dedupMinutes: 30,
});

router.get('/', publicController.renderHome);
router.get('/about', publicController.renderAbout);
router.get('/business', publicController.renderBusiness);
router.get('/partnerships', publicController.renderPartnerships);
router.get('/sustainability', publicController.renderSustainability);
router.get('/media', publicController.renderMedia);
router.get('/media/:slug', publicController.renderMediaDetail);
router.get('/careers', publicController.renderCareers);
router.post(
  '/careers/apply',
  contactLimiter,
  resumeUpload.single('resume'),
  verifyPdfBuffer,
  verifyCsrf,
  careerSpamGuard,
  jobApplicationValidator,
  publicController.submitJobApplication
);

router.post(
  '/api/investor-enquiries',
  contactLimiter,
  verifyCsrf,
  investorSpamGuard,
  investorEnquiryValidator,
  publicController.submitInvestorEnquiry
);

router.get('/contact', publicController.renderContact);
router.post(
  '/contact',
  contactLimiter,
  verifyCsrf,
  contactSpamGuard,
  contactInquiryValidator,
  publicController.submitContact
);
router.get('/legal', publicController.renderLegal);

// Standalone Meta-required policy & data deletion endpoints
router.get('/privacy-policy', publicController.renderPrivacyPolicy);
router.get('/terms-of-service', publicController.renderTermsOfService);
router.get('/data-deletion', publicController.renderDataDeletion);
router.post(
  '/data-deletion-request',
  contactLimiter,
  verifyCsrf,
  deletionSpamGuard,
  dataDeletionValidator,
  publicController.submitDataDeletionRequest
);
router.post('/data-deletion-callback', publicController.metaDataDeletionCallback);
router.get('/refund-policy', publicController.renderRefundPolicy);

module.exports = router;
