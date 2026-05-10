'use strict';

const { query } = require('../../config/database');

class AuditLog {
  /**
   * Get all audit logs with pagination and filters
   */
  static async getAll({ page = 1, limit = 50, search = '', action = '', module = '', userId = '', dateFrom = '', dateTo = '', status = '' } = {}) {
    const offset = (page - 1) * limit;
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (search) {
      whereClause += ` AND (al.username LIKE ? OR al.description LIKE ? OR al.ip_address LIKE ?)`;
      const s = `%${search}%`;
      params.push(s, s, s);
    }
    if (action) { whereClause += ` AND al.action = ?`; params.push(action); }
    if (module) { whereClause += ` AND al.module = ?`; params.push(module); }
    if (userId) { whereClause += ` AND al.user_id = ?`; params.push(userId); }
    if (status) { whereClause += ` AND al.status = ?`; params.push(status); }
    if (dateFrom) { whereClause += ` AND DATE(al.created_at) >= ?`; params.push(dateFrom); }
    if (dateTo) { whereClause += ` AND DATE(al.created_at) <= ?`; params.push(dateTo); }

    const [logs, countResult] = await Promise.all([
      query(
        `SELECT al.id, al.user_id, al.username, al.user_role, al.action, al.module,
                al.description, al.record_type, al.record_id, al.ip_address, al.status, al.created_at
         FROM audit_logs al
         ${whereClause}
         ORDER BY al.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      ),
      query(`SELECT COUNT(*) as total FROM audit_logs al ${whereClause}`, params)
    ]);

    return {
      logs,
      total: countResult[0].total,
      page,
      limit,
      totalPages: Math.ceil(countResult[0].total / limit)
    };
  }

  /**
   * Get audit log by ID with full details
   */
  static async findById(id) {
    const rows = await query(
      `SELECT al.*, u.email as user_email
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       WHERE al.id = ?`,
      [id]
    );
    return rows[0] || null;
  }

  /**
   * Get login history for a user
   */
  static async getLoginHistory(userId, limit = 20) {
    return query(
      `SELECT action, ip_address, status, created_at
       FROM audit_logs
       WHERE user_id = ? AND action IN ('LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'ACCOUNT_LOCKED')
       ORDER BY created_at DESC
       LIMIT ?`,
      [userId, limit]
    );
  }

  /**
   * Get recent activity
   */
  static async getRecent(limit = 10) {
    return query(
      `SELECT al.id, al.username, al.user_role, al.action, al.module, al.description, al.status, al.created_at
       FROM audit_logs al
       ORDER BY al.created_at DESC
       LIMIT ?`,
      [limit]
    );
  }

  /**
   * Get audit statistics
   */
  static async getStats() {
    const rows = await query(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN action = 'LOGIN' THEN 1 ELSE 0 END) as logins,
        SUM(CASE WHEN action = 'LOGIN_FAILED' THEN 1 ELSE 0 END) as failed_logins,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_actions,
        SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END) as today
      FROM audit_logs
    `);
    return rows[0];
  }

  /**
   * Get distinct actions for filter dropdown
   */
  static async getDistinctActions() {
    return query(`SELECT DISTINCT action FROM audit_logs ORDER BY action`);
  }

  /**
   * Get distinct modules for filter dropdown
   */
  static async getDistinctModules() {
    return query(`SELECT DISTINCT module FROM audit_logs WHERE module IS NOT NULL ORDER BY module`);
  }
}

module.exports = AuditLog;
