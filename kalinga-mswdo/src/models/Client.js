'use strict';

const { query } = require('../../config/database');
const moment = require('moment');

class Client {
  /**
   * Generate unique client ID: KLG-YYYY-XXXXX
   */
  static async generateClientId() {
    const year = new Date().getFullYear();
    const prefix = `KLG-${year}-`;
    const rows = await query(
      `SELECT client_id FROM clients WHERE client_id LIKE ? ORDER BY id DESC LIMIT 1`,
      [`${prefix}%`]
    );
    if (rows.length === 0) {
      return `${prefix}00001`;
    }
    const lastId = rows[0].client_id;
    const lastNum = parseInt(lastId.split('-')[2]) || 0;
    return `${prefix}${String(lastNum + 1).padStart(5, '0')}`;
  }

  /**
   * Find client by ID
   */
  static async findById(id) {
    const rows = await query(
      `SELECT c.*, u.username, u.email as user_email,
              CONCAT(c.first_name, ' ', COALESCE(c.middle_name, ''), ' ', c.last_name) as full_name,
              TIMESTAMPDIFF(YEAR, c.date_of_birth, CURDATE()) as age
       FROM clients c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.id = ? AND c.deleted_at IS NULL`,
      [id]
    );
    return rows[0] || null;
  }

  /**
   * Find client by client_id
   */
  static async findByClientId(clientId) {
    const rows = await query(
      `SELECT c.*, CONCAT(c.first_name, ' ', COALESCE(c.middle_name, ''), ' ', c.last_name) as full_name,
              TIMESTAMPDIFF(YEAR, c.date_of_birth, CURDATE()) as age
       FROM clients c
       WHERE c.client_id = ? AND c.deleted_at IS NULL`,
      [clientId]
    );
    return rows[0] || null;
  }

  /**
   * Get all clients with pagination and filters
   */
  static async getAll({ page = 1, limit = 20, search = '', barangay = '', status = '', category = '' } = {}) {
    const offset = (page - 1) * limit;
    let whereClause = 'WHERE c.deleted_at IS NULL';
    const params = [];

    if (search) {
      whereClause += ` AND (c.first_name LIKE ? OR c.last_name LIKE ? OR c.client_id LIKE ? OR c.contact_number LIKE ?)`;
      const s = `%${search}%`;
      params.push(s, s, s, s);
    }
    if (barangay) {
      whereClause += ` AND c.barangay = ?`;
      params.push(barangay);
    }
    if (status) {
      whereClause += ` AND c.status = ?`;
      params.push(status);
    }
    if (category === '4ps') {
      whereClause += ` AND c.is_4ps_beneficiary = 1`;
    } else if (category === 'pwd') {
      whereClause += ` AND c.is_pwd = 1`;
    } else if (category === 'senior') {
      whereClause += ` AND c.is_senior_citizen = 1`;
    } else if (category === 'solo_parent') {
      whereClause += ` AND c.is_solo_parent = 1`;
    }

    const [clients, countResult] = await Promise.all([
      query(
        `SELECT c.id, c.client_id, c.first_name, c.middle_name, c.last_name, c.suffix,
                c.date_of_birth, c.gender, c.civil_status, c.barangay, c.contact_number,
                c.status, c.is_4ps_beneficiary, c.is_pwd, c.is_senior_citizen, c.is_solo_parent,
                c.created_at,
                TIMESTAMPDIFF(YEAR, c.date_of_birth, CURDATE()) as age,
                CONCAT(c.first_name, ' ', COALESCE(c.middle_name, ''), ' ', c.last_name) as full_name,
                (SELECT COUNT(*) FROM applications a WHERE a.client_id = c.id AND a.deleted_at IS NULL) as application_count
         FROM clients c
         ${whereClause}
         ORDER BY c.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      ),
      query(
        `SELECT COUNT(*) as total FROM clients c ${whereClause}`,
        params
      )
    ]);

    return {
      clients,
      total: countResult[0].total,
      page,
      limit,
      totalPages: Math.ceil(countResult[0].total / limit)
    };
  }

  /**
   * Create new client
   */
  static async create(data, registeredBy) {
    const clientId = await Client.generateClientId();
    const result = await query(
      `INSERT INTO clients (
        client_id, user_id, first_name, middle_name, last_name, suffix,
        date_of_birth, place_of_birth, gender, civil_status, nationality, religion,
        contact_number, email, house_no, street, barangay, municipality, province, zip_code,
        philsys_id, philhealth_id, sss_id, gsis_id, tin, voters_id,
        educational_attainment, employment_status, monthly_income, occupation,
        is_4ps_beneficiary, is_pwd, is_senior_citizen, is_solo_parent, is_indigenous,
        household_size, household_head, status, notes, registered_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        clientId, data.userId || null, data.firstName, data.middleName || null, data.lastName, data.suffix || null,
        data.dateOfBirth, data.placeOfBirth || null, data.gender, data.civilStatus,
        data.nationality || 'Filipino', data.religion || null,
        data.contactNumber || null, data.email || null,
        data.houseNo || null, data.street || null, data.barangay, data.municipality || 'Vinzons',
        data.province || 'Camarines Norte', data.zipCode || '4608',
        data.philsysId || null, data.philhealthId || null, data.sssId || null,
        data.gsisId || null, data.tin || null, data.votersId || null,
        data.educationalAttainment || 'elementary', data.employmentStatus || 'unemployed',
        data.monthlyIncome || 0, data.occupation || null,
        data.is4psBeneficiary ? 1 : 0, data.isPwd ? 1 : 0,
        data.isSeniorCitizen ? 1 : 0, data.isSoloParent ? 1 : 0, data.isIndigenous ? 1 : 0,
        data.householdSize || 1, data.householdHead || null,
        data.status || 'active', data.notes || null, registeredBy
      ]
    );
    return { insertId: result.insertId, clientId };
  }

  /**
   * Update client
   */
  static async update(id, data) {
    await query(
      `UPDATE clients SET
        first_name = ?, middle_name = ?, last_name = ?, suffix = ?,
        date_of_birth = ?, place_of_birth = ?, gender = ?, civil_status = ?,
        nationality = ?, religion = ?, contact_number = ?, email = ?,
        house_no = ?, street = ?, barangay = ?, municipality = ?, province = ?, zip_code = ?,
        philsys_id = ?, philhealth_id = ?, sss_id = ?, gsis_id = ?, tin = ?, voters_id = ?,
        educational_attainment = ?, employment_status = ?, monthly_income = ?, occupation = ?,
        is_4ps_beneficiary = ?, is_pwd = ?, is_senior_citizen = ?, is_solo_parent = ?, is_indigenous = ?,
        household_size = ?, household_head = ?, status = ?, notes = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [
        data.firstName, data.middleName || null, data.lastName, data.suffix || null,
        data.dateOfBirth, data.placeOfBirth || null, data.gender, data.civilStatus,
        data.nationality || 'Filipino', data.religion || null,
        data.contactNumber || null, data.email || null,
        data.houseNo || null, data.street || null, data.barangay, data.municipality || 'Vinzons',
        data.province || 'Camarines Norte', data.zipCode || '4608',
        data.philsysId || null, data.philhealthId || null, data.sssId || null,
        data.gsisId || null, data.tin || null, data.votersId || null,
        data.educationalAttainment || 'elementary', data.employmentStatus || 'unemployed',
        data.monthlyIncome || 0, data.occupation || null,
        data.is4psBeneficiary ? 1 : 0, data.isPwd ? 1 : 0,
        data.isSeniorCitizen ? 1 : 0, data.isSoloParent ? 1 : 0, data.isIndigenous ? 1 : 0,
        data.householdSize || 1, data.householdHead || null,
        data.status || 'active', data.notes || null, id
      ]
    );
  }

  /**
   * Soft delete client
   */
  static async delete(id) {
    await query(`UPDATE clients SET deleted_at = NOW(), status = 'inactive' WHERE id = ?`, [id]);
  }

  /**
   * Get client statistics
   */
  static async getStats() {
    const rows = await query(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN is_4ps_beneficiary = 1 THEN 1 ELSE 0 END) as beneficiaries_4ps,
        SUM(CASE WHEN is_pwd = 1 THEN 1 ELSE 0 END) as pwd,
        SUM(CASE WHEN is_senior_citizen = 1 THEN 1 ELSE 0 END) as senior_citizens,
        SUM(CASE WHEN is_solo_parent = 1 THEN 1 ELSE 0 END) as solo_parents,
        SUM(CASE WHEN gender = 'male' THEN 1 ELSE 0 END) as male,
        SUM(CASE WHEN gender = 'female' THEN 1 ELSE 0 END) as female
      FROM clients WHERE deleted_at IS NULL
    `);
    return rows[0];
  }

  /**
   * Get clients by barangay for reports
   */
  static async getByBarangay() {
    return query(`
      SELECT barangay, COUNT(*) as count
      FROM clients
      WHERE deleted_at IS NULL AND status = 'active'
      GROUP BY barangay
      ORDER BY count DESC
    `);
  }
}

module.exports = Client;
