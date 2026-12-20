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
    listingStatus: { type: String, default: 'Public Limited Company (MCA Registration In Process)' },
    cin: { type: String, default: '' },
    gstin: { type: String, default: '' },
    isin: { type: String, default: '' },
    nseSymbol: { type: String, default: 'Unlisted' },
    bseCode: { type: String, default: 'Unlisted' },
    registeredOffice: {
      type: String,
      default: 'Ward No. 39, Near Anand Public School, Nakku Sthan, Mohanpur, Samastipur - 848101, Bihar, India',
    },
    corporateOffice: {
      type: String,
      default: 'Ward No. 39, Near Anand Public School, Nakku Sthan, Mohanpur, Samastipur - 848101, Bihar, India',
    },
    supportEmail: { type: String, default: 'lifewarriorsoffical@gmail.com' },
    supportPhone: { type: String, default: '+91 93419 14503' },
    stockSnapshot: {
      priceLabel: { type: String, default: 'In Process' },
      currency: { type: String, default: 'INR' },
      changeLabel: { type: String, default: 'MCA Registration In Process' },
      trend: { type: String, enum: ['positive', 'negative', 'neutral'], default: 'neutral' },
      exchangeNote: { type: String, default: 'Delayed market feed activates upon NSE/BSE listing.' },
      asOnLabel: { type: String, default: 'As on December 2026' },
    },
    latestResultsLabel: { type: String, default: 'Financial statements available upon publication' },
    nextAgmDateLabel: { type: String, default: 'AGM schedule announced via formal notice' },
    nextAgmIsoDate: { type: String, default: '' },
    nextAgmVenue: { type: String, default: 'Samastipur, Bihar / Video Conferencing (OAVM)' },
    irContact: {
      name: { type: String, default: 'Investor Relations Desk' },
      designation: { type: String, default: 'Investor Relations' },
      email: { type: String, default: 'lifewarriorsoffical@gmail.com' },
      phone: { type: String, default: '+91 93419 14503' },
    },
    complianceOfficer: {
      name: { type: String, default: 'Grievance & Compliance Desk' },
      designation: { type: String, default: 'Compliance & Grievance Officer' },
      email: { type: String, default: 'lifewarriorsoffical@gmail.com' },
      phone: { type: String, default: '+91 93419 14503' },
    },
    rtaDetails: {
      name: { type: String, default: 'To be notified upon listing appointment' },
      address: { type: String, default: 'Ward No. 39, Near Anand Public School, Nakku Sthan, Mohanpur, Samastipur - 848101, Bihar, India' },
      email: { type: String, default: 'lifewarriorsoffical@gmail.com' },
      phone: { type: String, default: '+91 93419 14503' },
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
