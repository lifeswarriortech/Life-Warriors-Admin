'use strict';

const env = require('../config/env');
const { BRAND } = require('../config/constants');
const { SiteConfig } = require('../models');
const { formatDate, formatDateTime } = require('../utils/dateTime');
const { consumeFlash } = require('../utils/flash');

let cachedConfig = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60 * 1000;

async function getSiteConfigCached() {
  if (cachedConfig && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedConfig;
  }
  const found = await SiteConfig.findOne({ key: 'default' }).lean();
  if (found) {
    cachedConfig = found;
    cachedAt = Date.now();
    return found;
  }
  // Safe structural fallback before seed is run.
  return {
    legalName: BRAND.legalName,
    listingStatus: BRAND.listingStatus,
    cin: BRAND.cin,
    isin: BRAND.isin,
    nseSymbol: BRAND.nseCode,
    bseCode: BRAND.bseCode,
    registeredOffice: BRAND.headquarters,
    stockSnapshot: {
      priceLabel: '[Pre-IPO]',
      currency: 'INR',
      changeLabel: 'Pending Listing',
      exchangeNote: 'Delayed market feed activates upon NSE/BSE listing.',
      asOnLabel: 'As on December 2026',
    },
    latestResultsLabel: '[Pending Upload]',
    nextAgmDateLabel: '[AGM Date TBD]',
    nextAgmIsoDate: '',
    nextAgmVenue: 'Patna, Bihar / Video Conferencing',
    irContact: {
      name: '[IR Head Name]',
      designation: 'Head — Investor Relations',
      email: 'contact@lifeswarrior.com',
      phone: BRAND.support.partnerHelpline,
    },
    complianceOfficer: {
      name: '[Company Secretary Name]',
      designation: 'Company Secretary & Compliance Officer',
      email: 'support@lifeswarrior.com',
      phone: BRAND.support.partnerHelpline,
    },
    rtaDetails: {
      name: '[RTA Name]',
      address: '[RTA Address]',
      email: '[rta@example.com]',
      phone: '[RTA Helpline]',
    },
    regulatoryLinks: {
      scoresUrl: 'https://scores.sebi.gov.in/',
      odrUrl: 'https://smartodr.in/',
      iepfUrl: 'https://www.iepf.gov.in/',
      mcaUrl: 'https://www.mca.gov.in/',
    },
    chairmanMessage: {
      heading: 'From Local Trust to Scalable Healthcare Infrastructure',
      authorName: '[Chairman & Managing Director Name]',
      authorTitle: 'Chairman & Managing Director',
      quote: 'Transparent pricing, verified providers, and real-time care visibility across India.',
      asOnDate: 'December 2026',
    },
    financialsLastUpdated: new Date(),
    governanceLastUpdated: new Date(),
    shareholdingLastUpdated: new Date(),
    esgLastUpdated: new Date(),
  };
}

function invalidateSiteConfigCache() {
  cachedConfig = null;
  cachedAt = 0;
}

async function attachLocals(req, res, next) {
  try {
    res.locals.brand = BRAND;
    res.locals.appOrigin = env.appOrigin;
    res.locals.currentPath = req.path || '/';
    res.locals.siteConfig = await getSiteConfigCached();
    res.locals.flash = consumeFlash(req);
    res.locals.formatDate = formatDate;
    res.locals.formatDateTime = formatDateTime;
    res.locals.analytics = env.ANALYTICS_SCRIPT_URL
      ? {
          provider: env.ANALYTICS_PROVIDER,
          domain: env.ANALYTICS_DOMAIN,
          scriptUrl: env.ANALYTICS_SCRIPT_URL,
        }
      : null;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  attachLocals,
  getSiteConfigCached,
  invalidateSiteConfigCache,
};
