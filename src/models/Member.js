'use strict';

const mongoose = require('mongoose');
const {
  MEMBER_CATEGORIES,
  APPROVAL_POLICIES,
  MEETING_MODES,
  BOOKING_RULES,
} = require('../config/constants');

const modeValues = MEETING_MODES.map((m) => m.value);

const memberSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 140,
    },
    designation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    department: {
      type: String,
      trim: true,
      default: '',
      maxlength: 100,
    },
    category: {
      type: String,
      enum: MEMBER_CATEGORIES,
      required: true,
      index: true,
    },
    committees: {
      type: [String],
      default: [],
    },
    din: {
      type: String,
      trim: true,
      default: '',
      maxlength: 40,
    },
    shareholdingLabel: {
      type: String,
      trim: true,
      default: '',
      maxlength: 40,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 180,
    },
    bio: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2000,
    },
    shortBio: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    photoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    photoPublicId: {
      type: String,
      trim: true,
      default: '',
    },
    isBookable: {
      type: Boolean,
      default: false,
      index: true,
    },
    approvalPolicy: {
      type: String,
      enum: APPROVAL_POLICIES,
      default: 'manual',
    },
    defaultDurationMinutes: {
      type: Number,
      default: BOOKING_RULES.defaultDurationMinutes,
      min: 15,
      max: 120,
    },
    bufferMinutes: {
      type: Number,
      default: BOOKING_RULES.bufferMinutes,
      min: 15,
      max: 60,
    },
    supportedModes: {
      type: [String],
      enum: modeValues,
      default: ['video', 'phone', 'in_person'],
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
    isPlaceholder: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

memberSchema.index({ isActive: 1, category: 1, sortOrder: 1 });
memberSchema.index({ isActive: 1, isBookable: 1, sortOrder: 1 });

module.exports = mongoose.model('Member', memberSchema);
