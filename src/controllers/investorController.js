'use strict';

const { Document, Member, Shareholding, Faq } = require('../models');
const {
  DOCUMENT_CATEGORIES,
  INVESTOR_ENQUIRY_CATEGORIES,
  INVESTOR_INTEREST_AREAS,
  INVESTMENT_RANGES,
} = require('../config/constants');
const { buildAgmEventJsonLd, buildBreadcrumbJsonLd, buildFaqPageJsonLd } = require('../services/seoService');

async function renderOverview(req, res, next) {
  try {
    const schemas = [
      buildBreadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Investor Relations', href: '/investors' },
      ]),
      buildAgmEventJsonLd(res.locals.siteConfig),
    ].filter(Boolean);

    res.render('pages/investors/overview', {
      pageTitle: 'Investor Relations & Corporate Overview',
      metaDescription:
        'Investment overview, healthcare market opportunity, business model, expansion roadmap, governance disclosures, and confidential investor enquiry portal for Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/investors`,
      jsonLd: schemas,
      enquiryFormData: {},
      enquiryFieldErrors: {},
      investorCategories: INVESTOR_ENQUIRY_CATEGORIES,
      investorInterests: INVESTOR_INTEREST_AREAS,
      investmentRanges: INVESTMENT_RANGES,
    });
  } catch (err) {
    next(err);
  }
}

async function renderFinancials(req, res, next) {
  try {
    const selectedFy = String(req.query.fy || '').trim();
    const baseFilter = { isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } };
    if (selectedFy) baseFilter.financialYear = selectedFy;

    const [resultsDocs, annualReports, presentations, years] = await Promise.all([
      Document.find({ ...baseFilter, category: 'financial_result' }).sort({ publishedDate: -1 }).lean(),
      Document.find({ ...baseFilter, category: 'annual_report' }).sort({ publishedDate: -1 }).lean(),
      Document.find({ ...baseFilter, category: 'presentation' }).sort({ publishedDate: -1 }).lean(),
      Document.distinct('financialYear', {
        isArchived: false,
        category: { $in: ['financial_result', 'annual_report', 'presentation'] },
        financialYear: { $ne: '' },
      }),
    ]);

    res.render('pages/investors/financials', {
      pageTitle: 'Corporate Documents & Presentations',
      metaDescription:
        'Official financial statements, annual reports, and investor presentations of Life Warriors Limited as released by management.',
      canonicalUrl: `${res.locals.appOrigin}/investors/financials`,
      jsonLd: buildBreadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Investor Relations', href: '/investors' },
        { label: 'Documents & Financials', href: '/investors/financials' },
      ]),
      resultsDocs,
      annualReports,
      presentations,
      years: years.sort().reverse(),
      selectedFy,
    });
  } catch (err) {
    next(err);
  }
}

async function renderStockShareholding(req, res, next) {
  try {
    const [shareholdingRows, shareholdingDocs] = await Promise.all([
      Shareholding.find({ isPlaceholder: { $ne: true } }).sort({ sortOrder: 1 }).lean(),
      Document.find({ category: 'shareholding_pdf', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } })
        .sort({ publishedDate: -1 })
        .lean(),
    ]);
    const periodLabel = shareholdingRows[0]?.periodLabel || '';

    res.render('pages/investors/stock-shareholding', {
      pageTitle: 'Corporate Status & Capital Structure',
      metaDescription:
        'Current corporate registration status, capital structure overview, and authorized shareholding disclosures of Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/investors/stock-shareholding`,
      jsonLd: buildBreadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Investor Relations', href: '/investors' },
        { label: 'Corporate Status & Equity', href: '/investors/stock-shareholding' },
      ]),
      shareholdingRows,
      shareholdingDocs,
      periodLabel,
    });
  } catch (err) {
    next(err);
  }
}

async function renderGovernance(req, res, next) {
  try {
    const [boardMembers, shareholders, policies, governanceReports] = await Promise.all([
      Member.find({ isActive: true, $or: [{ category: 'board' }, { 'committees.0': { $exists: true } }] })
        .sort({ sortOrder: 1 })
        .lean(),
      Member.find({ isActive: true, category: 'shareholder' })
        .sort({ sortOrder: 1 })
        .lean(),
      Document.find({ category: 'policy', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } })
        .sort({ publishedDate: -1 })
        .lean(),
      Document.find({ category: 'governance_report', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } })
        .sort({ publishedDate: -1 })
        .lean(),
    ]);

    res.render('pages/investors/governance', {
      pageTitle: 'Corporate Governance & Policies',
      metaDescription:
        'Board of Directors, shareholders, corporate policies, compliance framework, and governance documentation of Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/investors/governance`,
      jsonLd: buildBreadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Investor Relations', href: '/investors' },
        { label: 'Governance & Policies', href: '/investors/governance' },
      ]),
      boardMembers,
      shareholders,
      policies,
      governanceReports,
    });
  } catch (err) {
    next(err);
  }
}

async function renderNotices(req, res, next) {
  try {
    const [notices, votingResults, disclosures] = await Promise.all([
      Document.find({ category: 'agm_egm_notice', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } })
        .sort({ publishedDate: -1 })
        .lean(),
      Document.find({ category: 'voting_result', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } })
        .sort({ publishedDate: -1 })
        .lean(),
      Document.find({ category: 'material_disclosure', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } })
        .sort({ publishedDate: -1 })
        .lean(),
    ]);

    const schemas = [
      buildBreadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Investor Relations', href: '/investors' },
        { label: 'Notices & Disclosures', href: '/investors/notices' },
      ]),
      buildAgmEventJsonLd(res.locals.siteConfig),
    ].filter(Boolean);

    res.render('pages/investors/notices', {
      pageTitle: 'Corporate Notices & Disclosures',
      metaDescription:
        'Shareholder meeting notices, resolutions, and formal disclosures published by Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/investors/notices`,
      jsonLd: schemas,
      notices,
      votingResults,
      disclosures,
    });
  } catch (err) {
    next(err);
  }
}

async function renderFaqsGrievance(req, res, next) {
  try {
    const faqs = await Faq.find({ isActive: true }).sort({ sortOrder: 1 }).lean();
    const schemas = [
      buildBreadcrumbJsonLd([
        { label: 'Home', href: '/' },
        { label: 'Investor Relations', href: '/investors' },
        { label: 'FAQs & Grievance', href: '/investors/faqs-grievance' },
      ]),
      buildFaqPageJsonLd(faqs),
    ].filter(Boolean);

    res.render('pages/investors/faqs-grievance', {
      pageTitle: 'Investor FAQs & Grievance Redressal',
      metaDescription:
        'Frequently asked questions, Investor Relations desk, grievance escalation contacts, and regulatory reference links for Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/investors/faqs-grievance`,
      jsonLd: schemas,
      faqs,
    });
  } catch (err) {
    next(err);
  }
}

async function renderArchive(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page || '1', 10));
    const limit = 25;
    const selectedCategory = DOCUMENT_CATEGORIES.some((c) => c.value === req.query.category)
      ? req.query.category
      : '';
    const filter = { isArchived: true };
    if (selectedCategory) filter.category = selectedCategory;

    const [archivedDocs, total] = await Promise.all([
      Document.find(filter)
        .sort({ archivedAt: -1, publishedDate: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Document.countDocuments(filter),
    ]);

    res.render('pages/investors/archive', {
      pageTitle: 'Document Archive',
      metaDescription:
        'Permanent archive of superseded and historical corporate documents retained by Life Warriors Limited for transparency and auditability.',
      canonicalUrl: `${res.locals.appOrigin}/investors/archive`,
      robotsContent: 'noindex, follow',
      archivedDocs,
      categories: DOCUMENT_CATEGORIES,
      selectedCategory,
      pagination: {
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        baseUrl: selectedCategory
          ? `/investors/archive?category=${encodeURIComponent(selectedCategory)}`
          : '/investors/archive',
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  renderOverview,
  renderFinancials,
  renderStockShareholding,
  renderGovernance,
  renderNotices,
  renderFaqsGrievance,
  renderArchive,
};
