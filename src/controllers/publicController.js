'use strict';

const { validationResult } = require('express-validator');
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
      NewsItem.find({ isArchived: false }).sort({ publishedDate: -1 }).limit(3).lean(),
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
      Document.find({ category: 'brsr', isArchived: false }).sort({ publishedDate: -1 }).lean(),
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
    const filter = { isArchived: false };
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
    metaDescription: 'Privacy Policy, Terms of Use, Forward-Looking Statements, UPSI notice, and Healthcare Platform Disclaimer.',
    canonicalUrl: `${res.locals.appOrigin}/legal`,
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
};
