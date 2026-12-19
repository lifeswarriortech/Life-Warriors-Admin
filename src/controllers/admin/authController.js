'use strict';

const { User } = require('../../models');
const { recordAudit } = require('../../services/auditService');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

function formatMmSs(totalSeconds) {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function renderLogin(req, res) {
  if (req.session && req.session.userId) {
    return res.redirect('/admin');
  }

  const meta = req.session?.loginMeta || null;
  let lockedUntilMs = null;
  let loginError = '';
  let loginEmail = '';
  let attemptsRemaining = null;

  if (meta) {
    loginEmail = meta.email || '';
    loginError = meta.error || '';
    attemptsRemaining = meta.attemptsRemaining ?? null;
    if (meta.lockedUntilMs && meta.lockedUntilMs > Date.now()) {
      lockedUntilMs = meta.lockedUntilMs;
    }
    // Clear one-time error/attempts; keep lock timer alive until it expires.
    if (!lockedUntilMs) {
      delete req.session.loginMeta;
    } else {
      req.session.loginMeta = { email: loginEmail, lockedUntilMs };
    }
  }

  const remainingSeconds = lockedUntilMs ? Math.max(0, Math.ceil((lockedUntilMs - Date.now()) / 1000)) : 0;

  return res.render('admin/login', {
    pageTitle: 'Admin Sign In',
    robotsContent: 'noindex, nofollow',
    loginEmail,
    loginError,
    attemptsRemaining,
    lockedUntilMs,
    remainingFormatted: lockedUntilMs ? formatMmSs(remainingSeconds) : '',
    maxAttempts: MAX_FAILED_ATTEMPTS,
  });
}

async function handleLogin(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      req.session.loginMeta = {
        email,
        error: 'Both email and password are required.',
      };
      return res.redirect('/admin/login');
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.isActive) {
      req.session.loginMeta = {
        email,
        error: 'Invalid email or password. Please verify the exact email spelling and try again.',
      };
      return res.redirect('/admin/login');
    }

    if (user.isLocked()) {
      const lockedUntilMs = user.lockedUntil.getTime();
      const remainingSeconds = Math.ceil((lockedUntilMs - Date.now()) / 1000);
      req.session.loginMeta = {
        email,
        lockedUntilMs,
        error: `Account is temporarily locked due to repeated failed attempts. Please wait ${formatMmSs(remainingSeconds)} before trying again.`,
      };
      return res.redirect('/admin/login');
    }

    const match = await user.comparePassword(password);
    if (!match) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;

      if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        user.lockedUntil = new Date(Date.now() + LOCK_DURATION_MS);
        user.failedLoginAttempts = 0;
        await user.save();

        const lockedUntilMs = user.lockedUntil.getTime();
        await recordAudit({
          actor: { _id: user._id, email: user.email, role: user.role },
          req,
          action: 'LOGIN_LOCKED',
          entityType: 'User',
          entityId: user._id,
          summary: `Locked ${user.email} for 15 minutes after ${MAX_FAILED_ATTEMPTS} failed login attempts.`,
        });

        req.session.loginMeta = {
          email,
          lockedUntilMs,
          error: `Account locked for 15 minutes after ${MAX_FAILED_ATTEMPTS} failed attempts.`,
        };
        return res.redirect('/admin/login');
      }

      const remaining = MAX_FAILED_ATTEMPTS - user.failedLoginAttempts;
      await user.save();
      await recordAudit({
        actor: { _id: user._id, email: user.email, role: user.role },
        req,
        action: 'LOGIN_FAILED',
        entityType: 'User',
        entityId: user._id,
        summary: `Failed admin login attempt for ${user.email} (${remaining} remaining).`,
      });

      req.session.loginMeta = {
        email,
        attemptsRemaining: remaining,
        error: `Incorrect password. ${remaining} attempt(s) remaining before a 15-minute lock.`,
      };
      return res.redirect('/admin/login');
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date();
    await user.save();

    // Regenerate session ID to prevent session fixation attacks, and save before redirect.
    req.session.regenerate(async (err) => {
      if (err) return next(err);
      req.session.userId = user._id.toString();
      req.session.user = {
        id: user._id.toString(),
        email: user.email,
        role: user.role,
        name: user.name,
      };
      await recordAudit({
        actor: user,
        req,
        action: 'LOGIN_SUCCESS',
        entityType: 'User',
        entityId: user._id,
        summary: `${user.email} signed in (${user.role}).`,
      });
      return req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return res.redirect(user.role === 'founder' ? '/admin/appointments' : '/admin');
      });
    });
  } catch (err) {
    return next(err);
  }
}

async function handleLogout(req, res) {
  const actor = req.session?.user;
  if (actor) {
    await recordAudit({
      actor: { _id: actor.id, email: actor.email, role: actor.role },
      req,
      action: 'LOGOUT',
      entityType: 'User',
      entityId: actor.id,
      summary: `${actor.email} signed out.`,
    });
  }
  req.session.destroy(() => {
    res.redirect('/admin/login');
  });
}

module.exports = {
  renderLogin,
  handleLogin,
  handleLogout,
};
