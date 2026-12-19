'use strict';

const { Document, Member, Shareholding, Faq } = require('../models');
const { DOCUMENT_CATEGORIES } = require('../config/constants');
const { buildAgmEventJsonLd } = require('../services/seoService');

async function renderOverview(req, res, next) {
  try {
    res.render('pages/investors/overview', {
      pageTitle: 'Investor Relations (SEBI Reg 46)',
      metaDescription: 'Investor Relations disclosure index for Life Warriors Limited structured under SEBI (LODR) Regulation 46.',
      canonicalUrl: `${res.locals.appOrigin}/investors`,
      jsonLd: buildAgmEventJsonLd(res.locals.siteConfig),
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
      pageTitle: 'Financial Results & Annual Reports',
      metaDescription: 'Financial results, annual reports, and investor presentations for Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/investors/financials`,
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
      Document.find({ category: 'shareholding_pdf', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } }).sort({ publishedDate: -1 }).lean(),
    ]);
    const periodLabel = shareholdingRows[0]?.periodLabel || '';

    res.render('pages/investors/stock-shareholding', {
      pageTitle: 'Stock Information & Shareholding Pattern',
      metaDescription: 'Security identifiers, listing status, and shareholding pattern disclosures of Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/investors/stock-shareholding`,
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
      Document.find({ category: 'policy', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } }).sort({ publishedDate: -1 }).lean(),
      Document.find({ category: 'governance_report', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } }).sort({ publishedDate: -1 }).lean(),
    ]);

    res.render('pages/investors/governance', {
      pageTitle: 'Corporate Governance & Policies',
      metaDescription: 'Board committees, corporate policies, codes of conduct, and governance reports of Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/investors/governance`,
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
      Document.find({ category: 'agm_egm_notice', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } }).sort({ publishedDate: -1 }).lean(),
      Document.find({ category: 'voting_result', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } }).sort({ publishedDate: -1 }).lean(),
      Document.find({ category: 'material_disclosure', isArchived: false, isPlaceholder: { $ne: true }, fileUrl: { $ne: '' } }).sort({ publishedDate: -1 }).lean(),
    ]);

    res.render('pages/investors/notices', {
      pageTitle: 'AGM / EGM Notices & Filings',
      metaDescription: 'Shareholder meeting notices, voting results, and material disclosures for Life Warriors Limited.',
      canonicalUrl: `${res.locals.appOrigin}/investors/notices`,
      jsonLd: buildAgmEventJsonLd(res.locals.siteConfig),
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
    res.render('pages/investors/faqs-grievance', {
      pageTitle: 'Investor FAQs & Grievance Redressal',
      metaDescription: 'Frequently asked questions, Compliance Officer, RTA details, SCORES 2.0, and SMART ODR links.',
      canonicalUrl: `${res.locals.appOrigin}/investors/faqs-grievance`,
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
      pageTitle: 'Historical Regulatory Archive',
      metaDescription: 'Permanent archive of superseded and historical filings retained under SEBI LODR Reg 46(3).',
      canonicalUrl: `${res.locals.appOrigin}/investors/archive`,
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
