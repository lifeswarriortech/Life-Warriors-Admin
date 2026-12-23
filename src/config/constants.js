'use strict';

const BRAND = Object.freeze({
  legalName: 'Life Warriors Limited',
  displayName: 'Life Warriors',
  alternateName: "Life's Warrior",
  tagline: 'Care Today • Brighter Tomorrows',
  heroHeadline: 'Building healthcare infrastructure for the next generation of India.',
  industry: 'Integrated Digital Healthcare & Diagnostics',
  domain: 'lifewarriorslimited.com',
  websiteUrl: 'https://lifewarriorslimited.com',
  headquarters: 'Ward No. 39, Near Anand Public School, Nakku Sthan, Mohanpur, Samastipur - 848101, Bihar, India',
  postalAddress: Object.freeze({
    streetAddress: 'Ward No. 39, Near Anand Public School, Nakku Sthan, Mohanpur',
    addressLocality: 'Samastipur',
    addressRegion: 'Bihar',
    postalCode: '848101',
    addressCountry: 'IN',
  }),
  initialHubs: ['Patna', 'Samastipur'],
  listingStatus: 'Public Limited Company (MCA Registration In Process)',
  cin: '',
  gstin: '',
  isin: '',
  nseCode: 'Unlisted',
  bseCode: 'Unlisted',
  support: {
    primaryEmail: 'lifewarriorsoffical@gmail.com',
    patientEmails: ['lifewarriorsoffical@gmail.com', 'support@lifewarriorslimited.com'],
    partnerEmails: ['lifewarriorsoffical@gmail.com', 'support@lifewarriorslimited.com'],
    partnerHelpline: '+91 93419 14503',
    partnerHelplineTel: '+919341914503',
    supportHours: 'Monday–Saturday, 9:00 AM – 7:00 PM IST',
  },
});

const ROLES = Object.freeze({
  FOUNDER: 'founder',
  CEO: 'ceo',
  MANAGER: 'manager',
});

const ROLE_LABELS = Object.freeze({
  [ROLES.FOUNDER]: 'Founder',
  [ROLES.CEO]: 'CEO',
  [ROLES.MANAGER]: 'Manager',
});

const MEMBER_CATEGORIES = Object.freeze([
  'board',
  'shareholder',
  'executive',
  'ir_team',
  'compliance',
]);

const MEMBER_CATEGORY_LABELS = Object.freeze({
  board: 'Director',
  shareholder: 'Shareholder',
  executive: 'Executive',
  ir_team: 'IR Team',
  compliance: 'Compliance',
});

const APPROVAL_POLICIES = Object.freeze(['manual', 'auto']);

const APPOINTMENT_PURPOSES = Object.freeze([
  { value: 'investor_shareholder', label: 'Investor / Shareholder Discussion' },
  { value: 'analyst_institutional', label: 'Analyst / Institutional Investor Briefing' },
  { value: 'partnership', label: 'Hospital / Lab / Strategic Partnership' },
  { value: 'media', label: 'Media & Press Inquiry' },
  { value: 'site_visit', label: 'Facility / Operations Site Visit' },
  { value: 'other', label: 'Other Corporate Inquiry' },
]);

const APPOINTMENT_STATUSES = Object.freeze([
  'Requested',
  'Approved',
  'Rescheduled',
  'Declined',
  'Completed',
]);

const MEETING_MODES = Object.freeze([
  { value: 'in_person', label: 'In Person' },
  { value: 'video', label: 'Video Conference' },
  { value: 'phone', label: 'Phone Call' },
]);

const INVESTOR_TYPES = Object.freeze([
  'Individual Shareholder',
  'Domestic Institutional Investor (DII)',
  'Foreign Portfolio Investor (FPI)',
  'Sell-Side Research Analyst',
  'Private Equity / Venture Capital',
  'Investment Banker / Advisor',
  'Healthcare Partner / Provider',
  'Media / Journalist',
  'Regulator / Other',
]);

const BOOKING_RULES = Object.freeze({
  slotBucketMinutes: 15,
  defaultDurationMinutes: 30,
  bufferMinutes: 15,
  minLeadHours: 24,
  maxAdvanceDays: 60,
  maxMessageLength: 500,
  defaultTimezone: 'Asia/Kolkata',
  supportedTimezones: [
    { value: 'Asia/Kolkata', label: 'IST (UTC+05:30) — India' },
    { value: 'UTC', label: 'UTC (UTC+00:00)' },
    { value: 'Asia/Singapore', label: 'SGT (UTC+08:00) — Singapore' },
    { value: 'Asia/Dubai', label: 'GST (UTC+04:00) — Dubai' },
    { value: 'Europe/London', label: 'GMT/BST — London' },
    { value: 'America/New_York', label: 'ET — New York' },
  ],
});

const DOCUMENT_CATEGORIES = Object.freeze([
  { value: 'financial_result', label: 'Financial Results' },
  { value: 'annual_report', label: 'Annual Reports' },
  { value: 'agm_egm_notice', label: 'AGM / EGM Notices' },
  { value: 'voting_result', label: 'Voting Results & Scrutinizer Reports' },
  { value: 'policy', label: 'Corporate Policies & Codes' },
  { value: 'governance_report', label: 'Corporate Governance Reports' },
  { value: 'material_disclosure', label: 'Material Disclosures & Filings' },
  { value: 'presentation', label: 'Investor Presentations' },
  { value: 'brsr', label: 'BRSR / ESG Reports' },
  { value: 'shareholding_pdf', label: 'Shareholding Pattern Filings' },
]);

const NEWS_CATEGORIES = Object.freeze([
  'press_release',
  'news',
  'announcement',
  'presentation',
]);

const ALLOWED_UPLOAD_MIME = Object.freeze({
  pdf: ['application/pdf'],
  image: ['image/jpeg', 'image/png', 'image/webp'],
});

const UPLOAD_LIMITS = Object.freeze({
  pdfMaxBytes: 25 * 1024 * 1024, // 25 MB for annual reports / BRSR
  imageMaxBytes: 5 * 1024 * 1024, // 5 MB for portraits / thumbnails
});

const INVESTOR_ENQUIRY_CATEGORIES = Object.freeze([
  'Individual Investor',
  'Venture Capital',
  'Private Equity',
  'Institutional Investor',
  'Strategic Investor',
  'Corporate Partner',
  'Other',
]);

const INVESTOR_INTEREST_AREAS = Object.freeze([
  'Equity Investment / Seed & Growth Round',
  'Strategic Corporate Investment',
  'Healthcare Ecosystem Partnership',
  'Hospital / Diagnostic Network Expansion',
  'Technology & AI Initiatives',
  'General Investor Briefing',
]);

const INVESTMENT_RANGES = Object.freeze([
  'Under ₹25 Lakhs',
  '₹25 Lakhs – ₹1 Crore',
  '₹1 Crore – ₹5 Crore',
  '₹5 Crore – ₹25 Crore',
  'Above ₹25 Crore',
  'Prefer to discuss privately',
]);

const INVESTOR_ENQUIRY_STATUSES = Object.freeze([
  'New',
  'Reviewed',
  'In Discussion',
  'Scheduled',
  'Closed',
]);

const UPSI_DISCLAIMER_TEXT =
  'Discussions are strictly limited to publicly available corporate information and authorized management briefings. Confidential or unpublished price-sensitive information is not disclosed via open website inquiries.';

module.exports = {
  BRAND,
  ROLES,
  ROLE_LABELS,
  MEMBER_CATEGORIES,
  MEMBER_CATEGORY_LABELS,
  APPROVAL_POLICIES,
  APPOINTMENT_PURPOSES,
  APPOINTMENT_STATUSES,
  MEETING_MODES,
  INVESTOR_TYPES,
  INVESTOR_ENQUIRY_CATEGORIES,
  INVESTOR_INTEREST_AREAS,
  INVESTMENT_RANGES,
  INVESTOR_ENQUIRY_STATUSES,
  BOOKING_RULES,
  DOCUMENT_CATEGORIES,
  NEWS_CATEGORIES,
  ALLOWED_UPLOAD_MIME,
  UPLOAD_LIMITS,
  UPSI_DISCLAIMER_TEXT,
};
