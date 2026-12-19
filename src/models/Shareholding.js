'use strict';

const mongoose = require('mongoose');

const shareholdingSchema = new mongoose.Schema(
  {
    periodLabel: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
      index: true,
    },
    asOnDate: {
      type: Date,
      required: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    subCategory: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    shareholdersCount: {
      type: String,
      trim: true,
      default: '[TBD]',
      maxlength: 30,
    },
    sharesHeld: {
      type: String,
      trim: true,
      default: '[TBD]',
      maxlength: 40,
    },
    percentage: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
    percentageLabel: {
      type: String,
      trim: true,
      default: '[XX.XX%]',
      maxlength: 20,
    },
    sortOrder: {
      type: Number,
      default: 100,
    },
    isPlaceholder: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

shareholdingSchema.index({ periodLabel: 1, sortOrder: 1 });

module.exports = mongoose.model('Shareholding', shareholdingSchema);
