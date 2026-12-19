'use strict';

const { Appointment, Member } = require('../../models');
const { APPOINTMENT_STATUSES, APPOINTMENT_PURPOSES, MEETING_MODES } = require('../../config/constants');
const bookingService = require('../../services/bookingService');
const { recordAudit } = require('../../services/auditService');
const { addFlash } = require('../../utils/flash');
const { zonedWallTimeToUtc } = require('../../utils/dateTime');

async function listAppointments(req, res, next) {
  try {
    const status = String(req.query.status || '');
    const filter = {};
    if (APPOINTMENT_STATUSES.includes(status)) {
      filter.status = status;
    }

    const appointments = await Appointment.find(filter)
      .populate('memberId', 'name designation')
      .sort({ startUtc: -1 })
      .limit(200)
      .lean();

    res.render('admin/appointments', {
      pageTitle: 'Manage Appointments',
      adminSection: 'appointments',
      robotsContent: 'noindex, nofollow',
      appointments,
      statuses: APPOINTMENT_STATUSES,
      selectedStatus: status,
      purposes: APPOINTMENT_PURPOSES,
      modes: MEETING_MODES,
    });
  } catch (err) {
    next(err);
  }
}

async function viewAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('memberId', 'name designation email approvalPolicy')
      .lean();

    if (!appointment) {
      addFlash(req, 'error', 'Appointment not found.');
      return res.redirect('/admin/appointments');
    }

    return res.render('admin/appointment-detail', {
      pageTitle: `Appointment ${appointment.referenceId}`,
      adminSection: 'appointments',
      robotsContent: 'noindex, nofollow',
      appointment,
      purposes: APPOINTMENT_PURPOSES,
      modes: MEETING_MODES,
    });
  } catch (err) {
    return next(err);
  }
}

async function approve(req, res, next) {
  try {
    const { appointment } = await bookingService.approveAppointment(req.params.id, req.user, {
      adminNotes: String(req.body.adminNotes || '').trim(),
      meetingLocationOrLink: String(req.body.meetingLocationOrLink || '').trim(),
    });
    await recordAudit({
      actor: req.user,
      req,
      action: 'APPOINTMENT_APPROVED',
      entityType: 'Appointment',
      entityId: appointment._id,
      summary: `Approved meeting ${appointment.referenceId}.`,
    });
    addFlash(req, 'success', `Meeting ${appointment.referenceId} approved and .ics invite dispatched.`);
    return res.redirect(`/admin/appointments/${req.params.id}`);
  } catch (err) {
    return next(err);
  }
}

async function reschedule(req, res, next) {
  try {
    const dateYmd = String(req.body.newDateYmd || '');
    const timeHm = String(req.body.newTimeHm || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd) || !/^\d{2}:\d{2}$/.test(timeHm)) {
      addFlash(req, 'error', 'Provide a valid date and time (IST) to reschedule.');
      return res.redirect(`/admin/appointments/${req.params.id}`);
    }
    const newStartUtc = zonedWallTimeToUtc(dateYmd, timeHm, 'Asia/Kolkata');

    const { appointment } = await bookingService.rescheduleAppointment(req.params.id, req.user, {
      newStartUtcIso: newStartUtc.toISOString(),
      meetingLocationOrLink: String(req.body.meetingLocationOrLink || '').trim(),
      adminNotes: String(req.body.adminNotes || '').trim(),
    });
    await recordAudit({
      actor: req.user,
      req,
      action: 'APPOINTMENT_RESCHEDULED',
      entityType: 'Appointment',
      entityId: appointment._id,
      summary: `Rescheduled meeting ${appointment.referenceId} to ${dateYmd} ${timeHm} IST.`,
    });
    addFlash(req, 'success', `Meeting ${appointment.referenceId} rescheduled and updated .ics sent.`);
    return res.redirect(`/admin/appointments/${req.params.id}`);
  } catch (err) {
    if (err.code === 'SLOT_CONFLICT') {
      addFlash(req, 'error', err.message);
      return res.redirect(`/admin/appointments/${req.params.id}`);
    }
    return next(err);
  }
}

async function decline(req, res, next) {
  try {
    const reason = String(req.body.reason || '').trim();
    const { appointment } = await bookingService.declineAppointment(req.params.id, req.user, reason);
    await recordAudit({
      actor: req.user,
      req,
      action: 'APPOINTMENT_DECLINED',
      entityType: 'Appointment',
      entityId: appointment._id,
      summary: `Declined meeting ${appointment.referenceId}.`,
    });
    addFlash(req, 'info', `Meeting ${appointment.referenceId} declined and slot released.`);
    return res.redirect(`/admin/appointments/${req.params.id}`);
  } catch (err) {
    return next(err);
  }
}

async function complete(req, res, next) {
  try {
    const note = String(req.body.adminNotes || '').trim();
    const appointment = await bookingService.completeAppointment(req.params.id, req.user, note);
    await recordAudit({
      actor: req.user,
      req,
      action: 'APPOINTMENT_COMPLETED',
      entityType: 'Appointment',
      entityId: appointment._id,
      summary: `Marked meeting ${appointment.referenceId} completed.`,
    });
    addFlash(req, 'success', `Meeting ${appointment.referenceId} marked completed.`);
    return res.redirect(`/admin/appointments/${req.params.id}`);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listAppointments,
  viewAppointment,
  approve,
  reschedule,
  decline,
  complete,
};
