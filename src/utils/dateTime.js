'use strict';

const { BOOKING_RULES } = require('../config/constants');

function isValidTimeZone(tz) {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function safeTimeZone(tz) {
  if (tz && isValidTimeZone(tz)) return tz;
  return BOOKING_RULES.defaultTimezone;
}

/**
 * Returns timezone offset in minutes (UTC -> target TZ) for a specific UTC instant.
 * Positive for east of UTC (e.g., Asia/Kolkata = +330).
 */
function getTimeZoneOffsetMinutes(dateUtc, timeZone) {
  const tz = safeTimeZone(timeZone);
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = dtf.formatToParts(dateUtc);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number.parseInt(p.value, 10);
  }
  const asUtc = Date.UTC(map.year, map.month - 1, map.day, map.hour, map.minute, map.second);
  return Math.round((asUtc - dateUtc.getTime()) / 60000);
}

/**
 * Converts wall-clock date ("YYYY-MM-DD") and time ("HH:mm") in a named IANA timezone
 * to an exact UTC Date object without external timezone libraries.
 */
function zonedWallTimeToUtc(dateYmd, timeHm, timeZone) {
  const tz = safeTimeZone(timeZone);
  const [year, month, day] = dateYmd.split('-').map(Number);
  const [hour, minute] = timeHm.split(':').map(Number);
  const guessUtc = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
  const offset1 = getTimeZoneOffsetMinutes(guessUtc, tz);
  const adjusted1 = new Date(guessUtc.getTime() - offset1 * 60000);
  const offset2 = getTimeZoneOffsetMinutes(adjusted1, tz);
  if (offset1 !== offset2) {
    return new Date(guessUtc.getTime() - offset2 * 60000);
  }
  return adjusted1;
}

/**
 * Returns YYYY-MM-DD and dayOfWeek (0=Sun..6=Sat) for a date string evaluated in timeZone.
 */
function getDayOfWeekInZone(dateYmd, timeZone) {
  const utcNoon = zonedWallTimeToUtc(dateYmd, '12:00', timeZone);
  const shortDay = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTimeZone(timeZone),
    weekday: 'short',
  }).format(utcNoon);
  const map = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return map[shortDay] ?? utcNoon.getUTCDay();
}

function formatDate(dateInput, timeZone = BOOKING_RULES.defaultTimezone) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: safeTimeZone(timeZone),
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatTime(dateInput, timeZone = BOOKING_RULES.defaultTimezone) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: safeTimeZone(timeZone),
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function formatDateTime(dateInput, timeZone = BOOKING_RULES.defaultTimezone) {
  if (!dateInput) return '';
  return `${formatDate(dateInput, timeZone)}, ${formatTime(dateInput, timeZone)}`;
}

function enumerateBuckets(startUtc, endUtcExclusive, bucketMinutes = BOOKING_RULES.slotBucketMinutes) {
  const buckets = [];
  const stepMs = bucketMinutes * 60000;
  for (let ms = startUtc.getTime(); ms < endUtcExclusive.getTime(); ms += stepMs) {
    buckets.push(new Date(ms));
  }
  return buckets;
}

function toYmd(dateInput, timeZone = BOOKING_RULES.defaultTimezone) {
  const date = new Date(dateInput);
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTimeZone(timeZone),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return dtf.format(date);
}

module.exports = {
  isValidTimeZone,
  safeTimeZone,
  zonedWallTimeToUtc,
  getDayOfWeekInZone,
  formatDate,
  formatTime,
  formatDateTime,
  enumerateBuckets,
  toYmd,
};
