'use strict';

require('dotenv').config();

const express = require('express');
const path = require('path');
const session = require('express-session');
const flash = require('connect-flash');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const methodOverride = require('method-override');
const { engine } = require('express-handlebars');
const csrf = require('csurf');
const fs = require('fs');

const appConfig = require('./config/app');
const { testConnection } = require('./config/database');
const { helmetConfig, sanitizeInput, securityHeaders } = require('./src/middleware/security');
const { checkSessionTimeout } = require('./src/middleware/auth');
const helpers = require('./src/utils/helpers');

// Routes
const authRoutes = require('./src/routes/auth');
const dashboardRoutes = require('./src/routes/dashboard');
const clientRoutes = require('./src/routes/clients');
const applicationRoutes = require('./src/routes/applications');
const reportRoutes = require('./src/routes/reports');
const adminRoutes = require('./src/routes/admin');

const app = express();

// ============================================================
// SECURITY MIDDLEWARE
// ============================================================
app.use(helmetConfig);
app.use(securityHeaders);

// ============================================================
// LOGGING
// ============================================================
if (appConfig.env !== 'test') {
  const logStream = fs.createWriteStream(path.join(__dirname, 'logs', 'access.log'), { flags: 'a' });
  app.use(morgan('combined', { stream: logStream }));
  app.use(morgan('dev'));
}

// ============================================================
// BODY PARSING
// ============================================================
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(methodOverride('_method'));

// ============================================================
// STATIC FILES
// ============================================================
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: appConfig.env === 'production' ? '1d' : 0,
  etag: true
}));

// ============================================================
// SESSION CONFIGURATION
// ============================================================
app.use(session({
  secret: appConfig.sessionSecret || 'fallback-secret-change-in-production',
  resave: false,
  saveUninitialized: false,
  name: 'kalinga.sid',
  cookie: {
    secure: appConfig.env === 'production',
    httpOnly: true,
    maxAge: appConfig.sessionTimeout,
    sameSite: 'strict'
  }
}));

// ============================================================
// FLASH MESSAGES
// ============================================================
app.use(flash());

// ============================================================
// CSRF PROTECTION
// ============================================================
const csrfProtection = csrf({ cookie: false });
app.use(csrfProtection);

// Make CSRF token available to all views
app.use((req, res, next) => {
  res.locals.csrfToken = req.csrfToken();
  next();
});

// ============================================================
// INPUT SANITIZATION
// ============================================================
app.use(sanitizeInput);

// ============================================================
// SESSION TIMEOUT CHECK
// ============================================================
app.use(checkSessionTimeout);

// ============================================================
// HANDLEBARS TEMPLATE ENGINE
// ============================================================
app.engine('hbs', engine({
  extname: '.hbs',
  defaultLayout: 'main',
  layoutsDir: path.join(__dirname, 'views/layouts'),
  partialsDir: path.join(__dirname, 'views/partials'),
  helpers: {
    ...helpers,
    // Override isActive with request context
    isActive: function(path) {
      return false; // Handled per-request
    }
  },
  runtimeOptions: {
    allowProtoPropertiesByDefault: true,
    allowProtoMethodsByDefault: true
  }
}));

app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// ============================================================
// GLOBAL TEMPLATE VARIABLES
// ============================================================
app.use((req, res, next) => {
  res.locals.appName = appConfig.appName;
  res.locals.currentPath = req.path;
  res.locals.currentUser = req.session.user || null;
  res.locals.isAuthenticated = !!req.session.user;
  next();
});

// ============================================================
// ROUTES
// ============================================================

// Root redirect
app.get('/', (req, res) => {
  if (req.session.user) {
    if (req.session.user.role === appConfig.roles.CLIENT) {
      return res.redirect('/client/dashboard');
    }
    return res.redirect('/dashboard');
  }
  res.redirect('/auth/login');
});

// Auth routes
app.use('/auth', authRoutes);

// Dashboard routes
app.use('/dashboard', dashboardRoutes);
app.use('/', dashboardRoutes); // For /client/dashboard

// Client management
app.use('/clients', clientRoutes);

// Applications
app.use('/applications', applicationRoutes);

// Reports
app.use('/reports', reportRoutes);

// Admin routes (users, audit logs, profile, services, notifications)
app.use('/admin', adminRoutes);

// Redirect /audit-logs to /admin/audit-logs
app.get('/audit-logs', (req, res) => res.redirect('/admin/audit-logs'));
app.get('/audit-logs/:id', (req, res) => res.redirect(`/admin/audit-logs/${req.params.id}`));

// ============================================================
// ERROR HANDLING
// ============================================================

// CSRF Error
app.use((err, req, res, next) => {
  if (err.code === 'EBADCSRFTOKEN') {
    req.flash('error', 'Invalid form submission. Please try again.');
    return res.redirect('back');
  }
  next(err);
});

// 404 Handler
app.use((req, res) => {
  res.status(404).render('errors/404', {
    title: '404 - Page Not Found',
    layout: req.session.user ? 'main' : 'public',
    currentUser: req.session.user
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Application error:', err.stack);
  const statusCode = err.status || 500;
  res.status(statusCode).render('errors/404', {
    title: `${statusCode} - Error`,
    layout: req.session.user ? 'main' : 'public',
    currentUser: req.session.user,
    error: appConfig.env === 'development' ? err.message : 'An unexpected error occurred.'
  });
});

// ============================================================
// START SERVER
// ============================================================
async function startServer() {
  // Test database connection
  const dbConnected = await testConnection();
  if (!dbConnected) {
    console.warn('⚠️  Database not connected. System will run in limited mode.');
    console.warn('   Run: npm run db:migrate to set up the database');
  }

  const PORT = appConfig.port;
  app.listen(PORT, () => {
    console.log('');
    console.log('╔══════════════════════════════════════════════════════════╗');
    console.log('║          KALINGA-MSWDO SYSTEM - STARTED                  ║');
    console.log('║  Municipal Social Welfare and Development Office          ║');
    console.log('║  LGU Vinzons, Camarines Norte                            ║');
    console.log('╠══════════════════════════════════════════════════════════╣');
    console.log(`║  🌐 URL:      http://localhost:${PORT}                       ║`);
    console.log(`║  🔧 Mode:     ${appConfig.env.padEnd(46)}║`);
    console.log(`║  🗄️  Database: ${(dbConnected ? 'Connected ✅' : 'Not Connected ❌').padEnd(46)}║`);
    console.log('╠══════════════════════════════════════════════════════════╣');
    console.log('║  Default Login:                                          ║');
    console.log('║  Username: superadmin                                    ║');
    console.log('║  Password: Admin@2024!                                   ║');
    console.log('╚══════════════════════════════════════════════════════════╝');
    console.log('');
  });
}

startServer();

module.exports = app;
