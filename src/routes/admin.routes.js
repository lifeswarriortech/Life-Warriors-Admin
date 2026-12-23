'use strict';

const express = require('express');
const { ROLES } = require('../config/constants');
const { requireAuth, requireRole } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/security');
const { verifyCsrf } = require('../middleware/csrf');
const { pdfUpload, imageUpload, verifyPdfBuffer, verifyImageBuffer } = require('../middleware/upload');

const authController = require('../controllers/admin/authController');
const dashboardController = require('../controllers/admin/dashboardController');
const appointmentController = require('../controllers/admin/appointmentController');
const memberController = require('../controllers/admin/memberController');
const documentController = require('../controllers/admin/documentController');
const contentController = require('../controllers/admin/contentController');
const auditController = require('../controllers/admin/auditController');

const router = express.Router();

// Public Admin Auth
router.get('/login', authController.renderLogin);
router.post('/login', loginLimiter, verifyCsrf, authController.handleLogin);
router.post('/logout', requireAuth, verifyCsrf, authController.handleLogout);

// Authenticated Dashboard (CEO full, Manager appointments summary, Founder redirects to Appointments)
router.get('/', requireAuth, dashboardController.renderDashboard);

// Appointments View (Founder read-only, CEO & Manager full access)
router.get('/appointments', requireAuth, appointmentController.listAppointments);
router.get('/appointments/:id', requireAuth, appointmentController.viewAppointment);

// Appointments Actions: Accept / Allot Time (Reschedule) / Decline / Complete (CEO & Manager ONLY)
router.post('/appointments/:id/approve', requireAuth, requireRole(ROLES.CEO, ROLES.MANAGER), verifyCsrf, appointmentController.approve);
router.post('/appointments/:id/reschedule', requireAuth, requireRole(ROLES.CEO, ROLES.MANAGER), verifyCsrf, appointmentController.reschedule);
router.post('/appointments/:id/decline', requireAuth, requireRole(ROLES.CEO, ROLES.MANAGER), verifyCsrf, appointmentController.decline);
router.post('/appointments/:id/complete', requireAuth, requireRole(ROLES.CEO, ROLES.MANAGER), verifyCsrf, appointmentController.complete);

// Members & Availability (CEO ONLY)
router.get('/members', requireAuth, requireRole(ROLES.CEO), memberController.listMembers);
router.get('/members/new', requireAuth, requireRole(ROLES.CEO), memberController.renderMemberForm);
router.post(
  '/members',
  requireAuth,
  requireRole(ROLES.CEO),
  imageUpload.single('photo'),
  verifyImageBuffer,
  verifyCsrf,
  memberController.saveMember
);
router.get('/members/:id/edit', requireAuth, requireRole(ROLES.CEO), memberController.renderMemberForm);
router.post(
  '/members/:id',
  requireAuth,
  requireRole(ROLES.CEO),
  imageUpload.single('photo'),
  verifyImageBuffer,
  verifyCsrf,
  memberController.saveMember
);
router.get('/members/:id/availability', requireAuth, requireRole(ROLES.CEO), memberController.renderAvailability);
router.post('/members/:id/availability', requireAuth, requireRole(ROLES.CEO), verifyCsrf, memberController.addAvailabilityRule);
router.post('/members/:id/availability/:ruleId/toggle', requireAuth, requireRole(ROLES.CEO), verifyCsrf, memberController.toggleAvailabilityRule);

// Regulatory Documents & Permanent Archive (CEO ONLY — ZERO DELETE ROUTES)
router.get('/documents', requireAuth, requireRole(ROLES.CEO), documentController.listDocuments);
router.get('/documents/new', requireAuth, requireRole(ROLES.CEO), documentController.renderUploadForm);
router.post(
  '/documents',
  requireAuth,
  requireRole(ROLES.CEO),
  pdfUpload.single('pdfFile'),
  verifyPdfBuffer,
  verifyCsrf,
  documentController.uploadDocument
);
router.post('/documents/:id/archive', requireAuth, requireRole(ROLES.CEO), verifyCsrf, documentController.archive);

// News, Metrics, Shareholding & Inquiries (CEO ONLY)
router.get('/content', requireAuth, requireRole(ROLES.CEO), contentController.renderContentManager);
router.post(
  '/content/news',
  requireAuth,
  requireRole(ROLES.CEO),
  pdfUpload.single('pdfFile'),
  verifyPdfBuffer,
  verifyCsrf,
  contentController.createNews
);
router.post('/content/news/:id/archive', requireAuth, requireRole(ROLES.CEO), verifyCsrf, contentController.archiveNews);
router.post('/content/metrics/:id', requireAuth, requireRole(ROLES.CEO), verifyCsrf, contentController.updateMetric);
router.post('/content/inquiries/:id/status', requireAuth, requireRole(ROLES.CEO), verifyCsrf, contentController.updateInquiryStatus);
router.post('/content/investor-enquiries/:id/status', requireAuth, requireRole(ROLES.CEO), verifyCsrf, contentController.updateInvestorEnquiryStatus);
router.post('/content/applications/:id/status', requireAuth, requireRole(ROLES.CEO), verifyCsrf, contentController.updateJobApplicationStatus);

// Site & Statutory Configuration (CEO ONLY)
router.get('/site-config', requireAuth, requireRole(ROLES.CEO), contentController.renderSiteConfig);
router.post('/site-config', requireAuth, requireRole(ROLES.CEO), verifyCsrf, contentController.saveSiteConfig);

// Immutable Audit Log (CEO ONLY, read-only)
router.get('/audit-log', requireAuth, requireRole(ROLES.CEO), auditController.renderAuditLog);

module.exports = router;
