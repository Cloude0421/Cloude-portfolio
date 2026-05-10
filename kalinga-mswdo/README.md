# KALINGA-MSWDO
## Municipal Social Welfare and Development Office Information System
### LGU Vinzons, Camarines Norte

---

## 🏛️ System Overview

**KALINGA-MSWDO** is a secure, government-grade web-based Social Welfare Management System designed for the Municipal Social Welfare and Development Office (MSWDO) of LGU Vinzons, Camarines Norte.

---

## 🔐 Security Features

- **Role-Based Access Control (RBAC)** — Super Admin, MSWDO Staff, Client roles
- **bcrypt Password Hashing** (12 rounds)
- **Account Lockout** after 5 failed login attempts (15-minute lockout)
- **Session Management** with configurable timeout
- **XSS Sanitization** via sanitize-html
- **SQL Injection Prevention** via Sequelize ORM with prepared statements
- **Helmet.js** security headers (CSP, X-Frame-Options, etc.)
- **Rate Limiting** on login and global endpoints
- **Audit Trail** — all actions logged with user, IP, timestamp
- **Secure File Upload** validation (type, size)
- **CSRF Protection** ready
- **Soft Deletes** (paranoid mode) — data never permanently deleted

---

## 📁 Project Structure

```
kalinga-mswdo/
├── app.js                    # Express application setup
├── server.js                 # Server entry point
├── .env                      # Environment configuration
├── config/
│   ├── app.js                # Application configuration
│   └── database.js           # Sequelize database config
├── src/
│   ├── controllers/          # MVC Controllers
│   │   ├── authController.js
│   │   ├── dashboardController.js
│   │   ├── clientController.js
│   │   ├── applicationController.js
│   │   ├── reportController.js
│   │   ├── auditController.js
│   │   └── adminController.js
│   ├── models/
│   │   └── index.js          # Sequelize models & associations
│   ├── middleware/
│   │   ├── auth.js           # Authentication & authorization
│   │   └── upload.js         # Secure file upload
│   ├── routes/               # Express routes
│   │   ├── index.js
│   │   ├── auth.js
│   │   ├── dashboard.js
│   │   ├── clients.js
│   │   ├── applications.js
│   │   ├── reports.js
│   │   ├── audit.js
│   │   └── admin.js
│   └── utils/
│       ├── logger.js         # Winston logger
│       ├── auditHelper.js    # Audit log utilities
│       └── helpers.js        # General utilities
├── views/
│   ├── layouts/
│   │   ├── main.ejs          # Main layout with sidebar
│   │   └── auth.ejs          # Auth layout
│   ├── auth/                 # Login, change password
│   ├── dashboard/            # Dashboard with charts
│   ├── clients/              # Client management
│   ├── applications/         # Application processing
│   ├── reports/              # Reports & analytics
│   ├── admin/                # Admin panels
│   └── partials/             # Error pages
├── public/
│   ├── css/main.css          # Government portal stylesheet
│   ├── js/main.js            # Frontend JavaScript
│   └── uploads/              # File uploads (gitignored)
├── database/
│   └── migrations/
│       └── 001_create_schema.sql  # Full database schema
└── logs/                     # Application logs (gitignored)
```

---

## 🚀 Installation & Setup

### Prerequisites
- Node.js >= 16.0.0
- MySQL 8.0+
- npm

### 1. Install Dependencies
```bash
cd kalinga-mswdo
npm install
```

### 2. Configure Environment
Edit `.env` file:
```env
DB_HOST=localhost
DB_PORT=3306
DB_NAME=kalinga_mswdo
DB_USER=your_db_user
DB_PASSWORD=your_db_password
SESSION_SECRET=your_very_long_random_secret_key
```

### 3. Setup Database
```bash
mysql -u root -p < database/migrations/001_create_schema.sql
```

### 4. Start the System
```bash
npm start
# or for development:
npm run dev
```

### 5. Access the System
Open: **http://localhost:3000**

---

## 👤 Default Credentials

| Role | Username | Password |
|------|----------|----------|
| Super Admin | `superadmin` | `Admin@2024!` |

> ⚠️ **Change the default password immediately after first login!**

---

## 🎯 Core Modules

### 1. Client Management
- Auto-generated Client IDs (KLG-YYYY-XXXXX)
- Complete personal, address, and household information
- Classification tracking (4Ps, PWD, Senior Citizen, Solo Parent, IP)
- Government ID management
- Application history per client

### 2. Application Processing
- Auto-generated Reference Numbers (APP-YYYY-XXXXX)
- Multi-step workflow: Pending → Under Review → For Interview → Approved → Released
- Status history tracking with timestamps
- Remarks and rejection reasons
- Priority levels (Normal, Urgent, Emergency)

### 3. Reports & Analytics
- Interactive charts (monthly trends, by status, by service, by barangay)
- PDF report generation with official government letterhead
- Filterable by date range, service, and status

### 4. Audit Logs
- Complete activity trail for all system actions
- Login/logout history
- Data modification tracking with old/new values
- IP address and user agent logging
- Filterable and searchable

### 5. User Management (Super Admin)
- Create/edit/deactivate user accounts
- Role assignment
- Force password change on next login

### 6. Service Management
- Configure available welfare services
- Set maximum amounts and processing days
- Requirements documentation

---

## 🎨 UI/UX Design

- **Government Blue** color palette (#1a3a6b primary)
- Responsive design (mobile, tablet, desktop)
- Professional sidebar navigation
- Real-time notification system
- Interactive Chart.js visualizations
- Accessible form design with validation
- Print-friendly layouts

---

## 📊 Database Schema

| Table | Description |
|-------|-------------|
| `roles` | User roles and permissions |
| `users` | System users with security fields |
| `clients` | Client/beneficiary records |
| `services` | Available welfare services |
| `applications` | Assistance applications |
| `application_status_history` | Status change audit trail |
| `documents` | Uploaded documents |
| `notifications` | User notifications |
| `audit_logs` | System audit trail |
| `sessions` | Persistent sessions |

---

## 🔒 Compliance

- **ISO 25010** quality characteristics
- **Data Privacy Act** principles (RA 10173)
- **Government Digital System Standards**
- **WCAG 2.1** accessibility guidelines

---

## 📞 Support

For technical support, contact the LGU Vinzons IT Department.

---

*KALINGA-MSWDO v1.0.0 — LGU Vinzons, Camarines Norte*
