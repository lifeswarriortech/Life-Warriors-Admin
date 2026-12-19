'use strict';

const mongoose = require('mongoose');

/**
 * Singleton site configuration for investor snapshots, statutory identifiers,
 * and "Last updated" disclosures across financial pages.
 */
const siteConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
      immutable: true,
    },
    legalName: { type: String, default: 'Life Warriors Limited' },
    listingStatus: { type: String, default: 'Not Yet Listed (Pre-IPO / Investor-Ready)' },
    cin: { type: String, default: '[CIN Placeholder — e.g. U85100BR202XPLCXXXXXX]' },
    isin: { type: String, default: '[ISIN Placeholder — Pending Demat / Listing]' },
    nseSymbol: { type: String, default: 'Unlisted' },
    bseCode: { type: String, default: 'Unlisted' },
    registeredOffice: {
      type: String,
      default: '[Registered Office Address], Patna, Bihar — [PIN Code], India',
    },
    corporateOffice: {
      type: String,
      default: '[Corporate Office Address], Patna, Bihar, India',
    },
    stockSnapshot: {
      priceLabel: { type: String, default: '[Pre-IPO]' },
      currency: { type: String, default: 'INR' },
      changeLabel: { type: String, default: 'Pending Exchange Listing' },
      trend: { type: String, enum: ['positive', 'negative', 'neutral'], default: 'neutral' },
      exchangeNote: { type: String, default: 'Delayed quote feed activates upon NSE/BSE listing' },
      asOnLabel: { type: String, default: 'As on [Date]' },
    },
    latestResultsLabel: { type: String, default: '[FY 2025-26 / Latest Unaudited Statement]' },
    nextAgmDateLabel: { type: String, default: '[AGM Date TBD — Notice to be issued]' },
    nextAgmIsoDate: { type: String, default: '' },
    nextAgmVenue: { type: String, default: 'Patna, Bihar / Video Conferencing (OAVM)' },
    irContact: {
      name: { type: String, default: '[Investor Relations Head Name]' },
      designation: { type: String, default: 'Head — Investor Relations' },
      email: { type: String, default: 'contact@lifeswarrior.com' },
      phone: { type: String, default: '+91 98350 12345' },
    },
    complianceOfficer: {
      name: { type: String, default: '[Company Secretary Name]' },
      designation: { type: String, default: 'Company Secretary & Compliance Officer' },
      email: { type: String, default: 'support@lifeswarrior.com' },
      phone: { type: String, default: '+91 98350 12345' },
    },
    rtaDetails: {
      name: { type: String, default: '[Registrar & Share Transfer Agent Name]' },
      address: { type: String, default: '[RTA Address, City, PIN]' },
      email: { type: String, default: '[rta@example.com]' },
      phone: { type: String, default: '[RTA Helpline]' },
      website: { type: String, default: '' },
    },
    regulatoryLinks: {
      scoresUrl: { type: String, default: 'https://scores.sebi.gov.in/' },
      odrUrl: { type: String, default: 'https://smartodr.in/' },
      iepfUrl: { type: String, default: 'https://www.iepf.gov.in/' },
      mcaUrl: { type: String, default: 'https://www.mca.gov.in/' },
    },
    chairmanMessage: {
      heading: { type: String, default: 'From Local Trust to Scalable Healthcare Infrastructure' },
      authorName: { type: String, default: '[Chairman & Managing Director Name]' },
      authorTitle: { type: String, default: 'Chairman & Managing Director' },
      quote: {
        type: String,
        default:
          'Every family deserves transparent pricing, verified medical providers, and real-time visibility into their care. Starting from Patna and Samastipur, we are building the digital backbone that unites patients, doctors, hospitals, diagnostic labs, and home caregivers on one accountable platform.',
      },
      asOnDate: { type: String, default: 'December 2026' },
    },
    financialsLastUpdated: { type: Date, default: Date.now },
    governanceLastUpdated: { type: Date, default: Date.now },
    shareholdingLastUpdated: { type: Date, default: Date.now },
    esgLastUpdated: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('SiteConfig', siteConfigSchema);
