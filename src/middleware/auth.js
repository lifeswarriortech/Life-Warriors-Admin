'use strict';

const { User } = require('../models');
const { ROLE_LABELS } = require('../config/constants');
const { addFlash } = require('../utils/flash');

async function requireAuth(req, res, next) {
  try {
    if (!req.session || !req.session.userId) {
      addFlash(req, 'warning', 'Please sign in to access the administration portal.');
      return res.redirect('/admin/login');
    }

    const user = await User.findById(req.session.userId).lean();
    if (!user || !user.isActive) {
      req.session.destroy(() => {});
      return res.redirect('/admin/login');
    }

    req.user = user;
    res.locals.currentUser = user;
    res.locals.roleLabels = ROLE_LABELS;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.redirect('/admin/login');
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).render('pages/error', {
        statusCode: 403,
        heading: 'Insufficient Permissions',
        message: 'Your administrative role does not permit access to this section.',
      });
    }
    return next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
};
