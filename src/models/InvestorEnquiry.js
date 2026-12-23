'use strict';

const mongoose = require('mongoose');
const {
  INVESTOR_ENQUIRY_CATEGORIES,
  INVESTOR_INTEREST_AREAS,
  INVESTMENT_RANGES,
  INVESTOR_ENQUIRY_STATUSES,
} = require('../config/constants');

/**
 * Private Investor & Strategic Partner Enquiry records.
 * Never exposed on public routes; accessible exclusively to the CEO role inside /admin/content.
 */
const investorEnquirySchema = new mongoose.Schema(
  {
    referenceId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    organization: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 180,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
    },
    investorCategory: {
      type: String,
      enum: INVESTOR_ENQUIRY_CATEGORIES,
      required: true,
      index: true,
    },
    investmentInterest: {
      type: String,
      enum: INVESTOR_INTEREST_AREAS,
      required: true,
    },
    investmentRange: {
      type: String,
      enum: ['', ...INVESTMENT_RANGES],
      default: '',
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2500,
    },
    privacyConsent: {
      type: Boolean,
      required: true,
      default: false,
    },
    sourcePage: {
      type: String,
      trim: true,
      default: '/investors',
      maxlength: 120,
    },
    status: {
      type: String,
      enum: INVESTOR_ENQUIRY_STATUSES,
      default: 'New',
      index: true,
    },
    internalNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    ipHash: {
      type: String,
      default: '',
      maxlength: 64,
      index: true,
    },
    createdFromIp: {
      type: String,
      default: '',
      maxlength: 64,
    },
  },
  {
    timestamps: true,
  }
);

investorEnquirySchema.index({ status: 1, createdAt: -1 });
investorEnquirySchema.index({ email: 1, createdAt: -1 });

module.exports = mongoose.model('InvestorEnquiry', investorEnquirySchema);
