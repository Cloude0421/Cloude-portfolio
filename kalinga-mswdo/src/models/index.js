'use strict';

const sequelize = require('../../config/database');
const { DataTypes } = require('sequelize');

// ============================================================
// ROLE MODEL
// ============================================================
const Role = sequelize.define('Role', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  display_name: { type: DataTypes.STRING(100), allowNull: false },
  description: { type: DataTypes.TEXT },
  permissions: { type: DataTypes.JSON },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true }
}, { tableName: 'roles', paranoid: true });

// ============================================================
// USER MODEL
// ============================================================
const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  uuid: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, unique: true },
  role_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  employee_id: { type: DataTypes.STRING(20), unique: true },
  first_name: { type: DataTypes.STRING(100), allowNull: false },
  middle_name: { type: DataTypes.STRING(100) },
  last_name: { type: DataTypes.STRING(100), allowNull: false },
  suffix: { type: DataTypes.STRING(10) },
  email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  username: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  password_hash: { type: DataTypes.STRING(255), allowNull: false },
  phone: { type: DataTypes.STRING(20) },
  position: { type: DataTypes.STRING(100) },
  department: { type: DataTypes.STRING(100) },
  profile_photo: { type: DataTypes.STRING(255) },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  is_verified: { type: DataTypes.BOOLEAN, defaultValue: false },
  email_verified_at: { type: DataTypes.DATE },
  last_login_at: { type: DataTypes.DATE },
  last_login_ip: { type: DataTypes.STRING(45) },
  login_attempts: { type: DataTypes.INTEGER, defaultValue: 0 },
  locked_until: { type: DataTypes.DATE },
  password_changed_at: { type: DataTypes.DATE },
  must_change_password: { type: DataTypes.BOOLEAN, defaultValue: false },
  remember_token: { type: DataTypes.STRING(100) },
  created_by: { type: DataTypes.INTEGER.UNSIGNED },
  updated_by: { type: DataTypes.INTEGER.UNSIGNED }
}, {
  tableName: 'users',
  paranoid: true,
  defaultScope: { attributes: { exclude: ['password_hash', 'remember_token', 'two_factor_secret'] } },
  scopes: { withPassword: { attributes: {} } }
});

// ============================================================
// CLIENT MODEL
// ============================================================
const Client = sequelize.define('Client', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  client_id: { type: DataTypes.STRING(20), allowNull: false, unique: true },
  user_id: { type: DataTypes.INTEGER.UNSIGNED },
  first_name: { type: DataTypes.STRING(100), allowNull: false },
  middle_name: { type: DataTypes.STRING(100) },
  last_name: { type: DataTypes.STRING(100), allowNull: false },
  suffix: { type: DataTypes.STRING(10) },
  date_of_birth: { type: DataTypes.DATEONLY, allowNull: false },
  place_of_birth: { type: DataTypes.STRING(255) },
  gender: { type: DataTypes.ENUM('Male', 'Female', 'Other'), allowNull: false },
  civil_status: { type: DataTypes.ENUM('Single', 'Married', 'Widowed', 'Separated', 'Annulled'), allowNull: false },
  nationality: { type: DataTypes.STRING(50), defaultValue: 'Filipino' },
  religion: { type: DataTypes.STRING(100) },
  educational_attainment: { type: DataTypes.ENUM('No Formal Education', 'Elementary', 'High School', 'Vocational', 'College', 'Post-Graduate'), allowNull: false },
  occupation: { type: DataTypes.STRING(100) },
  monthly_income: { type: DataTypes.DECIMAL(10, 2) },
  philhealth_no: { type: DataTypes.STRING(20) },
  sss_no: { type: DataTypes.STRING(20) },
  tin_no: { type: DataTypes.STRING(20) },
  voter_id: { type: DataTypes.STRING(20) },
  pwd_id: { type: DataTypes.STRING(20) },
  senior_citizen_id: { type: DataTypes.STRING(20) },
  house_no: { type: DataTypes.STRING(20) },
  street: { type: DataTypes.STRING(100) },
  barangay: { type: DataTypes.STRING(100), allowNull: false },
  municipality: { type: DataTypes.STRING(100), defaultValue: 'Vinzons' },
  province: { type: DataTypes.STRING(100), defaultValue: 'Camarines Norte' },
  region: { type: DataTypes.STRING(100), defaultValue: 'Region V' },
  zip_code: { type: DataTypes.STRING(10) },
  phone: { type: DataTypes.STRING(20) },
  email: { type: DataTypes.STRING(255) },
  emergency_contact_name: { type: DataTypes.STRING(200) },
  emergency_contact_phone: { type: DataTypes.STRING(20) },
  emergency_contact_relationship: { type: DataTypes.STRING(50) },
  is_4ps_beneficiary: { type: DataTypes.BOOLEAN, defaultValue: false },
  is_pwd: { type: DataTypes.BOOLEAN, defaultValue: false },
  is_senior_citizen: { type: DataTypes.BOOLEAN, defaultValue: false },
  is_solo_parent: { type: DataTypes.BOOLEAN, defaultValue: false },
  is_indigenous: { type: DataTypes.BOOLEAN, defaultValue: false },
  classification: { type: DataTypes.STRING(100) },
  household_size: { type: DataTypes.INTEGER, defaultValue: 1 },
  household_head: { type: DataTypes.STRING(200) },
  household_head_relationship: { type: DataTypes.STRING(50) },
  status: { type: DataTypes.ENUM('Active', 'Inactive', 'Deceased', 'Transferred'), defaultValue: 'Active' },
  profile_photo: { type: DataTypes.STRING(255) },
  notes: { type: DataTypes.TEXT },
  registered_by: { type: DataTypes.INTEGER.UNSIGNED }
}, { tableName: 'clients', paranoid: true });

// ============================================================
// SERVICE MODEL
// ============================================================
const Service = sequelize.define('Service', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  code: { type: DataTypes.STRING(20), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(200), allowNull: false },
  category: { type: DataTypes.ENUM('Financial Assistance', 'Medical Assistance', 'Educational Assistance', 'Livelihood', 'Legal Assistance', 'Counseling', 'Emergency Assistance', 'Other'), allowNull: false },
  description: { type: DataTypes.TEXT },
  requirements: { type: DataTypes.TEXT },
  max_amount: { type: DataTypes.DECIMAL(10, 2) },
  processing_days: { type: DataTypes.INTEGER, defaultValue: 7 },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  created_by: { type: DataTypes.INTEGER.UNSIGNED }
}, { tableName: 'services', paranoid: true });

// ============================================================
// APPLICATION MODEL
// ============================================================
const Application = sequelize.define('Application', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  reference_no: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  client_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  service_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  applicant_name: { type: DataTypes.STRING(200), allowNull: false },
  purpose: { type: DataTypes.TEXT, allowNull: false },
  amount_requested: { type: DataTypes.DECIMAL(10, 2) },
  amount_approved: { type: DataTypes.DECIMAL(10, 2) },
  status: { type: DataTypes.ENUM('Pending', 'Under Review', 'For Interview', 'Approved', 'Rejected', 'Released', 'Cancelled'), defaultValue: 'Pending' },
  priority: { type: DataTypes.ENUM('Normal', 'Urgent', 'Emergency'), defaultValue: 'Normal' },
  submission_date: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  review_date: { type: DataTypes.DATE },
  decision_date: { type: DataTypes.DATE },
  release_date: { type: DataTypes.DATE },
  reviewed_by: { type: DataTypes.INTEGER.UNSIGNED },
  decided_by: { type: DataTypes.INTEGER.UNSIGNED },
  released_by: { type: DataTypes.INTEGER.UNSIGNED },
  remarks: { type: DataTypes.TEXT },
  rejection_reason: { type: DataTypes.TEXT },
  interview_schedule: { type: DataTypes.DATE },
  interview_notes: { type: DataTypes.TEXT },
  is_online_application: { type: DataTypes.BOOLEAN, defaultValue: false },
  ip_address: { type: DataTypes.STRING(45) }
}, { tableName: 'applications', paranoid: true });

// ============================================================
// APPLICATION STATUS HISTORY MODEL
// ============================================================
const ApplicationStatusHistory = sequelize.define('ApplicationStatusHistory', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  application_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  old_status: { type: DataTypes.STRING(50) },
  new_status: { type: DataTypes.STRING(50), allowNull: false },
  changed_by: { type: DataTypes.INTEGER.UNSIGNED },
  remarks: { type: DataTypes.TEXT }
}, { tableName: 'application_status_history', updatedAt: false });

// ============================================================
// DOCUMENT MODEL
// ============================================================
const Document = sequelize.define('Document', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  uuid: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, unique: true },
  client_id: { type: DataTypes.INTEGER.UNSIGNED },
  application_id: { type: DataTypes.INTEGER.UNSIGNED },
  document_type: { type: DataTypes.STRING(100), allowNull: false },
  original_name: { type: DataTypes.STRING(255), allowNull: false },
  stored_name: { type: DataTypes.STRING(255), allowNull: false },
  file_path: { type: DataTypes.STRING(500), allowNull: false },
  file_size: { type: DataTypes.INTEGER.UNSIGNED },
  mime_type: { type: DataTypes.STRING(100) },
  is_verified: { type: DataTypes.BOOLEAN, defaultValue: false },
  verified_by: { type: DataTypes.INTEGER.UNSIGNED },
  verified_at: { type: DataTypes.DATE },
  expiry_date: { type: DataTypes.DATEONLY },
  notes: { type: DataTypes.TEXT },
  uploaded_by: { type: DataTypes.INTEGER.UNSIGNED }
}, { tableName: 'documents', paranoid: true });

// ============================================================
// NOTIFICATION MODEL
// ============================================================
const Notification = sequelize.define('Notification', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  type: { type: DataTypes.STRING(50), allowNull: false },
  title: { type: DataTypes.STRING(255), allowNull: false },
  message: { type: DataTypes.TEXT, allowNull: false },
  data: { type: DataTypes.JSON },
  is_read: { type: DataTypes.BOOLEAN, defaultValue: false },
  read_at: { type: DataTypes.DATE }
}, { tableName: 'notifications', updatedAt: false });

// ============================================================
// AUDIT LOG MODEL
// ============================================================
const AuditLog = sequelize.define('AuditLog', {
  id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER.UNSIGNED },
  username: { type: DataTypes.STRING(50) },
  user_role: { type: DataTypes.STRING(50) },
  action: { type: DataTypes.STRING(100), allowNull: false },
  module: { type: DataTypes.STRING(100), allowNull: false },
  record_id: { type: DataTypes.STRING(50) },
  record_type: { type: DataTypes.STRING(100) },
  old_values: { type: DataTypes.JSON },
  new_values: { type: DataTypes.JSON },
  description: { type: DataTypes.TEXT },
  ip_address: { type: DataTypes.STRING(45) },
  user_agent: { type: DataTypes.TEXT },
  session_id: { type: DataTypes.STRING(100) },
  status: { type: DataTypes.ENUM('Success', 'Failed', 'Warning'), defaultValue: 'Success' }
}, { tableName: 'audit_logs', updatedAt: false });

// ============================================================
// ASSOCIATIONS
// ============================================================
User.belongsTo(Role, { foreignKey: 'role_id', as: 'role' });
Role.hasMany(User, { foreignKey: 'role_id', as: 'users' });

Client.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Client.belongsTo(User, { foreignKey: 'registered_by', as: 'registeredBy' });
User.hasOne(Client, { foreignKey: 'user_id', as: 'clientProfile' });

Application.belongsTo(Client, { foreignKey: 'client_id', as: 'client' });
Application.belongsTo(Service, { foreignKey: 'service_id', as: 'service' });
Application.belongsTo(User, { foreignKey: 'reviewed_by', as: 'reviewer' });
Application.belongsTo(User, { foreignKey: 'decided_by', as: 'decider' });
Application.hasMany(ApplicationStatusHistory, { foreignKey: 'application_id', as: 'statusHistory' });
Application.hasMany(Document, { foreignKey: 'application_id', as: 'documents' });

Client.hasMany(Application, { foreignKey: 'client_id', as: 'applications' });
Client.hasMany(Document, { foreignKey: 'client_id', as: 'documents' });

User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications' });
User.hasMany(AuditLog, { foreignKey: 'user_id', as: 'auditLogs' });

module.exports = {
  sequelize,
  Role,
  User,
  Client,
  Service,
  Application,
  ApplicationStatusHistory,
  Document,
  Notification,
  AuditLog
};
