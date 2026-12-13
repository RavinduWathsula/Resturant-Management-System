# RestroCore RMS — Setup & Installation Guide

## Prerequisites
- **Node.js** v20+ (verified on v24.11.1)
- **npm** v10+ (verified on v11.6.2)
- **MySQL Server** 8.0+ running locally on port `3306`

---

## 1. Install Dependencies

### Backend
```powershell
cd backend
npm install
```

Installed backend dependencies:
- `express`, `cors`, `dotenv`, `helmet`, `morgan`, `cookie-parser`, `express-rate-limit`
- `@prisma/client`, `prisma` (MySQL ORM & migrations)
- `socket.io` (real-time WebSocket communication)
- `zod` (request validation middleware)
- `bcryptjs`, `jsonwebtoken` (password hashing & JWT authentication)
- `nodemon`, `jest`, `supertest` (development & testing)

### Frontend
```powershell
cd frontend
npm install
```

Installed frontend dependencies:
- `react`, `react-dom`, `react-router-dom`
- `vite`, `@vitejs/plugin-react`
- `tailwindcss`, `postcss`, `autoprefixer`
- `axios`, `lucide-react`, `recharts`, `socket.io-client`

---

## 2. Configure Environment Variables

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and fill in your local MySQL credentials and strong JWT secrets:
```powershell
Copy-Item backend\.env.example backend\.env
```
Never commit `.env` files or hardcode database passwords in source code.

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:
```powershell
Copy-Item frontend\.env.example frontend\.env
```

---

## 3. Database Migration & Seeding

Ensure MySQL 8 is running, then run Prisma migrations and seed initial roles, permissions, default Owner, and restaurant settings:
```powershell
cd backend
npx prisma generate
npx prisma migrate dev --name init
npm run seed
```

---

## 4. Run Development Servers

### Start Backend API & Socket.IO (Port 5000)
```powershell
cd backend
npm run dev
```

### Start Frontend Vite Dev Server (Port 5173)
```powershell
cd frontend
npm run dev
```

---

## 5. Verify Health Check Endpoint
```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```
Returns `200 OK` with `database.status = "connected"` when MySQL is connected and `503` with `database.status = "disconnected"` if MySQL is unreachable.
