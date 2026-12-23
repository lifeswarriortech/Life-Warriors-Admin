'use strict';

const { body } = require('express-validator');
const {
  INVESTOR_TYPES,
  INVESTOR_ENQUIRY_CATEGORIES,
  INVESTOR_INTEREST_AREAS,
  INVESTMENT_RANGES,
  BOOKING_RULES,
} = require('../config/constants');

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

const investorEnquiryValidator = [
  body('fullName')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Please enter your full name (2–120 characters).'),
  body('organization')
    .trim()
    .isLength({ min: 2, max: 180 })
    .withMessage('Please enter your organization or investment firm name.'),
  body('email')
    .trim()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please enter a valid official email address.'),
  body('phone')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^[+\d\s()-]{8,25}$/)
    .withMessage('Please enter a valid contact number.'),
  body('investorCategory')
    .trim()
    .isIn(INVESTOR_ENQUIRY_CATEGORIES)
    .withMessage('Please select a valid investor category.'),
  body('investmentInterest')
    .trim()
    .isIn(INVESTOR_INTEREST_AREAS)
    .withMessage('Please select your primary area of interest.'),
  body('investmentRange')
    .optional({ checkFalsy: true })
    .trim()
    .isIn(INVESTMENT_RANGES)
    .withMessage('Please select a valid proposed range option.'),
  body('message')
    .trim()
    .isLength({ min: 15, max: 2500 })
    .withMessage('Please share a brief overview of your inquiry (15–2500 characters).'),
  body('privacyConsent')
    .custom((val) => val === true || val === 'true' || val === 'on' || val === '1')
    .withMessage('Please confirm that you accept our Privacy Policy and confidential inquiry notice.'),
];

const jobApplicationValidator = [
  body('jobTitle')
    .trim()
    .isLength({ min: 2, max: 180 })
    .withMessage('Please specify the role you are applying for.'),
  body('fullName')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Please enter your full name.'),
  body('email')
    .trim()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please enter a valid email address.'),
  body('phone')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^[+\d\s()-]{8,25}$/)
    .withMessage('Please enter a valid phone number.'),
  body('location')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 120 })
    .withMessage('Location must be 120 characters or fewer.'),
  body('experience')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 80 })
    .withMessage('Experience summary must be 80 characters or fewer.'),
  body('portfolioOrLinkedIn')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 300 })
    .withMessage('Profile URL must be 300 characters or fewer.'),
  body('coverNote')
    .trim()
    .isLength({ min: 15, max: 2500 })
    .withMessage('Please include a short note about your background (15–2500 characters).'),
];

module.exports = {
  bookingDetailsValidator,
  contactInquiryValidator,
  dataDeletionValidator,
  investorEnquiryValidator,
  jobApplicationValidator,
};
