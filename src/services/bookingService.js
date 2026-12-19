'use strict';

const crypto = require('crypto');
const mongoose = require('mongoose');
const { supportsTransactions } = require('../config/db');
const { BOOKING_RULES } = require('../config/constants');
const { Member, Availability, SlotLock, Appointment } = require('../models');
const {
  safeTimeZone,
  zonedWallTimeToUtc,
  getDayOfWeekInZone,
  enumerateBuckets,
  formatTime,
  toYmd,
} = require('../utils/dateTime');
const { generateReferenceId, generateIcsUid } = require('../utils/referenceId');
const emailService = require('./emailService');

function buildConflictError(message = 'This time slot was just reserved by another visitor. Please choose a different slot.') {
  const err = new Error(message);
  err.statusCode = 409;
  err.code = 'SLOT_CONFLICT';
  return err;
}

/**
 * Resolves active availability windows for a single member on a date (YYYY-MM-DD evaluated in rule timezone).
 */
async function getWindowsForMemberDate(member, dateYmd) {
  const rules = await Availability.find({
    memberId: member._id,
    isActive: true,
    $or: [
      { ruleType: 'date_override', specificDate: dateYmd },
      { ruleType: 'weekly' },
    ],
  }).lean();

  const overrides = rules.filter((r) => r.ruleType === 'date_override');
  if (overrides.length > 0) {
    return overrides.filter((r) => r.isAvailable);
  }

  return rules.filter((r) => {
    if (r.ruleType !== 'weekly' || !r.isAvailable) return false;
    const dow = getDayOfWeekInZone(dateYmd, r.timezone || BOOKING_RULES.defaultTimezone);
    return r.dayOfWeek === dow;
  });
}

/**
 * Returns bookable time slots for a member (or "any") on a given YYYY-MM-DD date.
 * Automatically enforces minLeadHours, maxAdvanceDays, 15-minute buffers, and existing SlotLocks.
 */
async function getAvailableSlots({ memberSelection, dateYmd, visitorTimezone }) {
  const tz = safeTimeZone(visitorTimezone);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd || '')) {
    return { slots: [], timezone: tz };
  }

  const now = new Date();
  const minStart = new Date(now.getTime() + BOOKING_RULES.minLeadHours * 3600000);
  const maxDate = new Date(now.getTime() + BOOKING_RULES.maxAdvanceDays * 86400000);
  const maxYmd = toYmd(maxDate, 'Asia/Kolkata');
  if (dateYmd > maxYmd) {
    return { slots: [], timezone: tz };
  }

  const members =
    !memberSelection || memberSelection === 'any'
      ? await Member.find({ isActive: true, isBookable: true }).sort({ sortOrder: 1 }).lean()
      : await Member.find({
          isActive: true,
          isBookable: true,
          ...(mongoose.isValidObjectId(memberSelection)
            ? { _id: memberSelection }
            : { slug: memberSelection }),
        }).lean();

  if (members.length === 0) return { slots: [], timezone: tz };

  const memberIds = members.map((m) => m._id);
  const dayStartUtc = new Date(zonedWallTimeToUtc(dateYmd, '00:00', tz).getTime() - 24 * 3600000);
  const dayEndUtc = new Date(zonedWallTimeToUtc(dateYmd, '23:59', tz).getTime() + 24 * 3600000);

  const existingLocks = await SlotLock.find({
    memberId: { $in: memberIds },
    bucketStartUtc: { $gte: dayStartUtc, $lte: dayEndUtc },
  })
    .select('memberId bucketStartUtc')
    .lean();

  const lockedSet = new Set(
    existingLocks.map((lock) => `${lock.memberId.toString()}:${lock.bucketStartUtc.getTime()}`)
  );

  // Deduplicate by startUtc when pooling "any available member" (prefer auto-approve / lower sortOrder).
  const slotMap = new Map();

  for (const member of members) {
    const duration = member.defaultDurationMinutes || BOOKING_RULES.defaultDurationMinutes;
    const buffer = Math.max(BOOKING_RULES.bufferMinutes, member.bufferMinutes || BOOKING_RULES.bufferMinutes);
    const totalMs = (duration + buffer) * 60000;
    const stepMs = duration * 60000 + buffer * 60000; // Clean 45-min cadence when default 30+15

    const windows = await getWindowsForMemberDate(member, dateYmd);
    for (const win of windows) {
      const ruleTz = safeTimeZone(win.timezone);
      const winStart = zonedWallTimeToUtc(dateYmd, win.startTime, ruleTz);
      const winEnd = zonedWallTimeToUtc(dateYmd, win.endTime, ruleTz);

      for (let t = winStart.getTime(); t + duration * 60000 <= winEnd.getTime(); t += stepMs) {
        const startUtc = new Date(t);
        if (startUtc < minStart) continue;

        const endUtc = new Date(t + duration * 60000);
        const bufferEndUtc = new Date(t + totalMs);
        const buckets = enumerateBuckets(startUtc, bufferEndUtc);

        const isBlocked = buckets.some((b) =>
          lockedSet.has(`${member._id.toString()}:${b.getTime()}`)
        );
        if (isBlocked) continue;

        const key = startUtc.toISOString();
        if (!slotMap.has(key)) {
          slotMap.set(key, {
            startUtc: key,
            endUtc: endUtc.toISOString(),
            durationMinutes: duration,
            bufferMinutes: buffer,
            label: `${formatTime(startUtc, tz)} – ${formatTime(endUtc, tz)}`,
            istLabel: `${formatTime(startUtc, 'Asia/Kolkata')} IST`,
            memberId: member._id.toString(),
            memberName: member.name,
            memberDesignation: member.designation,
            approvalPolicy: member.approvalPolicy,
          });
        }
      }
    }
  }

  const slots = Array.from(slotMap.values()).sort(
    (a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc)
  );
  return { slots, timezone: tz };
}

/**
 * Inserts discrete SlotLock buckets with replica-set transaction support and
 * standalone MongoDB compensating rollback on E11000 conflict.
 */
async function acquireLocksAndRun(memberId, startUtc, bufferEndUtc, attemptId, workFn) {
  const buckets = enumerateBuckets(startUtc, bufferEndUtc);
  const lockDocs = buckets.map((bucketStartUtc) => ({
    memberId,
    bucketStartUtc,
    bucketMinutes: BOOKING_RULES.slotBucketMinutes,
    attemptId,
  }));

  if (supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        await SlotLock.insertMany(lockDocs, { session, ordered: true });
        result = await workFn(session);
        if (result && result._id) {
          await SlotLock.updateMany(
            { attemptId },
            { $set: { appointmentId: result._id } },
            { session }
          );
        }
      });
      return result;
    } catch (err) {
      if (err && err.code === 11000) throw buildConflictError();
      throw err;
    } finally {
      await session.endSession();
    }
  }

  // Standalone MongoDB path: unique compound index prevents races atomically.
  try {
    await SlotLock.insertMany(lockDocs, { ordered: true });
  } catch (err) {
    await SlotLock.deleteMany({ attemptId }).catch(() => {});
    if (err && err.code === 11000) throw buildConflictError();
    throw err;
  }

  try {
    const result = await workFn(null);
    if (result && result._id) {
      await SlotLock.updateMany({ attemptId }, { $set: { appointmentId: result._id } });
    }
    return result;
  } catch (err) {
    await SlotLock.deleteMany({ attemptId }).catch(() => {});
    throw err;
  }
}

async function createAppointment(payload, meta = {}) {
  const {
    purpose,
    memberSelection,
    startUtcIso,
    visitorTimezone,
    mode,
    visitor,
    consentGiven,
    upsiAcknowledged,
    captchaVerified,
  } = payload;

  const startUtc = new Date(startUtcIso);
  if (Number.isNaN(startUtc.getTime())) {
    const err = new Error('Invalid date/time selected.');
    err.statusCode = 400;
    throw err;
  }

  const minStart = new Date(Date.now() + (BOOKING_RULES.minLeadHours - 0.5) * 3600000);
  if (startUtc < minStart) {
    const err = new Error(`Please choose a slot at least ${BOOKING_RULES.minLeadHours} hours in advance.`);
    err.statusCode = 400;
    throw err;
  }

  let candidateMembers = [];
  if (!memberSelection || memberSelection === 'any') {
    candidateMembers = await Member.find({ isActive: true, isBookable: true }).sort({
      approvalPolicy: 1, // auto before manual
      sortOrder: 1,
    });
  } else {
    const found = await Member.findOne({
      isActive: true,
      isBookable: true,
      ...(mongoose.isValidObjectId(memberSelection)
        ? { _id: memberSelection }
        : { slug: memberSelection }),
    });
    if (found) candidateMembers = [found];
  }

  if (candidateMembers.length === 0) {
    const err = new Error('Selected member is not currently available for bookings.');
    err.statusCode = 400;
    throw err;
  }

  const tz = safeTimeZone(visitorTimezone);
  let lastConflict = null;

  for (const member of candidateMembers) {
    const durationMinutes = member.defaultDurationMinutes || BOOKING_RULES.defaultDurationMinutes;
    const bufferMinutes = Math.max(BOOKING_RULES.bufferMinutes, member.bufferMinutes || BOOKING_RULES.bufferMinutes);
    const endUtc = new Date(startUtc.getTime() + durationMinutes * 60000);
    const bufferEndUtc = new Date(endUtc.getTime() + bufferMinutes * 60000);
    const attemptId = crypto.randomUUID();
    const referenceId = generateReferenceId('LW');
    const isAuto = member.approvalPolicy === 'auto';
    const initialStatus = isAuto ? 'Approved' : 'Requested';

    try {
      const appointment = await acquireLocksAndRun(
        member._id,
        startUtc,
        bufferEndUtc,
        attemptId,
        async (session) => {
          const doc = new Appointment({
            referenceId,
            purpose,
            memberId: member._id,
            requestedAnyAvailable: memberSelection === 'any',
            startUtc,
            endUtc,
            bufferEndUtc,
            durationMinutes,
            bufferMinutes,
            visitorTimezone: tz,
            mode,
            visitor,
            status: initialStatus,
            approvalPolicyApplied: member.approvalPolicy,
            consentGiven: Boolean(consentGiven),
            upsiAcknowledged: Boolean(upsiAcknowledged),
            captchaVerified: Boolean(captchaVerified),
            icsUid: generateIcsUid(referenceId),
            icsSequence: 0,
            statusHistory: [
              {
                status: initialStatus,
                changedBy: isAuto ? 'auto-approval' : 'visitor',
                note: isAuto
                  ? 'Automatically confirmed per IR/CS scheduling policy.'
                  : 'Submitted for manual Executive Office approval.',
              },
            ],
            createdFromIp: meta.ip || '',
          });
          await doc.save(session ? { session } : undefined);
          return doc;
        }
      );

      // Fire notifications asynchronously without failing the committed booking.
      Promise.allSettled([
        isAuto
          ? emailService.sendBookingConfirmedWithIcs(appointment, member)
          : emailService.sendBookingSubmittedEmail(appointment, member),
        emailService.sendHostAndIrNotification(
          appointment,
          member,
          isAuto ? 'Auto-Confirmed Meeting' : 'Approval Required — New Request'
        ),
      ]).catch(() => {});

      return { appointment, member };
    } catch (err) {
      if (err.code === 'SLOT_CONFLICT') {
        lastConflict = err;
        continue;
      }
      throw err;
    }
  }

  throw lastConflict || buildConflictError();
}

async function approveAppointment(appointmentId, actor, { adminNotes = '', meetingLocationOrLink = '' } = {}) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    const err = new Error('Appointment not found.');
    err.statusCode = 404;
    throw err;
  }
  const member = await Member.findById(appointment.memberId);
  if (!member) throw new Error('Associated member record not found.');

  appointment.status = 'Approved';
  appointment.decisionBy = actor._id;
  appointment.decisionAt = new Date();
  if (adminNotes) appointment.adminNotes = adminNotes;
  if (meetingLocationOrLink) appointment.meetingLocationOrLink = meetingLocationOrLink;
  appointment.icsSequence = (appointment.icsSequence || 0) + 1;
  appointment.statusHistory.push({
    status: 'Approved',
    changedBy: actor.email,
    note: adminNotes || 'Approved by administrator.',
  });
  await appointment.save();

  await emailService.sendBookingConfirmedWithIcs(appointment, member, 'Meeting Approved');
  return { appointment, member };
}

async function rescheduleAppointment(
  appointmentId,
  actor,
  { newStartUtcIso, meetingLocationOrLink = '', adminNotes = '' }
) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    const err = new Error('Appointment not found.');
    err.statusCode = 404;
    throw err;
  }
  const member = await Member.findById(appointment.memberId);
  if (!member) throw new Error('Associated member record not found.');

  const newStartUtc = new Date(newStartUtcIso);
  if (Number.isNaN(newStartUtc.getTime())) {
    const err = new Error('Invalid replacement date/time.');
    err.statusCode = 400;
    throw err;
  }

  const newEndUtc = new Date(newStartUtc.getTime() + appointment.durationMinutes * 60000);
  const newBufferEndUtc = new Date(newEndUtc.getTime() + appointment.bufferMinutes * 60000);
  const attemptId = crypto.randomUUID();
  const buckets = enumerateBuckets(newStartUtc, newBufferEndUtc);

  // Acquire new locks FIRST so existing booking stays protected if the new slot races.
  try {
    await SlotLock.insertMany(
      buckets.map((bucketStartUtc) => ({
        memberId: appointment.memberId,
        bucketStartUtc,
        bucketMinutes: BOOKING_RULES.slotBucketMinutes,
        appointmentId: appointment._id,
        attemptId,
      })),
      { ordered: true }
    );
  } catch (err) {
    await SlotLock.deleteMany({ attemptId }).catch(() => {});
    if (err && err.code === 11000) throw buildConflictError('Target reschedule slot is already occupied.');
    throw err;
  }

  // Release prior locks for this appointment that are not part of the new attemptId.
  await SlotLock.deleteMany({ appointmentId: appointment._id, attemptId: { $ne: attemptId } });

  appointment.startUtc = newStartUtc;
  appointment.endUtc = newEndUtc;
  appointment.bufferEndUtc = newBufferEndUtc;
  appointment.status = 'Rescheduled';
  appointment.decisionBy = actor._id;
  appointment.decisionAt = new Date();
  if (meetingLocationOrLink) appointment.meetingLocationOrLink = meetingLocationOrLink;
  if (adminNotes) appointment.adminNotes = adminNotes;
  appointment.icsSequence = (appointment.icsSequence || 0) + 1;
  // Reset reminders so new time receives 24h & 1h alerts.
  appointment.reminder24hClaimedAt = null;
  appointment.reminder24hSentAt = null;
  appointment.reminder1hClaimedAt = null;
  appointment.reminder1hSentAt = null;
  appointment.statusHistory.push({
    status: 'Rescheduled',
    changedBy: actor.email,
    note: adminNotes || `Rescheduled to ${newStartUtc.toISOString()}`,
  });
  await appointment.save();

  await emailService.sendBookingConfirmedWithIcs(appointment, member, 'Meeting Rescheduled');
  return { appointment, member };
}

async function declineAppointment(appointmentId, actor, reason = '') {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    const err = new Error('Appointment not found.');
    err.statusCode = 404;
    throw err;
  }
  const member = await Member.findById(appointment.memberId);

  await SlotLock.deleteMany({ appointmentId: appointment._id });

  appointment.status = 'Declined';
  appointment.decisionBy = actor._id;
  appointment.decisionAt = new Date();
  if (reason) appointment.adminNotes = reason;
  appointment.icsSequence = (appointment.icsSequence || 0) + 1;
  appointment.statusHistory.push({
    status: 'Declined',
    changedBy: actor.email,
    note: reason || 'Declined by administrator.',
  });
  await appointment.save();

  if (member) {
    await emailService.sendBookingDeclinedEmail(appointment, member, reason);
  }
  return { appointment, member };
}

async function completeAppointment(appointmentId, actor, note = '') {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    const err = new Error('Appointment not found.');
    err.statusCode = 404;
    throw err;
  }

  appointment.status = 'Completed';
  if (note) appointment.adminNotes = note;
  appointment.statusHistory.push({
    status: 'Completed',
    changedBy: actor.email,
    note: note || 'Marked completed.',
  });
  await appointment.save();
  return appointment;
}

module.exports = {
  getAvailableSlots,
  createAppointment,
  approveAppointment,
  rescheduleAppointment,
  declineAppointment,
  completeAppointment,
};
