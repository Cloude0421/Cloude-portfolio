'use strict';

const { query } = require('../../config/database');

class Notification {
  /**
   * Create notification
   */
  static async create({ userId, title, message, type = 'info', referenceType = null, referenceId = null }) {
    const result = await query(
      `INSERT INTO notifications (user_id, title, message, type, reference_type, reference_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, title, message, type, referenceType, referenceId || null]
    );
    return result.insertId;
  }

  /**
   * Get unread notifications for user
   */
  static async getUnread(userId, limit = 10) {
    return query(
      `SELECT * FROM notifications WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC LIMIT ?`,
      [userId, limit]
    );
  }

  /**
   * Get all notifications for user
   */
  static async getAll(userId, { page = 1, limit = 20 } = {}) {
    const offset = (page - 1) * limit;
    const [notifications, countResult] = await Promise.all([
      query(
        `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [userId, limit, offset]
      ),
      query(`SELECT COUNT(*) as total FROM notifications WHERE user_id = ?`, [userId])
    ]);
    return { notifications, total: countResult[0].total };
  }

  /**
   * Count unread notifications
   */
  static async countUnread(userId) {
    const rows = await query(
      `SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0`,
      [userId]
    );
    return rows[0].count;
  }

  /**
   * Mark as read
   */
  static async markRead(id, userId) {
    await query(
      `UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND user_id = ?`,
      [id, userId]
    );
  }

  /**
   * Mark all as read
   */
  static async markAllRead(userId) {
    await query(
      `UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = ? AND is_read = 0`,
      [userId]
    );
  }

  /**
   * Notify all staff about new application
   */
  static async notifyStaff(applicationRef, clientName, serviceType) {
    const staffUsers = await query(
      `SELECT u.id FROM users u JOIN roles r ON u.role_id = r.id 
       WHERE r.name IN ('super_admin', 'mswdo_staff') AND u.is_active = 1 AND u.deleted_at IS NULL`
    );
    for (const staff of staffUsers) {
      await Notification.create({
        userId: staff.id,
        title: 'New Application Received',
        message: `New application ${applicationRef} from ${clientName} for ${serviceType}`,
        type: 'info',
        referenceType: 'application'
      });
    }
  }
}

module.exports = Notification;
