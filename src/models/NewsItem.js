'use strict';

const mongoose = require('mongoose');
const { NEWS_CATEGORIES } = require('../config/constants');

const newsItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 220,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 240,
    },
    category: {
      type: String,
      enum: NEWS_CATEGORIES,
      required: true,
      index: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    body: {
      type: String,
      trim: true,
      default: '',
      maxlength: 12000,
    },
    publishedDate: {
      type: Date,
      required: true,
      index: true,
    },
    sourceLabel: {
      type: String,
      trim: true,
      default: 'Life Warriors Corporate',
      maxlength: 100,
    },
    pdfUrl: {
      type: String,
      trim: true,
      default: '',
    },
    cloudinaryPublicId: {
      type: String,
      trim: true,
      default: '',
    },
    externalUrl: {
      type: String,
      trim: true,
      default: '',
    },
    thumbnailUrl: {
      type: String,
      trim: true,
      default: '',
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    isPlaceholder: {
      type: Boolean,
      default: false,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

newsItemSchema.index({ isArchived: 1, category: 1, publishedDate: -1 });

module.exports = mongoose.model('NewsItem', newsItemSchema);
