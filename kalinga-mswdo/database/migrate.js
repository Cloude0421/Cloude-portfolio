'use strict';

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function migrate() {
  let connection;
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      multipleStatements: true
    });

    console.log('🔄 Running database migrations...');
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    await connection.query(schema);
    console.log('✅ Database schema created successfully');

    // Create default super admin
    const bcrypt = require('bcryptjs');
    const { v4: uuidv4 } = require('uuid');
    
    const adminPassword = await bcrypt.hash('Admin@2024!', 12);
    
    await connection.query(`USE kalinga_mswdo`);
    
    const [roles] = await connection.query(`SELECT id FROM roles WHERE name = 'super_admin' LIMIT 1`);
    if (roles.length > 0) {
      await connection.query(`
        INSERT INTO users (uuid, employee_id, username, email, password_hash, role_id, first_name, last_name, department, position, is_active, email_verified_at)
        VALUES (?, 'EMP-0001', 'superadmin', 'admin@lguvinzons.gov.ph', ?, ?, 'System', 'Administrator', 'MSWDO', 'System Administrator', 1, NOW())
        ON DUPLICATE KEY UPDATE updated_at = NOW()
      `, [uuidv4(), adminPassword, roles[0].id]);
      console.log('✅ Default super admin created: username=superadmin, password=Admin@2024!');
    }

    console.log('✅ Migration completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

migrate();
