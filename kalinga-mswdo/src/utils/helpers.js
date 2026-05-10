'use strict';

const { v4: uuidv4 } = require('uuid');
const moment = require('moment');
const sanitizeHtml = require('sanitize-html');

/**
 * Generate Client ID: KLG-YYYY-XXXXX
 */
async function generateClientId() {
  const { Client } = require('../models');
  const year = new Date().getFullYear();
  const count = await Client.count({ paranoid: false });
  const seq = String(count + 1).padStart(5, '0');
  return `KLG-${year}-${seq}`;
}

/**
 * Generate Application Reference Number: APP-YYYY-XXXXX
 */
async function generateReferenceNo() {
  const { Application } = require('../models');
  const year = new Date().getFullYear();
  const count = await Application.count({ paranoid: false });
  const seq = String(count + 1).padStart(5, '0');
  return `APP-${year}-${seq}`;
}

/**
 * Sanitize HTML input to prevent XSS
 */
function sanitizeInput(input) {
  if (typeof input !== 'string') return input;
  return sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {}
  }).trim();
}

/**
 * Sanitize an entire object's string values
 */
function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const sanitized = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeInput(value);
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

/**
 * Format date for display
 */
function formatDate(date, format = 'MMMM DD, YYYY') {
  if (!date) return 'N/A';
  return moment(date).format(format);
}

/**
 * Format currency
 */
function formatCurrency(amount) {
  if (amount === null || amount === undefined) return 'N/A';
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(amount);
}

/**
 * Calculate age from date of birth
 */
function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return null;
  return moment().diff(moment(dateOfBirth), 'years');
}

/**
 * Get full name
 */
function getFullName(person) {
  if (!person) return 'N/A';
  const parts = [person.first_name, person.middle_name, person.last_name, person.suffix].filter(Boolean);
  return parts.join(' ');
}

/**
 * Get status badge class
 */
function getStatusBadgeClass(status) {
  const classes = {
    'Pending': 'badge-warning',
    'Under Review': 'badge-info',
    'For Interview': 'badge-primary',
    'Approved': 'badge-success',
    'Rejected': 'badge-danger',
    'Released': 'badge-success',
    'Cancelled': 'badge-secondary',
    'Active': 'badge-success',
    'Inactive': 'badge-secondary',
    'Deceased': 'badge-dark',
    'Transferred': 'badge-info'
  };
  return classes[status] || 'badge-secondary';
}

/**
 * Paginate results
 */
function getPaginationData(page, limit, total) {
  const currentPage = parseInt(page) || 1;
  const perPage = parseInt(limit) || 10;
  const totalPages = Math.ceil(total / perPage);
  const offset = (currentPage - 1) * perPage;
  return { currentPage, perPage, totalPages, offset, total };
}

/**
 * Generate UUID
 */
function generateUUID() {
  return uuidv4();
}

/**
 * Mask sensitive data
 */
function maskSensitiveData(value, visibleChars = 4) {
  if (!value) return '';
  const str = String(value);
  if (str.length <= visibleChars) return '*'.repeat(str.length);
  return '*'.repeat(str.length - visibleChars) + str.slice(-visibleChars);
}

module.exports = {
  generateClientId,
  generateReferenceNo,
  sanitizeInput,
  sanitizeObject,
  formatDate,
  formatCurrency,
  calculateAge,
  getFullName,
  getStatusBadgeClass,
  getPaginationData,
  generateUUID,
  maskSensitiveData
};
