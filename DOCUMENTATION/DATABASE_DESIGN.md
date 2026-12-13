# RestroCore RMS — Database Design & ER Documentation

## 1. Architecture Overview

The RestroCore RMS database is a **46-table normalized relational MySQL 8 schema** managed via **Prisma ORM** (`backend/prisma/schema.prisma`).

### Core Design Guarantees
- **LKR-Compatible Financial Precision:** All monetary values (`base_price`, `cost_price`, `subtotal`, `tax_amount`, `total_amount`, `amount`, `salary`, `unit_cost`, `opening_float`) use `DECIMAL(14, 2)` to prevent floating-point drift and support large LKR totals.
- **Inventory & Recipe Precision:** Ingredient stock, recipe requirements, purchase quantities, and wastage use `DECIMAL(12, 3)` (supporting grams, kilograms, liters, milliliters, and units).
- **Timezone Consistency (`Asia/Colombo`):** All timestamps are persisted consistently in MySQL `DATETIME(3)` UTC, while the application displays local Sri Lankan restaurant time (`Asia/Colombo`) via `backend/src/utils/datetime.js` and `frontend/src/utils/formatters.js`.
- **Soft Deletion:** Business master tables (`branches`, `users`, `employees`, `departments`, `table_sections`, `restaurant_tables`, `menu_categories`, `menu_items`, `menu_variants`, `modifiers`, `customers`, `discounts`, `ingredients`, `suppliers`, `expense_categories`, `expenses`) include `deleted_at` so historical orders, recipes, and financial statements remain intact.
- **Referential Protection:** Transactional foreign keys enforce `ON DELETE RESTRICT` so records linked to orders, payments, stock movements, or purchase orders cannot be accidentally deleted.
- **Historical Snapshots:** `order_items` and `order_item_modifiers` persist `item_name_snapshot`, `variant_name_snapshot`, `modifier_name_snapshot`, and `unit_price` so future menu price edits never alter past receipts or revenue reports.
- **Multi-Branch Expansion Ready:** A dedicated `branches` table anchors branch-scoped entities (`employees`, `table_sections`, `restaurant_tables`, `reservations`, `orders`, `cash_sessions`, `stock`, `wastage`, `purchase_orders`, `goods_receipts`, `shifts`, `expenses`, `system_settings`) via `branch_id`.

---

## 2. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    BRANCHES ||--o{ EMPLOYEES : employs
    BRANCHES ||--o{ TABLE_SECTIONS : organizes
    BRANCHES ||--o{ RESTAURANT_TABLES : houses
    BRANCHES ||--o{ ORDERS : processes
    BRANCHES ||--o{ STOCK : holds
    BRANCHES ||--o{ PURCHASE_ORDERS : issues
    BRANCHES ||--o{ CASH_SESSIONS : runs
    BRANCHES ||--o| SYSTEM_SETTINGS : configures

    ROLES ||--o{ USERS : assigns
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : mapped_to
    USERS ||--o| EMPLOYEES : profile
    DEPARTMENTS ||--o{ EMPLOYEES : groups
    USERS ||--o{ REFRESH_TOKENS : sessions
    USERS ||--o{ AUDIT_LOGS : records
    USERS ||--o{ NOTIFICATIONS : receives

    TABLE_SECTIONS ||--o{ RESTAURANT_TABLES : contains
    RESTAURANT_TABLES ||--o{ RESERVATIONS : booked_for
    CUSTOMERS ||--o{ RESERVATIONS : makes
    CUSTOMERS ||--o{ ORDERS : places
    RESTAURANT_TABLES ||--o{ ORDERS : serves

    MENU_CATEGORIES ||--o{ MENU_ITEMS : groups
    MENU_ITEMS ||--o{ MENU_VARIANTS : sizes
    MENU_ITEMS ||--o{ MODIFIERS : addons
    MENU_ITEMS ||--o| RECIPES : defined_by
    RECIPES ||--o{ RECIPE_ITEMS : requires
    INGREDIENTS ||--o{ RECIPE_ITEMS : used_in

    ORDERS ||--o{ ORDER_ITEMS : contains
    MENU_ITEMS ||--o{ ORDER_ITEMS : ordered_as
    MENU_VARIANTS ||--o{ ORDER_ITEMS : selected_variant
    ORDER_ITEMS ||--o{ ORDER_ITEM_MODIFIERS : customized_with
    MODIFIERS ||--o{ ORDER_ITEM_MODIFIERS : applied_to
    ORDERS ||--o{ KITCHEN_TICKETS : dispatches
    KITCHEN_TICKETS ||--o{ KITCHEN_TICKET_ITEMS : lists
    ORDER_ITEMS ||--o{ KITCHEN_TICKET_ITEMS : tracked_on
    ORDERS ||--o{ ORDER_STATUS_HISTORY : audits

    DISCOUNTS ||--o{ ORDERS : applied_to
    ORDERS ||--o{ PAYMENTS : settled_by
    CASH_SESSIONS ||--o{ PAYMENTS : collects
    PAYMENTS ||--o{ REFUNDS : reversed_by

    INGREDIENTS ||--o{ STOCK : tracked_in
    INGREDIENTS ||--o{ STOCK_MOVEMENTS : ledger
    INGREDIENTS ||--o{ WASTAGE : logged_in
    SUPPLIERS ||--o{ PURCHASE_ORDERS : supplies
    PURCHASE_ORDERS ||--o{ PURCHASE_ORDER_ITEMS : requests
    INGREDIENTS ||--o{ PURCHASE_ORDER_ITEMS : procured
    PURCHASE_ORDERS ||--o{ GOODS_RECEIPTS : received_via

    SHIFTS ||--o{ EMPLOYEE_SHIFTS : schedules
    EMPLOYEES ||--o{ EMPLOYEE_SHIFTS : assigned_to
    EMPLOYEES ||--o{ ATTENDANCE : logs
    EMPLOYEE_SHIFTS ||--o{ ATTENDANCE : linked_to
    EMPLOYEES ||--o{ LEAVE_REQUESTS : submits

    EXPENSE_CATEGORIES ||--o{ EXPENSES : classifies
```

---

## 3. Relationship Breakdown by Module

### A. Authentication & Access Control
- `roles` **1 : N** `users` — Every staff user belongs to one role.
- `roles` **M : N** `permissions` via `role_permissions` — Granular `module.action` RBAC matrix.
- `users` **1 : 1** `employees` — Separates login credentials (`users`) from HR/payroll data (`employees`).
- `departments` **1 : N** `employees` — Groups employees into Management, Front of House, Kitchen, Cashier & Billing, and Inventory & Procurement.
- `users` **1 : N** `refresh_tokens` — Supports secure rotating sessions and instant revocation.

### B. Restaurant Floor, Menu & Reservations
- `table_sections` **1 : N** `restaurant_tables` — Organizes tables by zone (Main Dining Hall, Garden Terrace, VIP Lounge) with unique `(branch_id, table_number)`.
- `menu_categories` **1 : N** `menu_items` — Classifies dishes and beverages.
- `menu_items` **1 : N** `menu_variants` — Supports portion sizes (e.g., Regular vs. Large Kottu) with per-variant LKR pricing.
- `menu_items` **1 : N** `modifiers` — Supports add-ons (Extra Cheese, Kochchi Spicy, Bullseye Egg).
- `customers` **1 : N** `reservations` and `restaurant_tables` **1 : N** `reservations` — Tracks guest bookings and prevents double-booking.

### C. Orders & Kitchen Display System (KDS)
- `orders` **1 : N** `order_items` — Stores immutable line-item snapshots (`item_name_snapshot`, `variant_name_snapshot`, `unit_price`, `line_total`).
- `order_items` **1 : N** `order_item_modifiers` — Records exact modifier add-ons and price deltas per ordered item.
- `orders` **1 : N** `kitchen_tickets` **1 : N** `kitchen_ticket_items` — Routes items to specific kitchen stations (`MAIN_KITCHEN`, `GRILL`, `BEVERAGE_BAR`, `DESSERT`) and tracks prep/bump timing.
- `orders` **1 : N** `order_status_history` — Full audit timeline of every order state transition.

### D. Payments, Billing & Cash Drawer
- `discounts` **1 : N** `orders` — Applies percentage or fixed LKR discounts with min-order and cap rules.
- `tax_settings` — Configures VAT (18%) and Service Charge (10%) rules.
- `cash_sessions` **1 : N** `payments` — Tracks opening float, expected cash, actual cash counted at shift close, and variance.
- `orders` **1 : N** `payments` — Supports split payments across Cash, Card, Bank Transfer, Mobile Wallet, and LankaQR.
- `payments` **1 : N** `refunds` — Tracks partial or full refunds with reason and approver without deleting original payment records.

### E. Inventory, Recipes & Purchasing
- `menu_items` **1 : 1** `recipes` **1 : N** `recipe_items` **N : 1** `ingredients` — Maps every menu dish to exact ingredient quantities for automatic transactional stock deduction and food-cost calculation.
- `branches` + `ingredients` **1 : 1** `stock` — Branch-level live stock balances (`@@unique([branchId, ingredientId])`).
- `ingredients` **1 : N** `stock_movements` — Immutable stock ledger (`PURCHASE_RECEIPT`, `ORDER_DEDUCTION`, `WASTAGE`, `ADJUSTMENT_IN/OUT`).
- `ingredients` **1 : N** `wastage` — Tracks spoilage/wastage quantities and estimated LKR cost loss.
- `suppliers` **1 : N** `purchase_orders` **1 : N** `purchase_order_items` — Procurement workflow with approval tracking.
- `purchase_orders` **1 : N** `goods_receipts` — Records physical deliveries and supplier invoice numbers against POs.

### F. Staff Operations, Finance & System
- `shifts` **1 : N** `employee_shifts` **N : 1** `employees` — Daily shift roster per employee.
- `employees` **1 : N** `attendance` — Daily clock-in/out records optionally tied to an assigned `employee_shift`.
- `employees` **1 : N** `leave_requests` — Leave applications with manager approval tracking.
- `expense_categories` **1 : N** `expenses` — Operational expense tracking by branch and category.
- `notifications` & `audit_logs` & `system_settings` — Persistent role/user notifications, immutable JSON before/after audit trails, and branch-level restaurant configuration.

---

## 4. Production vs. Demo Seed Separation

| Command | Script | Purpose |
|---|---|---|
| `npm run seed` / `npm run seed:prod` | `prisma/seed.production.js` | Seeds **only production essentials**: default Colombo branch, 5 departments, 47 RBAC permissions, 7 system roles, LKR/`Asia/Colombo` system settings, VAT/Service Charge tax settings, default shifts, and the initial Owner account. |
| `npm run seed:demo` | `prisma/seed.production.js` + `prisma/seed.demo.js` | Adds **realistic demo data** clearly separated from production: 6 demo employees, 3 table sections, 8 tables, 5 menu categories, 6 LKR menu items with variants & modifiers, 9 ingredients with branch stock, 4 recipes, demo customers, suppliers, discount code (`WELCOME10`), and expense categories. |
