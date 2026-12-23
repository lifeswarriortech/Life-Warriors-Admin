'use strict';

const mongoose = require('mongoose');

const jobOpeningSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    department: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    employmentType: {
      type: String,
      enum: ['Full-Time', 'Contract', 'Internship', 'Clinical Panel'],
      default: 'Full-Time',
    },
    experienceRange: {
      type: String,
      trim: true,
      default: '',
      maxlength: 60,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    requirements: {
      type: [String],
      default: [],
    },
    applyEmail: {
      type: String,
      default: 'lifewarriorsoffical@gmail.com',
      trim: true,
      lowercase: true,
    },
    postedDate: {
      type: Date,
      default: Date.now,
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

jobOpeningSchema.index({ isActive: 1, postedDate: -1 });

module.exports = mongoose.model('JobOpening', jobOpeningSchema);
