'use strict';

const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const { ROLES } = require('../config/constants');
const {
  User,
  Member,
  Availability,
  Document,
  NewsItem,
  Metric,
  Shareholding,
  JobOpening,
  Faq,
  SiteConfig,
  AuditLog,
} = require('../models');

async function seedUsers() {
  // Migrate legacy role names safely if present in an existing database.
  const migrations = [
    { from: 'super_admin', to: ROLES.FOUNDER, defaultName: 'Founder' },
    { from: 'ir_manager', to: ROLES.CEO, defaultName: 'CEO' },
    { from: 'company_secretary', to: ROLES.MANAGER, defaultName: 'Manager' },
  ];
  for (const mig of migrations) {
    await User.collection.updateMany(
      { role: mig.from },
      { $set: { role: mig.to, name: mig.defaultName } }
    );
  }

  const users = [
    {
      name: 'Founder',
      email: env.SEED_FOUNDER_EMAIL || env.SEED_SUPER_ADMIN_EMAIL,
      password: env.SEED_FOUNDER_PASSWORD || env.SEED_SUPER_ADMIN_PASSWORD,
      role: ROLES.FOUNDER,
    },
    {
      name: 'CEO',
      email: env.SEED_CEO_EMAIL || env.SEED_IR_MANAGER_EMAIL,
      password: env.SEED_CEO_PASSWORD || env.SEED_IR_MANAGER_PASSWORD,
      role: ROLES.CEO,
    },
    {
      name: 'Manager',
      email: env.SEED_MANAGER_EMAIL || env.SEED_CS_EMAIL,
      password: env.SEED_MANAGER_PASSWORD || env.SEED_CS_PASSWORD,
      role: ROLES.MANAGER,
    },
  ];

  const syncPasswords = process.argv.includes('--sync-passwords');

  for (const spec of users) {
    const email = spec.email.toLowerCase();
    const existing = await User.findOne({ email });
    if (!existing) {
      const passwordHash = await User.hashPassword(spec.password);
      await User.create({
        name: spec.name,
        email,
        passwordHash,
        role: spec.role,
        isActive: true,
      });
      console.log(`[seed] Created admin user: ${email} (${spec.role})`);
    } else if (syncPasswords) {
      existing.passwordHash = await User.hashPassword(spec.password);
      existing.passwordChangedAt = new Date();
      existing.failedLoginAttempts = 0;
      existing.lockedUntil = null;
      existing.isActive = true;
      existing.role = spec.role;
      existing.name = spec.name;
      await existing.save();
      console.log(`[seed] Synced password & unlocked admin user: ${email} (${spec.role})`);
    }
  }
}

async function seedSiteConfig() {
  const existing = await SiteConfig.findOne({ key: 'default' });
  const verifiedAddress =
    'Ward No. 39, Near Anand Public School, Nakku Sthan, Mohanpur, Samastipur - 848101, Bihar, India';
  const verifiedEmail = 'lifewarriorsoffical@gmail.com';
  const verifiedPhone = '+91 93419 14503';

  const defaults = {
    key: 'default',
    legalName: 'Life Warriors Limited',
    listingStatus: 'Public Limited Company (MCA Registration In Process)',
    cin: '',
    gstin: '',
    isin: '',
    nseSymbol: 'Unlisted',
    bseCode: 'Unlisted',
    registeredOffice: verifiedAddress,
    corporateOffice: verifiedAddress,
    supportEmail: verifiedEmail,
    supportPhone: verifiedPhone,
    stockSnapshot: {
      priceLabel: 'In Process',
      currency: 'INR',
      changeLabel: 'MCA Registration In Process',
      trend: 'neutral',
      exchangeNote: 'Delayed market feed activates upon NSE/BSE listing.',
      asOnLabel: 'As on December 2026',
    },
    latestResultsLabel: 'Financial statements published upon audit sign-off',
    nextAgmDateLabel: 'Announced via formal AGM notice',
    nextAgmIsoDate: '',
    nextAgmVenue: 'Samastipur, Bihar / Video Conferencing (OAVM)',
    irContact: {
      name: 'Investor Relations Desk',
      designation: 'Investor Relations',
      email: verifiedEmail,
      phone: verifiedPhone,
    },
    complianceOfficer: {
      name: 'Grievance & Compliance Desk',
      designation: 'Compliance & Grievance Officer',
      email: verifiedEmail,
      phone: verifiedPhone,
    },
    rtaDetails: {
      name: 'To be notified upon listing appointment',
      address: verifiedAddress,
      email: verifiedEmail,
      phone: verifiedPhone,
      website: '',
    },
    chairmanMessage: {
      heading: 'From Local Trust to Scalable Healthcare Infrastructure',
      authorName: 'Mukul Raj',
      authorTitle: 'Founder & Director',
      quote:
        'Every family deserves transparent pricing, verified medical providers, and real-time visibility into their care. Starting from Samastipur and Patna, we are building the digital backbone that unites patients, doctors, hospitals, diagnostic labs, and home caregivers on one accountable platform.',
      asOnDate: 'December 2026',
    },
  };

  if (!existing) {
    await SiteConfig.create(defaults);
  } else {
    // Replace remaining placeholder strings with verified identity while preserving custom CEO edits.
    const isPh = (v) => !v || /\[|placeholder|example\.com|98350 12345|lifeswarrior\./i.test(String(v));
    if (isPh(existing.cin)) existing.cin = '';
    if (isPh(existing.isin)) existing.isin = '';
    if (isPh(existing.registeredOffice)) existing.registeredOffice = verifiedAddress;
    if (isPh(existing.corporateOffice)) existing.corporateOffice = verifiedAddress;
    if (!existing.supportEmail || isPh(existing.supportEmail)) existing.supportEmail = verifiedEmail;
    if (!existing.supportPhone || isPh(existing.supportPhone)) existing.supportPhone = verifiedPhone;
    if (
      isPh(existing.listingStatus) ||
      existing.listingStatus.includes('Pre-IPO') ||
      existing.listingStatus.includes('(Unlisted)') ||
      existing.listingStatus === 'MCA-Registered Public Limited Company'
    ) {
      existing.listingStatus = 'Public Limited Company (MCA Registration In Process)';
    }
    if (isPh(existing.latestResultsLabel)) existing.latestResultsLabel = defaults.latestResultsLabel;
    if (isPh(existing.nextAgmDateLabel)) existing.nextAgmDateLabel = defaults.nextAgmDateLabel;
    if (isPh(existing.nextAgmVenue) || existing.nextAgmVenue.includes('Patna, Bihar')) {
      existing.nextAgmVenue = defaults.nextAgmVenue;
    }
    if (
      existing.stockSnapshot &&
      (isPh(existing.stockSnapshot.priceLabel) ||
        existing.stockSnapshot.priceLabel === 'Unlisted' ||
        existing.stockSnapshot.priceLabel === 'MCA Registered')
    ) {
      existing.stockSnapshot.priceLabel = 'In Process';
      existing.stockSnapshot.changeLabel = 'MCA Registration In Process';
    }
    if (existing.irContact) {
      if (isPh(existing.irContact.name)) existing.irContact.name = defaults.irContact.name;
      if (isPh(existing.irContact.email)) existing.irContact.email = verifiedEmail;
      if (isPh(existing.irContact.phone)) existing.irContact.phone = verifiedPhone;
    }
    if (existing.complianceOfficer) {
      if (isPh(existing.complianceOfficer.name)) existing.complianceOfficer.name = defaults.complianceOfficer.name;
      if (isPh(existing.complianceOfficer.email)) existing.complianceOfficer.email = verifiedEmail;
      if (isPh(existing.complianceOfficer.phone)) existing.complianceOfficer.phone = verifiedPhone;
    }
    if (existing.rtaDetails) {
      if (isPh(existing.rtaDetails.name)) existing.rtaDetails.name = defaults.rtaDetails.name;
      if (isPh(existing.rtaDetails.address)) existing.rtaDetails.address = verifiedAddress;
      if (isPh(existing.rtaDetails.email)) existing.rtaDetails.email = verifiedEmail;
      if (isPh(existing.rtaDetails.phone)) existing.rtaDetails.phone = verifiedPhone;
    }
    if (existing.chairmanMessage && (isPh(existing.chairmanMessage.authorName) || existing.chairmanMessage.authorName === 'Founder & Director')) {
      existing.chairmanMessage.authorName = 'Mukul Raj';
      existing.chairmanMessage.authorTitle = 'Founder & Director';
    }
    await existing.save();
  }
  console.log('[seed] SiteConfig verified with Life Warriors Limited details.');
}

async function seedMembersAndAvailability() {
  // Exact 7 company members: 3 Directors (1st Founder & Director, 2nd & 3rd Director) + 4 Shareholders (1st CEO & CFO, 2nd & 3rd CTO, 4th Shareholder)
  const memberSpecs = [
    {
      name: 'Mukul Raj',
      slug: 'director-1',
      designation: 'Founder & Director',
      department: 'Board of Directors',
      category: 'board',
      committees: ['Stakeholders Relationship Committee', 'Risk Management Committee'],
      din: '',
      shareholdingLabel: '',
      email: 'mukul2002raj@gmail.com',
      shortBio: 'Founder leading company vision, provider-network governance, and expansion from Samastipur and Patna across India.',
      bio: 'Founder & Director of Life Warriors Limited overseeing corporate strategy, verified healthcare partnerships, and long-term growth.',
      isBookable: true,
      approvalPolicy: 'manual',
      defaultDurationMinutes: 30,
      bufferMinutes: 15,
      supportedModes: ['video', 'in_person'],
      sortOrder: 1,
      isActive: true,
      isPlaceholder: false,
    },
    {
      name: 'Raushan Kumar Sah',
      slug: 'director-2',
      designation: 'Director',
      department: 'Board of Directors',
      category: 'board',
      committees: ['Audit Committee', 'Risk Management Committee'],
      din: '',
      shareholdingLabel: '',
      email: 'sahr31760@gmail.com',
      shortBio: 'Director supporting local operations, partner onboarding standards, and regulatory compliance.',
      bio: 'Director of Life Warriors Limited contributing to operational governance, quality checks, and city-hub execution.',
      isBookable: true,
      approvalPolicy: 'manual',
      defaultDurationMinutes: 30,
      bufferMinutes: 15,
      supportedModes: ['video', 'phone', 'in_person'],
      sortOrder: 2,
      isActive: true,
      isPlaceholder: false,
    },
    {
      name: 'Nitesh Kumar',
      slug: 'director-3',
      designation: 'Director',
      department: 'Board of Directors',
      category: 'board',
      committees: ['Nomination & Remuneration Committee', 'CSR & ESG Committee'],
      din: '',
      shareholdingLabel: '',
      email: 'sonustkumar111@gmail.com',
      shortBio: 'Director advising on governance oversight, quality assurance, and strategic direction.',
      bio: 'Director of Life Warriors Limited supporting corporate governance, partner trust initiatives, and expansion planning.',
      isBookable: true,
      approvalPolicy: 'manual',
      defaultDurationMinutes: 30,
      bufferMinutes: 15,
      supportedModes: ['video', 'phone', 'in_person'],
      sortOrder: 3,
      isActive: true,
      isPlaceholder: false,
    },
    {
      name: 'Ravi Azad',
      slug: 'shareholder-1',
      designation: 'CEO & CFO',
      department: 'Executive & Shareholders',
      category: 'shareholder',
      committees: [],
      din: '',
      shareholdingLabel: '',
      email: 'raviazad551@gmail.com',
      shortBio: 'Leads day-to-day execution, financial planning, partner settlements, and investor coordination.',
      bio: 'Chief Executive Officer & Chief Financial Officer of Life Warriors Limited responsible for business operations and financial discipline.',
      isBookable: true,
      approvalPolicy: 'manual',
      defaultDurationMinutes: 30,
      bufferMinutes: 15,
      supportedModes: ['video', 'phone', 'in_person'],
      sortOrder: 10,
      isActive: true,
      isPlaceholder: false,
    },
    {
      name: 'Rahul Kumar',
      slug: 'shareholder-2',
      designation: 'CTO',
      department: 'Technology & Shareholders',
      category: 'shareholder',
      committees: [],
      din: '',
      shareholdingLabel: '',
      email: 'rahulsir095@gmail.com',
      shortBio: 'Leads platform architecture, web/mobile engineering, booking workflows, and system reliability.',
      bio: 'Chief Technology Officer at Life Warriors Limited driving core platform architecture, security, and scalability.',
      isBookable: false,
      approvalPolicy: 'manual',
      sortOrder: 11,
      isActive: true,
      isPlaceholder: false,
    },
    {
      name: 'Rishabh Mishra',
      slug: 'shareholder-3',
      designation: 'CTO',
      department: 'Technology & Shareholders',
      category: 'shareholder',
      committees: [],
      din: '',
      shareholdingLabel: '',
      email: 'rishabmishra1424@gmail.com',
      shortBio: 'Leads product engineering, live tracking systems, diagnostic integrations, and roadmap delivery.',
      bio: 'Chief Technology Officer at Life Warriors Limited driving product systems, real-time tracking, and new healthcare verticals.',
      isBookable: false,
      approvalPolicy: 'manual',
      sortOrder: 12,
      isActive: true,
      isPlaceholder: false,
    },
    {
      name: 'Manjesh Kumar',
      slug: 'shareholder-4',
      designation: 'Shareholder',
      department: 'Shareholders',
      category: 'shareholder',
      committees: [],
      din: '',
      shareholdingLabel: '',
      email: 'manjeshkr51201@gmail.com',
      shortBio: 'Shareholder supporting Life Warriors Limited mission of Care Today • Brighter Tomorrows.',
      bio: 'Shareholder of Life Warriors Limited supporting transparent and accessible healthcare infrastructure across India.',
      isBookable: false,
      approvalPolicy: 'manual',
      sortOrder: 13,
      isActive: true,
      isPlaceholder: false,
    },
  ];

  // Deactivate any previously seeded placeholder members outside these 7 slugs.
  const activeSlugs = memberSpecs.map((m) => m.slug);
  await Member.updateMany(
    { slug: { $nin: activeSlugs }, isPlaceholder: true },
    { $set: { isActive: false, isBookable: false } }
  );

  for (const spec of memberSpecs) {
    let member = await Member.findOne({ slug: spec.slug });
    if (!member) {
      member = await Member.create(spec);
    } else if (member.isPlaceholder) {
      // Refresh placeholder-only records safely without overwriting real admin-edited profiles.
      member = await Member.findByIdAndUpdate(member._id, { $set: spec }, { new: true });
    }

    if (member.isBookable) {
      const existingRules = await Availability.countDocuments({ memberId: member._id });
      if (existingRules === 0) {
        // Default Mon-Fri windows (14:00-17:00 IST)
        const startTime = member.approvalPolicy === 'manual' ? '14:00' : '10:00';
        const endTime = '17:00';
        const rules = [1, 2, 3, 4, 5].map((dayOfWeek) => ({
          memberId: member._id,
          ruleType: 'weekly',
          dayOfWeek,
          isAvailable: true,
          startTime,
          endTime,
          timezone: 'Asia/Kolkata',
          note: 'Standard corporate hours (IST)',
          isActive: true,
        }));
        await Availability.insertMany(rules);
      }
    }
  }
  console.log('[seed] 7 Members (3 Directors + 4 Shareholders) and default weekly availability ensured.');
}

async function seedMetrics() {
  // Operational platform metrics (truthful, zero bracketed financial placeholders for Meta review).
  const metrics = [
    {
      key: 'revenue',
      label: 'Active Services',
      value: '6',
      unit: 'Verticals',
      changeText: 'OPD, Labs & Care',
      trend: 'positive',
      asOnDate: 'Platform Standard',
      section: 'home_strip',
      sortOrder: 1,
      isPlaceholder: false,
    },
    {
      key: 'ebitda_margin',
      label: 'Booking Modes',
      value: '2',
      unit: 'Channels',
      changeText: 'Direct & Bidding',
      trend: 'positive',
      asOnDate: 'Platform Standard',
      section: 'home_strip',
      sortOrder: 2,
      isPlaceholder: false,
    },
    {
      key: 'market_cap',
      label: 'Provider Categories',
      value: '4',
      unit: 'Verified Types',
      changeText: 'OTP + Licence Gate',
      trend: 'positive',
      asOnDate: 'Platform Standard',
      section: 'home_strip',
      sortOrder: 3,
      isPlaceholder: false,
    },
    {
      key: 'years_operation',
      label: 'Active Hubs',
      value: '2 Cities',
      unit: 'Bihar',
      changeText: 'Patna & Samastipur',
      trend: 'positive',
      asOnDate: 'As on Dec 2026',
      section: 'home_strip',
      sortOrder: 4,
      isPlaceholder: false,
    },
    {
      key: 'employees',
      label: 'Live Tracking',
      value: '6-Step',
      unit: 'Pipeline',
      changeText: 'Real-Time Updates',
      trend: 'positive',
      asOnDate: 'Platform Standard',
      section: 'home_strip',
      sortOrder: 5,
      isPlaceholder: false,
    },
    {
      key: 'esg_digital_records',
      label: 'Digital Lab & Rx Reports',
      value: '100%',
      unit: 'Paperless Vault',
      changeText: 'Zero thermal waste',
      trend: 'positive',
      asOnDate: 'Platform Standard',
      section: 'esg',
      sortOrder: 1,
      isPlaceholder: false,
    },
    {
      key: 'esg_verified_providers',
      label: 'Provider Verification',
      value: '100%',
      unit: 'OTP + Licence Check',
      changeText: 'Pre-onboarding gate',
      trend: 'positive',
      asOnDate: 'Platform Standard',
      section: 'esg',
      sortOrder: 2,
      isPlaceholder: false,
    },
    {
      key: 'esg_tracking_steps',
      label: 'Live Care Tracking',
      value: '6-Step',
      unit: 'OPD, Lab & Nursing',
      changeText: 'Real-time visibility',
      trend: 'positive',
      asOnDate: 'Platform Standard',
      section: 'esg',
      sortOrder: 3,
      isPlaceholder: false,
    },
  ];

  for (const m of metrics) {
    const existing = await Metric.findOne({ key: m.key });
    if (!existing) {
      await Metric.create(m);
    } else if (existing.isPlaceholder || /^\[/.test(existing.value || '')) {
      await Metric.findByIdAndUpdate(existing._id, { $set: m });
    }
  }
  console.log('[seed] Metrics ensured (operational strip verified, zero placeholders).');
}

async function seedDocuments() {
  const docs = [
    {
      title: 'Annual Financial Statements — FY 2025–26 [Placeholder PDF Pending Upload]',
      category: 'financial_result',
      subCategory: 'Audited Standalone',
      description: 'Upload signed statutory financial statements via the Admin Panel (Cloudinary).',
      financialYear: 'FY 2025-26',
      quarter: 'FY',
      publishedDate: new Date('2026-05-30T00:00:00Z'),
      isPlaceholder: true,
    },
    {
      title: 'Annual Report — FY 2025–26 [Placeholder PDF Pending Upload]',
      category: 'annual_report',
      subCategory: 'Annual Report',
      description: 'Includes Directors Report, Management Discussion & Analysis, and Audited Accounts.',
      financialYear: 'FY 2025-26',
      quarter: 'FY',
      publishedDate: new Date('2026-08-25T00:00:00Z'),
      isPlaceholder: true,
    },
    {
      title: 'Code of Conduct for Board of Directors & Senior Management',
      category: 'policy',
      subCategory: 'Governance Code',
      description: 'Mandatory code governing ethical standards, conflict disclosures, and compliance.',
      financialYear: 'FY 2026-27',
      quarter: '',
      publishedDate: new Date('2026-04-01T00:00:00Z'),
      isPlaceholder: true,
    },
    {
      title: 'Whistle Blower Policy / Vigil Mechanism',
      category: 'policy',
      subCategory: 'Ethics & Compliance',
      description: 'Framework for protected reporting of concerns by employees, directors, and stakeholders.',
      financialYear: 'FY 2026-27',
      quarter: '',
      publishedDate: new Date('2026-04-01T00:00:00Z'),
      isPlaceholder: true,
    },
    {
      title: 'Policy on Related Party Transactions',
      category: 'policy',
      subCategory: 'SEBI LODR Reg 23',
      description: 'Governs materiality thresholds and Audit Committee approval for related party dealings.',
      financialYear: 'FY 2026-27',
      quarter: '',
      publishedDate: new Date('2026-04-01T00:00:00Z'),
      isPlaceholder: true,
    },
    {
      title: 'Terms & Conditions of Appointment of Independent Directors',
      category: 'policy',
      subCategory: 'SEBI LODR Reg 46(2)(b)',
      description: 'Sets out fiduciary duties, tenure, confidentiality, and evaluation criteria.',
      financialYear: 'FY 2026-27',
      quarter: '',
      publishedDate: new Date('2026-04-01T00:00:00Z'),
      isPlaceholder: true,
    },
    {
      title: 'Policy for Determination of Material Subsidiaries',
      category: 'policy',
      subCategory: 'SEBI LODR Reg 16(1)(c)',
      description: 'Thresholds and governance requirements applicable to subsidiary companies.',
      financialYear: 'FY 2026-27',
      quarter: '',
      publishedDate: new Date('2026-04-01T00:00:00Z'),
      isPlaceholder: true,
    },
    {
      title: 'Code of Practices & Procedures for Fair Disclosure of UPSI',
      category: 'policy',
      subCategory: 'SEBI PIT Regulations',
      description: 'Prohibits selective sharing of unpublished price-sensitive information.',
      financialYear: 'FY 2026-27',
      quarter: '',
      publishedDate: new Date('2026-04-01T00:00:00Z'),
      isPlaceholder: true,
    },
    {
      title: 'Business Responsibility & Sustainability Report (BRSR) — [Placeholder]',
      category: 'brsr',
      subCategory: 'ESG Disclosure',
      description: 'Voluntary / pre-listing ESG disclosure framework aligned with NGRBC principles.',
      financialYear: 'FY 2025-26',
      quarter: 'FY',
      publishedDate: new Date('2026-08-25T00:00:00Z'),
      isPlaceholder: true,
    },
    {
      title: 'Notice of Annual General Meeting (AGM) — [Placeholder]',
      category: 'agm_egm_notice',
      subCategory: 'AGM Notice',
      description: 'Annual General Meeting notice and e-voting instructions (to be uploaded before AGM).',
      financialYear: 'FY 2025-26',
      quarter: 'FY',
      publishedDate: new Date('2026-08-28T00:00:00Z'),
      isPlaceholder: true,
    },
  ];

  for (const doc of docs) {
    await Document.findOneAndUpdate(
      { title: doc.title, category: doc.category },
      { $setOnInsert: doc },
      { upsert: true }
    );
  }
  console.log('[seed] Placeholder regulatory documents ensured.');
}

async function seedNews() {
  const items = [
    {
      title: 'Life Warriors Expands Integrated Healthcare Network Across Patna & Samastipur',
      slug: 'life-warriors-expands-patna-samastipur-network',
      category: 'press_release',
      summary:
        'Patients and families can now book verified doctors, diagnostic labs, hospitals, and home caregivers through Direct Booking or the Reverse Bidding Marketplace.',
      body:
        'Life Warriors Limited has strengthened its city-based local healthcare network in Patna and Samastipur, uniting verified doctors, hospitals, NABL-aligned diagnostic pathology labs, and trained home caregivers on a single web and mobile platform. Built with transparent pricing, 6-step live service tracking, and digital medical records, the hub architecture is engineered for disciplined expansion across Indian cities.',
      publishedDate: new Date('2026-11-15T00:00:00Z'),
      sourceLabel: 'Corporate Communications',
      isFeatured: true,
      isPlaceholder: false,
    },
    {
      title: 'Reverse Bidding Marketplace Goes Live for Diagnostic Tests & Home Caregivers',
      slug: 'reverse-bidding-marketplace-live-labs-caregivers',
      category: 'news',
      summary:
        'Patients post a test list, prescription image, or nursing requirement once to receive and compare transparent quotes from nearby verified providers.',
      body:
        'By enabling side-by-side comparison of price quotes, time slots, and report turnaround times from nearby verified providers, Life Warriors reduces friction for families who previously had to call multiple clinics, labs, or nursing agencies separately.',
      publishedDate: new Date('2026-10-08T00:00:00Z'),
      sourceLabel: 'Platform Update',
      isFeatured: false,
      isPlaceholder: false,
    },
    {
      title: 'MediScan AI Preview Launched on Web Portal; Digital Wallet & New Verticals on Roadmap',
      slug: 'mediscan-ai-preview-and-service-roadmap',
      category: 'announcement',
      summary:
        'MediScan AI report breakdown enters preview mode on web; online wallet, pharmacy delivery, ambulance support, and clinical home nursing follow in phased rollouts.',
      body:
        'Life Warriors continues its phased rollout of adjacent healthcare services. Current roadmap items are clearly designated as preview or upcoming and remain subject to operational readiness, licensing, and partner onboarding milestones.',
      publishedDate: new Date('2026-09-20T00:00:00Z'),
      sourceLabel: 'Product Roadmap',
      isFeatured: false,
      isPlaceholder: false,
    },
    {
      title: 'Life Warriors Corporate Overview & Partner Ecosystem Deck [Placeholder]',
      slug: 'corporate-overview-presentation-placeholder',
      category: 'presentation',
      summary:
        'Overview of platform unit economics, dual booking model, provider verification pipeline, and pan-India hub rollout strategy.',
      body: 'Upload the approved PDF presentation via the Admin Panel to attach a downloadable copy.',
      publishedDate: new Date('2026-12-01T00:00:00Z'),
      sourceLabel: 'Investor Relations',
      isFeatured: false,
      isPlaceholder: true,
    },
  ];

  for (const item of items) {
    await NewsItem.findOneAndUpdate({ slug: item.slug }, { $setOnInsert: item }, { upsert: true });
  }
  console.log('[seed] News items ensured.');
}

async function seedShareholding() {
  const rows = [
    {
      periodLabel: 'As on [30 Sep 2026]',
      asOnDate: new Date('2026-09-30T00:00:00Z'),
      category: 'Promoter & Promoter Group',
      subCategory: 'Indian Promoters',
      shareholdersCount: '[X]',
      sharesHeld: '[TBD]',
      percentage: null,
      percentageLabel: '[XX.XX%]',
      sortOrder: 1,
      isPlaceholder: true,
    },
    {
      periodLabel: 'As on [30 Sep 2026]',
      asOnDate: new Date('2026-09-30T00:00:00Z'),
      category: 'Public — Institutions',
      subCategory: 'Domestic / Foreign Institutions',
      shareholdersCount: '[X]',
      sharesHeld: '[TBD]',
      percentage: null,
      percentageLabel: '[XX.XX%]',
      sortOrder: 2,
      isPlaceholder: true,
    },
    {
      periodLabel: 'As on [30 Sep 2026]',
      asOnDate: new Date('2026-09-30T00:00:00Z'),
      category: 'Public — Non-Institutions',
      subCategory: 'Resident Individuals & Others',
      shareholdersCount: '[X]',
      sharesHeld: '[TBD]',
      percentage: null,
      percentageLabel: '[XX.XX%]',
      sortOrder: 3,
      isPlaceholder: true,
    },
    {
      periodLabel: 'As on [30 Sep 2026]',
      asOnDate: new Date('2026-09-30T00:00:00Z'),
      category: 'Total',
      subCategory: 'All Equity Shares',
      shareholdersCount: '[X]',
      sharesHeld: '[TBD]',
      percentage: 100,
      percentageLabel: '100.00%',
      sortOrder: 99,
      isPlaceholder: true,
    },
  ];

  const existing = await Shareholding.countDocuments();
  if (existing === 0) {
    await Shareholding.insertMany(rows);
  }
  console.log('[seed] Shareholding placeholder pattern ensured.');
}

async function seedJobs() {
  const jobs = [
    {
      title: 'City Operations Manager — Healthcare Network',
      department: 'Operations',
      location: 'Patna & Samastipur, Bihar',
      employmentType: 'Full-Time',
      experienceRange: '4–7 years',
      summary:
        'Lead onboarding, SLA tracking, and verification compliance for diagnostic labs, hospitals, doctors, and home caregivers across assigned city hubs.',
      requirements: [
        'Experience in healthcare operations, diagnostics networks, or marketplace supply',
        'Strong familiarity with hospital/clinic coordination and quality checklists',
        'Fluency in Hindi and English',
      ],
      applyEmail: 'lifewarriorsoffical@gmail.com',
      isActive: true,
    },
    {
      title: 'Senior Full-Stack Engineer (Node.js / Mobile)',
      department: 'Engineering',
      location: 'Patna / Hybrid',
      employmentType: 'Full-Time',
      experienceRange: '5+ years',
      summary:
        'Build resilient booking workflows, live 6-step tracking pipelines, partner settlement modules, and document verification systems.',
      requirements: [
        'Strong proficiency in Node.js, MongoDB, REST APIs, and security best practices',
        'Experience with healthcare or high-trust transactional marketplaces preferred',
      ],
      applyEmail: 'lifewarriorsoffical@gmail.com',
      isActive: true,
    },
    {
      title: 'Partner Onboarding & Verification Specialist',
      department: 'Trust & Compliance',
      location: 'Patna, Bihar',
      employmentType: 'Full-Time',
      experienceRange: '2–4 years',
      summary:
        'Verify medical degrees, registration licences, NABL/establishment certificates, bank/UPI payout details, and tax IDs prior to provider activation.',
      requirements: [
        'High attention to detail and documentation audit experience',
        'Knowledge of healthcare licensing norms is an advantage',
      ],
      applyEmail: 'lifewarriorsoffical@gmail.com',
      isActive: true,
    },
  ];

  const existing = await JobOpening.countDocuments();
  if (existing === 0) {
    await JobOpening.insertMany(jobs);
  }
  console.log('[seed] Job openings ensured.');
}

async function seedFaqs() {
  const faqs = [
    {
      category: 'general',
      question: 'Is Life Warriors Limited currently listed on NSE or BSE?',
      answer:
        'No. Life Warriors Limited is a Public Limited Company with MCA registration currently in process and is not yet listed on NSE or BSE. This Investor Relations section is structured transparently for corporate governance and future capital-market readiness.',
      sortOrder: 1,
    },
    {
      category: 'meetings',
      question: 'How do investors, analysts, or partners schedule a meeting with leadership?',
      answer:
        'Use the "Book a Meeting" flow on this website to choose your purpose, preferred member (CEO, CFO, Company Secretary, Investor Relations Head, or any available slot), date, time zone, and meeting mode. Slots with IR/CS auto-confirm; Chairman, CEO, and CFO requests require manual approval.',
      sortOrder: 2,
    },
    {
      category: 'meetings',
      question: 'Will Unpublished Price-Sensitive Information (UPSI) be shared during meetings?',
      answer:
        'No. In strict adherence to applicable insider-trading regulations, meetings are confined strictly to publicly available information, operational architecture, and published disclosures.',
      sortOrder: 3,
    },
    {
      category: 'financials',
      question: 'Where can I download financial results, annual reports, and policies?',
      answer:
        'All uploaded regulatory PDFs appear under the Investors section with version tracking and "Last updated" dates. Superseded filings are retained permanently in the Archive section.',
      sortOrder: 4,
    },
    {
      category: 'governance',
      question: 'How do I escalate an investor grievance or compliance inquiry?',
      answer:
        'Please contact the Company Secretary & Compliance Desk at lifewarriorsoffical@gmail.com or call +91 93419 14503 (Monday–Saturday, 9:00 AM – 7:00 PM IST), or submit the grievance form on the Contact / Grievance Redressal page.',
      sortOrder: 5,
    },
  ];

  const existing = await Faq.countDocuments();
  if (existing === 0) {
    await Faq.insertMany(faqs);
  }
  console.log('[seed] Investor FAQs ensured.');
}

async function runSeed() {
  await connectDB();
  await seedSiteConfig();
  await seedUsers();
  await seedMembersAndAvailability();
  await seedMetrics();
  await seedDocuments();
  await seedNews();
  await seedShareholding();
  await seedJobs();
  await seedFaqs();

  await AuditLog.create({
    actorEmail: 'seed-script',
    actorRole: 'system',
    action: 'SEED_RUN',
    entityType: 'System',
    summary: 'Executed idempotent seed script for Life Warriors corporate database.',
  });

  console.log('[seed] Complete.');
}

runSeed()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
