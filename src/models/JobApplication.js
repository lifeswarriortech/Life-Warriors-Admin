'use strict';

const mongoose = require('mongoose');

const jobApplicationSchema = new mongoose.Schema(
  {
    referenceId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JobOpening',
      default: null,
      index: true,
    },
    jobTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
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
    location: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    experience: {
      type: String,
      trim: true,
      default: '',
      maxlength: 80,
    },
    portfolioOrLinkedIn: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    coverNote: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2500,
    },
    resumeUrl: {
      type: String,
      trim: true,
      default: '',
    },
    resumePublicId: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['New', 'Shortlisted', 'Interviewing', 'Closed'],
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

jobApplicationSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('JobApplication', jobApplicationSchema);
