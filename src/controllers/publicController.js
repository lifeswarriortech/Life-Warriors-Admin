'use strict';

const crypto = require('crypto');
const { validationResult } = require('express-validator');
const env = require('../config/env');
const { Member, Metric, NewsItem, Document, JobOpening, ContactInquiry } = require('../models');
const { NEWS_CATEGORIES } = require('../config/constants');
const { buildOrganizationJsonLd } = require('../services/seoService');
const { sendInquiryNotification } = require('../services/emailService');
const { generateReferenceId } = require('../utils/referenceId');
const { addFlash } = require('../utils/flash');

async function renderHome(req, res, next) {
  try {
    const [homeMetrics, esgMetrics, members, latestNews] = await Promise.all([
      Metric.find({ section: 'home_strip' }).sort({ sortOrder: 1 }).limit(5).lean(),
      Metric.find({ section: 'esg' }).sort({ sortOrder: 1 }).limit(3).lean(),
      Member.find({ isActive: true, category: { $in: ['board', 'shareholder', 'executive'] } })
        .sort({ sortOrder: 1 })
        .limit(7)
        .lean(),
      NewsItem.find({ isArchived: false, isPlaceholder: { $ne: true } }).sort({ publishedDate: -1 }).limit(3).lean(),
    ]);

    const directors = members.filter((m) => m.category === 'board' || m.category === 'executive').slice(0, 3);
    const shareholders = members.filter((m) => m.category === 'shareholder').slice(0, 4);

    res.render('pages/home', {
      pageTitle: '',
      metaDescription:
        'Life Warriors Limited — Building healthcare infrastructure for the next generation of India. Direct Booking and Reverse Bidding Marketplace across verified doctors, hospitals, diagnostic labs, and home caregivers.',
      canonicalUrl: `${res.locals.appOrigin}/`,
      jsonLd: buildOrganizationJsonLd(res.locals.siteConfig),
      homeMetrics,
      esgMetrics,
      directors,
      shareholders,
      leadership: members,
      latestNews,
    });
  } catch (err) {
    next(err);
  }
}

async function renderAbout(req, res, next) {
  try {
    const members = await Member.find({ isActive: true }).sort({ sortOrder: 1 }).lean();
    const directors = members.filter((m) => m.category === 'board' || m.category === 'executive' || Boolean(m.din));
    const shareholders = members.filter((m) => m.category === 'shareholder');

    res.render('pages/about', {
      pageTitle: 'About Us',
      metaDescription: 'Story, vision, Board of Directors, Shareholders, and verification standards of Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/about`,
      directors,
      shareholders,
    });
  } catch (err) {
    next(err);
  }
}

function renderBusiness(req, res) {
  res.render('pages/business', {
    pageTitle: 'Business & Healthcare Platform',
    metaDescription:
      'Explore Life Warriors dual booking modes (Direct Booking & Reverse Bidding Marketplace), 6 active healthcare verticals, partner ecosystem, and roadmap.',
    canonicalUrl: `${res.locals.appOrigin}/business`,
  });
}

async function renderSustainability(req, res, next) {
  try {
    const [esgMetrics, brsrDocs] = await Promise.all([
      Metric.find({ section: 'esg' }).sort({ sortOrder: 1 }).lean(),
      Document.find({ category: 'brsr', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } })
        .sort({ publishedDate: -1 })
        .lean(),
    ]);

    res.render('pages/sustainability', {
      pageTitle: 'Sustainability (ESG) & BRSR',
      metaDescription: 'Environmental, social, governance commitments, and BRSR-aligned disclosures of Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/sustainability`,
      esgMetrics,
      brsrDocs,
    });
  } catch (err) {
    next(err);
  }
}

async function renderMedia(req, res, next) {
  try {
    const selectedCategory = NEWS_CATEGORIES.includes(req.query.category) ? req.query.category : '';
    const filter = { isArchived: false, isPlaceholder: { $ne: true } };
    if (selectedCategory) filter.category = selectedCategory;

    const items = await NewsItem.find(filter).sort({ publishedDate: -1 }).limit(50).lean();

    res.render('pages/media', {
      pageTitle: 'Media, News & Presentations',
      metaDescription: 'Official press releases, announcements, news updates, and corporate presentations from Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/media`,
      items,
      selectedCategory,
    });
  } catch (err) {
    next(err);
  }
}

async function renderCareers(req, res, next) {
  try {
    const jobs = await JobOpening.find({ isActive: true }).sort({ postedDate: -1 }).lean();
    res.render('pages/careers', {
      pageTitle: 'Careers',
      metaDescription: 'Join Life Warriors Limited to build transparent healthcare infrastructure across India.',
      canonicalUrl: `${res.locals.appOrigin}/careers`,
      jobs,
    });
  } catch (err) {
    next(err);
  }
}

function renderContact(req, res) {
  res.render('pages/contact', {
    pageTitle: 'Contact & Grievance Redressal',
    metaDescription: 'Registered office, CIN, Investor Relations, Compliance Officer, and partner support contacts for Life Warriors Limited.',
    canonicalUrl: `${res.locals.appOrigin}/contact`,
    formData: {},
    fieldErrors: {},
  });
}

async function submitContact(req, res, next) {
  try {
    const errors = validationResult(req);
    const formData = {
      type: String(req.body.type || 'general'),
      name: String(req.body.name || '').trim(),
      email: String(req.body.email || '').trim().toLowerCase(),
      phone: String(req.body.phone || '').trim(),
      organisation: String(req.body.organisation || '').trim(),
      subject: String(req.body.subject || '').trim(),
      message: String(req.body.message || '').trim(),
    };

    if (!errors.isEmpty()) {
      const fieldErrors = {};
      errors.array().forEach((e) => {
        if (!fieldErrors[e.path]) fieldErrors[e.path] = e.msg;
      });
      return res.status(400).render('pages/contact', {
        pageTitle: 'Contact & Grievance Redressal',
        formData,
        fieldErrors,
      });
    }

    const inquiry = await ContactInquiry.create({
      referenceId: generateReferenceId('LW-INQ'),
      ...formData,
      createdFromIp: req.ip || '',
    });

    sendInquiryNotification(inquiry).catch(() => {});
    addFlash(
      req,
      'success',
      `Your inquiry (${inquiry.referenceId}) has been recorded. Our team will respond during support hours (Mon–Sat, 9:00 AM–7:00 PM IST).`
    );
    return res.redirect('/contact');
  } catch (err) {
    return next(err);
  }
}

function renderLegal(req, res) {
  res.render('pages/legal', {
    pageTitle: 'Legal Notices & Policies',
    metaDescription: 'Privacy Policy, Terms of Service, Data Deletion, Refund Policy, and Healthcare Platform Disclaimer for Life Warriors Limited.',
    canonicalUrl: `${res.locals.appOrigin}/legal`,
  });
}

function renderPrivacyPolicy(req, res) {
  res.render('pages/privacy-policy', {
    pageTitle: 'Privacy Policy',
    metaDescription: 'DPDP Act 2023 compliant Privacy Policy of Life Warriors Limited covering website, bookings, messaging, and healthcare data protection.',
    canonicalUrl: `${res.locals.appOrigin}/privacy-policy`,
  });
}

function renderTermsOfService(req, res) {
  res.render('pages/terms-of-service', {
    pageTitle: 'Terms of Service',
    metaDescription: 'Terms of Service governing use of lifewarriorslimited.com and healthcare aggregator services operated by Life Warriors Limited.',
    canonicalUrl: `${res.locals.appOrigin}/terms-of-service`,
  });
}

function renderDataDeletion(req, res) {
  res.render('pages/data-deletion', {
    pageTitle: 'User Data Deletion Instructions',
    metaDescription: 'Step-by-step instructions and online request form to permanently delete your personal data from Life Warriors Limited.',
    canonicalUrl: `${res.locals.appOrigin}/data-deletion`,
    formData: {},
    fieldErrors: {},
  });
}

async function submitDataDeletionRequest(req, res, next) {
  try {
    const errors = validationResult(req);
    const formData = {
      name: String(req.body.name || '').trim(),
      email: String(req.body.email || '').trim().toLowerCase(),
      phone: String(req.body.phone || '').trim(),
      message: String(req.body.message || '').trim(),
    };

    if (!errors.isEmpty()) {
      const fieldErrors = {};
      errors.array().forEach((e) => {
        if (!fieldErrors[e.path]) fieldErrors[e.path] = e.msg;
      });
      return res.status(400).render('pages/data-deletion', {
        pageTitle: 'User Data Deletion Instructions',
        canonicalUrl: `${res.locals.appOrigin}/data-deletion`,
        formData,
        fieldErrors,
      });
    }

    const inquiry = await ContactInquiry.create({
      referenceId: generateReferenceId('LW-DEL'),
      type: 'grievance',
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      subject: 'User Data Deletion Request',
      message: formData.message,
      createdFromIp: req.ip || '',
    });

    sendInquiryNotification(inquiry).catch(() => {});
    addFlash(
      req,
      'success',
      `Data deletion request recorded (Reference ID: ${inquiry.referenceId}). We will verify ownership within 48 hours and complete eligible erasure within 30 calendar days.`
    );
    return res.redirect('/data-deletion');
  } catch (err) {
    return next(err);
  }
}

/**
 * Standard Meta / Facebook Platform Data Deletion Callback endpoint.
 * Verifies HMAC-SHA256 signed_request using META_APP_SECRET when configured.
 */
async function metaDataDeletionCallback(req, res) {
  const signedRequest = String(req.body?.signed_request || '');
  if (!signedRequest || !env.META_APP_SECRET) {
    return res.status(400).json({ error: 'Invalid data deletion callback request.' });
  }

  const parts = signedRequest.split('.');
  if (parts.length !== 2) {
    return res.status(400).json({ error: 'Malformed signed_request.' });
  }

  const [encodedSig, payload] = parts;
  const sig = Buffer.from(encodedSig.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const expectedSig = crypto.createHmac('sha256', env.META_APP_SECRET).update(payload).digest();
  if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(sig, expectedSig)) {
    return res.status(403).json({ error: 'Invalid signature.' });
  }

  let data = {};
  try {
    data = JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Invalid payload encoding.' });
  }

  const confirmationCode = generateReferenceId('LW-META');
  try {
    await ContactInquiry.create({
      referenceId: confirmationCode,
      type: 'grievance',
      name: 'Meta Platform Deletion Callback',
      email: res.locals.siteConfig?.supportEmail || 'lifewarriorsoffical@gmail.com',
      subject: 'Meta Data Deletion Callback',
      message: `Automated Meta deletion callback received for app-scoped user_id: ${String(data.user_id || 'unknown')}`,
      createdFromIp: req.ip || '',
    });
  } catch (err) {
    console.error('[meta-deletion] Log failed:', err.message);
  }

  return res.json({
    url: `${env.appOrigin}/data-deletion?code=${encodeURIComponent(confirmationCode)}`,
    confirmation_code: confirmationCode,
  });
}

function renderRefundPolicy(req, res) {
  res.render('pages/refund-policy', {
    pageTitle: 'Cancellation & Refund Policy',
    metaDescription: 'Cancellation, rescheduling, and refund policy for Life Warriors Limited bookings and healthcare services.',
    canonicalUrl: `${res.locals.appOrigin}/refund-policy`,
  });
}

module.exports = {
  renderHome,
  renderAbout,
  renderBusiness,
  renderSustainability,
  renderMedia,
  renderCareers,
  renderContact,
  submitContact,
  renderLegal,
  renderPrivacyPolicy,
  renderTermsOfService,
  renderDataDeletion,
  submitDataDeletionRequest,
  metaDataDeletionCallback,
  renderRefundPolicy,
};
