/**
 * KALINGA-MSWDO - Main Application JavaScript
 * Municipal Social Welfare and Development Office
 * LGU Vinzons, Camarines Norte
 */

'use strict';

// ---- Utility Functions ----

/**
 * Format currency in Philippine Peso
 */
function formatPHP(amount) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2
  }).format(amount || 0);
}

/**
 * Format date to Philippine locale
 */
function formatDate(dateStr) {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

// ---- DOM Ready ----
document.addEventListener('DOMContentLoaded', function() {

  // ---- Sidebar Active State ----
  const currentPath = window.location.pathname;
  document.querySelectorAll('.sidebar-nav .nav-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href && currentPath.startsWith(href) && href !== '/') {
      link.classList.add('active');
    }
  });

  // ---- Auto-dismiss Alerts ----
  setTimeout(() => {
    document.querySelectorAll('.alert:not(.alert-permanent)').forEach(alert => {
      if (typeof bootstrap !== 'undefined') {
        const bsAlert = bootstrap.Alert.getOrCreateInstance(alert);
        if (bsAlert) bsAlert.close();
      }
    });
  }, 6000);

  // ---- Form Validation ----
  document.querySelectorAll('form[novalidate]').forEach(form => {
    form.addEventListener('submit', function(e) {
      if (!form.checkValidity()) {
        e.preventDefault();
        e.stopPropagation();
      }
      form.classList.add('was-validated');
    });
  });

  // ---- Confirm Delete ----
  document.querySelectorAll('[data-confirm]').forEach(el => {
    el.addEventListener('click', function(e) {
      if (!confirm(this.dataset.confirm)) {
        e.preventDefault();
      }
    });
  });

  // ---- Loading State on Form Submit ----
  document.querySelectorAll('form:not([data-no-loading])').forEach(form => {
    form.addEventListener('submit', function() {
      const submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn && !submitBtn.disabled) {
        const originalText = submitBtn.innerHTML;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Processing...';
        submitBtn.disabled = true;
        // Re-enable after 10 seconds as fallback
        setTimeout(() => {
          submitBtn.innerHTML = originalText;
          submitBtn.disabled = false;
        }, 10000);
      }
    });
  });

  // ---- Tooltip Initialization ----
  if (typeof bootstrap !== 'undefined') {
    document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(el => {
      new bootstrap.Tooltip(el);
    });
  }

  // ---- Search Input - Clear Button ----
  document.querySelectorAll('.search-clear').forEach(btn => {
    btn.addEventListener('click', function() {
      const input = document.querySelector(this.dataset.target);
      if (input) {
        input.value = '';
        input.focus();
      }
    });
  });

  // ---- Print Button ----
  document.querySelectorAll('.btn-print').forEach(btn => {
    btn.addEventListener('click', () => window.print());
  });

  // ---- Number Input Formatting ----
  document.querySelectorAll('input[type="number"].currency').forEach(input => {
    input.addEventListener('blur', function() {
      if (this.value) {
        this.value = parseFloat(this.value).toFixed(2);
      }
    });
  });

  // ---- Date Range Validation ----
  const dateFrom = document.querySelector('input[name="dateFrom"]');
  const dateTo = document.querySelector('input[name="dateTo"]');
  if (dateFrom && dateTo) {
    dateTo.addEventListener('change', function() {
      if (dateFrom.value && this.value < dateFrom.value) {
        this.value = dateFrom.value;
      }
    });
    dateFrom.addEventListener('change', function() {
      if (dateTo.value && dateTo.value < this.value) {
        dateTo.value = this.value;
      }
    });
  }

  // ---- Responsive Table Scroll Indicator ----
  document.querySelectorAll('.table-responsive').forEach(wrapper => {
    if (wrapper.scrollWidth > wrapper.clientWidth) {
      wrapper.classList.add('has-scroll');
    }
  });

  // ---- Session Timeout Warning ----
  let sessionWarningShown = false;
  const SESSION_TIMEOUT = 55 * 60 * 1000; // 55 minutes
  const WARNING_TIME = 5 * 60 * 1000; // 5 minutes before timeout

  if (document.body.classList.contains('authenticated')) {
    setTimeout(() => {
      if (!sessionWarningShown) {
        sessionWarningShown = true;
        const warning = document.createElement('div');
        warning.className = 'alert alert-warning alert-dismissible fade show position-fixed bottom-0 end-0 m-3';
        warning.style.zIndex = '9999';
        warning.innerHTML = `
          <i class="bi bi-clock-history me-2"></i>
          <strong>Session Expiring Soon</strong> - Your session will expire in 5 minutes.
          <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        document.body.appendChild(warning);
      }
    }, SESSION_TIMEOUT - WARNING_TIME);
  }
});

// ---- CSRF Token Helper ----
function getCSRFToken() {
  const meta = document.querySelector('meta[name="csrf-token"]');
  return meta ? meta.content : '';
}

// ---- Fetch with CSRF ----
async function fetchWithCSRF(url, options = {}) {
  const csrfToken = getCSRFToken();
  return fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
      ...(options.headers || {})
    }
  });
}
