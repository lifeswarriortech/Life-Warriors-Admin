'use strict';

const mongoose = require('mongoose');
const { BOOKING_RULES } = require('../config/constants');

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const availabilitySchema = new mongoose.Schema(
  {
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
      index: true,
    },
    ruleType: {
      type: String,
      enum: ['weekly', 'date_override'],
      required: true,
    },
    // For ruleType === 'weekly': 0 (Sunday) through 6 (Saturday)
    dayOfWeek: {
      type: Number,
      min: 0,
      max: 6,
      default: null,
    },
    // For ruleType === 'date_override': YYYY-MM-DD in rule timezone
    specificDate: {
      type: String,
      match: dateRegex,
      default: null,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    startTime: {
      type: String,
      match: timeRegex,
      default: '10:00',
    },
    endTime: {
      type: String,
      match: timeRegex,
      default: '17:00',
    },
    timezone: {
      type: String,
      default: BOOKING_RULES.defaultTimezone,
      trim: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: 200,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

availabilitySchema.index({ memberId: 1, ruleType: 1, dayOfWeek: 1, isActive: 1 });
availabilitySchema.index({ memberId: 1, ruleType: 1, specificDate: 1, isActive: 1 });

availabilitySchema.pre('validate', function validateRule(next) {
  if (this.ruleType === 'weekly' && (this.dayOfWeek === null || this.dayOfWeek === undefined)) {
    return next(new Error('dayOfWeek (0-6) is required for weekly availability rules.'));
  }
  if (this.ruleType === 'date_override' && !this.specificDate) {
    return next(new Error('specificDate (YYYY-MM-DD) is required for date_override rules.'));
  }
  if (this.isAvailable && this.startTime >= this.endTime) {
    return next(new Error('endTime must be later than startTime.'));
  }
  return next();
});

module.exports = mongoose.model('Availability', availabilitySchema);
