'use strict';

const { User, Client, Application, Service, AuditLog, Notification } = require('../models');
const { Op, fn, col, literal } = require('sequelize');
const moment = require('moment');
const logger = require('../utils/logger');

/**
 * GET /dashboard
 */
exports.index = async (req, res) => {
  try {
    const user = req.session.user;
    const now = moment();
    const startOfMonth = now.clone().startOf('month').toDate();
    const endOfMonth = now.clone().endOf('month').toDate();
    const startOfYear = now.clone().startOf('year').toDate();

    // Parallel data fetching for performance
    const [
      totalClients,
      activeClients,
      totalApplications,
      pendingApplications,
      approvedApplications,
      monthlyApplications,
      recentApplications,
      recentAuditLogs,
      notifications,
      applicationsByStatus,
      applicationsByService
    ] = await Promise.all([
      Client.count({ where: { deleted_at: null } }),
      Client.count({ where: { status: 'Active', deleted_at: null } }),
      Application.count({ where: { deleted_at: null } }),
      Application.count({ where: { status: 'Pending', deleted_at: null } }),
      Application.count({ where: { status: 'Approved', deleted_at: null } }),
      Application.count({
        where: {
          submission_date: { [Op.between]: [startOfMonth, endOfMonth] },
          deleted_at: null
        }
      }),
      Application.findAll({
        limit: 10,
        order: [['created_at', 'DESC']],
        include: [
          { model: Client, as: 'client', attributes: ['first_name', 'last_name', 'client_id'] },
          { model: Service, as: 'service', attributes: ['name', 'category'] }
        ],
        where: { deleted_at: null }
      }),
      AuditLog.findAll({
        limit: 8,
        order: [['created_at', 'DESC']],
        where: user.role !== 'super_admin' ? { user_id: user.id } : {}
      }),
      Notification.findAll({
        where: { user_id: user.id, is_read: false },
        limit: 5,
        order: [['created_at', 'DESC']]
      }),
      Application.findAll({
        attributes: ['status', [fn('COUNT', col('id')), 'count']],
        group: ['status'],
        where: { deleted_at: null },
        raw: true
      }),
      Application.findAll({
        attributes: ['service_id', [fn('COUNT', col('Application.id')), 'count']],
        include: [{ model: Service, as: 'service', attributes: ['name'] }],
        group: ['service_id', 'service.id', 'service.name'],
        order: [[literal('count'), 'DESC']],
        limit: 5,
        where: { deleted_at: null }
      })
    ]);

    // Monthly trend data (last 6 months)
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const monthStart = moment().subtract(i, 'months').startOf('month').toDate();
      const monthEnd = moment().subtract(i, 'months').endOf('month').toDate();
      const count = await Application.count({
        where: { submission_date: { [Op.between]: [monthStart, monthEnd] }, deleted_at: null }
      });
      monthlyTrend.push({
        month: moment().subtract(i, 'months').format('MMM YYYY'),
        count
      });
    }

    res.render('dashboard/index', {
      title: 'Dashboard',
      layout: 'layouts/main',
      stats: {
        totalClients,
        activeClients,
        totalApplications,
        pendingApplications,
        approvedApplications,
        monthlyApplications
      },
      recentApplications,
      recentAuditLogs,
      notifications,
      applicationsByStatus,
      applicationsByService,
      monthlyTrend: JSON.stringify(monthlyTrend),
      error: req.flash('error'),
      success: req.flash('success'),
      info: req.flash('info')
    });

  } catch (err) {
    logger.error('Dashboard error:', err);
    req.flash('error', 'Failed to load dashboard data.');
    res.render('dashboard/index', {
      title: 'Dashboard',
      layout: 'layouts/main',
      stats: {},
      recentApplications: [],
      recentAuditLogs: [],
      notifications: [],
      applicationsByStatus: [],
      applicationsByService: [],
      monthlyTrend: '[]',
      error: req.flash('error'),
      success: [],
      info: []
    });
  }
};
