'use strict';

const env = require('../config/env');

function notFoundHandler(req, res) {
  res.status(404).render('pages/error', {
    pageTitle: 'Page Not Found',
    robotsContent: 'noindex, nofollow',
    statusCode: 404,
    heading: 'Page Not Found',
    message: 'The page or regulatory document you requested could not be found.',
  });
}

// eslint-disable-next-line no-unused-vars
function globalErrorHandler(err, req, res, next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'An unexpected server error occurred.';

  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 400;
    message = 'Uploaded file exceeds the maximum allowed size limit.';
  }

  if (statusCode >= 500) {
    console.error('[error]', JSON.stringify({
      requestId: req.id || '',
      method: req.method,
      url: req.originalUrl,
      statusCode,
      message: err.message,
    }));
    if (env.isProd) {
      message = `An internal server error occurred (Ref: ${req.id || 'N/A'}). Please try again later.`;
    }
  }

  if (req.path.startsWith('/book-a-meeting/api/')) {
    return res.status(statusCode).json({ error: message });
  }

  return res.status(statusCode).render('pages/error', {
    pageTitle: `Error ${statusCode}`,
    robotsContent: 'noindex, nofollow',
    statusCode,
    heading: statusCode === 403 ? 'Access Denied' : statusCode === 400 ? 'Invalid Request' : 'Something Went Wrong',
    message,
  });
}

module.exports = {
  notFoundHandler,
  globalErrorHandler,
};
