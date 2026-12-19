'use strict';

const env = require('../config/env');
const { BRAND } = require('../config/constants');

function buildOrganizationJsonLd(siteConfig) {
  const sameAs = [env.FACEBOOK_URL, env.INSTAGRAM_URL, env.LINKEDIN_URL].filter(Boolean);
  const supportEmail = siteConfig?.supportEmail || BRAND.support.primaryEmail;
  const supportPhone = siteConfig?.supportPhone || BRAND.support.partnerHelpline;

  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: BRAND.legalName,
    legalName: BRAND.legalName,
    alternateName: BRAND.alternateName,
    url: env.appOrigin,
    logo: `${env.appOrigin}/img/app-icon-1024.png`,
    image: `${env.appOrigin}/img/og-image.png`,
    slogan: BRAND.tagline,
    email: supportEmail,
    telephone: supportPhone,
    description:
      'Integrated digital healthcare platform connecting patients with verified doctors, hospitals, diagnostic pathology labs, and home caregivers.',
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: supportEmail,
        telephone: supportPhone,
        areaServed: 'IN',
        availableLanguage: ['English', 'Hindi'],
      },
      {
        '@type': 'ContactPoint',
        contactType: 'investor relations',
        email: siteConfig?.irContact?.email || supportEmail,
        telephone: siteConfig?.irContact?.phone || supportPhone,
        areaServed: 'IN',
      },
    ],
    address: {
      '@type': 'PostalAddress',
      streetAddress: BRAND.postalAddress.streetAddress,
      addressLocality: BRAND.postalAddress.addressLocality,
      addressRegion: BRAND.postalAddress.addressRegion,
      postalCode: BRAND.postalAddress.postalCode,
      addressCountry: BRAND.postalAddress.addressCountry,
    },
  };

  if (sameAs.length > 0) {
    org.sameAs = sameAs;
  }

  return org;
}

function buildAgmEventJsonLd(siteConfig) {
  if (!siteConfig?.nextAgmIsoDate) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: `${BRAND.legalName} — Annual General Meeting`,
    startDate: siteConfig.nextAgmIsoDate,
    eventAttendanceMode: 'https://schema.org/MixedEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location: {
      '@type': 'Place',
      name: siteConfig.nextAgmVenue || BRAND.headquarters,
      address: BRAND.headquarters,
    },
    organizer: {
      '@type': 'Organization',
      name: BRAND.legalName,
      url: env.appOrigin,
    },
  };
}

function buildSitemapXml() {
  const routes = [
    { path: '/', priority: '1.0', freq: 'weekly' },
    { path: '/about', priority: '0.8', freq: 'monthly' },
    { path: '/business', priority: '0.9', freq: 'monthly' },
    { path: '/investors', priority: '0.8', freq: 'weekly' },
    { path: '/investors/financials', priority: '0.8', freq: 'weekly' },
    { path: '/investors/stock-shareholding', priority: '0.7', freq: 'quarterly' },
    { path: '/investors/governance', priority: '0.8', freq: 'monthly' },
    { path: '/investors/notices', priority: '0.7', freq: 'weekly' },
    { path: '/investors/faqs-grievance', priority: '0.7', freq: 'monthly' },
    { path: '/sustainability', priority: '0.7', freq: 'monthly' },
    { path: '/media', priority: '0.8', freq: 'weekly' },
    { path: '/careers', priority: '0.6', freq: 'weekly' },
    { path: '/book-a-meeting', priority: '0.8', freq: 'monthly' },
    { path: '/contact', priority: '0.8', freq: 'monthly' },
    { path: '/privacy-policy', priority: '0.7', freq: 'yearly' },
    { path: '/terms-of-service', priority: '0.7', freq: 'yearly' },
    { path: '/data-deletion', priority: '0.7', freq: 'yearly' },
    { path: '/refund-policy', priority: '0.6', freq: 'yearly' },
    { path: '/legal', priority: '0.5', freq: 'yearly' },
  ];

  const today = new Date().toISOString().slice(0, 10);
  const urls = routes
    .map(
      (r) => `  <url>
    <loc>${env.appOrigin}${r.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${r.freq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function buildRobotsTxt() {
  return `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /book-a-meeting/confirmation/\n\nSitemap: ${env.appOrigin}/sitemap.xml\n`;
}

module.exports = {
  buildOrganizationJsonLd,
  buildAgmEventJsonLd,
  buildSitemapXml,
  buildRobotsTxt,
};
