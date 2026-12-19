'use strict';

const path = require('path');
const express = require('express');
const compression = require('compression');
const morgan = require('morgan');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');

const env = require('./config/env');
const { buildHelmet, globalLimiter, sanitizeInput } = require('./middleware/security');
const { attachCsrfToken } = require('./middleware/csrf');
const { attachLocals } = require('./middleware/locals');
const { notFoundHandler, globalErrorHandler } = require('./middleware/errorHandler');

const seoRoutes = require('./routes/seo.routes');
const publicRoutes = require('./routes/public.routes');
const investorRoutes = require('./routes/investor.routes');
const bookingRoutes = require('./routes/booking.routes');
const adminRoutes = require('./routes/admin.routes');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY > 0 || process.env.VERCEL) {
    app.set('trust proxy', env.TRUST_PROXY > 0 ? env.TRUST_PROXY : 1);
  }

  // Silence default /favicon.ico 404s by serving our official PNG brand icon
  app.get('/favicon.ico', (req, res) => res.redirect(302, '/img/favicon-32.png'));

  // View engine: native EJS partials
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  // Compression & logging
  app.use(compression());
  app.use(morgan(env.isProd ? 'combined' : 'dev'));

  // Security headers (Helmet + CSP + optional HSTS)
  app.use(buildHelmet());

  // Static assets with cache headers (no session overhead)
  app.use(
    express.static(path.join(__dirname, '..', 'public'), {
      maxAge: env.isProd ? '7d' : 0,
      etag: true,
    })
  );

  // SEO / health endpoints (before session/rate-limit friction)
  app.use('/', seoRoutes);

  // Rate limiting
  app.use(globalLimiter);

  // Body parsing & NoSQL/prototype-pollution sanitisation
  app.use(express.urlencoded({ extended: false, limit: '200kb' }));
  app.use(express.json({ limit: '200kb' }));
  app.use(sanitizeInput);

  // Server-side sessions stored in MongoDB
  const sessionOptions = {
    name: env.SESSION_NAME,
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProd || env.FORCE_SECURE_COOKIES,
      maxAge: env.SESSION_MAX_AGE_MS,
    },
  };

  if (mongoose.connection.readyState === 1) {
    sessionOptions.store = MongoStore.create({
      client: mongoose.connection.getClient(),
      collectionName: 'sessions',
      ttl: Math.floor(env.SESSION_MAX_AGE_MS / 1000),
      autoRemove: 'native',
    });
  } else {
    sessionOptions.store = MongoStore.create({
      mongoUrl: env.MONGODB_URI,
      collectionName: 'sessions',
      ttl: Math.floor(env.SESSION_MAX_AGE_MS / 1000),
      autoRemove: 'native',
    });
  }

  app.use(session(sessionOptions));

  // CSRF token & shared view locals
  app.use(attachCsrfToken);
  app.use(attachLocals);

  // Routers
  app.use('/', publicRoutes);
  app.use('/investors', investorRoutes);
  app.use('/book-a-meeting', bookingRoutes);
  app.use('/admin', adminRoutes);

  // Error handling
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}

let cachedAppPromise = null;

async function vercelHandler(req, res) {
  if (!cachedAppPromise) {
    const { connectDB } = require('./config/db');
    cachedAppPromise = connectDB()
      .then(() => createApp())
      .catch((err) => {
        cachedAppPromise = null;
        throw err;
      });
  }
  const app = await cachedAppPromise;
  return app(req, res);
}

vercelHandler.createApp = createApp;

module.exports = vercelHandler;
