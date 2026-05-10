-- ============================================================
-- KALINGA-MSWDO Database Schema
-- Municipal Social Welfare and Development Office
-- LGU Vinzons, Camarines Norte
-- Version: 1.0.0
-- ============================================================

CREATE DATABASE IF NOT EXISTS kalinga_mswdo
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kalinga_mswdo;

-- ============================================================
-- TABLE: roles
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
  INDEX idx_name (name),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: users
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uuid VARCHAR(36) NOT NULL UNIQUE,
  employee_id VARCHAR(20) UNIQUE,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role_id INT UNSIGNED NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100),
  last_name VARCHAR(100) NOT NULL,
  suffix VARCHAR(10),
  contact_number VARCHAR(20),
  profile_photo VARCHAR(255),
  department VARCHAR(100),
  position VARCHAR(100),
  is_active TINYINT(1) DEFAULT 1,
  is_locked TINYINT(1) DEFAULT 0,
  login_attempts INT DEFAULT 0,
  locked_until TIMESTAMP NULL,
  last_login TIMESTAMP NULL,
  last_login_ip VARCHAR(45),
  password_changed_at TIMESTAMP NULL,
  must_change_password TINYINT(1) DEFAULT 0,
  email_verified_at TIMESTAMP NULL,
  created_by INT UNSIGNED,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON UPDATE CASCADE,
  INDEX idx_uuid (uuid),
  INDEX idx_username (username),
  INDEX idx_email (email),
  INDEX idx_role_id (role_id),
  INDEX idx_is_active (is_active),
  INDEX idx_is_locked (is_locked)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: clients
-- ============================================================
CREATE TABLE IF NOT EXISTS clients (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id VARCHAR(20) NOT NULL UNIQUE COMMENT 'Auto-generated: KLG-YYYY-XXXXX',
  user_id INT UNSIGNED UNIQUE COMMENT 'Linked user account if registered',
  -- Personal Information
  first_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100),
  last_name VARCHAR(100) NOT NULL,
  suffix VARCHAR(10),
  date_of_birth DATE NOT NULL,
  place_of_birth VARCHAR(200),
  gender ENUM('male','female','other') NOT NULL,
  civil_status ENUM('single','married','widowed','separated','annulled','live_in') NOT NULL,
  nationality VARCHAR(50) DEFAULT 'Filipino',
  religion VARCHAR(100),
  -- Contact Information
  contact_number VARCHAR(20),
  email VARCHAR(150),
  -- Address
  house_no VARCHAR(50),
  street VARCHAR(150),
  barangay VARCHAR(100) NOT NULL,
  municipality VARCHAR(100) DEFAULT 'Vinzons',
  province VARCHAR(100) DEFAULT 'Camarines Norte',
  zip_code VARCHAR(10) DEFAULT '4608',
  -- Identification
  philsys_id VARCHAR(50),
  philhealth_id VARCHAR(50),
  sss_id VARCHAR(50),
  gsis_id VARCHAR(50),
  tin VARCHAR(50),
  voters_id VARCHAR(50),
  -- Socioeconomic
  educational_attainment ENUM('no_formal_education','elementary','high_school','vocational','college','post_graduate') DEFAULT 'elementary',
  employment_status ENUM('employed','unemployed','self_employed','student','retired','pwd') DEFAULT 'unemployed',
  monthly_income DECIMAL(10,2) DEFAULT 0.00,
  occupation VARCHAR(150),
  -- Classification
  is_4ps_beneficiary TINYINT(1) DEFAULT 0,
  is_pwd TINYINT(1) DEFAULT 0,
  is_senior_citizen TINYINT(1) DEFAULT 0,
  is_solo_parent TINYINT(1) DEFAULT 0,
  is_indigenous TINYINT(1) DEFAULT 0,
  -- Household
  household_size INT DEFAULT 1,
  household_head VARCHAR(200),
  -- Status
  status ENUM('active','inactive','deceased','transferred') DEFAULT 'active',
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
  INDEX idx_status (status),
  INDEX idx_is_4ps (is_4ps_beneficiary),
  INDEX idx_is_pwd (is_pwd),
  INDEX idx_is_senior (is_senior_citizen)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: services
-- ============================================================
CREATE TABLE IF NOT EXISTS services (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  category ENUM('financial_assistance','medical_assistance','educational_assistance','livelihood','burial_assistance','food_assistance','legal_assistance','counseling','other') NOT NULL,
  description TEXT,
  requirements TEXT COMMENT 'JSON array of required documents',
  max_amount DECIMAL(10,2),
  eligibility_criteria TEXT,
  processing_days INT DEFAULT 7,
  is_active TINYINT(1) DEFAULT 1,
  created_by INT UNSIGNED,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_code (code),
  INDEX idx_category (category),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: applications
-- ============================================================
CREATE TABLE IF NOT EXISTS applications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference_number VARCHAR(30) NOT NULL UNIQUE COMMENT 'Auto-generated: APP-YYYY-XXXXXXXX',
  client_id INT UNSIGNED NOT NULL,
  service_id INT UNSIGNED NOT NULL,
  -- Application Details
  purpose TEXT NOT NULL,
  amount_requested DECIMAL(10,2),
  amount_approved DECIMAL(10,2),
  -- Status Tracking
  status ENUM('pending','under_review','approved','rejected','completed','cancelled') DEFAULT 'pending',
  priority ENUM('normal','urgent','emergency') DEFAULT 'normal',
  -- Processing
  assigned_to INT UNSIGNED COMMENT 'Staff assigned to process',
  reviewed_by INT UNSIGNED,
  approved_by INT UNSIGNED,
  reviewed_at TIMESTAMP NULL,
  approved_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  -- Remarks
  applicant_remarks TEXT,
  staff_remarks TEXT,
  rejection_reason TEXT,
  -- Submission
  submitted_via ENUM('online','walk_in','referral') DEFAULT 'online',
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON UPDATE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON UPDATE CASCADE,
  FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_reference_number (reference_number),
  INDEX idx_client_id (client_id),
  INDEX idx_service_id (service_id),
  INDEX idx_status (status),
  INDEX idx_priority (priority),
  INDEX idx_submitted_at (submitted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: application_status_history
-- ============================================================
CREATE TABLE IF NOT EXISTS application_status_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  application_id INT UNSIGNED NOT NULL,
  old_status VARCHAR(50),
  new_status VARCHAR(50) NOT NULL,
  remarks TEXT,
  changed_by INT UNSIGNED,
  changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_application_id (application_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: documents
-- ============================================================
CREATE TABLE IF NOT EXISTS documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uuid VARCHAR(36) NOT NULL UNIQUE,
  application_id INT UNSIGNED,
  client_id INT UNSIGNED,
  document_type VARCHAR(100) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_size INT UNSIGNED,
  mime_type VARCHAR(100),
  file_extension VARCHAR(10),
  is_verified TINYINT(1) DEFAULT 0,
  verified_by INT UNSIGNED,
  verified_at TIMESTAMP NULL,
  uploaded_by INT UNSIGNED,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
  FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_uuid (uuid),
  INDEX idx_application_id (application_id),
  INDEX idx_client_id (client_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: notifications
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('info','success','warning','danger') DEFAULT 'info',
  reference_type VARCHAR(50) COMMENT 'application, client, user, etc.',
  reference_id INT UNSIGNED,
  is_read TINYINT(1) DEFAULT 0,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_is_read (is_read),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: audit_logs
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED,
  username VARCHAR(50),
  user_role VARCHAR(50),
  action VARCHAR(100) NOT NULL,
  module VARCHAR(100),
  description TEXT,
  record_type VARCHAR(50) COMMENT 'Table/entity affected',
  record_id VARCHAR(50) COMMENT 'ID of affected record',
  old_values JSON COMMENT 'Previous values (for updates)',
  new_values JSON COMMENT 'New values (for creates/updates)',
  ip_address VARCHAR(45),
  user_agent TEXT,
  session_id VARCHAR(255),
  status ENUM('success','failed','warning') DEFAULT 'success',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_user_id (user_id),
  INDEX idx_action (action),
  INDEX idx_module (module),
  INDEX idx_record_type (record_type),
  INDEX idx_created_at (created_at),
  INDEX idx_ip_address (ip_address)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: sessions (for persistent sessions)
-- ============================================================
CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(128) NOT NULL PRIMARY KEY,
  expires INT UNSIGNED NOT NULL,
  data MEDIUMTEXT,
  INDEX idx_expires (expires)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: barangays (reference data)
-- ============================================================
CREATE TABLE IF NOT EXISTS barangays (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  municipality VARCHAR(100) DEFAULT 'Vinzons',
  province VARCHAR(100) DEFAULT 'Camarines Norte',
  is_active TINYINT(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- SEED: Default Roles
-- ============================================================
INSERT INTO roles (name, display_name, description, permissions) VALUES
('super_admin', 'Super Administrator', 'Full system access with all privileges', 
  '{"dashboard":true,"clients":{"view":true,"create":true,"edit":true,"delete":true},"applications":{"view":true,"create":true,"edit":true,"delete":true,"approve":true,"reject":true},"reports":{"view":true,"export":true},"users":{"view":true,"create":true,"edit":true,"delete":true},"services":{"view":true,"create":true,"edit":true,"delete":true},"audit_logs":{"view":true},"settings":true}'),
('mswdo_staff', 'MSWDO Staff', 'Social welfare staff with operational access',
  '{"dashboard":true,"clients":{"view":true,"create":true,"edit":true,"delete":false},"applications":{"view":true,"create":true,"edit":true,"delete":false,"approve":true,"reject":true},"reports":{"view":true,"export":true},"users":{"view":false,"create":false,"edit":false,"delete":false},"services":{"view":true,"create":false,"edit":false,"delete":false},"audit_logs":{"view":false},"settings":false}'),
('client', 'Client/Citizen', 'Registered citizen with limited access',
  '{"dashboard":true,"clients":{"view":true,"create":false,"edit":false,"delete":false},"applications":{"view":true,"create":true,"edit":false,"delete":false,"approve":false,"reject":false},"reports":{"view":false,"export":false},"users":{"view":false,"create":false,"edit":false,"delete":false},"services":{"view":true,"create":false,"edit":false,"delete":false},"audit_logs":{"view":false},"settings":false}')
ON DUPLICATE KEY UPDATE display_name=VALUES(display_name);

-- ============================================================
-- SEED: Default Services
-- ============================================================
INSERT INTO services (code, name, category, description, requirements, max_amount, processing_days) VALUES
('FA-001', 'Emergency Financial Assistance', 'financial_assistance', 'Financial aid for families in crisis situations', '["Valid ID","Barangay Certificate","Proof of Emergency"]', 5000.00, 3),
('MA-001', 'Medical Assistance', 'medical_assistance', 'Financial support for medical expenses', '["Medical Certificate","Hospital Bill","Valid ID","Barangay Certificate"]', 10000.00, 5),
('EA-001', 'Educational Assistance', 'educational_assistance', 'Scholarship and educational support for deserving students', '["School Enrollment Form","Report Card","Valid ID","Barangay Certificate"]', 5000.00, 7),
('BA-001', 'Burial Assistance', 'burial_assistance', 'Financial aid for burial expenses of indigent families', '["Death Certificate","Funeral Receipt","Valid ID","Barangay Certificate"]', 5000.00, 2),
('LA-001', 'Livelihood Assistance', 'livelihood', 'Support for livelihood programs and small business', '["Business Plan","Valid ID","Barangay Certificate","Proof of Residency"]', 15000.00, 14),
('FO-001', 'Food Assistance', 'food_assistance', 'Food packs and relief goods for families in need', '["Valid ID","Barangay Certificate"]', NULL, 1),
('4P-001', '4Ps Beneficiary Enrollment', 'financial_assistance', 'Pantawid Pamilyang Pilipino Program enrollment assistance', '["Birth Certificate","Valid ID","Proof of Income","Barangay Certificate"]', NULL, 30),
('PWD-001', 'PWD Assistance', 'other', 'Assistance for persons with disabilities', '["PWD ID","Medical Certificate","Valid ID"]', 3000.00, 5),
('SC-001', 'Senior Citizen Assistance', 'other', 'Support services for senior citizens', '["Senior Citizen ID","Valid ID","Barangay Certificate"]', 3000.00, 5),
('SP-001', 'Solo Parent Assistance', 'other', 'Support for solo parents and their children', '["Solo Parent ID","Birth Certificate of Child","Valid ID"]', 3000.00, 7)
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- ============================================================
-- SEED: Barangays of Vinzons, Camarines Norte
-- ============================================================
INSERT INTO barangays (name) VALUES
('Aguit-it'),('Almojuela'),('Balayan'),('Basiad'),('Bayan'),('Bulala'),('Cabanbanan'),
('Calapnit'),('Calangcawan Norte'),('Calangcawan Sur'),('Guinacutan'),('Guitol'),
('Laniton'),('Lastic'),('Mabilo I'),('Mabilo II'),('Napaod'),('Pag-asa'),
('Plaridel'),('Poblacion I'),('Poblacion II'),('Poblacion III'),('Salvacion'),
('San Antonio'),('San Francisco'),('San Isidro'),('San Jose'),('San Lorenzo'),
('San Marcos'),('San Miguel'),('San Pedro'),('San Rafael'),('San Ramon'),
('San Roque'),('Santa Cruz'),('Santa Elena'),('Santo Domingo'),('Taguilid'),
('Talisay'),('Tigbinan'),('Tulay na Lupa')
ON DUPLICATE KEY UPDATE name=VALUES(name);
