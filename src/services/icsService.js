'use strict';

const env = require('../config/env');
const { BRAND, MEETING_MODES, APPOINTMENT_PURPOSES, UPSI_DISCLAIMER_TEXT } = require('../config/constants');

function toIcsUtc(dateInput) {
  const d = new Date(dateInput);
  return (
    d.getUTCFullYear() +
    String(d.getUTCMonth() + 1).padStart(2, '0') +
    String(d.getUTCDate()).padStart(2, '0') +
    'T' +
    String(d.getUTCHours()).padStart(2, '0') +
    String(d.getUTCMinutes()).padStart(2, '0') +
    String(d.getUTCSeconds()).padStart(2, '0') +
    'Z'
  );
}

function escapeIcsText(str = '') {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldLine(line) {
  const limit = 73;
  if (line.length <= limit) return line;
  const parts = [];
  let remaining = line;
  while (remaining.length > limit) {
    parts.push(remaining.slice(0, limit));
    remaining = ' ' + remaining.slice(limit);
  }
  if (remaining.length > 0) parts.push(remaining);
  return parts.join('\r\n');
}

function labelFor(list, value) {
  const found = list.find((item) => item.value === value);
  return found ? found.label : value;
}

/**
 * Generates an RFC 5545 compliant iCalendar (.ics) invite or cancellation payload.
 */
function generateAppointmentIcs(appointment, member, method = 'REQUEST') {
  const purposeLabel = labelFor(APPOINTMENT_PURPOSES, appointment.purpose);
  const modeLabel = labelFor(MEETING_MODES, appointment.mode);
  const organizerEmail = env.IR_NOTIFICATION_EMAIL || 'lifewarriorsoffical@gmail.com';
  const status = method === 'CANCEL' ? 'CANCELLED' : 'CONFIRMED';

  const summary = `${BRAND.legalName} — ${purposeLabel} (${appointment.referenceId})`;
  const location =
    appointment.meetingLocationOrLink ||
    (appointment.mode === 'in_person'
      ? `${BRAND.legalName} Office, Patna, Bihar`
      : modeLabel);

  const descriptionLines = [
    `Reference ID: ${appointment.referenceId}`,
    `Host: ${member.name} (${member.designation})`,
    `Mode: ${modeLabel}`,
    `Purpose: ${purposeLabel}`,
    `Attendee: ${appointment.visitor.name} (${appointment.visitor.organisation})`,
    appointment.meetingLocationOrLink ? `Join / Location: ${appointment.meetingLocationOrLink}` : '',
    '',
    `Note: ${UPSI_DISCLAIMER_TEXT}`,
  ].filter(Boolean);

  const rawLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Life Warriors Limited//Corporate IR Booking//EN',
    'CALSCALE:GREGORIAN',
    `METHOD:${method}`,
    'BEGIN:VEVENT',
    `UID:${appointment.icsUid}`,
    `SEQUENCE:${appointment.icsSequence || 0}`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(appointment.startUtc)}`,
    `DTEND:${toIcsUtc(appointment.endUtc)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join('\n'))}`,
    `LOCATION:${escapeIcsText(location)}`,
    `STATUS:${status}`,
    `ORGANIZER;CN=${escapeIcsText(BRAND.legalName)}:mailto:${organizerEmail}`,
    `ATTENDEE;CN=${escapeIcsText(appointment.visitor.name)};RSVP=TRUE:mailto:${appointment.visitor.email}`,
    `ATTENDEE;CN=${escapeIcsText(member.name)};RSVP=FALSE:mailto:${member.email}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT60M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText('Reminder: ' + summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return rawLines.map(foldLine).join('\r\n') + '\r\n';
}

module.exports = {
  generateAppointmentIcs,
};
