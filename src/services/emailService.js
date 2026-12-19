'use strict';

const env = require('../config/env');
const { getTransporter } = require('../config/mailer');
const {
  BRAND,
  APPOINTMENT_PURPOSES,
  MEETING_MODES,
  UPSI_DISCLAIMER_TEXT,
} = require('../config/constants');
const { formatDateTime } = require('../utils/dateTime');
const { generateAppointmentIcs } = require('./icsService');

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLabel(list, value) {
  return list.find((item) => item.value === value)?.label || value;
}

function wrapCorporateHtml(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#F5F7FA;font-family:Inter,Arial,sans-serif;color:#1F2937;">
  <div style="max-width:620px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E0EA;border-top:4px solid #B8923A;">
    <div style="background:#0B1F3A;padding:18px 24px;color:#FFFFFF;">
      <div style="font-family:Georgia,serif;font-size:20px;font-weight:700;">${escapeHtml(BRAND.legalName)}</div>
      <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#D9C082;margin-top:2px;">${escapeHtml(BRAND.tagline)}</div>
    </div>
    <div style="padding:24px;">
      <h1 style="font-family:Georgia,serif;font-size:20px;color:#0B1F3A;margin:0 0 16px;">${escapeHtml(title)}</h1>
      ${bodyHtml}
      <hr style="border:none;border-top:1px solid #D8E0EA;margin:24px 0 14px;" />
      <p style="font-size:12px;color:#6B7280;margin:0;line-height:1.5;">
        ${escapeHtml(UPSI_DISCLAIMER_TEXT)}
      </p>
    </div>
  </div>
</body>
</html>`;
}

async function sendMailSafe(mailOptions) {
  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      ...mailOptions,
    });
    if (!env.smtpConfigured) {
      console.log(`[email:dev] To=${mailOptions.to} | Subject="${mailOptions.subject}"`);
    }
    return info;
  } catch (err) {
    console.error(`[email] Delivery error for ${mailOptions.to}:`, err.message);
    return null;
  }
}

function detailsTableHtml(appointment, member) {
  const tz = appointment.visitorTimezone || 'Asia/Kolkata';
  const istTime = formatDateTime(appointment.startUtc, 'Asia/Kolkata') + ' IST';
  const localTime = formatDateTime(appointment.startUtc, tz) + ` (${tz})`;
  return `
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;">
      <tr><td style="padding:6px 0;color:#6B7280;width:38%;">Reference ID</td><td style="padding:6px 0;font-weight:700;color:#0B1F3A;">${escapeHtml(appointment.referenceId)}</td></tr>
      <tr><td style="padding:6px 0;color:#6B7280;">Status</td><td style="padding:6px 0;">${escapeHtml(appointment.status)}</td></tr>
      <tr><td style="padding:6px 0;color:#6B7280;">Host</td><td style="padding:6px 0;">${escapeHtml(member.name)} — ${escapeHtml(member.designation)}</td></tr>
      <tr><td style="padding:6px 0;color:#6B7280;">Purpose</td><td style="padding:6px 0;">${escapeHtml(getLabel(APPOINTMENT_PURPOSES, appointment.purpose))}</td></tr>
      <tr><td style="padding:6px 0;color:#6B7280;">Meeting Mode</td><td style="padding:6px 0;">${escapeHtml(getLabel(MEETING_MODES, appointment.mode))}</td></tr>
      <tr><td style="padding:6px 0;color:#6B7280;">Date &amp; Time (Your TZ)</td><td style="padding:6px 0;">${escapeHtml(localTime)}</td></tr>
      <tr><td style="padding:6px 0;color:#6B7280;">Date &amp; Time (IST)</td><td style="padding:6px 0;">${escapeHtml(istTime)}</td></tr>
      ${appointment.meetingLocationOrLink ? `<tr><td style="padding:6px 0;color:#6B7280;">Location / Link</td><td style="padding:6px 0;">${escapeHtml(appointment.meetingLocationOrLink)}</td></tr>` : ''}
    </table>
  `;
}

async function sendBookingSubmittedEmail(appointment, member) {
  const html = wrapCorporateHtml(
    'Meeting Request Received',
    `<p>Dear ${escapeHtml(appointment.visitor.name)},</p>
     <p>We have received your meeting request with <strong>${escapeHtml(member.name)}</strong>. This slot is temporarily held while our Executive Office reviews your request.</p>
     ${detailsTableHtml(appointment, member)}
     <p>You will receive a confirmation email with a calendar invite (.ics) once approved.</p>`
  );
  await sendMailSafe({
    to: appointment.visitor.email,
    subject: `[${appointment.referenceId}] Meeting Request Received — ${BRAND.legalName}`,
    html,
    text: `Dear ${appointment.visitor.name}, your meeting request (${appointment.referenceId}) with ${member.name} has been received and is pending approval.`,
  });
}

async function sendBookingConfirmedWithIcs(appointment, member, heading = 'Meeting Confirmed') {
  const ics = generateAppointmentIcs(appointment, member, 'REQUEST');
  const html = wrapCorporateHtml(
    heading,
    `<p>Dear ${escapeHtml(appointment.visitor.name)},</p>
     <p>Your meeting with <strong>${escapeHtml(member.name)}</strong> is confirmed. A calendar invitation (<code>.ics</code>) is attached.</p>
     ${detailsTableHtml(appointment, member)}`
  );
  await sendMailSafe({
    to: appointment.visitor.email,
    subject: `[${appointment.referenceId}] ${heading} — ${BRAND.legalName}`,
    html,
    text: `Your meeting (${appointment.referenceId}) with ${member.name} is confirmed for ${formatDateTime(appointment.startUtc, 'Asia/Kolkata')} IST.`,
    icalEvent: {
      filename: `${appointment.referenceId}.ics`,
      method: 'REQUEST',
      content: ics,
    },
  });
}

async function sendBookingDeclinedEmail(appointment, member, reason = '') {
  const ics = generateAppointmentIcs(appointment, member, 'CANCEL');
  const html = wrapCorporateHtml(
    'Meeting Request Update — Unable to Confirm',
    `<p>Dear ${escapeHtml(appointment.visitor.name)},</p>
     <p>Thank you for reaching out to ${escapeHtml(BRAND.legalName)}. We are unable to confirm meeting request <strong>${escapeHtml(appointment.referenceId)}</strong> for the requested slot.</p>
     ${reason ? `<p><strong>Note:</strong> ${escapeHtml(reason)}</p>` : ''}
     <p>You are welcome to select another available slot at <a href="${env.appOrigin}/book-a-meeting">${env.appOrigin}/book-a-meeting</a>.</p>`
  );
  await sendMailSafe({
    to: appointment.visitor.email,
    subject: `[${appointment.referenceId}] Meeting Request Declined — ${BRAND.legalName}`,
    html,
    text: `We are unable to confirm meeting ${appointment.referenceId}. ${reason}`,
    icalEvent: {
      filename: `${appointment.referenceId}-cancelled.ics`,
      method: 'CANCEL',
      content: ics,
    },
  });
}

async function sendHostAndIrNotification(appointment, member, eventLabel = 'New Meeting Booking') {
  const recipients = Array.from(
    new Set([member.email, env.IR_NOTIFICATION_EMAIL].filter(Boolean))
  ).join(', ');

  const html = wrapCorporateHtml(
    `${eventLabel}: ${appointment.referenceId}`,
    `<p><strong>Visitor:</strong> ${escapeHtml(appointment.visitor.name)} (${escapeHtml(appointment.visitor.designation)}, ${escapeHtml(appointment.visitor.organisation)})</p>
     <p><strong>Email / Phone:</strong> ${escapeHtml(appointment.visitor.email)} / ${escapeHtml(appointment.visitor.phone)}</p>
     <p><strong>Investor Type:</strong> ${escapeHtml(appointment.visitor.investorType)}</p>
     ${appointment.visitor.message ? `<p><strong>Message:</strong> ${escapeHtml(appointment.visitor.message)}</p>` : ''}
     ${detailsTableHtml(appointment, member)}
     <p><a href="${env.appOrigin}/admin/appointments/${appointment._id}">Open in Admin Panel &rarr;</a></p>`
  );

  await sendMailSafe({
    to: recipients,
    subject: `[Admin] ${eventLabel} — ${appointment.referenceId} (${appointment.status})`,
    html,
    text: `${eventLabel} ${appointment.referenceId} from ${appointment.visitor.name} (${appointment.visitor.organisation}).`,
  });
}

async function sendReminderEmail(appointment, member, windowLabel) {
  const html = wrapCorporateHtml(
    `Meeting Reminder (${windowLabel})`,
    `<p>Dear ${escapeHtml(appointment.visitor.name)},</p>
     <p>This is a reminder that your scheduled meeting with <strong>${escapeHtml(member.name)}</strong> begins in approximately <strong>${escapeHtml(windowLabel)}</strong>.</p>
     ${detailsTableHtml(appointment, member)}`
  );
  await sendMailSafe({
    to: appointment.visitor.email,
    cc: [member.email, env.IR_NOTIFICATION_EMAIL].filter(Boolean).join(', '),
    subject: `[Reminder ${windowLabel}] ${appointment.referenceId} — ${BRAND.legalName}`,
    html,
    text: `Reminder (${windowLabel}): Meeting ${appointment.referenceId} with ${member.name} at ${formatDateTime(appointment.startUtc, 'Asia/Kolkata')} IST.`,
  });
}

async function sendInquiryNotification(inquiry) {
  const to = inquiry.type === 'grievance' ? env.COMPANY_SECRETARY_EMAIL : env.IR_NOTIFICATION_EMAIL;
  const html = wrapCorporateHtml(
    `New ${inquiry.type.toUpperCase()} Inquiry: ${inquiry.referenceId}`,
    `<p><strong>From:</strong> ${escapeHtml(inquiry.name)} (${escapeHtml(inquiry.email)})</p>
     ${inquiry.phone ? `<p><strong>Phone:</strong> ${escapeHtml(inquiry.phone)}</p>` : ''}
     ${inquiry.organisation ? `<p><strong>Organisation:</strong> ${escapeHtml(inquiry.organisation)}</p>` : ''}
     <p><strong>Subject:</strong> ${escapeHtml(inquiry.subject)}</p>
     <p><strong>Message:</strong><br/>${escapeHtml(inquiry.message)}</p>`
  );
  await sendMailSafe({
    to,
    subject: `[${inquiry.referenceId}] ${inquiry.type.toUpperCase()}: ${inquiry.subject}`,
    html,
    text: `Inquiry ${inquiry.referenceId} from ${inquiry.name} (${inquiry.email}): ${inquiry.message}`,
  });
}

module.exports = {
  sendBookingSubmittedEmail,
  sendBookingConfirmedWithIcs,
  sendBookingDeclinedEmail,
  sendHostAndIrNotification,
  sendReminderEmail,
  sendInquiryNotification,
};
