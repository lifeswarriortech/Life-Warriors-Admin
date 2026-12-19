'use strict';

const mongoose = require('mongoose');
const {
  APPOINTMENT_PURPOSES,
  APPOINTMENT_STATUSES,
  MEETING_MODES,
  BOOKING_RULES,
} = require('../config/constants');

const purposeValues = APPOINTMENT_PURPOSES.map((p) => p.value);
const modeValues = MEETING_MODES.map((m) => m.value);

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    changedBy: {
      type: String,
      default: 'system',
      maxlength: 120,
    },
    note: {
      type: String,
      default: '',
      maxlength: 400,
    },
  },
  { _id: false }
);

const appointmentSchema = new mongoose.Schema(
  {
    referenceId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: purposeValues,
      required: true,
      index: true,
    },
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
      index: true,
    },
    requestedAnyAvailable: {
      type: Boolean,
      default: false,
    },
    startUtc: {
      type: Date,
      required: true,
      index: true,
    },
    endUtc: {
      type: Date,
      required: true,
    },
    bufferEndUtc: {
      type: Date,
      required: true,
    },
    durationMinutes: {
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
    visitorTimezone: {
      type: String,
      default: BOOKING_RULES.defaultTimezone,
      trim: true,
    },
    mode: {
      type: String,
      enum: modeValues,
      required: true,
    },
    meetingLocationOrLink: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    visitor: {
      name: { type: String, required: true, trim: true, maxlength: 120 },
      organisation: { type: String, required: true, trim: true, maxlength: 160 },
      designation: { type: String, required: true, trim: true, maxlength: 120 },
      email: { type: String, required: true, lowercase: true, trim: true, maxlength: 180 },
      phone: { type: String, required: true, trim: true, maxlength: 30 },
      investorType: { type: String, required: true, trim: true, maxlength: 120 },
      message: { type: String, trim: true, default: '', maxlength: BOOKING_RULES.maxMessageLength },
    },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: 'Requested',
      index: true,
    },
    approvalPolicyApplied: {
      type: String,
      enum: ['manual', 'auto'],
      required: true,
    },
    consentGiven: {
      type: Boolean,
      required: true,
      validate: {
        validator: (v) => v === true,
        message: 'Consent is required to book a meeting.',
      },
    },
    upsiAcknowledged: {
      type: Boolean,
      required: true,
      validate: {
        validator: (v) => v === true,
        message: 'UPSI disclaimer acknowledgement is required.',
      },
    },
    captchaVerified: {
      type: Boolean,
      default: false,
    },
    adminNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    decisionBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    decisionAt: {
      type: Date,
      default: null,
    },
    icsSequence: {
      type: Number,
      default: 0,
    },
    icsUid: {
      type: String,
      required: true,
      unique: true,
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },
    reminder24hClaimedAt: { type: Date, default: null },
    reminder24hSentAt: { type: Date, default: null },
    reminder1hClaimedAt: { type: Date, default: null },
    reminder1hSentAt: { type: Date, default: null },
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

appointmentSchema.index({ status: 1, startUtc: 1 });
appointmentSchema.index({ status: 1, startUtc: 1, reminder24hSentAt: 1, reminder24hClaimedAt: 1 });
appointmentSchema.index({ status: 1, startUtc: 1, reminder1hSentAt: 1, reminder1hClaimedAt: 1 });
appointmentSchema.index({ 'visitor.email': 1, createdAt: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
