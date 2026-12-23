'use strict';

const {
  NewsItem,
  Metric,
  Shareholding,
  SiteConfig,
  ContactInquiry,
  InvestorEnquiry,
  JobApplication,
} = require('../../models');
const { NEWS_CATEGORIES, INVESTOR_ENQUIRY_STATUSES } = require('../../config/constants');
const { uploadBuffer } = require('../../config/cloudinary');
const { recordAudit } = require('../../services/auditService');
const { invalidateSiteConfigCache } = require('../../middleware/locals');
const { addFlash } = require('../../utils/flash');

function slugify(str = '') {
  return String(str).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 180);
}

async function renderContentManager(req, res, next) {
  try {
    const [newsItems, metrics, shareholdingRows, inquiries, investorEnquiries, jobApplications] =
      await Promise.all([
        NewsItem.find().sort({ publishedDate: -1 }).limit(50).lean(),
        Metric.find().sort({ section: 1, sortOrder: 1 }).lean(),
        Shareholding.find().sort({ sortOrder: 1 }).lean(),
        ContactInquiry.find().sort({ createdAt: -1 }).limit(30).lean(),
        InvestorEnquiry.find().sort({ createdAt: -1 }).limit(50).lean(),
        JobApplication.find().sort({ createdAt: -1 }).limit(50).lean(),
      ]);

    res.render('admin/content', {
      pageTitle: 'Content, Investor Enquiries & Applications',
      adminSection: 'content',
      robotsContent: 'noindex, nofollow',
      newsItems,
      newsCategories: NEWS_CATEGORIES,
      metrics,
      shareholdingRows,
      inquiries,
      investorEnquiries,
      investorEnquiryStatuses: INVESTOR_ENQUIRY_STATUSES,
      jobApplications,
    });
  } catch (err) {
    next(err);
  }
}

async function createNews(req, res, next) {
  try {
    const title = String(req.body.title || '').trim();
    const summary = String(req.body.summary || '').trim();
    const category = NEWS_CATEGORIES.includes(req.body.category) ? req.body.category : 'news';
    if (!title || !summary) {
      addFlash(req, 'error', 'News title and summary are required.');
      return res.redirect('/admin/content');
    }

    let pdfUrl = '';
    let cloudinaryPublicId = '';
    if (req.file && req.file.buffer) {
      const up = await uploadBuffer(req.file.buffer, {
        folder: `media/${category}`,
        resourceType: 'raw',
        format: 'pdf',
        originalFilename: req.file.originalname,
      });
      pdfUrl = up.url;
      cloudinaryPublicId = up.publicId;
    }

    const item = await NewsItem.create({
      title,
      slug: `${slugify(title)}-${Date.now().toString(36)}`,
      category,
      summary,
      body: String(req.body.body || '').trim(),
      publishedDate: req.body.publishedDate ? new Date(req.body.publishedDate) : new Date(),
      sourceLabel: String(req.body.sourceLabel || 'Corporate Communications').trim(),
      pdfUrl,
      cloudinaryPublicId,
      isFeatured: req.body.isFeatured === 'on',
      uploadedBy: req.user._id,
    });

    await recordAudit({
      actor: req.user,
      req,
      action: 'NEWS_CREATED',
      entityType: 'NewsItem',
      entityId: item._id,
      summary: `Published news item: "${item.title}" (${item.category}).`,
    });
    addFlash(req, 'success', 'News item published.');
    return res.redirect('/admin/content');
  } catch (err) {
    return next(err);
  }
}

async function archiveNews(req, res, next) {
  try {
    const item = await NewsItem.findByIdAndUpdate(
      req.params.id,
      { $set: { isArchived: true } },
      { new: true }
    );
    if (item) {
      await recordAudit({
        actor: req.user,
        req,
        action: 'NEWS_ARCHIVED',
        entityType: 'NewsItem',
        entityId: item._id,
        summary: `Archived news item: "${item.title}".`,
      });
      addFlash(req, 'info', 'News item archived.');
    }
    return res.redirect('/admin/content');
  } catch (err) {
    return next(err);
  }
}

async function updateMetric(req, res, next) {
  try {
    const metric = await Metric.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          value: String(req.body.value || '').trim(),
          changeText: String(req.body.changeText || '').trim(),
          asOnDate: String(req.body.asOnDate || '').trim(),
          trend: ['positive', 'negative', 'neutral'].includes(req.body.trend) ? req.body.trend : 'neutral',
          isPlaceholder: req.body.isPlaceholder === 'on',
        },
      },
      { new: true }
    );
    if (metric) {
      await recordAudit({
        actor: req.user,
        req,
        action: 'METRIC_UPDATED',
        entityType: 'Metric',
        entityId: metric._id,
        summary: `Updated metric "${metric.label}" -> ${metric.value} (${metric.asOnDate}).`,
      });
      addFlash(req, 'success', `Updated metric "${metric.label}".`);
    }
    return res.redirect('/admin/content#metrics');
  } catch (err) {
    return next(err);
  }
}

async function updateInquiryStatus(req, res, next) {
  try {
    const status = ['New', 'In Review', 'Resolved'].includes(req.body.status) ? req.body.status : 'In Review';
    const inquiry = await ContactInquiry.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true }
    );
    if (inquiry) {
      await recordAudit({
        actor: req.user,
        req,
        action: 'INQUIRY_STATUS_UPDATED',
        entityType: 'ContactInquiry',
        entityId: inquiry._id,
        summary: `Marked inquiry ${inquiry.referenceId} as ${status}.`,
      });
      addFlash(req, 'success', `Inquiry ${inquiry.referenceId} updated to ${status}.`);
    }
    return res.redirect('/admin/content#inquiries');
  } catch (err) {
    return next(err);
  }
}

async function updateInvestorEnquiryStatus(req, res, next) {
  try {
    const status = INVESTOR_ENQUIRY_STATUSES.includes(req.body.status) ? req.body.status : 'Reviewed';
    const internalNotes = String(req.body.internalNotes || '').trim().slice(0, 1000);
    const update = { status };
    if (req.body.internalNotes !== undefined) update.internalNotes = internalNotes;

    const enquiry = await InvestorEnquiry.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true }
    );
    if (enquiry) {
      await recordAudit({
        actor: req.user,
        req,
        action: 'INVESTOR_ENQUIRY_UPDATED',
        entityType: 'InvestorEnquiry',
        entityId: enquiry._id,
        summary: `Updated investor enquiry ${enquiry.referenceId} (${enquiry.organization}) -> ${status}.`,
      });
      addFlash(req, 'success', `Investor enquiry ${enquiry.referenceId} updated to ${status}.`);
    }
    return res.redirect('/admin/content#investor-enquiries');
  } catch (err) {
    return next(err);
  }
}

async function updateJobApplicationStatus(req, res, next) {
  try {
    const status = ['New', 'Shortlisted', 'Interviewing', 'Closed'].includes(req.body.status)
      ? req.body.status
      : 'New';
    const app = await JobApplication.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true }
    );
    if (app) {
      await recordAudit({
        actor: req.user,
        req,
        action: 'JOB_APPLICATION_UPDATED',
        entityType: 'JobApplication',
        entityId: app._id,
        summary: `Updated job application ${app.referenceId} (${app.jobTitle}) -> ${status}.`,
      });
      addFlash(req, 'success', `Application ${app.referenceId} updated to ${status}.`);
    }
    return res.redirect('/admin/content#applications');
  } catch (err) {
    return next(err);
  }
}

async function renderSiteConfig(req, res, next) {
  try {
    const config = await SiteConfig.findOne({ key: 'default' }).lean();
    res.render('admin/site-config', {
      pageTitle: 'Site & Statutory Configuration',
      adminSection: 'config',
      robotsContent: 'noindex, nofollow',
      config,
    });
  } catch (err) {
    next(err);
  }
}

async function saveSiteConfig(req, res, next) {
  try {
    const updates = {
      listingStatus: String(req.body.listingStatus || '').trim(),
      cin: String(req.body.cin || '').trim(),
      gstin: String(req.body.gstin || '').trim(),
      isin: String(req.body.isin || '').trim(),
      supportEmail: String(req.body.supportEmail || '').trim(),
      supportPhone: String(req.body.supportPhone || '').trim(),
      nseSymbol: String(req.body.nseSymbol || '').trim(),
      bseCode: String(req.body.bseCode || '').trim(),
      registeredOffice: String(req.body.registeredOffice || '').trim(),
      latestResultsLabel: String(req.body.latestResultsLabel || '').trim(),
      nextAgmDateLabel: String(req.body.nextAgmDateLabel || '').trim(),
      nextAgmIsoDate: String(req.body.nextAgmIsoDate || '').trim(),
      nextAgmVenue: String(req.body.nextAgmVenue || '').trim(),
      'stockSnapshot.priceLabel': String(req.body.priceLabel || '').trim(),
      'stockSnapshot.exchangeNote': String(req.body.exchangeNote || '').trim(),
      'stockSnapshot.asOnLabel': String(req.body.asOnLabel || '').trim(),
      'irContact.name': String(req.body.irName || '').trim(),
      'irContact.email': String(req.body.irEmail || '').trim(),
      'irContact.phone': String(req.body.irPhone || '').trim(),
      'complianceOfficer.name': String(req.body.csName || '').trim(),
      'complianceOfficer.email': String(req.body.csEmail || '').trim(),
      'complianceOfficer.phone': String(req.body.csPhone || '').trim(),
      'rtaDetails.name': String(req.body.rtaName || '').trim(),
      'rtaDetails.address': String(req.body.rtaAddress || '').trim(),
      'rtaDetails.email': String(req.body.rtaEmail || '').trim(),
      'rtaDetails.phone': String(req.body.rtaPhone || '').trim(),
      financialsLastUpdated: new Date(),
      governanceLastUpdated: new Date(),
    };

    await SiteConfig.findOneAndUpdate({ key: 'default' }, { $set: updates }, { upsert: true });
    invalidateSiteConfigCache();
    await recordAudit({
      actor: req.user,
      req,
      action: 'SITE_CONFIG_UPDATED',
      entityType: 'SiteConfig',
      entityId: 'default',
      summary: 'Updated statutory disclosures, AGM date, or contact configuration.',
    });
    addFlash(req, 'success', 'Site configuration saved and "Last updated" timestamps refreshed.');
    return res.redirect('/admin/site-config');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  renderContentManager,
  createNews,
  archiveNews,
  updateMetric,
  updateInquiryStatus,
  updateInvestorEnquiryStatus,
  updateJobApplicationStatus,
  renderSiteConfig,
  saveSiteConfig,
};
