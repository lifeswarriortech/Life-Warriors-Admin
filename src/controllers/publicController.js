'use strict';

const crypto = require('crypto');
const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const env = require('../config/env');
const {
  Member,
  Metric,
  NewsItem,
  Document,
  JobOpening,
  JobApplication,
  ContactInquiry,
  InvestorEnquiry,
} = require('../models');
const {
  NEWS_CATEGORIES,
  INVESTOR_ENQUIRY_CATEGORIES,
  INVESTOR_INTEREST_AREAS,
  INVESTMENT_RANGES,
} = require('../config/constants');
const {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  buildBreadcrumbJsonLd,
  buildArticleJsonLd,
} = require('../services/seoService');
const {
  sendInquiryNotification,
  sendInvestorEnquiryNotifications,
  sendJobApplicationNotifications,
} = require('../services/emailService');
const { uploadBuffer } = require('../config/cloudinary');
const { generateReferenceId } = require('../utils/referenceId');
const { addFlash } = require('../utils/flash');
const { hashIp } = require('../middleware/antiSpam');

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function collectFieldErrors(errors) {
  const fieldErrors = {};
  errors.array().forEach((e) => {
    if (!fieldErrors[e.path]) fieldErrors[e.path] = e.msg;
  });
  return fieldErrors;
}

async function renderHome(req, res, next) {
  try {
    const [homeMetrics, esgMetrics, members, latestNews] = await Promise.all([
      Metric.find({ section: 'home_strip' }).sort({ sortOrder: 1 }).limit(5).lean(),
      Metric.find({ section: 'esg' }).sort({ sortOrder: 1 }).limit(3).lean(),
      Member.find({ isActive: true, category: { $in: ['board', 'shareholder', 'executive'] } })
        .sort({ sortOrder: 1 })
        .limit(7)
        .lean(),
      NewsItem.find({ isArchived: false, isPlaceholder: { $ne: true } })
        .sort({ publishedDate: -1 })
        .limit(3)
        .lean(),
    ]);

    const directors = members.filter((m) => m.category === 'board' || m.category === 'executive').slice(0, 3);
    const shareholders = members.filter((m) => m.category === 'shareholder').slice(0, 4);

    res.render('pages/home', {
      pageTitle: '',
      metaDescription:
        'Life Warriors Limited — Building integrated healthcare infrastructure for India. Explore our Direct Booking and Reverse Bidding Marketplace across verified doctors, hospitals, diagnostic labs, and home caregivers.',
      canonicalUrl: `${res.locals.appOrigin}/`,
      jsonLd: [buildOrganizationJsonLd(res.locals.siteConfig), buildWebSiteJsonLd()],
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
      metaDescription:
        'Corporate overview, vision, mission, Board of Directors, Shareholders, and verification principles of Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/about`,
      jsonLd: buildBreadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'About Us', href: '/about' },
      ]),
      directors,
      shareholders,
    });
  } catch (err) {
    next(err);
  }
}

function renderBusiness(req, res) {
  res.render('pages/business', {
    pageTitle: 'Our Business & Healthcare Ecosystem',
    metaDescription:
      'Explore Life Warriors dual booking modes (Direct Booking & Reverse Bidding Marketplace), active healthcare services, partner ecosystem, technology infrastructure, and expansion roadmap.',
    canonicalUrl: `${res.locals.appOrigin}/business`,
    jsonLd: buildBreadcrumbJsonLd([
      { label: 'Home', href: '/' },
      { label: 'Our Business', href: '/business' },
    ]),
  });
}

function renderPartnerships(req, res) {
  res.render('pages/partnerships', {
    pageTitle: 'Healthcare & Strategic Partnerships',
    metaDescription:
      'Partner with Life Warriors Limited — onboarding hospitals, specialty clinics, doctors, diagnostic pathology labs, home caregivers, technology partners, and strategic institutions.',
    canonicalUrl: `${res.locals.appOrigin}/partnerships`,
    jsonLd: buildBreadcrumbJsonLd([
      { label: 'Home', href: '/' },
      { label: 'Partnerships', href: '/partnerships' },
    ]),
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
      pageTitle: 'Corporate Governance & ESG',
      metaDescription:
        'Environmental, social, governance commitments, responsible healthcare operations, and transparency principles of Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/sustainability`,
      jsonLd: buildBreadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Sustainability & ESG', href: '/sustainability' },
      ]),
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
      pageTitle: 'Media, News & Announcements',
      metaDescription:
        'Official press releases, company announcements, news updates, and corporate presentations from Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/media`,
      jsonLd: buildBreadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Media & News', href: '/media' },
      ]),
      items,
      selectedCategory,
    });
  } catch (err) {
    next(err);
  }
}

async function renderMediaDetail(req, res, next) {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const item = await NewsItem.findOne({
      slug,
      isArchived: false,
      isPlaceholder: { $ne: true },
    }).lean();

    if (!item) {
      const err = new Error('The requested announcement could not be found.');
      err.statusCode = 404;
      return next(err);
    }

    const related = await NewsItem.find({
      _id: { $ne: item._id },
      isArchived: false,
      isPlaceholder: { $ne: true },
    })
      .sort({ publishedDate: -1 })
      .limit(3)
      .lean();

    return res.render('pages/media-detail', {
      pageTitle: item.title,
      metaDescription: item.summary,
      canonicalUrl: `${res.locals.appOrigin}/media/${encodeURIComponent(item.slug)}`,
      ogType: 'article',
      jsonLd: [
        buildArticleJsonLd(item),
        buildBreadcrumbJsonLd([
          { label: 'Home', href: '/' },
          { label: 'Media & News', href: '/media' },
          { label: item.title, href: `/media/${item.slug}` },
        ]),
      ],
      item,
      related,
    });
  } catch (err) {
    return next(err);
  }
}

async function renderCareers(req, res, next) {
  try {
    const jobs = await JobOpening.find({ isActive: true }).sort({ postedDate: -1 }).lean();
    res.render('pages/careers', {
      pageTitle: 'Careers',
      metaDescription: 'Join Life Warriors Limited to build transparent healthcare infrastructure across India.',
      canonicalUrl: `${res.locals.appOrigin}/careers`,
      jsonLd: buildBreadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Careers', href: '/careers' },
      ]),
      jobs,
      formData: {},
      fieldErrors: {},
    });
  } catch (err) {
    next(err);
  }
}

async function submitJobApplication(req, res, next) {
  try {
    const errors = validationResult(req);
    const jobs = await JobOpening.find({ isActive: true }).sort({ postedDate: -1 }).lean();
    const jobIdRaw = String(req.body.jobId || '').trim();
    const matchedJob = mongoose.Types.ObjectId.isValid(jobIdRaw)
      ? jobs.find((j) => String(j._id) === jobIdRaw)
      : null;

    const formData = {
      jobId: matchedJob ? String(matchedJob._id) : '',
      jobTitle: matchedJob ? matchedJob.title : String(req.body.jobTitle || '').trim(),
      fullName: String(req.body.fullName || '').trim(),
      email: normalizeEmail(req.body.email),
      phone: String(req.body.phone || '').trim(),
      location: String(req.body.location || '').trim(),
      experience: String(req.body.experience || '').trim(),
      portfolioOrLinkedIn: String(req.body.portfolioOrLinkedIn || '').trim(),
      coverNote: String(req.body.coverNote || '').trim(),
    };

    if (!errors.isEmpty()) {
      return res.status(400).render('pages/careers', {
        pageTitle: 'Careers',
        metaDescription: 'Join Life Warriors Limited to build transparent healthcare infrastructure across India.',
        canonicalUrl: `${res.locals.appOrigin}/careers`,
        jobs,
        formData,
        fieldErrors: collectFieldErrors(errors),
      });
    }

    let resumeUrl = '';
    let resumePublicId = '';
    if (req.file && req.file.buffer && env.cloudinaryConfigured) {
      const up = await uploadBuffer(req.file.buffer, {
        folder: 'careers/resumes',
        resourceType: 'raw',
        format: 'pdf',
        originalFilename: req.file.originalname,
      });
      resumeUrl = up.url;
      resumePublicId = up.publicId;
    }

    const application = await JobApplication.create({
      referenceId: generateReferenceId('LW-JOB'),
      jobId: matchedJob ? matchedJob._id : null,
      jobTitle: formData.jobTitle,
      fullName: formData.fullName,
      email: formData.email,
      phone: formData.phone,
      location: formData.location,
      experience: formData.experience,
      portfolioOrLinkedIn: formData.portfolioOrLinkedIn,
      coverNote: formData.coverNote,
      resumeUrl,
      resumePublicId,
      ipHash: hashIp(req.ip),
      createdFromIp: req.ip || '',
    });

    sendJobApplicationNotifications(application).catch(() => {});
    addFlash(
      req,
      'success',
      `Your application (${application.referenceId}) for "${application.jobTitle}" has been received. Our team will review your profile and reach out if there is a fit.`
    );
    return res.redirect('/careers#apply');
  } catch (err) {
    return next(err);
  }
}

/**
 * Handles Investor & Strategic Partner Enquiries (supports both progressive JSON fetch & standard form POST).
 */
async function submitInvestorEnquiry(req, res, next) {
  const wantsJson =
    Boolean(req.xhr) ||
    String(req.headers.accept || '').includes('application/json') ||
    String(req.headers['content-type'] || '').includes('application/json');

  try {
    const errors = validationResult(req);
    const sourcePage = String(req.body.sourcePage || '/investors').slice(0, 120);
    const payload = {
      fullName: String(req.body.fullName || '').trim(),
      organization: String(req.body.organization || '').trim(),
      email: normalizeEmail(req.body.email),
      phone: String(req.body.phone || '').trim(),
      investorCategory: String(req.body.investorCategory || '').trim(),
      investmentInterest: String(req.body.investmentInterest || '').trim(),
      investmentRange: String(req.body.investmentRange || '').trim(),
      message: String(req.body.message || '').trim(),
      privacyConsent:
        req.body.privacyConsent === true ||
        req.body.privacyConsent === 'true' ||
        req.body.privacyConsent === 'on' ||
        req.body.privacyConsent === '1',
      sourcePage: sourcePage.startsWith('/') ? sourcePage : '/investors',
    };

    if (!errors.isEmpty()) {
      const fieldErrors = collectFieldErrors(errors);
      if (wantsJson) {
        return res.status(400).json({
          ok: false,
          error: 'Please review the highlighted fields and try again.',
          fieldErrors,
        });
      }
      return res.status(400).render('pages/investors/overview', {
        pageTitle: 'Investor Relations & Corporate Overview',
        metaDescription:
          'Investor Relations overview, business model, market opportunity, leadership, and confidential investor enquiry portal for Life Warriors Limited.',
        canonicalUrl: `${res.locals.appOrigin}/investors`,
        enquiryFormData: payload,
        enquiryFieldErrors: fieldErrors,
        investorCategories: INVESTOR_ENQUIRY_CATEGORIES,
        investorInterests: INVESTOR_INTEREST_AREAS,
        investmentRanges: INVESTMENT_RANGES,
      });
    }

    const enquiry = await InvestorEnquiry.create({
      referenceId: generateReferenceId('LW-INV'),
      ...payload,
      ipHash: hashIp(req.ip),
      createdFromIp: req.ip || '',
    });

    sendInvestorEnquiryNotifications(enquiry).catch(() => {});

    const confirmationMsg = `Thank you. Your confidential investor enquiry (${enquiry.referenceId}) has been securely recorded. Our management desk will respond shortly.`;
    if (wantsJson) {
      return res.status(201).json({
        ok: true,
        referenceId: enquiry.referenceId,
        message: confirmationMsg,
      });
    }
    addFlash(req, 'success', confirmationMsg);
    return res.redirect('/investors#investor-enquiry');
  } catch (err) {
    if (wantsJson) {
      console.error('[investor-enquiry] Submit error:', err.message);
      return res.status(500).json({
        ok: false,
        error: 'We could not process your enquiry right now. Please try again or email lifewarriorsoffical@gmail.com.',
      });
    }
    return next(err);
  }
}

function renderContact(req, res) {
  const preselectedType = ['general', 'grievance', 'partner'].includes(req.query.type)
    ? req.query.type
    : 'general';
  res.render('pages/contact', {
    pageTitle: 'Contact Us',
    metaDescription:
      'Dedicated contact paths for General Enquiries, Investor Relations, Healthcare Partnerships, Media, and Grievance Redressal at Life Warriors Limited.',
    canonicalUrl: `${res.locals.appOrigin}/contact`,
    jsonLd: buildBreadcrumbJsonLd([
      { label: 'Home', href: '/' },
      { label: 'Contact Us', href: '/contact' },
    ]),
    formData: { type: preselectedType },
    fieldErrors: {},
  });
}

async function submitContact(req, res, next) {
  try {
    const errors = validationResult(req);
    const formData = {
      type: String(req.body.type || 'general'),
      name: String(req.body.name || '').trim(),
      email: normalizeEmail(req.body.email),
      phone: String(req.body.phone || '').trim(),
      organisation: String(req.body.organisation || '').trim(),
      subject: String(req.body.subject || '').trim(),
      message: String(req.body.message || '').trim(),
    };

    if (!errors.isEmpty()) {
      return res.status(400).render('pages/contact', {
        pageTitle: 'Contact Us',
        canonicalUrl: `${res.locals.appOrigin}/contact`,
        formData,
        fieldErrors: collectFieldErrors(errors),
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
    metaDescription:
      'Privacy Policy, Terms of Service, Data Deletion, Refund Policy, and Healthcare Platform Disclaimer for Life Warriors Limited.',
    canonicalUrl: `${res.locals.appOrigin}/legal`,
    jsonLd: buildBreadcrumbJsonLd([
      { label: 'Home', href: '/' },
      { label: 'Legal & Policies', href: '/legal' },
    ]),
  });
}

function renderPrivacyPolicy(req, res) {
  res.render('pages/privacy-policy', {
    pageTitle: 'Privacy Policy',
    metaDescription:
      'DPDP Act 2023 compliant Privacy Policy of Life Warriors Limited covering website, bookings, messaging, and healthcare data protection.',
    canonicalUrl: `${res.locals.appOrigin}/privacy-policy`,
    jsonLd: buildBreadcrumbJsonLd([
      { label: 'Home', href: '/' },
      { label: 'Privacy Policy', href: '/privacy-policy' },
    ]),
  });
}

function renderTermsOfService(req, res) {
  res.render('pages/terms-of-service', {
    pageTitle: 'Terms of Service',
    metaDescription:
      'Terms of Service governing use of lifewarriorslimited.com and healthcare aggregator services operated by Life Warriors Limited.',
    canonicalUrl: `${res.locals.appOrigin}/terms-of-service`,
    jsonLd: buildBreadcrumbJsonLd([
      { label: 'Home', href: '/' },
      { label: 'Terms of Service', href: '/terms-of-service' },
    ]),
  });
}

function renderDataDeletion(req, res) {
  res.render('pages/data-deletion', {
    pageTitle: 'User Data Deletion Instructions',
    metaDescription:
      'Step-by-step instructions and online request form to permanently delete your personal data from Life Warriors Limited.',
    canonicalUrl: `${res.locals.appOrigin}/data-deletion`,
    jsonLd: buildBreadcrumbJsonLd([
      { label: 'Home', href: '/' },
      { label: 'Data Deletion', href: '/data-deletion' },
    ]),
    formData: {},
    fieldErrors: {},
  });
}

async function submitDataDeletionRequest(req, res, next) {
  try {
    const errors = validationResult(req);
    const formData = {
      name: String(req.body.name || '').trim(),
      email: normalizeEmail(req.body.email),
      phone: String(req.body.phone || '').trim(),
      message: String(req.body.message || '').trim(),
    };

    if (!errors.isEmpty()) {
      return res.status(400).render('pages/data-deletion', {
        pageTitle: 'User Data Deletion Instructions',
        canonicalUrl: `${res.locals.appOrigin}/data-deletion`,
        formData,
        fieldErrors: collectFieldErrors(errors),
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
    metaDescription:
      'Cancellation, rescheduling, and refund policy for Life Warriors Limited bookings and healthcare services.',
    canonicalUrl: `${res.locals.appOrigin}/refund-policy`,
    jsonLd: buildBreadcrumbJsonLd([
      { label: 'Home', href: '/' },
      { label: 'Cancellation & Refund Policy', href: '/refund-policy' },
    ]),
  });
}

module.exports = {
  renderHome,
  renderAbout,
  renderBusiness,
  renderPartnerships,
  renderSustainability,
  renderMedia,
  renderMediaDetail,
  renderCareers,
  submitJobApplication,
  submitInvestorEnquiry,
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
