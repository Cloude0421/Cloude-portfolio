'use strict';

const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const session = require('express-session');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const flash = require('connect-flash');
const methodOverride = require('method-override');
const rateLimit = require('express-rate-limit');
const fs = require('fs');

const appConfig = require('./config/app');
const logger = require('./src/utils/logger');
const routes = require('./src/routes');

const app = express();

// ============================================================
// SECURITY MIDDLEWARE
// ============================================================
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://cdnjs.cloudflare.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));

// Rate limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false
});
app.use(globalLimiter);

// ============================================================
// BASIC MIDDLEWARE
// ============================================================
app.use(cors({ origin: false }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(methodOverride('_method'));
app.use(methodOverride((req) => {
  if (req.body && typeof req.body === 'object' && '_method' in req.body) {
    const method = req.body._method;
    delete req.body._method;
    return method;
  }
}));

// ============================================================
// LOGGING
// ============================================================
const accessLogStream = fs.createWriteStream(
  path.join(__dirname, 'logs', 'access.log'),
  { flags: 'a' }
);
app.use(morgan('combined', { stream: accessLogStream }));
if (appConfig.env !== 'production') {
  app.use(morgan('dev'));
}

// ============================================================
// SESSION
// ============================================================
app.use(session({
  secret: appConfig.session.secret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: appConfig.session.secure,
    httpOnly: appConfig.session.httpOnly,
    sameSite: appConfig.session.sameSite,
    maxAge: appConfig.session.maxAge
  },
  name: 'kalinga.sid'
}));

app.use(flash());

// ============================================================
// VIEW ENGINE
// ============================================================
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout extractScripts', true);
app.set('layout extractStyles', true);
app.set('layout', 'layouts/main');

// ============================================================
// STATIC FILES
// ============================================================
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: appConfig.env === 'production' ? '1d' : 0,
  etag: true
}));

// ============================================================
// GLOBAL TEMPLATE VARIABLES
// ============================================================
app.use((req, res, next) => {
  res.locals.systemName = appConfig.system.name;
  res.locals.lguName = appConfig.system.lguName;
  res.locals.officeName = appConfig.system.officeName;
  res.locals.currentUser = req.session?.user || null;
  res.locals.currentPath = req.path;
  res.locals.flashError = req.flash('error');
  res.locals.flashSuccess = req.flash('success');
  res.locals.flashInfo = req.flash('info');
  res.locals.moment = require('moment');
  next();
});

// ============================================================
// ROUTES
// ============================================================
app.use('/', routes);

// ============================================================
// 404 HANDLER
// ============================================================
app.use((req, res) => {
  res.status(404).render('partials/404', {
    title: 'Page Not Found',
    layout: req.session?.user ? 'layouts/main' : 'layouts/auth'
  });
});

// ============================================================
// ERROR HANDLER
// ============================================================
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', { message: err.message, stack: err.stack, url: req.url });

  if (err.code === 'EBADCSRFTOKEN') {
    req.flash('error', 'Invalid form submission. Please try again.');
    return res.redirect('back');
  }

  if (err.name === 'MulterError') {
    req.flash('error', `File upload error: ${err.message}`);
    return res.redirect('back');
  }

  const status = err.status || 500;
  res.status(status).render('partials/error', {
    title: 'Error',
    layout: req.session?.user ? 'layouts/main' : 'layouts/auth',
    error: appConfig.env === 'development' ? err : { message: 'An unexpected error occurred.' }
  });
});

module.exports = app;
