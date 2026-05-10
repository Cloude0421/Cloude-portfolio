/* ============================================================
   KALINGA-MSWDO - Main JavaScript
   ============================================================ */

'use strict';

// ============================================================
// SIDEBAR TOGGLE
// ============================================================
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (!sidebar) return;

  if (window.innerWidth <= 1024) {
    sidebar.classList.toggle('open');
    if (overlay) overlay.style.display = sidebar.classList.contains('open') ? 'block' : 'none';
  } else {
    sidebar.style.width = sidebar.style.width === '70px' ? '' : '70px';
    const mainContent = document.getElementById('mainContent');
    if (mainContent) {
      mainContent.style.marginLeft = sidebar.style.width === '70px' ? '70px' : '';
    }
  }
}

// ============================================================
// DROPDOWN TOGGLE
// ============================================================
function toggleDropdown(id) {
  const menu = document.getElementById(id);
  if (!menu) return;
  const isActive = menu.classList.contains('active');
  // Close all dropdowns
  document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('active'));
  if (!isActive) menu.classList.add('active');
}

// Close dropdowns on outside click
document.addEventListener('click', function(e) {
  if (!e.target.closest('.dropdown')) {
    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('active'));
  }
  if (!e.target.closest('#notifBtn') && !e.target.closest('#notificationPanel')) {
    const panel = document.getElementById('notificationPanel');
    if (panel) panel.classList.remove('active');
  }
});

// ============================================================
// NOTIFICATIONS
// ============================================================
let notificationsLoaded = false;

function toggleNotifications() {
  const panel = document.getElementById('notificationPanel');
  if (!panel) return;
  const isActive = panel.classList.contains('active');
  panel.classList.toggle('active');
  if (!isActive && !notificationsLoaded) {
    loadNotifications();
  }
}

async function loadNotifications() {
  try {
    const res = await fetch('/admin/notifications');
    const data = await res.json();
    if (!data.success) return;

    notificationsLoaded = true;
    const list = document.getElementById('notificationList');
    const badge = document.getElementById('notifCount');

    if (data.unreadCount > 0) {
      badge.textContent = data.unreadCount > 9 ? '9+' : data.unreadCount;
      badge.style.display = 'flex';
    } else {
      badge.style.display = 'none';
    }

    if (data.notifications.length === 0) {
      list.innerHTML = '<div style="padding:20px;text-align:center;color:#adb5bd;font-size:13px">No notifications</div>';
      return;
    }

    const typeIcons = {
      'new_application': 'blue',
      'application_update': 'green',
      'default': 'orange'
    };

    list.innerHTML = data.notifications.map(n => `
      <div class="notification-item ${n.is_read ? '' : 'unread'}" onclick="markRead(${n.id}, this)">
        <div class="notification-icon ${typeIcons[n.type] || typeIcons.default}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
          </svg>
        </div>
        <div class="notification-content">
          <div class="notification-msg-title">${escapeHtml(n.title)}</div>
          <div class="notification-msg-text">${escapeHtml(n.message)}</div>
          <div class="notification-time">${timeAgo(n.created_at)}</div>
        </div>
      </div>
    `).join('');
  } catch(e) {
    console.error('Failed to load notifications:', e);
  }
}

async function markRead(id, el) {
  try {
    await fetch(`/admin/notifications/${id}/read`, { method: 'POST' });
    el.classList.remove('unread');
    notificationsLoaded = false;
    loadNotifications();
  } catch(e) {}
}

async function markAllRead() {
  try {
    await fetch('/admin/notifications/read-all', { method: 'POST' });
    notificationsLoaded = false;
    loadNotifications();
  } catch(e) {}
}

// ============================================================
// UTILITIES
// ============================================================
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function timeAgo(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now - date) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  return Math.floor(diff / 86400) + 'd ago';
}

// ============================================================
// AUTO-DISMISS ALERTS
// ============================================================
document.addEventListener('DOMContentLoaded', function() {
  // Auto-dismiss success alerts after 5 seconds
  document.querySelectorAll('.alert-success').forEach(alert => {
    setTimeout(() => {
      alert.style.opacity = '0';
      alert.style.transition = 'opacity 0.5s';
      setTimeout(() => alert.remove(), 500);
    }, 5000);
  });

  // Load notification count on page load
  loadNotificationCount();

  // Active nav link highlighting
  highlightActiveNav();
});

async function loadNotificationCount() {
  try {
    const res = await fetch('/admin/notifications');
    const data = await res.json();
    if (data.success && data.unreadCount > 0) {
      const badge = document.getElementById('notifCount');
      if (badge) {
        badge.textContent = data.unreadCount > 9 ? '9+' : data.unreadCount;
        badge.style.display = 'flex';
      }
    }
  } catch(e) {}
}

function highlightActiveNav() {
  const path = window.location.pathname;
  document.querySelectorAll('.nav-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href && path.startsWith(href) && href !== '/') {
      link.classList.add('active');
    }
  });
}

// ============================================================
// CONFIRM DELETE
// ============================================================
function confirmDelete(url, message) {
  if (confirm(message || 'Are you sure you want to delete this record? This action cannot be undone.')) {
    fetch(url, { method: 'DELETE' })
      .then(r => r.json())
      .then(data => {
        if (data.success) window.location.reload();
        else alert(data.message || 'Failed to delete.');
      })
      .catch(() => alert('An error occurred.'));
  }
}

// ============================================================
// FORM VALIDATION
// ============================================================
document.addEventListener('DOMContentLoaded', function() {
  document.querySelectorAll('form[novalidate]').forEach(form => {
    form.addEventListener('submit', function(e) {
      let valid = true;
      form.querySelectorAll('[required]').forEach(field => {
        if (!field.value.trim()) {
          field.classList.add('is-invalid');
          valid = false;
        } else {
          field.classList.remove('is-invalid');
        }
      });
      if (!valid) {
        e.preventDefault();
        const firstInvalid = form.querySelector('.is-invalid');
        if (firstInvalid) firstInvalid.focus();
      }
    });
  });
});

// ============================================================
// SESSION TIMEOUT WARNING
// ============================================================
let sessionWarningShown = false;
const SESSION_TIMEOUT = 25 * 60 * 1000; // 25 minutes warning

setTimeout(() => {
  if (!sessionWarningShown) {
    sessionWarningShown = true;
    const banner = document.createElement('div');
    banner.className = 'alert alert-warning';
    banner.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:9999;max-width:350px;box-shadow:0 4px 20px rgba(0,0,0,0.15)';
    banner.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      <span>Your session will expire in 5 minutes. Please save your work.</span>
      <button class="alert-close" onclick="this.parentElement.remove()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    `;
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 30000);
  }
}, SESSION_TIMEOUT);
