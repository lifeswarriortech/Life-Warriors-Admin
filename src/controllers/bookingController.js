'use strict';

const { validationResult } = require('express-validator');
const {
  APPOINTMENT_PURPOSES,
  MEETING_MODES,
  INVESTOR_TYPES,
  BOOKING_RULES,
  UPSI_DISCLAIMER_TEXT,
} = require('../config/constants');
const { Member, Appointment } = require('../models');
const bookingService = require('../services/bookingService');
const captchaService = require('../services/captchaService');
const { generateAppointmentIcs } = require('../services/icsService');
const { safeTimeZone, toYmd, formatDateTime } = require('../utils/dateTime');
const { addFlash } = require('../utils/flash');

function getWizard(req) {
  if (!req.session.bookingWizard) {
    req.session.bookingWizard = {
      purpose: '',
      memberSelection: 'any',
      dateYmd: toYmd(new Date(Date.now() + 2 * 86400000), BOOKING_RULES.defaultTimezone),
      visitorTimezone: BOOKING_RULES.defaultTimezone,
      startUtcIso: '',
      mode: 'video',
      visitor: {},
    };
  }
  return req.session.bookingWizard;
}

function getLabel(list, value) {
  return list.find((item) => item.value === value)?.label || value;
}

async function resolveSelectedMember(memberSelection) {
  if (!memberSelection || memberSelection === 'any') return null;
  return Member.findOne({ isActive: true, isBookable: true, slug: memberSelection }).lean();
}

async function renderWizard(req, res, next) {
  try {
    const wizard = getWizard(req);

    // Support direct deep links: /book-a-meeting?member=chief-financial-officer&purpose=analyst_institutional
    if (req.query.member) {
      const m = await Member.findOne({ isActive: true, isBookable: true, slug: String(req.query.member) }).lean();
      if (m) wizard.memberSelection = m.slug;
    }
    if (req.query.purpose && APPOINTMENT_PURPOSES.some((p) => p.value === req.query.purpose)) {
      wizard.purpose = String(req.query.purpose);
    }

    let step = Number.parseInt(req.query.step || '1', 10);
    if (Number.isNaN(step) || step < 1 || step > 5) step = 1;

    // If user jumped in from a "Meet [Name]" link without a step query, start at Step 1 with member preselected.
    // Guard steps that depend on earlier selections.
    if (step >= 2 && !wizard.purpose) step = 1;
    if (step >= 4 && !wizard.startUtcIso) step = 3;
    if (step >= 5 && (!wizard.visitor || !wizard.visitor.email)) step = 4;

    const bookableMembers = await Member.find({ isActive: true, isBookable: true })
      .sort({ sortOrder: 1 })
      .lean();

    const selectedMember = await resolveSelectedMember(wizard.memberSelection);

    let availableSlots = [];
    if (step === 3) {
      const slotResult = await bookingService.getAvailableSlots({
        memberSelection: wizard.memberSelection,
        dateYmd: wizard.dateYmd,
        visitorTimezone: wizard.visitorTimezone,
      });
      availableSlots = slotResult.slots;
    }

    const captcha = step === 5 ? captchaService.createChallenge() : null;
    const minDateYmd = toYmd(new Date(Date.now() + BOOKING_RULES.minLeadHours * 3600000), 'Asia/Kolkata');
    const maxDateYmd = toYmd(new Date(Date.now() + BOOKING_RULES.maxAdvanceDays * 86400000), 'Asia/Kolkata');

    res.render('pages/book-meeting', {
      pageTitle: 'Book a Meeting',
      metaDescription: 'Schedule an investor, analyst, partnership, media, or site-visit meeting with Life Warriors Limited leadership.',
      canonicalUrl: `${res.locals.appOrigin}/book-a-meeting`,
      step,
      wizard,
      purposes: APPOINTMENT_PURPOSES,
      modes: MEETING_MODES,
      investorTypes: INVESTOR_TYPES,
      timezones: BOOKING_RULES.supportedTimezones,
      bookableMembers,
      selectedMember,
      availableSlots,
      captcha,
      minDateYmd,
      maxDateYmd,
      maxMessageLength: BOOKING_RULES.maxMessageLength,
      upsiText: UPSI_DISCLAIMER_TEXT,
      fieldErrors: {},
      summary: step === 5
        ? {
            purposeLabel: getLabel(APPOINTMENT_PURPOSES, wizard.purpose),
            memberLabel: selectedMember
              ? `${selectedMember.name} (${selectedMember.designation})`
              : 'Any Available Member (IR / Executive Pool)',
            approvalLabel:
              selectedMember && selectedMember.approvalPolicy === 'manual'
                ? 'Requires manual Executive Office approval'
                : 'Auto-confirmed upon submission',
            modeLabel: getLabel(MEETING_MODES, wizard.mode),
            localTime: formatDateTime(wizard.startUtcIso, wizard.visitorTimezone),
            istTime: formatDateTime(wizard.startUtcIso, 'Asia/Kolkata'),
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
}

async function handleStep1(req, res) {
  const wizard = getWizard(req);
  const purpose = String(req.body.purpose || '');
  if (!APPOINTMENT_PURPOSES.some((p) => p.value === purpose)) {
    addFlash(req, 'error', 'Please select a valid meeting purpose.');
    return res.redirect('/book-a-meeting?step=1');
  }
  wizard.purpose = purpose;
  return res.redirect('/book-a-meeting?step=2');
}

async function handleStep2(req, res) {
  const wizard = getWizard(req);
  const memberSelection = String(req.body.memberSelection || 'any');
  if (memberSelection !== 'any') {
    const exists = await Member.findOne({ isActive: true, isBookable: true, slug: memberSelection }).lean();
    if (!exists) {
      addFlash(req, 'error', 'Please choose an available company member.');
      return res.redirect('/book-a-meeting?step=2');
    }
  }
  if (wizard.memberSelection !== memberSelection) {
    wizard.startUtcIso = '';
  }
  wizard.memberSelection = memberSelection;
  return res.redirect('/book-a-meeting?step=3');
}

async function handleStep3(req, res) {
  const wizard = getWizard(req);
  const dateYmd = String(req.body.dateYmd || '');
  const visitorTimezone = safeTimeZone(req.body.visitorTimezone);
  const startUtcIso = String(req.body.startUtcIso || '');
  const mode = String(req.body.mode || 'video');

  if (!MEETING_MODES.some((m) => m.value === mode)) {
    addFlash(req, 'error', 'Please select a valid meeting mode.');
    return res.redirect('/book-a-meeting?step=3');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) {
    addFlash(req, 'error', 'Please choose a valid meeting date.');
    return res.redirect('/book-a-meeting?step=3');
  }

  const parsedStart = new Date(startUtcIso);
  if (Number.isNaN(parsedStart.getTime())) {
    addFlash(req, 'error', 'Please select an available time slot.');
    return res.redirect('/book-a-meeting?step=3');
  }

  wizard.dateYmd = dateYmd;
  wizard.visitorTimezone = visitorTimezone;
  wizard.startUtcIso = parsedStart.toISOString();
  wizard.mode = mode;
  return res.redirect('/book-a-meeting?step=4');
}

async function handleStep4(req, res, next) {
  try {
    const wizard = getWizard(req);
    const errors = validationResult(req);

    const visitor = {
      name: String(req.body.name || '').trim(),
      organisation: String(req.body.organisation || '').trim(),
      designation: String(req.body.designation || '').trim(),
      email: String(req.body.email || '').trim().toLowerCase(),
      phone: String(req.body.phone || '').trim(),
      investorType: String(req.body.investorType || '').trim(),
      message: String(req.body.message || '').trim().slice(0, BOOKING_RULES.maxMessageLength),
    };
    wizard.visitor = visitor;

    if (!errors.isEmpty()) {
      const fieldErrors = {};
      errors.array().forEach((e) => {
        if (!fieldErrors[e.path]) fieldErrors[e.path] = e.msg;
      });
      const bookableMembers = await Member.find({ isActive: true, isBookable: true }).sort({ sortOrder: 1 }).lean();
      const selectedMember = await resolveSelectedMember(wizard.memberSelection);

      return res.status(400).render('pages/book-meeting', {
        pageTitle: 'Book a Meeting — Your Details',
        step: 4,
        wizard,
        purposes: APPOINTMENT_PURPOSES,
        modes: MEETING_MODES,
        investorTypes: INVESTOR_TYPES,
        timezones: BOOKING_RULES.supportedTimezones,
        bookableMembers,
        selectedMember,
        availableSlots: [],
        captcha: null,
        minDateYmd: '',
        maxDateYmd: '',
        maxMessageLength: BOOKING_RULES.maxMessageLength,
        upsiText: UPSI_DISCLAIMER_TEXT,
        fieldErrors,
        summary: null,
      });
    }

    return res.redirect('/book-a-meeting?step=5');
  } catch (err) {
    return next(err);
  }
}

async function handleConfirm(req, res, next) {
  try {
    const wizard = getWizard(req);
    if (!wizard.purpose || !wizard.startUtcIso || !wizard.visitor?.email) {
      addFlash(req, 'error', 'Your booking session expired. Please start again.');
      return res.redirect('/book-a-meeting?step=1');
    }

    const consentGiven = req.body.consentGiven === 'on' || req.body.consentGiven === 'true';
    const upsiAcknowledged = req.body.upsiAcknowledged === 'on' || req.body.upsiAcknowledged === 'true';

    if (!consentGiven || !upsiAcknowledged) {
      addFlash(req, 'error', 'You must accept the privacy consent and UPSI disclaimer to confirm.');
      return res.redirect('/book-a-meeting?step=5');
    }

    const captchaOk = await captchaService.verifyChallenge({
      turnstileResponse: req.body['cf-turnstile-response'],
      captchaToken: req.body.captchaToken,
      captchaAnswer: req.body.captchaAnswer,
      remoteIp: req.ip,
    });

    if (!captchaOk) {
      addFlash(req, 'error', 'Security verification (CAPTCHA) failed. Please try again.');
      return res.redirect('/book-a-meeting?step=5');
    }

    const { appointment } = await bookingService.createAppointment(
      {
        purpose: wizard.purpose,
        memberSelection: wizard.memberSelection,
        startUtcIso: wizard.startUtcIso,
        visitorTimezone: wizard.visitorTimezone,
        mode: wizard.mode,
        visitor: wizard.visitor,
        consentGiven: true,
        upsiAcknowledged: true,
        captchaVerified: true,
      },
      { ip: req.ip }
    );

    if (!Array.isArray(req.session.confirmedBookingRefs)) {
      req.session.confirmedBookingRefs = [];
    }
    req.session.confirmedBookingRefs.push(appointment.referenceId);
    req.session.bookingWizard = null;

    return res.redirect(`/book-a-meeting/confirmation/${encodeURIComponent(appointment.referenceId)}`);
  } catch (err) {
    if (err.code === 'SLOT_CONFLICT') {
      addFlash(req, 'warning', err.message);
      return res.redirect('/book-a-meeting?step=3');
    }
    return next(err);
  }
}

async function getSlotsApi(req, res, next) {
  try {
    const { member = 'any', date, tz } = req.query;
    const result = await bookingService.getAvailableSlots({
      memberSelection: String(member),
      dateYmd: String(date || ''),
      visitorTimezone: String(tz || BOOKING_RULES.defaultTimezone),
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function renderConfirmation(req, res, next) {
  try {
    const ref = String(req.params.ref || '').toUpperCase();
    const allowedRefs = req.session.confirmedBookingRefs || [];
    const isAdmin = Boolean(req.session.user);

    if (!isAdmin && !allowedRefs.includes(ref)) {
      return res.status(403).render('pages/error', {
        statusCode: 403,
        heading: 'Access Restricted',
        message: 'For visitor privacy, booking confirmations can only be viewed in the browser session that created the request. Please check your confirmation email.',
      });
    }

    const appointment = await Appointment.findOne({ referenceId: ref }).lean();
    if (!appointment) {
      return res.status(404).render('pages/error', {
        statusCode: 404,
        heading: 'Booking Not Found',
        message: 'No booking matches that reference ID.',
      });
    }

    const member = await Member.findById(appointment.memberId).lean();

    res.render('pages/book-meeting', {
      pageTitle: `Booking ${appointment.referenceId}`,
      robotsContent: 'noindex, nofollow',
      step: 'confirmation',
      appointment,
      member,
      purposeLabel: getLabel(APPOINTMENT_PURPOSES, appointment.purpose),
      modeLabel: getLabel(MEETING_MODES, appointment.mode),
      localTime: formatDateTime(appointment.startUtc, appointment.visitorTimezone),
      istTime: formatDateTime(appointment.startUtc, 'Asia/Kolkata'),
      upsiText: UPSI_DISCLAIMER_TEXT,
    });
  } catch (err) {
    next(err);
  }
}

async function downloadIcs(req, res, next) {
  try {
    const ref = String(req.params.ref || '').toUpperCase();
    const allowedRefs = req.session.confirmedBookingRefs || [];
    const isAdmin = Boolean(req.session.user);

    if (!isAdmin && !allowedRefs.includes(ref)) {
      return res.status(403).send('Forbidden');
    }

    const appointment = await Appointment.findOne({ referenceId: ref }).lean();
    if (!appointment) return res.status(404).send('Not found');

    const member = await Member.findById(appointment.memberId).lean();
    const method = appointment.status === 'Declined' ? 'CANCEL' : 'REQUEST';
    const ics = generateAppointmentIcs(appointment, member, method);

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${appointment.referenceId}.ics"`);
    res.send(ics);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  renderWizard,
  handleStep1,
  handleStep2,
  handleStep3,
  handleStep4,
  handleConfirm,
  getSlotsApi,
  renderConfirmation,
  downloadIcs,
};
