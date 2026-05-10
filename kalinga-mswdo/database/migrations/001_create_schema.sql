-- ============================================================
-- KALINGA-MSWDO Database Schema
-- LGU Vinzons, Camarines Norte
-- Municipal Social Welfare and Development Office
-- Version: 1.0.0
-- ============================================================

CREATE DATABASE IF NOT EXISTS kalinga_mswdo
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kalinga_mswdo;

-- ============================================================
-- ROLES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS roles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  description TEXT,
  permissions JSON,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- USERS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uuid VARCHAR(36) NOT NULL UNIQUE,
  role_id INT UNSIGNED NOT NULL,
  employee_id VARCHAR(20) UNIQUE,
  first_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100),
  last_name VARCHAR(100) NOT NULL,
  suffix VARCHAR(10),
  email VARCHAR(255) NOT NULL UNIQUE,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  position VARCHAR(100),
  department VARCHAR(100),
  profile_photo VARCHAR(255),
  is_active TINYINT(1) DEFAULT 1,
  is_verified TINYINT(1) DEFAULT 0,
  email_verified_at TIMESTAMP NULL,
  last_login_at TIMESTAMP NULL,
  last_login_ip VARCHAR(45),
  login_attempts INT DEFAULT 0,
  locked_until TIMESTAMP NULL,
  password_changed_at TIMESTAMP NULL,
  must_change_password TINYINT(1) DEFAULT 0,
  two_factor_enabled TINYINT(1) DEFAULT 0,
  two_factor_secret VARCHAR(255),
  remember_token VARCHAR(100),
  created_by INT UNSIGNED,
  updated_by INT UNSIGNED,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT,
  INDEX idx_email (email),
  INDEX idx_username (username),
  INDEX idx_role_id (role_id),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- CLIENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS clients (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id VARCHAR(20) NOT NULL UNIQUE COMMENT 'Auto-generated: KLG-YYYY-XXXXX',
  user_id INT UNSIGNED,
  first_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100),
  last_name VARCHAR(100) NOT NULL,
  suffix VARCHAR(10),
  date_of_birth DATE NOT NULL,
  place_of_birth VARCHAR(255),
  gender ENUM('Male','Female','Other') NOT NULL,
  civil_status ENUM('Single','Married','Widowed','Separated','Annulled') NOT NULL,
  nationality VARCHAR(50) DEFAULT 'Filipino',
  religion VARCHAR(100),
  educational_attainment ENUM('No Formal Education','Elementary','High School','Vocational','College','Post-Graduate') NOT NULL,
  occupation VARCHAR(100),
  monthly_income DECIMAL(10,2),
  philhealth_no VARCHAR(20),
  sss_no VARCHAR(20),
  tin_no VARCHAR(20),
  voter_id VARCHAR(20),
  pwd_id VARCHAR(20),
  senior_citizen_id VARCHAR(20),
  -- Address
  house_no VARCHAR(20),
  street VARCHAR(100),
  barangay VARCHAR(100) NOT NULL,
  municipality VARCHAR(100) DEFAULT 'Vinzons',
  province VARCHAR(100) DEFAULT 'Camarines Norte',
  region VARCHAR(100) DEFAULT 'Region V',
  zip_code VARCHAR(10),
  -- Contact
  phone VARCHAR(20),
  email VARCHAR(255),
  emergency_contact_name VARCHAR(200),
  emergency_contact_phone VARCHAR(20),
  emergency_contact_relationship VARCHAR(50),
  -- Classification
  is_4ps_beneficiary TINYINT(1) DEFAULT 0,
  is_pwd TINYINT(1) DEFAULT 0,
  is_senior_citizen TINYINT(1) DEFAULT 0,
  is_solo_parent TINYINT(1) DEFAULT 0,
  is_indigenous TINYINT(1) DEFAULT 0,
  classification VARCHAR(100),
  -- Household
  household_size INT DEFAULT 1,
  household_head VARCHAR(200),
  household_head_relationship VARCHAR(50),
  -- Status
  status ENUM('Active','Inactive','Deceased','Transferred') DEFAULT 'Active',
  profile_photo VARCHAR(255),
  notes TEXT,
  registered_by INT UNSIGNED,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (registered_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_client_id (client_id),
  INDEX idx_last_name (last_name),
  INDEX idx_barangay (barangay),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- SERVICES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS services (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  category ENUM('Financial Assistance','Medical Assistance','Educational Assistance','Livelihood','Legal Assistance','Counseling','Emergency Assistance','Other') NOT NULL,
  description TEXT,
  requirements TEXT,
  max_amount DECIMAL(10,2),
  processing_days INT DEFAULT 7,
  is_active TINYINT(1) DEFAULT 1,
  created_by INT UNSIGNED,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- APPLICATIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS applications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference_no VARCHAR(30) NOT NULL UNIQUE COMMENT 'Auto-generated: APP-YYYY-XXXXX',
  client_id INT UNSIGNED NOT NULL,
  service_id INT UNSIGNED NOT NULL,
  applicant_name VARCHAR(200) NOT NULL,
  purpose TEXT NOT NULL,
  amount_requested DECIMAL(10,2),
  amount_approved DECIMAL(10,2),
  status ENUM('Pending','Under Review','For Interview','Approved','Rejected','Released','Cancelled') DEFAULT 'Pending',
  priority ENUM('Normal','Urgent','Emergency') DEFAULT 'Normal',
  submission_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  review_date TIMESTAMP NULL,
  decision_date TIMESTAMP NULL,
  release_date TIMESTAMP NULL,
  reviewed_by INT UNSIGNED,
  decided_by INT UNSIGNED,
  released_by INT UNSIGNED,
  remarks TEXT,
  rejection_reason TEXT,
  interview_schedule TIMESTAMP NULL,
  interview_notes TEXT,
  is_online_application TINYINT(1) DEFAULT 0,
  ip_address VARCHAR(45),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE RESTRICT,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE RESTRICT,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (released_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_reference_no (reference_no),
  INDEX idx_client_id (client_id),
  INDEX idx_status (status),
  INDEX idx_submission_date (submission_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- APPLICATION STATUS HISTORY TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS application_status_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  application_id INT UNSIGNED NOT NULL,
  old_status VARCHAR(50),
  new_status VARCHAR(50) NOT NULL,
  changed_by INT UNSIGNED,
  remarks TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- DOCUMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uuid VARCHAR(36) NOT NULL UNIQUE,
  client_id INT UNSIGNED,
  application_id INT UNSIGNED,
  document_type VARCHAR(100) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_size INT UNSIGNED,
  mime_type VARCHAR(100),
  is_verified TINYINT(1) DEFAULT 0,
  verified_by INT UNSIGNED,
  verified_at TIMESTAMP NULL,
  expiry_date DATE,
  notes TEXT,
  uploaded_by INT UNSIGNED,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- NOTIFICATIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  type VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  data JSON,
  is_read TINYINT(1) DEFAULT 0,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_is_read (is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- AUDIT LOGS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED,
  username VARCHAR(50),
  user_role VARCHAR(50),
  action VARCHAR(100) NOT NULL,
  module VARCHAR(100) NOT NULL,
  record_id VARCHAR(50),
  record_type VARCHAR(100),
  old_values JSON,
  new_values JSON,
  description TEXT,
  ip_address VARCHAR(45),
  user_agent TEXT,
  session_id VARCHAR(100),
  status ENUM('Success','Failed','Warning') DEFAULT 'Success',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_user_id (user_id),
  INDEX idx_action (action),
  INDEX idx_module (module),
  INDEX idx_created_at (created_at),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- SESSIONS TABLE (for persistent sessions)
-- ============================================================
CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(128) NOT NULL PRIMARY KEY,
  expires INT UNSIGNED NOT NULL,
  data MEDIUMTEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- SEED DATA: Roles
-- ============================================================
INSERT INTO roles (name, display_name, description, permissions) VALUES
('super_admin', 'Super Administrator', 'Full system access with all privileges', 
  '{"all": true}'),
('mswdo_staff', 'MSWDO Staff', 'Municipal Social Welfare and Development Office Staff',
  '{"clients": ["read","create","update"], "applications": ["read","create","update","process"], "reports": ["read","generate"], "notifications": ["read"]}'),
('client', 'Client/Citizen', 'Registered client or citizen applicant',
  '{"applications": ["read","create"], "documents": ["read","create"], "notifications": ["read"]}')
ON DUPLICATE KEY UPDATE display_name=VALUES(display_name);

-- ============================================================
-- SEED DATA: Default Super Admin
-- Password: Admin@2024! (bcrypt hashed)
-- ============================================================
INSERT INTO users (uuid, role_id, employee_id, first_name, last_name, email, username, password_hash, position, department, is_active, is_verified, email_verified_at)
VALUES (
  UUID(),
  1,
  'EMP-0001',
  'System',
  'Administrator',
  'admin@kalinga-mswdo.gov.ph',
  'superadmin',
  '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iK2i',
  'System Administrator',
  'Information Technology',
  1,
  1,
  NOW()
) ON DUPLICATE KEY UPDATE updated_at=NOW();

-- ============================================================
-- SEED DATA: Services
-- ============================================================
INSERT INTO services (code, name, category, description, requirements, max_amount, processing_days) VALUES
('SVC-001', 'Emergency Financial Assistance', 'Financial Assistance', 'Financial aid for families in crisis situations', 'Barangay Certificate, Income Certificate, Valid ID', 5000.00, 3),
('SVC-002', 'Medical Assistance', 'Medical Assistance', 'Financial assistance for medical needs', 'Medical Certificate, Hospital Bill, Valid ID, Barangay Certificate', 10000.00, 5),
('SVC-003', 'Educational Assistance', 'Educational Assistance', 'Scholarship and educational support', 'School Certificate, Report Card, Valid ID, Income Certificate', 5000.00, 7),
('SVC-004', 'Livelihood Assistance', 'Livelihood', 'Support for livelihood programs and projects', 'Business Plan, Valid ID, Barangay Certificate, Income Certificate', 15000.00, 14),
('SVC-005', 'Burial Assistance', 'Financial Assistance', 'Financial aid for burial expenses', 'Death Certificate, Funeral Receipt, Valid ID, Barangay Certificate', 5000.00, 2),
('SVC-006', 'Solo Parent Assistance', 'Financial Assistance', 'Support for solo parents', 'Solo Parent ID, Birth Certificate of Child, Valid ID', 3000.00, 7),
('SVC-007', 'PWD Assistance', 'Financial Assistance', 'Assistance for persons with disabilities', 'PWD ID, Medical Certificate, Valid ID', 5000.00, 7),
('SVC-008', 'Senior Citizen Assistance', 'Financial Assistance', 'Support for senior citizens', 'Senior Citizen ID, Valid ID, Barangay Certificate', 3000.00, 5),
('SVC-009', 'Legal Assistance', 'Legal Assistance', 'Free legal consultation and assistance', 'Valid ID, Barangay Certificate', NULL, 3),
('SVC-010', 'Counseling Services', 'Counseling', 'Psychosocial support and counseling', 'Valid ID, Referral Letter (if applicable)', NULL, 1)
ON DUPLICATE KEY UPDATE name=VALUES(name);
