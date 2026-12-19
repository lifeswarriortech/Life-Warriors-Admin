'use strict';

const mongoose = require('mongoose');
const { BOOKING_RULES } = require('../config/constants');

/**
 * Concurrency sentinel collection for race-condition-proof booking.
 * Each appointment reserves discrete 15-minute UTC buckets spanning
 * [startUtc, endUtc + bufferMinutes). The unique compound index below
 * guarantees two concurrent requests can never lock the same bucket.
 */
const slotLockSchema = new mongoose.Schema(
  {
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
    },
    bucketStartUtc: {
      type: Date,
      required: true,
    },
    bucketMinutes: {
      type: Number,
      default: BOOKING_RULES.slotBucketMinutes,
      immutable: true,
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      default: null,
      index: true,
    },
    // Correlates locks inserted during a single standalone-DB booking attempt for clean rollback.
    attemptId: {
      type: String,
      required: true,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

slotLockSchema.index({ memberId: 1, bucketStartUtc: 1 }, { unique: true });

module.exports = mongoose.model('SlotLock', slotLockSchema);
