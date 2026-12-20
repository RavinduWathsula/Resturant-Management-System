<div align="center">

# 🍽️ RestroCore RMS — Enterprise Restaurant Management System

**A complete, production-ready full-stack platform combining a 20-module internal Restaurant Operations Suite with an interactive 3D public restaurant website.**

[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-Real--Time-010101?style=for-the-badge&logo=socket.io&logoColor=white)](https://socket.io/)

[Features](#-key-features) • [Architecture](#-system-architecture) • [Quick Start](#-quick-start) • [Demo Accounts](#-demo-login-credentials) • [Documentation](#-documentation)

</div>

---

## ✨ Overview

**RestroCore RMS** (*Ceylon Spice Kitchen & Grill*) is an end-to-end hospitality platform engineered for real-world restaurant operations in **LKR (`Rs.`)** and **`Asia/Colombo` (`UTC+05:30`)** local time.

It unites two cohesive experiences in a single full-stack architecture:
1. **Public Luxury 3D Restaurant Website (`/`)** — An interactive guest-facing showcase with 3D parallax hero & rising golden ember particles, 3D tilt & flip-to-chef-notes menu cards, 3D gold-foil VIP offer passes, a 3D isometric dining zone selector synced to live reservations, and a 3D coverflow gallery.
2. **Internal Staff Operations Platform (`/login`, `/dashboard`, ...)** — A role-based enterprise workspace covering all **20 restaurant modules**, backed by **52 relational MySQL tables**, **11 default staff roles**, decimal-safe integer-cent financial calculations, real-time Socket.IO Kitchen Display (KDS), and immutable audit logging.

---

## 🚀 Key Features

### 🌟 Public Restaurant Landing Page (`/`)
- **3D Parallax Hero Stage:** Mouse-tracked 3D arched showcase, specular golden light sheen, rising ember particle canvas, spinning gold seal, and live kitchen status pill.
- **Interactive 3D Menu Showcase:** Live MySQL categories & dishes with 3D tilt cards and `rotateY(180deg)` **Flip-to-Chef-Notes** revealing prep time, dietary tags, and portion variants.
- **3D Gold-Foil VIP Offers:** Live promotional discounts with holographic cursor sheen and one-click promo code copy.
- **3D Isometric Dining Zone Booking:** Interactive preview of *Main Dining Hall*, *Garden Terrace*, and *VIP Lounge* linked directly to the live reservation API.
- **3D Coverflow Gallery & Candlelight Testimonials:** Switchable 3D stage / grid photo gallery with lightbox and warm cursor-tracking candlelight glow.

### 🏢 20 Internal Restaurant Management Modules
| Domain | Modules Included |
| :--- | :--- |
| **Core & Security** | Role-Based Dashboards, **11-Role Granular RBAC** (+ Custom Roles), JWT + Rotating HttpOnly Refresh Tokens, **Immutable Audit Logs**, Real-Time **Notifications Center** |
| **Front of House** | Visual **Floor Plan & Table Management** (Combine/Separate/Transfer), **Reservation Calendar** (Conflict & Capacity Engine), **Waiter Dashboard**, **Order Management** (Dine-in, Takeaway, Delivery, Pickup, Split/Merge) |
| **Kitchen & Catalog** | Real-Time Touchscreen **Kitchen Display System (KDS)** (6 Configurable Stations, Prep Timers, Delay Alerts), **Menu Management** (Variants, Modifiers, Sold-Out), **Recipe Costing & Versioning** |
| **POS & Finance** | **POS & Billing** (Integer-Cent LKR Math, Discounts, Tax, Service Charge, 80mm Thermal & A4 Invoices), **Split/Partial Payments & Refund Approvals**, **Daily Cash Sessions & Reconciliation**, **Expense Management** (10 Categories, Receipts, Approvals, Voiding), **Financial Analytics & 12 Exportable Reports** (CSV, Excel, PDF/Print) |
| **Supply & People** | **Inventory & Wastage** (Idempotent Recipe Stock Deduction, Batches, Expiry, Low-Stock Alerts), **Supplier Management**, **Purchase Orders & Goods Receipts (GRN)**, **Staff & HR Management** (Protected Salaries, Documents), **Attendance, Shifts & Leave** (`Asia/Colombo`) |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    Guest["Guest Browser (3D Landing Page)"] --> FE["React 18 + Vite + Tailwind CSS"]
    Staff["Staff Terminals (POS / KDS / Waiter / Admin)"] --> FE
    FE -->|REST API /api/v1| API["Node.js + Express.js + Zod + RBAC"]
    FE <-->|WebSockets| SIO["Socket.IO (Authenticated Role & Station Rooms)"]
    API --> Prisma["Prisma ORM (52 Models, ACID Transactions)"]
    SIO --> API
    Prisma --> DB[("MySQL 8.0 Database")]
```

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, JavaScript, Tailwind CSS 3, React Router v6, Axios, Lucide React, Recharts, Socket.IO Client |
| **Backend** | Node.js, Express.js, Socket.IO, Zod Validation, bcryptjs (12 rounds), JWT + HttpOnly Refresh Cookies, Helmet, Rate Limiting |
| **Database** | MySQL 8.0, Prisma ORM, 12 Incremental SQL Migrations + Standalone `full_rms_database.sql` (52 Tables) |
| **Testing & DevOps** | Jest (`14` suites, `72` tests), PM2 Ecosystem Config, Nginx HTTPS + WebSocket Reverse Proxy, Automated SHA-256 Verified MySQL Backups |

---

## 📂 Project Structure

```text
Resturant Management System/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma              # 52 relational MySQL models
│   │   ├── migrations/                # 12 versioned SQL migrations
│   │   ├── full_rms_database.sql      # Standalone all-in-one MySQL DDL
│   │   ├── seed.production.js         # Clean production baseline seed
│   │   └── seed.demo.js               # Realistic Sri Lankan LKR demo seed
│   ├── src/
│   │   ├── config/                    # Env validation, Prisma, RBAC, Socket.IO
│   │   ├── middleware/                # Auth, RBAC, Zod validation, error handler
│   │   ├── modules/                   # 20 domain modules (routes/controller/service)
│   │   ├── sockets/                   # KDS station & role room handlers
│   │   └── utils/                     # Integer-cent money engine, JWT, audit, logger
│   └── tests/                         # Unit, RBAC, integration, security & perf tests
├── frontend/
│   └── src/
│       ├── api/                       # Axios client with silent token refresh + endpoints
│       ├── components/                # Reusable SaaS UI kit, AppShell, guards, POS receipts
│       ├── features/public/           # 3D public landing page components & hooks
│       ├── pages/                     # 30 live-connected application pages
│       └── styles/                    # Design tokens & commercial SaaS theme
├── deploy/                            # PM2, Nginx HTTPS config, MySQL backup/restore scripts
└── DOCUMENTATION/                     # Architecture, DB design, QA, Audit & Deployment guides
```

---

## ⚡ Quick Start

### Prerequisites
- **Node.js** v20+ (tested on v24)
- **MySQL** 8.0+

### 1. Database & Backend Setup
```powershell
cd backend
Copy-Item .env.example .env
# Edit backend/.env with your MySQL DATABASE_URL, NODE_ENV=development, and JWT secrets

npm install
npx prisma migrate deploy
npx prisma generate
npm run seed:demo   # Use `npm run seed:prod` for clean production deployments
npm run dev
```

*(Alternatively, you can import `backend/prisma/full_rms_database.sql` directly in MySQL Workbench and then run `npm run seed:demo`.)*

### 2. Frontend Setup
```powershell
cd frontend
Copy-Item .env.example .env
# Ensure frontend/.env points to http://localhost:5000

npm install
npm run dev
```

### 3. Open the Application
- **Public 3D Restaurant Website:** `http://localhost:5173`
- **Staff Portal Login:** `http://localhost:5173/login`
- **Backend Health Check:** `http://localhost:5000/api/v1/health`

---

## 🔐 Demo Login Credentials

After running `npm run seed:demo`, you can sign in at `/login` using either the **Gmail address** or **username**:

| Role | Email | Username | Password |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `superadmin.rms@gmail.com` | `superadmin` | `SuperAdmin@2026!` |
| **Owner** | `owner.rms@gmail.com` | `owner` | `OwnerRms@2026!` |
| **Restaurant Manager** | `manager.rms@gmail.com` | `manager` | `Manager@2026!` |
| **Head Chef** | `headchef.rms@gmail.com` | `headchef` | `HeadChef@2026!` |
| **Kitchen Staff** | `kitchen.rms@gmail.com` | `kitchen` | `Kitchen@2026!` |
| **Waiter** | `waiter.rms@gmail.com` | `waiter` | `Waiter@2026!` |
| **Cashier** | `cashier.rms@gmail.com` | `cashier` | `Cashier@2026!` |
| **Inventory Manager** | `inventory.rms@gmail.com` | `inventory` | `Inventory@2026!` |
| **Accountant** | `accountant.rms@gmail.com` | `accountant` | `Accountant@2026!` |
| **HR Manager** | `hr.rms@gmail.com` | `hr` | `HrManager@2026!` |
| **Receptionist** | `receptionist.rms@gmail.com` | `receptionist` | `Reception@2026!` |

> ⚠️ **Security Notice:** Never run `seed:demo` in production. Use `npm run seed:prod` and immediately change the default Owner/Super Admin password on first login.

---

## 🧪 Testing & Verification

```powershell
# Run all 14 backend Jest test suites (72 tests: RBAC, POS math, KDS, Inventory, P&L, Security & Perf)
cd backend
npm test

# Build code-split frontend production bundle
cd ../frontend
npm run build
```

---

## 📚 Documentation

- [Setup & Installation Guide](./DOCUMENTATION/SETUP_AND_INSTALLATION.md)
- [System Architecture](./DOCUMENTATION/ARCHITECTURE.md)
- [Database Design & ER Diagram](./DOCUMENTATION/DATABASE_DESIGN.md)
- [Complete QA Report](./DOCUMENTATION/QA_REPORT.md)
- [Database Integration Audit](./DOCUMENTATION/DATABASE_INTEGRATION_AUDIT.md)
- [Product Readiness Report](./DOCUMENTATION/PRODUCT_READINESS_REPORT.md)
- [Production Deployment & Backup Guide](./DOCUMENTATION/PRODUCTION_DEPLOYMENT_GUIDE.md)

---

<div align="center">

Built with precision for modern hospitality operations.

</div>
