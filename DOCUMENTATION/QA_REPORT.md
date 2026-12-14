# RestroCore RMS — Complete Quality Assurance (QA) Report

**Date:** 2026-12-14  
**Environment:** Node.js v24.11.1 | Vite 6.4.6 | Prisma 6.19.3 | Jest (`14/14` suites, `72/72` tests passing)  
**Timezone / Currency Baseline:** `Asia/Colombo` (`UTC+05:30`) | `LKR (Rs.)` decimal-safe integer cents

---

## 1. Executive Summary

| QA Category | Executed Method | Result |
| :--- | :--- | :--- |
| **Backend Automated Tests** | `npm test` (`jest --runInBand`) | **PASSED** (`14/14` suites, `72/72` tests) |
| **Live Express HTTP Security & API Checks** | Ephemeral HTTP server against `src/app.js` | **PASSED** (12 protected routes → `401`, invalid/expired JWT → `401`, Helmet headers, structured `404`, SQLi/validation → `400`) |
| **Database Schema & Migrations** | `prisma validate` + `prisma generate` + 12 SQL migrations | **PASSED** (valid schema, FK constraints, unique indexes, transactions audited) |
| **Frontend Production Build** | `vite build` | **PASSED** (`2,151` modules, `0` errors) |
| **Frontend Route / Nav / Responsive Audit** | Code audit of `AppRoutes.jsx`, `navigation.js`, Tailwind responsive grids (`sm:`/`md:`/`lg:`) | **PASSED** (2 navigation gaps fixed during QA) |
| **Live Browser / MySQL Runtime UAT** | Requires user-supplied `backend/.env` MySQL credentials & live browser | **PENDING USER UAT** (documented below — not claimed without live DB execution) |

---

## 2. Detailed QA Test Case Matrix

| Test Case ID | Module | Test Scenario | Expected Result | Actual Result | Status | Bug Description | Severity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **QA-FE-001** | Frontend Build | Compile full React + Vite production bundle | 0 bundler/import errors | `2,151` modules compiled cleanly | **PASS** | — | — |
| **QA-FE-002** | Navigation | Verify every sidebar link maps to a live `<Route>` & breadcrumb | All routes live; breadcrumbs match | `/notifications` missing from `ROUTE_BREADCRUMBS`; non-admin roles lacked quick `My Attendance` link | **FIXED & PASS** | Missing `/notifications` breadcrumb & self-service attendance nav link in `navigation.js` | Medium |
| **QA-FE-003** | Forms & States | Verify loading skeletons, empty states, validation & error banners across all 20 modules | Every page handles loading, empty, and error states | Verified across all pages (`LoadingSkeleton`, `EmptyState`, `ErrorBanner`, toast errors) | **PASS** | — | — |
| **QA-FE-004** | Responsive UI | Verify responsive layout breakpoints (Mobile / Tablet / Laptop / Desktop) | Collapsible mobile drawer, responsive `sm:`/`md:`/`lg:` grids, `overflow-x-auto` tables | Verified in `AppShell.jsx` and all module pages; interactive visual check pending user browser UAT | **VERIFIED (STATIC)** | — | — |
| **QA-BE-001** | Auth & Security | Call 12 core protected API routes without Authorization header | `401 Unauthorized` with `{ success: false }`, no stack trace | All 12 routes returned `401` with clean JSON | **PASS** | — | — |
| **QA-BE-002** | Auth & Security | Call protected API with tampered JWT and expired JWT | `401 Unauthorized` | Both tampered & expired tokens rejected with `401` | **PASS** | — | — |
| **QA-BE-003** | Security Headers & 404 | Request unknown `/api/v1/non-existent-endpoint` | `404 NOT_FOUND`, Helmet `nosniff` header, no stack leak | Returned `404`, `x-content-type-options: nosniff`, no `stack` | **PASS** | — | — |
| **QA-BE-004** | Input Validation & SQLi | Submit empty login body & SQL-injection string (`' OR '1'='1`) | Rejected with `400` Zod validation error; Prisma parameterized queries only | Returned `400` before DB access | **PASS** | — | — |
| **QA-BE-005** | RBAC Enforcement | Verify Waiter, Cashier, Chef, Inventory Manager, Receptionist cannot access financial reports, salary, roles, settings, or audit logs | `403 Forbidden` / permissions excluded | Verified in `rbac-matrix.test.js`, `financial-reports.test.js`, `notifications-settings-audit.test.js` | **PASS** | — | — |
| **QA-BE-006** | Audit Immutability | Attempt `PUT`/`PATCH`/`DELETE` on `/api/v1/audit-logs/:id` | Rejected (`403 Forbidden`) | Explicit `rejectMutation` middleware blocks all mutations | **PASS** | — | — |
| **QA-DB-001** | Database Schema | Validate Prisma schema, relations, FK `onDelete: Restrict` on transactional tables, unique constraints | `prisma validate` succeeds with 0 errors | Passed (`prisma validate` + `prisma generate`) | **PASS** | — | — |
| **QA-DB-002** | Reporting Queries | Audit all 12 Prisma queries in `reports.service.js` against `schema.prisma` | Exact field-name parity with MySQL schema | Found 6 column mismatches (`itemNameSnapshot`, `quantityAvailable`, `balanceAfter`, `estimatedCost`, `recordedAt`, `Order.deletedAt`) | **FIXED & PASS** | Fixed during Phase 15 integration audit in `reports.service.js` | Critical |
| **QA-BL-001** | Orders & POS | Calculate dine-in/takeaway bills with discounts, 10% SC, 18% VAT, split & partial payments | Exact integer-cent LKR math, `PARTIAL` until fully covered, `COMPLETED` when paid | Exact LKR totals (`Rs. 5,192.00`), zero float drift | **PASS** | — | — |
| **QA-BL-002** | POS Completion & Stock | Complete order via POS when `stockConsumptionTrigger = 'COMPLETED'` | Appends `OrderStatusHistory` & idempotently deducts stock | Missing in `pos.service.js` before integration audit | **FIXED & PASS** | Wired `OrderStatusHistory` + `deductStockForOrderInTx` in `pos.service.js` | High |
| **QA-BL-003** | Recipes & Inventory | Convert `g`→`kg` / `ml`→`l`, deduct recipe stock once, prevent duplicate deductions, trigger low-stock alert | Single deduction stamped by `stockDeductedAt`; `LOW_INVENTORY` Socket.IO alert | Passed (`system-integration.test.js` & `inventory-purchases.test.js`) | **PASS** | — | — |
| **QA-BL-004** | Reservations | Reject overlapping time windows, party size > capacity, and `OCCUPIED` tables | `409 RESERVATION_CONFLICT` | Passed (`tables-and-reservations.test.js` & `system-integration.test.js`) | **PASS** | — | — |
| **QA-BL-005** | Purchasing | Calculate PO totals, handle partial deliveries & damaged goods | Good units increment stock; damaged excluded; PO status `PARTIALLY_RECEIVED` → `RECEIVED` | Passed (`inventory-purchases.test.js` & `system-integration.test.js`) | **PASS** | — | — |
| **QA-BL-006** | Cash Sessions & P&L | Compute `openingFloat + cashSales - cashRefunds`, variance, Gross & Operating Profit | Exact LKR cent reconciliation | Passed (`pos-billing.test.js`, `financial-reports.test.js`, `system-integration.test.js`) | **PASS** | — | — |
| **QA-BL-007** | Attendance & Shifts | Compute `Asia/Colombo` late arrivals, early departures, overnight shifts, overtime, leave balances | Accurate local-time minutes & balances | Passed (`attendance-shifts.test.js`) | **PASS** | — | — |
| **QA-PF-001** | Performance | Compute 1,000 orders + P&L + 1,000-item inventory valuation | `< 150ms` with zero drift | Completed in `< 20ms` (`qa-security-api-perf.test.js`) | **PASS** | — | — |
| **QA-PF-002** | Performance | Evaluate 500 reservation conflict checks against 20 existing bookings | `< 100ms` | Completed in `< 15ms` (`qa-security-api-perf.test.js`) | **PASS** | — | — |

---

## 3. Bugs Found & Resolved

1. **[CRITICAL — FIXED]** `backend/src/modules/reports/reports.service.js`: Prisma field mismatches (`itemName` vs `itemNameSnapshot`, `quantity` vs `quantityAvailable`, `costImpact` vs `estimatedCost`, `createdAt` vs `recordedAt` on `Wastage`, `deletedAt` on `Order`/`PurchaseOrder`) would have caused runtime Prisma errors on live MySQL. **Fixed and verified.**
2. **[HIGH — FIXED]** `backend/src/modules/pos/pos.service.js`: Completing an order via full POS payment did not write `OrderStatusHistory` or trigger `deductStockForOrderInTx` for `COMPLETED`-triggered inventory configs. **Fixed and verified.**
3. **[MEDIUM — FIXED]** `backend/src/modules/inventory/inventory.engine.js`: Low-stock notifications used `LOW_STOCK` instead of `LOW_INVENTORY` and did not emit `notification:new` over Socket.IO. **Fixed and verified.**
4. **[MEDIUM — FIXED]** `frontend/src/config/navigation.js`: `/notifications` lacked a breadcrumb entry and non-admin staff (Waiter, Cashier, Chef) lacked a sidebar link to `/attendance` (`attendance.self`). **Fixed and verified.**

---

## 4. Live MySQL & Browser UAT Checklist (For Local Launch)

Because `backend/.env` is intentionally excluded from version control to protect credentials, complete these final live verification steps once your local MySQL `.env` is configured:
1. Run `npx prisma migrate deploy` and `npm run seed:demo` in `backend/`.
2. Start backend (`npm run dev` in `backend/`) and frontend (`npm run dev` in `frontend/`).
3. Smoke-test login as `owner@rms.local` / `Owner@12345` and verify zero browser console errors across Desktop (`1440px`), Tablet (`768px`), and Mobile (`375px`).
