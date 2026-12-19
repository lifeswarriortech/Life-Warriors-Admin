'use strict';

const express = require('express');
const seoController = require('../controllers/seoController');

const router = express.Router();

router.get('/sitemap.xml', seoController.sitemapXml);
router.get('/robots.txt', seoController.robotsTxt);
router.get('/healthz', seoController.healthz);

module.exports = router;
