'use strict';

const moment = require('moment');

/**
 * Handlebars helper functions
 */
const helpers = {
  // Format date with time
  formatDate: (date) => {
    if (!date) return '-';
    return moment(date).format('MMM D, YYYY h:mm A');
  },

  // Format date only
  formatDateOnly: (date) => {
    if (!date) return '-';
    return moment(date).format('MMMM D, YYYY');
  },

  // Format date for input[type=date]
  formatDateInput: (date) => {
    if (!date) return '';
    return moment(date).format('YYYY-MM-DD');
  },

  // Format currency
  formatCurrency: (amount) => {
    if (!amount && amount !== 0) return '0.00';
    return parseFloat(amount).toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  },

  // User initials
  userInitials: (firstName, lastName) => {
    const f = (firstName || '').charAt(0).toUpperCase();
    const l = (lastName || '').charAt(0).toUpperCase();
    return f + l;
  },

  // Check if path is active
  isActive: (path) => {
    // This is used in templates with current URL context
    return false; // Handled in middleware
  },

  // Check permission
  hasPermission: (permissions, module, action) => {
    if (!permissions) return false;
    try {
      const perms = typeof permissions === 'string' ? JSON.parse(permissions) : permissions;
      return perms && perms[module] && perms[module][action];
    } catch (e) {
      return false;
    }
  },

  // Equality check
  eq: (a, b) => a == b,

  // Not equal
  neq: (a, b) => a != b,

  // Greater than
  gt: (a, b) => a > b,

  // Less than
  lt: (a, b) => a < b,

  // Add
  add: (a, b) => parseInt(a) + parseInt(b),

  // Subtract
  subtract: (a, b) => parseInt(a) - parseInt(b),

  // JSON stringify for templates
  json: (obj) => JSON.stringify(obj || []),

  // toString
  toString: (val) => String(val),

  // OR helper
  or: (...args) => {
    const options = args.pop();
    return args.some(Boolean);
  },

  // Capitalize
  capitalize: (str) => {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, ' ');
  },

  // Status badge class
  statusClass: (status) => {
    const classes = {
      pending: 'warning',
      under_review: 'info',
      approved: 'success',
      rejected: 'danger',
      completed: 'success',
      cancelled: 'secondary',
      active: 'success',
      inactive: 'secondary'
    };
    return classes[status] || 'secondary';
  },

  // Truncate text
  truncate: (str, len) => {
    if (!str) return '';
    return str.length > len ? str.substring(0, len) + '...' : str;
  },

  // Format file size
  fileSize: (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  },

  // Relative time
  timeAgo: (date) => {
    if (!date) return '-';
    return moment(date).fromNow();
  }
};

module.exports = helpers;
