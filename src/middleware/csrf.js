'use strict';

const { csrfSync } = require('csrf-sync');

const { generateToken, csrfSynchronisedProtection } = csrfSync({
  getTokenFromRequest: (req) => {
    if (req.body && req.body._csrf) return req.body._csrf;
    if (req.headers['x-csrf-token']) return req.headers['x-csrf-token'];
    if (req.query && req.query._csrf) return req.query._csrf;
    return undefined;
  },
  size: 64,
});

function attachCsrfToken(req, res, next) {
  res.locals.csrfToken = req.session ? generateToken(req) : '';
  next();
}

function verifyCsrf(req, res, next) {
  csrfSynchronisedProtection(req, res, (err) => {
    if (err) {
      err.statusCode = 403;
      err.message = 'Your form session expired or security token was invalid. Please refresh the page and try again.';
      return next(err);
    }
    return next();
  });
}

module.exports = {
  attachCsrfToken,
  verifyCsrf,
};
