'use strict';

const mongoose = require('mongoose');
const { DOCUMENT_CATEGORIES } = require('../config/constants');

const categoryValues = DOCUMENT_CATEGORIES.map((c) => c.value);

/**
 * Corporate & Investor Document store (structured for future SEBI LODR Reg 46 readiness).
 * Documents are NEVER hard-deleted; superseded filings are marked isArchived: true
 * and remain linked through previousVersionId for auditability.
 */
const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 220,
    },
    category: {
      type: String,
      enum: categoryValues,
      required: true,
      index: true,
    },
    subCategory: {
      type: String,
      trim: true,
      default: '',
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 600,
    },
    financialYear: {
      type: String,
      trim: true,
      default: '',
      maxlength: 20,
      index: true,
    },
    quarter: {
      type: String,
      enum: ['', 'Q1', 'Q2', 'Q3', 'Q4', 'FY'],
      default: '',
    },
    publishedDate: {
      type: Date,
      required: true,
      index: true,
    },
    fileUrl: {
      type: String,
      trim: true,
      default: '',
    },
    cloudinaryPublicId: {
      type: String,
      trim: true,
      default: '',
    },
    cloudinaryResourceType: {
      type: String,
      trim: true,
      default: 'raw',
    },
    fileFormat: {
      type: String,
      trim: true,
      default: 'pdf',
    },
    fileSizeBytes: {
      type: Number,
      default: 0,
      min: 0,
    },
    checksumSha256: {
      type: String,
      trim: true,
      default: '',
    },
    version: {
      type: Number,
      default: 1,
      min: 1,
    },
    previousVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    archivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    archiveReason: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isPlaceholder: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

documentSchema.index({ category: 1, isArchived: 1, publishedDate: -1 });
documentSchema.index({ financialYear: 1, category: 1, isArchived: 1 });

function blockDelete() {
  throw new Error('Regulatory documents cannot be deleted. Use archive instead.');
}

documentSchema.pre('deleteOne', blockDelete);
documentSchema.pre('deleteMany', blockDelete);
documentSchema.pre('findOneAndDelete', blockDelete);

module.exports = mongoose.model('Document', documentSchema);
