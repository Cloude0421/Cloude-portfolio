'use strict';

const { query, transaction } = require('../../config/database');
const { v4: uuidv4 } = require('uuid');

class Application {
  /**
   * Generate reference number: APP-YYYY-XXXXXXXX
   */
  static async generateReferenceNumber() {
    const year = new Date().getFullYear();
    const prefix = `APP-${year}-`;
    const rows = await query(
      `SELECT reference_number FROM applications WHERE reference_number LIKE ? ORDER BY id DESC LIMIT 1`,
      [`${prefix}%`]
    );
    if (rows.length === 0) return `${prefix}00000001`;
    const lastRef = rows[0].reference_number;
    const lastNum = parseInt(lastRef.split('-')[2]) || 0;
    return `${prefix}${String(lastNum + 1).padStart(8, '0')}`;
  }

  /**
   * Find application by ID
   */
  static async findById(id) {
    const rows = await query(
      `SELECT a.*,
              CONCAT(c.first_name, ' ', COALESCE(c.middle_name, ''), ' ', c.last_name) as client_name,
              c.client_id, c.barangay, c.contact_number as client_contact,
              s.name as service_name, s.category as service_category, s.code as service_code,
              CONCAT(assigned.first_name, ' ', assigned.last_name) as assigned_to_name,
              CONCAT(reviewer.first_name, ' ', reviewer.last_name) as reviewed_by_name,
              CONCAT(approver.first_name, ' ', approver.last_name) as approved_by_name
       FROM applications a
       JOIN clients c ON a.client_id = c.id
       JOIN services s ON a.service_id = s.id
       LEFT JOIN users assigned ON a.assigned_to = assigned.id
       LEFT JOIN users reviewer ON a.reviewed_by = reviewer.id
       LEFT JOIN users approver ON a.approved_by = approver.id
       WHERE a.id = ? AND a.deleted_at IS NULL`,
      [id]
    );
    return rows[0] || null;
  }

  /**
   * Find by reference number
   */
  static async findByReference(refNumber) {
    const rows = await query(
      `SELECT a.*,
              CONCAT(c.first_name, ' ', COALESCE(c.middle_name, ''), ' ', c.last_name) as client_name,
              c.client_id, s.name as service_name, s.category as service_category
       FROM applications a
       JOIN clients c ON a.client_id = c.id
       JOIN services s ON a.service_id = s.id
       WHERE a.reference_number = ? AND a.deleted_at IS NULL`,
      [refNumber]
    );
    return rows[0] || null;
  }

  /**
   * Get all applications with pagination and filters
   */
  static async getAll({ page = 1, limit = 20, search = '', status = '', serviceId = '', priority = '', dateFrom = '', dateTo = '', clientId = '' } = {}) {
    const offset = (page - 1) * limit;
    let whereClause = 'WHERE a.deleted_at IS NULL';
    const params = [];

    if (search) {
      whereClause += ` AND (a.reference_number LIKE ? OR c.first_name LIKE ? OR c.last_name LIKE ? OR c.client_id LIKE ?)`;
      const s = `%${search}%`;
      params.push(s, s, s, s);
    }
    if (status) { whereClause += ` AND a.status = ?`; params.push(status); }
    if (serviceId) { whereClause += ` AND a.service_id = ?`; params.push(serviceId); }
    if (priority) { whereClause += ` AND a.priority = ?`; params.push(priority); }
    if (clientId) { whereClause += ` AND a.client_id = ?`; params.push(clientId); }
    if (dateFrom) { whereClause += ` AND DATE(a.submitted_at) >= ?`; params.push(dateFrom); }
    if (dateTo) { whereClause += ` AND DATE(a.submitted_at) <= ?`; params.push(dateTo); }

    const [applications, countResult] = await Promise.all([
      query(
        `SELECT a.id, a.reference_number, a.status, a.priority, a.amount_requested, a.amount_approved,
                a.submitted_at, a.submitted_via, a.reviewed_at, a.approved_at,
                CONCAT(c.first_name, ' ', COALESCE(c.middle_name, ''), ' ', c.last_name) as client_name,
                c.client_id, c.barangay,
                s.name as service_name, s.category as service_category, s.code as service_code,
                CONCAT(assigned.first_name, ' ', assigned.last_name) as assigned_to_name
         FROM applications a
         JOIN clients c ON a.client_id = c.id
         JOIN services s ON a.service_id = s.id
         LEFT JOIN users assigned ON a.assigned_to = assigned.id
         ${whereClause}
         ORDER BY 
           CASE a.priority WHEN 'emergency' THEN 1 WHEN 'urgent' THEN 2 ELSE 3 END,
           a.submitted_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      ),
      query(
        `SELECT COUNT(*) as total FROM applications a JOIN clients c ON a.client_id = c.id JOIN services s ON a.service_id = s.id ${whereClause}`,
        params
      )
    ]);

    return {
      applications,
      total: countResult[0].total,
      page,
      limit,
      totalPages: Math.ceil(countResult[0].total / limit)
    };
  }

  /**
   * Create new application
   */
  static async create(data) {
    const refNumber = await Application.generateReferenceNumber();
    const result = await query(
      `INSERT INTO applications (reference_number, client_id, service_id, purpose, amount_requested, priority, applicant_remarks, submitted_via)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [refNumber, data.clientId, data.serviceId, data.purpose, data.amountRequested || null,
       data.priority || 'normal', data.applicantRemarks || null, data.submittedVia || 'online']
    );

    // Log initial status
    await query(
      `INSERT INTO application_status_history (application_id, old_status, new_status, remarks, changed_by)
       VALUES (?, NULL, 'pending', 'Application submitted', ?)`,
      [result.insertId, data.submittedBy || null]
    );

    return { insertId: result.insertId, referenceNumber: refNumber };
  }

  /**
   * Update application status
   */
  static async updateStatus(id, newStatus, { remarks, changedBy, amountApproved, rejectionReason } = {}) {
    const app = await Application.findById(id);
    if (!app) throw new Error('Application not found');

    const updates = { status: newStatus };
    const params = [newStatus];
    let sql = `UPDATE applications SET status = ?`;

    if (newStatus === 'under_review') {
      sql += `, reviewed_by = ?, reviewed_at = NOW()`;
      params.push(changedBy);
    } else if (newStatus === 'approved') {
      sql += `, approved_by = ?, approved_at = NOW()`;
      params.push(changedBy);
      if (amountApproved !== undefined) {
        sql += `, amount_approved = ?`;
        params.push(amountApproved);
      }
    } else if (newStatus === 'completed') {
      sql += `, completed_at = NOW()`;
    } else if (newStatus === 'rejected' && rejectionReason) {
      sql += `, rejection_reason = ?`;
      params.push(rejectionReason);
    }

    if (remarks) {
      sql += `, staff_remarks = ?`;
      params.push(remarks);
    }

    sql += ` WHERE id = ?`;
    params.push(id);

    await query(sql, params);

    // Log status history
    await query(
      `INSERT INTO application_status_history (application_id, old_status, new_status, remarks, changed_by)
       VALUES (?, ?, ?, ?, ?)`,
      [id, app.status, newStatus, remarks || null, changedBy || null]
    );

    return true;
  }

  /**
   * Assign application to staff
   */
  static async assign(id, staffId) {
    await query(`UPDATE applications SET assigned_to = ? WHERE id = ?`, [staffId, id]);
  }

  /**
   * Get status history
   */
  static async getStatusHistory(applicationId) {
    return query(
      `SELECT ash.*, CONCAT(u.first_name, ' ', u.last_name) as changed_by_name, u.role_id
       FROM application_status_history ash
       LEFT JOIN users u ON ash.changed_by = u.id
       WHERE ash.application_id = ?
       ORDER BY ash.changed_at ASC`,
      [applicationId]
    );
  }

  /**
   * Get application statistics
   */
  static async getStats({ dateFrom = null, dateTo = null } = {}) {
    let whereClause = 'WHERE a.deleted_at IS NULL';
    const params = [];
    if (dateFrom) { whereClause += ` AND DATE(a.submitted_at) >= ?`; params.push(dateFrom); }
    if (dateTo) { whereClause += ` AND DATE(a.submitted_at) <= ?`; params.push(dateTo); }

    const [stats, byService, byStatus, monthly] = await Promise.all([
      query(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
          SUM(CASE WHEN status = 'under_review' THEN 1 ELSE 0 END) as under_review,
          SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
          SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN priority = 'emergency' THEN 1 ELSE 0 END) as emergency,
          SUM(COALESCE(amount_approved, 0)) as total_amount_approved
        FROM applications a ${whereClause}
      `, params),
      query(`
        SELECT s.name as service_name, s.category, COUNT(a.id) as count,
               SUM(COALESCE(a.amount_approved, 0)) as total_amount
        FROM applications a
        JOIN services s ON a.service_id = s.id
        ${whereClause}
        GROUP BY s.id, s.name, s.category
        ORDER BY count DESC
      `, params),
      query(`
        SELECT status, COUNT(*) as count
        FROM applications a ${whereClause}
        GROUP BY status
      `, params),
      query(`
        SELECT DATE_FORMAT(submitted_at, '%Y-%m') as month, COUNT(*) as count
        FROM applications a ${whereClause}
        GROUP BY month
        ORDER BY month DESC
        LIMIT 12
      `, params)
    ]);

    return { stats: stats[0], byService, byStatus, monthly };
  }

  /**
   * Get client's applications
   */
  static async getByClientId(clientId, { page = 1, limit = 10 } = {}) {
    const offset = (page - 1) * limit;
    const [applications, countResult] = await Promise.all([
      query(
        `SELECT a.*, s.name as service_name, s.category as service_category
         FROM applications a
         JOIN services s ON a.service_id = s.id
         WHERE a.client_id = ? AND a.deleted_at IS NULL
         ORDER BY a.submitted_at DESC
         LIMIT ? OFFSET ?`,
        [clientId, limit, offset]
      ),
      query(`SELECT COUNT(*) as total FROM applications WHERE client_id = ? AND deleted_at IS NULL`, [clientId])
    ]);
    return { applications, total: countResult[0].total, page, limit, totalPages: Math.ceil(countResult[0].total / limit) };
  }
}

module.exports = Application;
