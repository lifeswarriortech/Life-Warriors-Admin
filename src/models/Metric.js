'use strict';

const mongoose = require('mongoose');

const metricSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    value: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    unit: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
    },
    changeText: {
      type: String,
      trim: true,
      default: '',
      maxlength: 60,
    },
    trend: {
      type: String,
      enum: ['positive', 'negative', 'neutral'],
      default: 'neutral',
    },
    asOnDate: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    section: {
      type: String,
      enum: ['home_strip', 'esg', 'business'],
      default: 'home_strip',
      index: true,
    },
    sortOrder: {
      type: Number,
      default: 100,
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

metricSchema.index({ section: 1, sortOrder: 1 });

module.exports = mongoose.model('Metric', metricSchema);
