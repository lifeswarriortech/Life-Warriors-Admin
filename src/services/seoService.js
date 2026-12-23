'use strict';

const env = require('../config/env');
const { BRAND } = require('../config/constants');
const { NewsItem } = require('../models');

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
      'Integrated healthcare technology company building a transparent digital ecosystem connecting patients with verified doctors, hospitals, diagnostic pathology labs, and home caregivers across India.',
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

function buildWebSiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: BRAND.legalName,
    alternateName: BRAND.displayName,
    url: env.appOrigin,
    inLanguage: 'en-IN',
    publisher: {
      '@type': 'Organization',
      name: BRAND.legalName,
      url: env.appOrigin,
    },
  };
}

function buildBreadcrumbJsonLd(items = []) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      item: item.href
        ? item.href.startsWith('http')
          ? item.href
          : `${env.appOrigin}${item.href}`
        : env.appOrigin,
    })),
  };
}

function buildArticleJsonLd(item) {
  if (!item) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: item.title,
    description: item.summary,
    datePublished: item.publishedDate ? new Date(item.publishedDate).toISOString() : undefined,
    dateModified: item.updatedAt ? new Date(item.updatedAt).toISOString() : undefined,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${env.appOrigin}/media/${item.slug}`,
    },
    image: [`${env.appOrigin}/img/og-image.png`],
    author: {
      '@type': 'Organization',
      name: item.sourceLabel || BRAND.legalName,
    },
    publisher: {
      '@type': 'Organization',
      name: BRAND.legalName,
      logo: {
        '@type': 'ImageObject',
        url: `${env.appOrigin}/img/app-icon-1024.png`,
      },
    },
  };
}

function buildFaqPageJsonLd(faqs = []) {
  if (!Array.isArray(faqs) || faqs.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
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

async function buildSitemapXml() {
  const today = new Date().toISOString().slice(0, 10);
  const staticRoutes = [
    { path: '/', priority: '1.0', freq: 'weekly', lastmod: today },
    { path: '/about', priority: '0.8', freq: 'monthly', lastmod: today },
    { path: '/business', priority: '0.9', freq: 'monthly', lastmod: today },
    { path: '/partnerships', priority: '0.9', freq: 'monthly', lastmod: today },
    { path: '/investors', priority: '0.9', freq: 'weekly', lastmod: today },
    { path: '/investors/financials', priority: '0.7', freq: 'monthly', lastmod: today },
    { path: '/investors/stock-shareholding', priority: '0.7', freq: 'quarterly', lastmod: today },
    { path: '/investors/governance', priority: '0.8', freq: 'monthly', lastmod: today },
    { path: '/investors/notices', priority: '0.7', freq: 'weekly', lastmod: today },
    { path: '/investors/faqs-grievance', priority: '0.7', freq: 'monthly', lastmod: today },
    { path: '/sustainability', priority: '0.7', freq: 'monthly', lastmod: today },
    { path: '/media', priority: '0.8', freq: 'weekly', lastmod: today },
    { path: '/careers', priority: '0.7', freq: 'weekly', lastmod: today },
    { path: '/book-a-meeting', priority: '0.8', freq: 'monthly', lastmod: today },
    { path: '/contact', priority: '0.8', freq: 'monthly', lastmod: today },
    { path: '/privacy-policy', priority: '0.6', freq: 'yearly', lastmod: today },
    { path: '/terms-of-service', priority: '0.6', freq: 'yearly', lastmod: today },
    { path: '/data-deletion', priority: '0.6', freq: 'yearly', lastmod: today },
    { path: '/refund-policy', priority: '0.5', freq: 'yearly', lastmod: today },
    { path: '/legal', priority: '0.5', freq: 'yearly', lastmod: today },
  ];

  let articleRoutes = [];
  try {
    const articles = await NewsItem.find({
      isArchived: false,
      isPlaceholder: { $ne: true },
    })
      .select('slug updatedAt publishedDate')
      .sort({ publishedDate: -1 })
      .limit(100)
      .lean();

    articleRoutes = articles.map((a) => ({
      path: `/media/${encodeURIComponent(a.slug)}`,
      priority: '0.7',
      freq: 'monthly',
      lastmod: new Date(a.updatedAt || a.publishedDate || Date.now()).toISOString().slice(0, 10),
    }));
  } catch {
    articleRoutes = [];
  }

  const urls = [...staticRoutes, ...articleRoutes]
    .map(
      (r) => `  <url>
    <loc>${env.appOrigin}${r.path}</loc>
    <lastmod>${r.lastmod}</lastmod>
    <changefreq>${r.freq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function buildRobotsTxt() {
  return `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /book-a-meeting/confirmation/\n\nSitemap: ${env.appOrigin}/sitemap.xml\n`;
}

module.exports = {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  buildBreadcrumbJsonLd,
  buildArticleJsonLd,
  buildFaqPageJsonLd,
  buildAgmEventJsonLd,
  buildSitemapXml,
  buildRobotsTxt,
};
