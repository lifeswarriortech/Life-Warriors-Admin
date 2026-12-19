'use strict';

const { body } = require('express-validator');
const { INVESTOR_TYPES, BOOKING_RULES } = require('../config/constants');

const bookingDetailsValidator = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Please enter your full name (2–120 characters).'),
  body('organisation')
    .trim()
    .isLength({ min: 2, max: 160 })
    .withMessage('Please enter your organisation name.'),
  body('designation')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Please enter your designation or role.'),
  body('email')
    .trim()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please enter a valid official email address.'),
  body('phone')
    .trim()
    .matches(/^[+\d\s()-]{8,25}$/)
    .withMessage('Please enter a valid phone number.'),
  body('investorType')
    .trim()
    .isIn(INVESTOR_TYPES)
    .withMessage('Please select a valid visitor/investor category.'),
  body('message')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: BOOKING_RULES.maxMessageLength })
    .withMessage(`Message must not exceed ${BOOKING_RULES.maxMessageLength} characters.`),
];

const contactInquiryValidator = [
  body('type')
    .isIn(['general', 'grievance', 'partner'])
    .withMessage('Select a valid inquiry type.'),
  body('name')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Full name is required.'),
  body('email')
    .trim()
    .isEmail()
    .normalizeEmail()
    .withMessage('A valid email address is required.'),
  body('subject')
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('Please provide a subject (at least 3 characters).'),
  body('message')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Please provide a brief message (10–2000 characters).'),
];

const dataDeletionValidator = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Full name is required.'),
  body('email')
    .trim()
    .isEmail()
    .normalizeEmail()
    .withMessage('A valid registered email address is required.'),
  body('message')
    .trim()
    .isLength({ min: 8, max: 1000 })
    .withMessage('Please describe the data you want deleted (8–1000 characters).'),
];

module.exports = {
  bookingDetailsValidator,
  contactInquiryValidator,
  dataDeletionValidator,
};
