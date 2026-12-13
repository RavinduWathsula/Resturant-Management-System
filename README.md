# RestroCore RMS — Restaurant Management System

A centralized, full-stack internal operations platform for restaurant staff (Owners, Managers, Waiters, Cashiers, Chefs, Inventory Managers, and Hosts).

## Tech Stack
- **Frontend:** React 18, Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide React, Recharts, Socket.IO Client
- **Backend:** Node.js, Express.js, REST API, Socket.IO, Zod Validation, JWT + Refresh Token Auth, RBAC
- **Database:** MySQL 8 + Prisma ORM + Migrations

## Documentation
- [Setup & Installation Guide](./DOCUMENTATION/SETUP_AND_INSTALLATION.md)
- [Project Architecture & Folder Structure](./DOCUMENTATION/ARCHITECTURE.md)

## Quick Start

### 1. Backend
```powershell
cd backend
Copy-Item .env.example .env
# Edit backend/.env with your local MySQL DATABASE_URL and JWT secrets
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```

### 2. Frontend
```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

### 3. Verify Servers
- **Backend Health Check:** `http://localhost:5000/api/v1/health`
- **Frontend App:** `http://localhost:5173`
