'use strict';

const cron = require('node-cron');
const env = require('../config/env');
const { Appointment, Member } = require('../models');
const { sendReminderEmail } = require('./emailService');

let scheduledTask = null;

async function processWindow({ windowLabel, minMinutesAhead, maxMinutesAhead, claimField, sentField }) {
  const now = Date.now();
  const windowStart = new Date(now + minMinutesAhead * 60000);
  const windowEnd = new Date(now + maxMinutesAhead * 60000);
  const staleClaim = new Date(now - 15 * 60000);

  while (true) {
    // Atomic claim prevents duplicate reminders across horizontal replicas.
    const appointment = await Appointment.findOneAndUpdate(
      {
        status: { $in: ['Approved', 'Rescheduled'] },
        startUtc: { $gte: windowStart, $lte: windowEnd },
        [sentField]: null,
        $or: [{ [claimField]: null }, { [claimField]: { $lt: staleClaim } }],
      },
      { $set: { [claimField]: new Date() } },
      { new: true }
    );

    if (!appointment) break;

    try {
      const member = await Member.findById(appointment.memberId).lean();
      if (member) {
        await sendReminderEmail(appointment, member, windowLabel);
      }
      await Appointment.updateOne({ _id: appointment._id }, { $set: { [sentField]: new Date() } });
    } catch (err) {
      console.error(`[reminder] Failed for ${appointment.referenceId} (${windowLabel}):`, err.message);
      await Appointment.updateOne({ _id: appointment._id }, { $set: { [claimField]: null } });
    }
  }
}

async function runReminderSweep() {
  try {
    await processWindow({
      windowLabel: '24 hours',
      minMinutesAhead: 23 * 60,
      maxMinutesAhead: 24 * 60 + 15,
      claimField: 'reminder24hClaimedAt',
      sentField: 'reminder24hSentAt',
    });

    await processWindow({
      windowLabel: '1 hour',
      minMinutesAhead: 45,
      maxMinutesAhead: 75,
      claimField: 'reminder1hClaimedAt',
      sentField: 'reminder1hSentAt',
    });
  } catch (err) {
    console.error('[reminder] Sweep error:', err.message);
  }
}

function startReminderWorker() {
  if (!env.REMINDER_CRON_ENABLED) {
    console.log('[reminder] Worker disabled via REMINDER_CRON_ENABLED=false.');
    return;
  }
  if (scheduledTask) return;

  scheduledTask = cron.schedule(env.REMINDER_CRON_EXPRESSION, () => {
    runReminderSweep();
  });
  console.log(`[reminder] Cron scheduled (${env.REMINDER_CRON_EXPRESSION}).`);
}

function stopReminderWorker() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

module.exports = {
  startReminderWorker,
  stopReminderWorker,
  runReminderSweep,
};
