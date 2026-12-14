# RestroCore RMS — Complete Database Integration Audit Report

**Date:** 2026-12-15  
**Database Engine:** MySQL 8.0 + Prisma ORM (`52` relational models, `12` SQL migrations)  
**Integrity Summary:** `71` `onDelete: Restrict` foreign keys | `13` `onDelete: Cascade` child snapshots | `68` indexes | `37` unique constraints | `47` ACID `$transaction(...)` blocks | `75` Zod validation middlewares | **`0` mock/hardcoded operational pages or endpoints**

---

## Module-by-Module Database Integration Matrix

| # | Module | Backend API Base | Primary MySQL Tables (Prisma) | Prisma Queries | ACID Transactions | Zod Validation | CRUD / Lifecycle Status | Mock Data Found |
| :-: | :--- | :--- | :--- | :-: | :-: | :-: | :--- | :--- |
| 1 | **Auth & Sessions** | `/api/v1/auth` | `users`, `refresh_tokens`, `password_reset_tokens`, `roles`, `permissions` | 20 | 5 | 5 | Login, Refresh, Logout, Profile, Change/Reset Password | None |
| 2 | **Admin Dashboard** | `/api/v1/dashboard` | `orders`, `payments`, `expenses`, `restaurant_tables`, `employees`, `stock`, `attendance`, `audit_logs` | 14 | 0 (Read-only) | — | Live aggregated KPIs, 6 charts, 6 activity feeds | None |
| 3 | **Staff & HR** | `/api/v1/staff` | `employees`, `users`, `departments`, `employee_documents` | 24 | 2 | 4 | List, Detail, Create, Update, Activate/Deactivate, Avatar, Docs, Dept Create | None |
| 4 | **Roles & Permissions** | `/api/v1/roles` | `roles`, `permissions`, `role_permissions` | 10 | 1 | 2 | List, Create Custom Role, Update Permissions, Safe Delete | None |
| 5 | **Tables & Floor Plan** | `/api/v1/tables` | `restaurant_tables`, `table_sections`, `table_history` | 38 | 8 | 9 | Full CRUD, Safe Delete, Status, Waiter Assign, Transfer, Combine/Separate | None |
| 6 | **Reservations** | `/api/v1/reservations` | `reservations`, `customers`, `restaurant_tables` | 19 | 2 | 3 | List, Available Tables, Create, Update, Confirm, Check-In, Cancel, No-Show | None |
| 7 | **Menu Management** | `/api/v1/menu` | `menu_categories`, `menu_items`, `menu_variants`, `modifiers` | 28 | 2 | 6 | Full CRUD for Categories & Items, Safe Delete, Image Upload, Sold-Out Toggle | None |
| 8 | **Recipe Management** | `/api/v1/recipes` | `recipes`, `recipe_items`, `recipe_versions`, `ingredients` | 11 | 1 | 1 | List, Get by Item, Versioned Upsert (`PUT`), Unit-Aware Costing | None |
| 9 | **Orders & Waiter** | `/api/v1/orders` | `orders`, `order_items`, `order_item_modifiers`, `order_status_history`, `kitchen_tickets` | 50 | 9 | 7 | Create (Idempotent), Add/Remove Item, Transfer, Merge, Split, Cancel | None |
| 10 | **Kitchen Display (KDS)** | `/api/v1/kds` | `kitchen_tickets`, `kitchen_ticket_items`, `order_items`, `notifications` | 24 | 3 | 3 | Station Queue, Accept, Prepare, Ready, Bump, Per-Item Toggle, Issue Report | None |
| 11 | **POS, Billing & Cash** | `/api/v1/pos` | `payments`, `refunds`, `discounts`, `tax_settings`, `cash_sessions`, `orders` | 37 | 4 | 6 | Bill Adjust, Full/Partial/Split Payment (Idempotent), Refund Request/Approve, Cash Open/Close | None |
| 12 | **Inventory & Wastage** | `/api/v1/inventory` | `ingredients`, `stock`, `stock_movements`, `wastage`, `notifications` | 47 | 4 | 6 | Ingredient CRUD/Deactivate, Stock Adjust, Transfer, Wastage, Idempotent Order Deduction | None |
| 13 | **Suppliers** | `/api/v1/suppliers` | `suppliers`, `purchase_orders` | 5 | 0 | 2 | List (with live LKR balances), Detail, Create, Update/Deactivate | None |
| 14 | **Purchases & GRN** | `/api/v1/purchases` | `purchase_orders`, `purchase_order_items`, `goods_receipts`, `stock`, `stock_movements` | 19 | 1 | 3 | List, Detail, Create PO, Approve, Partial/Full Goods Receipt, PO Payment | None |
| 15 | **Attendance, Shifts & Leave** | `/api/v1/attendance` | `attendance`, `attendance_corrections`, `shifts`, `employee_shifts`, `shift_change_requests`, `leave_requests`, `leave_balances` | 33 | 2 | 8 | Clock In/Out, Corrections, Shifts, Roster, Shift Changes, Leave Apply/Approve | None |
| 16 | **Expenses** | `/api/v1/expenses` | `expenses`, `expense_categories`, `audit_logs` | 18 | 0 | 5 | Categories, List, Create (+Receipt), Edit Eligible, Approve/Reject, Authorized Void, CSV Export | None |
| 17 | **Analytics & 12 Reports** | `/api/v1/reports` | All transactional tables (`orders`, `payments`, `refunds`, `expenses`, `stock`, `wastage`, `attendance`, `purchases`) | 22 | 0 (Read-only) | — | Live Financial Analytics + 12 Reports + CSV/Excel Export | None |
| 18 | **Notifications** | `/api/v1/notifications` | `notifications`, `roles`, `system_settings` | 10 | 0 | 1 | List + Unread Count, Mark Read, Mark All Read, Manager Broadcast + Socket.IO | None |
| 19 | **System Settings** | `/api/v1/settings` | `system_settings`, `users` (`preferences_json`) | 7 | 0 | 2 | Read/Update Restaurant Settings (+Logo Upload) & Per-User Preferences | None |
| 20 | **Audit Logs** | `/api/v1/audit-logs` | `audit_logs` | 3 | 1 | — | Filtered Read, CSV Export, Strict `403` Mutation Block (`PUT`/`PATCH`/`DELETE`) | None |

---

## Audit Verification Highlights
1. **Zero Permanent Mock Data:** All `30` active React pages in `frontend/src/pages/` connect directly to live Express REST endpoints backed by Prisma ORM. `ModulePreviewPage.jsx` is no longer mounted on any route.
2. **Foreign Key & Historical Integrity:** `71` foreign keys use `onDelete: Restrict`, preventing accidental deletion of orders, payments, recipes, ingredients, suppliers, or staff linked to transactions. Historical snapshots (`itemNameSnapshot`, `variantNameSnapshot`, `unitPrice`, `recipe_versions`) are preserved immutably.
3. **Duplicate Prevention:** Enforced via unique constraints (`clientRequestId` on orders, `clientPaymentId` on payments, `receiptNumber`, `orderNumber`, `poNumber`, `employeeCode`, `stockDeductedAt` idempotency guard).
4. **Live MySQL Execution Note:** Automated schema validation (`prisma validate`), Prisma Client generation, and `14/14` Jest test suites (`72/72` tests) pass. Live MySQL CRUD execution requires populating `backend/.env` with your local MySQL credentials and running `npx prisma migrate deploy && npm run seed:demo` (or `seed:prod` for production).
