'use strict';

const AuditLog = require('../models/AuditLog');

class AuditController {
  /**
   * GET /audit-logs
   */
  static async index(req, res) {
    try {
      const { page = 1, search = '', action = '', module = '', userId = '', dateFrom = '', dateTo = '', status = '' } = req.query;

      const result = await AuditLog.getAll({
        page: parseInt(page),
        limit: 50,
        search, action, module, userId, dateFrom, dateTo, status
      });

      const [actions, modules, auditStats] = await Promise.all([
        AuditLog.getDistinctActions(),
        AuditLog.getDistinctModules(),
        AuditLog.getStats()
      ]);

      res.render('admin/audit-logs', {
        title: 'Audit Logs - KALINGA-MSWDO',
        layout: 'main',
        currentUser: req.session.user,
        ...result,
        actions,
        modules,
        auditStats,
        filters: { search, action, module, userId, dateFrom, dateTo, status },
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Audit log error:', error);
      req.flash('error', 'Failed to load audit logs.');
      res.redirect('/dashboard');
    }
  }

  /**
   * GET /audit-logs/:id
   */
  static async show(req, res) {
    try {
      const log = await AuditLog.findById(req.params.id);
      if (!log) {
        req.flash('error', 'Audit log entry not found.');
        return res.redirect('/audit-logs');
      }

      res.render('admin/audit-log-detail', {
        title: `Audit Log #${log.id} - KALINGA-MSWDO`,
        layout: 'main',
        currentUser: req.session.user,
        log,
        messages: {
          error: req.flash('error'),
          success: req.flash('success')
        }
      });
    } catch (error) {
      console.error('Audit log detail error:', error);
      req.flash('error', 'Failed to load audit log details.');
      res.redirect('/audit-logs');
    }
  }
}

module.exports = AuditController;
