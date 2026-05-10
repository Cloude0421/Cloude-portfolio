'use strict';

const { query, transaction } = require('../../config/database');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const appConfig = require('../../config/app');

class User {
  /**
   * Find user by ID
   */
  static async findById(id) {
    const rows = await query(
      `SELECT u.*, r.name as role, r.display_name as role_display, r.permissions
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = ? AND u.deleted_at IS NULL`,
      [id]
    );
    return rows[0] || null;
  }

  /**
   * Find user by username
   */
  static async findByUsername(username) {
    const rows = await query(
      `SELECT u.*, r.name as role, r.display_name as role_display, r.permissions
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.username = ? AND u.deleted_at IS NULL`,
      [username]
    );
    return rows[0] || null;
  }

  /**
   * Find user by email
   */
  static async findByEmail(email) {
    const rows = await query(
      `SELECT u.*, r.name as role, r.display_name as role_display, r.permissions
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.email = ? AND u.deleted_at IS NULL`,
      [email]
    );
    return rows[0] || null;
  }

  /**
   * Get all users with pagination
   */
  static async getAll({ page = 1, limit = 20, search = '', role = '', status = '' } = {}) {
    const offset = (page - 1) * limit;
    let whereClause = 'WHERE u.deleted_at IS NULL';
    const params = [];

    if (search) {
      whereClause += ` AND (u.first_name LIKE ? OR u.last_name LIKE ? OR u.username LIKE ? OR u.email LIKE ?)`;
      const searchParam = `%${search}%`;
      params.push(searchParam, searchParam, searchParam, searchParam);
    }
    if (role) {
      whereClause += ` AND r.name = ?`;
      params.push(role);
    }
    if (status !== '') {
      whereClause += ` AND u.is_active = ?`;
      params.push(status === 'active' ? 1 : 0);
    }

    const [users, countResult] = await Promise.all([
      query(
        `SELECT u.id, u.uuid, u.employee_id, u.username, u.email, u.first_name, u.middle_name, u.last_name,
                u.contact_number, u.department, u.position, u.is_active, u.is_locked, u.last_login, u.created_at,
                r.name as role, r.display_name as role_display
         FROM users u
         JOIN roles r ON u.role_id = r.id
         ${whereClause}
         ORDER BY u.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      ),
      query(
        `SELECT COUNT(*) as total FROM users u JOIN roles r ON u.role_id = r.id ${whereClause}`,
        params
      )
    ]);

    return {
      users,
      total: countResult[0].total,
      page,
      limit,
      totalPages: Math.ceil(countResult[0].total / limit)
    };
  }

  /**
   * Create new user
   */
  static async create({ username, email, password, roleId, firstName, middleName, lastName, suffix,
    contactNumber, department, position, employeeId, createdBy }) {
    const passwordHash = await bcrypt.hash(password, appConfig.bcryptRounds);
    const uuid = uuidv4();

    const result = await query(
      `INSERT INTO users (uuid, employee_id, username, email, password_hash, role_id, first_name, middle_name, last_name, suffix, contact_number, department, position, created_by, email_verified_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [uuid, employeeId || null, username, email, passwordHash, roleId, firstName, middleName || null,
       lastName, suffix || null, contactNumber || null, department || null, position || null, createdBy || null]
    );
    return result.insertId;
  }

  /**
   * Update user
   */
  static async update(id, data) {
    const fields = [];
    const values = [];

    const allowedFields = {
      first_name: data.firstName,
      middle_name: data.middleName,
      last_name: data.lastName,
      suffix: data.suffix,
      email: data.email,
      contact_number: data.contactNumber,
      department: data.department,
      position: data.position,
      employee_id: data.employeeId,
      role_id: data.roleId,
      is_active: data.isActive
    };

    for (const [field, value] of Object.entries(allowedFields)) {
      if (value !== undefined) {
        fields.push(`${field} = ?`);
        values.push(value);
      }
    }

    if (fields.length === 0) return false;
    values.push(id);

    await query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    return true;
  }

  /**
   * Change password
   */
  static async changePassword(id, newPassword) {
    const passwordHash = await bcrypt.hash(newPassword, appConfig.bcryptRounds);
    await query(
      `UPDATE users SET password_hash = ?, password_changed_at = NOW(), must_change_password = 0 WHERE id = ?`,
      [passwordHash, id]
    );
  }

  /**
   * Verify password
   */
  static async verifyPassword(plainPassword, hashedPassword) {
    return bcrypt.compare(plainPassword, hashedPassword);
  }

  /**
   * Increment login attempts
   */
  static async incrementLoginAttempts(id) {
    const user = await User.findById(id);
    if (!user) return;

    const attempts = (user.login_attempts || 0) + 1;
    const maxAttempts = appConfig.maxLoginAttempts;

    if (attempts >= maxAttempts) {
      const lockUntil = new Date(Date.now() + appConfig.lockoutDuration * 60 * 1000);
      await query(
        `UPDATE users SET login_attempts = ?, is_locked = 1, locked_until = ? WHERE id = ?`,
        [attempts, lockUntil, id]
      );
    } else {
      await query(`UPDATE users SET login_attempts = ? WHERE id = ?`, [attempts, id]);
    }
    return attempts;
  }

  /**
   * Reset login attempts on successful login
   */
  static async resetLoginAttempts(id, ipAddress) {
    await query(
      `UPDATE users SET login_attempts = 0, is_locked = 0, locked_until = NULL, last_login = NOW(), last_login_ip = ? WHERE id = ?`,
      [ipAddress, id]
    );
  }

  /**
   * Check if account is locked
   */
  static async isLocked(user) {
    if (!user.is_locked) return false;
    if (user.locked_until && new Date(user.locked_until) < new Date()) {
      // Auto-unlock if lockout period has passed
      await query(`UPDATE users SET is_locked = 0, login_attempts = 0, locked_until = NULL WHERE id = ?`, [user.id]);
      return false;
    }
    return true;
  }

  /**
   * Soft delete user
   */
  static async delete(id) {
    await query(`UPDATE users SET deleted_at = NOW(), is_active = 0 WHERE id = ?`, [id]);
  }

  /**
   * Get user statistics
   */
  static async getStats() {
    const rows = await query(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN r.name = 'super_admin' THEN 1 ELSE 0 END) as admins,
        SUM(CASE WHEN r.name = 'mswdo_staff' THEN 1 ELSE 0 END) as staff,
        SUM(CASE WHEN r.name = 'client' THEN 1 ELSE 0 END) as clients
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.deleted_at IS NULL
    `);
    return rows[0];
  }
}

module.exports = User;
