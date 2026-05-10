'use strict';

require('dotenv').config();
const app = require('./app');
const appConfig = require('./config/app');
const logger = require('./src/utils/logger');
const fs = require('fs');
const path = require('path');

// Ensure required directories exist
const dirs = [
  './logs',
  './public/uploads/documents',
  './public/uploads/profiles'
];
dirs.forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const PORT = appConfig.port;

const server = app.listen(PORT, () => {
  logger.info(`KALINGA-MSWDO Server started`);
  logger.info(`Environment: ${appConfig.env}`);
  logger.info(`Port: ${PORT}`);
  logger.info(`URL: http://localhost:${PORT}`);
  console.log('\n╔══════════════════════════════════════════════════════╗');
  console.log('║          KALINGA-MSWDO System Started                ║');
  console.log('║  LGU Vinzons, Camarines Norte                        ║');
  console.log('║  Municipal Social Welfare and Development Office      ║');
  console.log('╠══════════════════════════════════════════════════════╣');
  console.log(`║  URL: http://localhost:${PORT}                          ║`);
  console.log(`║  Environment: ${appConfig.env.padEnd(38)}║`);
  console.log('╚══════════════════════════════════════════════════════╝\n');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    logger.info('Server closed.');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received. Shutting down gracefully...');
  server.close(() => {
    logger.info('Server closed.');
    process.exit(0);
  });
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  process.exit(1);
});

module.exports = server;
