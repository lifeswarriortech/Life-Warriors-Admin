'use strict';

const express = require('express');
const investorController = require('../controllers/investorController');

const router = express.Router();

router.get('/', investorController.renderOverview);
router.get('/financials', investorController.renderFinancials);
router.get('/stock-shareholding', investorController.renderStockShareholding);
router.get('/governance', investorController.renderGovernance);
router.get('/notices', investorController.renderNotices);
router.get('/faqs-grievance', investorController.renderFaqsGrievance);
router.get('/archive', investorController.renderArchive);

module.exports = router;
