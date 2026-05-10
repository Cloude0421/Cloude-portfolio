'use strict';

const Client = require('../models/Client');
const Application = require('../models/Application');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const { query } = require('../../config/database');
const appConfig = require('../../config/app');

class DashboardController {
  /**
   * GET /dashboard - Staff/Admin Dashboard
   */
  static async index(req, res) {
    try {
      const [clientStats, appStats, recentActivity, recentApps, notifications, unreadCount] = await Promise.all([
        Client.getStats(),
        Application.getStats(),
        AuditLog.getRecent(8),
        Application.getAll({ page: 1, limit: 5, status: 'pending' }),
        Notification.getUnread(req.session.user.id, 5),
        Notification.countUnread(req.session.user.id)
      ]);

      // Monthly application trend (last 6 months)
      const monthlyTrend = await query(`
        SELECT DATE_FORMAT(submitted_at, '%b %Y') as month,
               COUNT(*) as count,
               SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved
        FROM applications
        WHERE submitted_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
        GROUP BY DATE_FORMAT(submitted_at, '%Y-%m')
        ORDER BY DATE_FORMAT(submitted_at, '%Y-%m') ASC
      `);

      res.render('dashboard/index', {
        title: 'Dashboard - KALINGA-MSWDO',
        layout: 'main',
        currentUser: req.session.user,
        clientStats,
        appStats: appStats.stats,
        recentActivity,
        pendingApps: recentApps.applications,
        notifications,
        unreadCount,
        monthlyTrend: JSON.stringify(monthlyTrend),
        messages: {
          error: req.flash('error'),
          success: req.flash('success'),
          warning: req.flash('warning')
        }
      });
    } catch (error) {
      console.error('Dashboard error:', error);
      req.flash('error', 'Failed to load dashboard data.');
      res.render('dashboard/index', {
        title: 'Dashboard - KALINGA-MSWDO',
        layout: 'main',
        currentUser: req.session.user,
        clientStats: {},
        appStats: {},
        recentActivity: [],
        pendingApps: [],
        notifications: [],
        unreadCount: 0,
        monthlyTrend: '[]',
        messages: { error: req.flash('error'), success: [], warning: [] }
      });
    }
  }

  /**
   * GET /client/dashboard - Client Portal Dashboard
   */
  static async clientDashboard(req, res) {
    try {
      const userId = req.session.user.id;

      // Get client record linked to this user
      const clients = await query(
        `SELECT * FROM clients WHERE user_id = ? AND deleted_at IS NULL LIMIT 1`,
        [userId]
      );
      const client = clients[0] || null;

      let applications = { applications: [], total: 0 };
      if (client) {
        applications = await Application.getByClientId(client.id, { page: 1, limit: 10 });
      }

      const [notifications, unreadCount] = await Promise.all([
        Notification.getUnread(userId, 5),
        Notification.countUnread(userId)
      ]);

      res.render('dashboard/client', {
        title: 'My Dashboard - KALINGA-MSWDO',
        layout: 'main',
        currentUser: req.session.user,
        client,
        applications: applications.applications,
        notifications,
        unreadCount,
        messages: {
          error: req.flash('error'),
          success: req.flash('success'),
          warning: req.flash('warning')
        }
      });
    } catch (error) {
      console.error('Client dashboard error:', error);
      req.flash('error', 'Failed to load dashboard.');
      res.redirect('/auth/login');
    }
  }
}

module.exports = DashboardController;
