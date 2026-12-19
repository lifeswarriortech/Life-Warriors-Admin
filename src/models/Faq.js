'use strict';

const mongoose = require('mongoose');

const faqSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ['general', 'shareholding', 'financials', 'governance', 'meetings'],
      default: 'general',
      index: true,
    },
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    answer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    sortOrder: {
      type: Number,
      default: 100,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

faqSchema.index({ isActive: 1, category: 1, sortOrder: 1 });

module.exports = mongoose.model('Faq', faqSchema);
