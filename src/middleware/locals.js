'use strict';

const env = require('../config/env');
const { BRAND } = require('../config/constants');
const { SiteConfig } = require('../models');
const { formatDate, formatDateTime } = require('../utils/dateTime');
const { consumeFlash } = require('../utils/flash');
const { issueFormToken } = require('./antiSpam');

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
    listingStatus: 'Public Limited Company (MCA Registration In Process)',
    cin: '',
    gstin: '',
    isin: '',
    nseSymbol: 'Unlisted',
    bseCode: 'Unlisted',
    registeredOffice: BRAND.headquarters,
    supportEmail: BRAND.support.primaryEmail,
    supportPhone: BRAND.support.partnerHelpline,
    stockSnapshot: {
      priceLabel: 'In Process',
      currency: 'INR',
      changeLabel: 'MCA Registration In Process',
      exchangeNote: 'Delayed market feed activates upon NSE/BSE listing.',
      asOnLabel: 'As on December 2026',
    },
    latestResultsLabel: 'Financial statements published upon audit sign-off',
    nextAgmDateLabel: 'Announced via formal AGM notice',
    nextAgmIsoDate: '',
    nextAgmVenue: 'Samastipur, Bihar / Video Conferencing',
    irContact: {
      name: 'Investor Relations Desk',
      designation: 'Investor Relations',
      email: BRAND.support.primaryEmail,
      phone: BRAND.support.partnerHelpline,
    },
    complianceOfficer: {
      name: 'Grievance & Compliance Desk',
      designation: 'Compliance & Grievance Officer',
      email: BRAND.support.primaryEmail,
      phone: BRAND.support.partnerHelpline,
    },
    rtaDetails: {
      name: 'To be notified upon listing appointment',
      address: BRAND.headquarters,
      email: BRAND.support.primaryEmail,
      phone: BRAND.support.partnerHelpline,
    },
    regulatoryLinks: {
      scoresUrl: 'https://scores.sebi.gov.in/',
      odrUrl: 'https://smartodr.in/',
      iepfUrl: 'https://www.iepf.gov.in/',
      mcaUrl: 'https://www.mca.gov.in/',
    },
    chairmanMessage: {
      heading: 'From Local Trust to Scalable Healthcare Infrastructure',
      authorName: 'Founder & Director',
      authorTitle: 'Founder & Director',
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
    res.locals.metaVerificationToken = env.META_DOMAIN_VERIFICATION_TOKEN || '';
    res.locals.metaAppId = env.META_APP_ID || '';
    res.locals.googleSiteVerification = env.GOOGLE_SITE_VERIFICATION || '';
    res.locals.bingSiteVerification = env.BING_SITE_VERIFICATION || '';
    res.locals.turnstileSiteKey = env.turnstileConfigured ? env.TURNSTILE_SITE_KEY : '';
    res.locals.formToken = issueFormToken();
    res.locals.socialLinks = {
      facebook: env.FACEBOOK_URL || '',
      instagram: env.INSTAGRAM_URL || '',
      linkedin: env.LINKEDIN_URL || '',
    };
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
