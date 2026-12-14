# RestroCore RMS — Senior Architect Product Readiness Report

**Review Date:** 2026-12-15  
**Reviewer Role:** Principal / Senior Software Architect  
**Scope:** Full-Stack Commercial Restaurant Management Platform (Backend API, MySQL/Prisma Schema, Socket.IO, React/Vite Frontend, Security, Operations, Deployment)  
**Overall Verdict:** **STAGING-READY FOR SINGLE-BRANCH PILOT** — Strong architectural foundation and clean domain modeling; requires live MySQL staging UAT and resolution of Critical/High items below before multi-branch commercial rollout.

---

## 1. Executive Scorecard (15 Evaluation Dimensions)

| # | Dimension | Rating | Honest Technical Assessment |
| :-: | :--- | :---: | :--- |
| 1 | **Architecture** | **8.5 / 10** | Clean modular monolith (`routes → controller → service → Prisma`) with clear frontend/backend separation. Good fit for SMB-to-midsize restaurants without premature microservice complexity. |
| 2 | **Database Quality** | **8.5 / 10** | Strong 52-table relational MySQL schema (`71` `onDelete: Restrict` FKs, `68` indexes, `37` unique constraints, `DECIMAL(14,2)` money, immutable snapshots). However, `branch_id` row-level scoping is not yet enforced in queries. |
| 3 | **UI / UX** | **8.5 / 10** | Cohesive commercial hospitality design system (`Plus Jakarta Sans` + `Inter`, `tabular-nums`, unified design tokens, accessible modals/focus rings, print-ready layouts). Visual UAT on real touchscreens/tablets is still needed. |
| 4 | **Security** | **8.0 / 10** | Strong fundamentals: bcrypt(12), rotating HttpOnly refresh tokens, dual FE+BE RBAC (`module.action`), Helmet, strict CORS, rate limiting, Zod validation, immutable audit logs. Missing automated SMTP for password resets and live penetration testing. |
| 5 | **Performance** | **7.5 / 10** | Fast core calculations (`< 20ms` for 1,000 orders), code-split Vite bundle (`77 kB` gzipped app chunk). Risk: `reports.service.js` loads date-range rows into Node memory before JS pagination/sorting—fine for 1 branch, will degrade on multi-year chain queries. |
| 6 | **Staff Permissions** | **9.0 / 10** | Excellent 11-role RBAC matrix with custom role support, salary redaction (`staff.salary`), financial report isolation (`reports.financial`), and audit immutability. |
| 7 | **Order Management** | **8.5 / 10** | Solid lifecycle (Dine-in/Takeaway/Delivery/Pickup, `clientRequestId` idempotency, split/merge/transfer, historical price snapshots, `OrderStatusHistory`). |
| 8 | **Kitchen Workflow (KDS)** | **8.5 / 10** | Real-time Socket.IO station routing across 6 stations, prep timers, delayed alerts, per-item touch toggles, and Waiter ready notifications. Single-instance Socket.IO works for 1 branch; needs Redis adapter for multi-instance HA. |
| 9 | **POS & Billing** | **8.5 / 10** | Integer-cent LKR arithmetic (`money.js`), split/partial payments, `clientPaymentId` duplicate guard, refund approval separation, cash session reconciliation, 80mm thermal & A4 layouts. Lacks direct ESC/POS printer/cash-drawer hardware bridge & live card/QR gateway webhooks. |
| 10 | **Inventory & Purchasing** | **8.5 / 10** | Unit-aware recipe costing, configurable stock consumption trigger, `stockDeductedAt` duplicate-deduction prevention, partial GRN & damaged-goods exclusion, real-time `LOW_INVENTORY` alerts. |
| 11 | **Financial Calculations** | **9.0 / 10** | Zero IEEE-754 floating-point drift; clear P&L separation between Gross Sales, Net Revenue, COGS (Food Cost + Wastage), Estimated Gross Profit, Approved Operating Expenses, and Estimated Operating Profit. |
| 12 | **Reports** | **8.0 / 10** | Complete 12-report catalog + live Analytics Dashboard + CSV/Excel/Print exports + RBAC isolation. Needs SQL-level aggregation for high-volume yearly reporting. |
| 13 | **Mobile Responsiveness** | **7.5 / 10** | Responsive drawer, `sm:`/`md:`/`lg:` grids, and scrollable tables are properly coded, but have not yet been verified via live browser/device viewport testing (Playwright or physical tablets). |
| 14 | **Error Handling** | **8.5 / 10** | Centralized Express error middleware (translating Prisma `P2002`/`P2025`/`P2003`), React `ErrorBoundary`, zero empty `catch` blocks, structured JSON logger with secret redaction. |
| 15 | **Maintainability** | **7.5 / 10** | Clean module conventions and 72 passing unit/API tests. Main maintainability risk is plain JavaScript without TypeScript—schema-to-service field mismatches are only caught at runtime or via tests rather than compile time. |

---

## 2. Missing Commercial Restaurant Features & Real-World Risks

1. **No Live MySQL Automated Integration Tests:** All `72` Jest tests validate pure business logic, RBAC matrices, and live Express HTTP auth/validation middleware, but do **not** run against an actual MySQL database. Subtle Prisma runtime issues can only be 100% eliminated by running an integration test suite against a real ephemeral MySQL test database.
2. **Multi-Branch Isolation Gap:** `branches` and `branch_id` exist in MySQL, but queries do not enforce tenant/branch scoping yet. Running two branches on one database today would commingle orders, tables, stock, and P&L.
3. **POS Hardware & Payment Gateway Integration:** Real commercial restaurants expect direct ESC/POS thermal receipt/KOT printing (auto-cut + cash drawer kick) and verified LankaQR / card terminal integrations rather than manual cashier confirmation + browser `window.print()`.
4. **Offline / Unstable Wi-Fi Resilience:** If internet drops during peak dinner service on a cloud-hosted deployment, waiters and cashiers cannot submit orders until connectivity returns.
5. **Transactional Email / SMS Provider:** Password reset tokens and reservation confirmations are stored in MySQL, but no SMTP/SendGrid/SMS gateway is wired to send them externally.
6. **Hospitality Ecosystem Features:** No QR self-ordering, customer loyalty/CRM points, delivery aggregator sync (UberEats / PickMe Food), or Sri Lankan statutory payroll (EPF 8%/12%, ETF 3%) automation.

---

## 3. Prioritized Recommendations

### CRITICAL (Must Complete Before Live Restaurant Go-Live)
1. **Execute Live MySQL Staging Verification & Seed Drill:** Configure `backend/.env` against a staging MySQL 8 instance, run `npx prisma migrate deploy` + `npm run seed:demo`, and execute all 6 end-to-end operational workflows live in a browser (Waiter → KDS → POS → Cash Session → Inventory Deduction → Financial Reports).
2. **Add Automated MySQL Integration Tests:** Introduce a dedicated test database (`rms_test`) in CI/CD to run real Prisma CRUD and transaction rollback tests against MySQL 8.
3. **Enforce `branch_id` Scoping Before Multi-Branch Use:** If deploying to more than one branch on a shared database, add a `branchContext` middleware and scope every query/mutation by `branchId`.
4. **Verify Backup & Restore Drill:** Run `deploy/scripts/backup-mysql.sh` (or `.ps1`) on staging and complete a full test restore into a blank MySQL database before opening to live customers.

### HIGH (Complete Before Commercial Multi-Customer Rollout)
1. **Wire Production Email/SMS Provider:** Connect Nodemailer (SMTP) or SES/SendGrid for Forgot Password emails and reservation confirmations.
2. **Move Uploads to Object Storage (S3/R2/GCS) + Multipart Streaming:** Replace base64 JSON payloads and local `backend/uploads/` storage with presigned/streamed object storage so backups and multi-node scaling are effortless.
3. **Push Report Aggregations to SQL:** Refactor `reports.service.js` to use Prisma `groupBy` / parameterized SQL aggregations + DB-level `LIMIT`/`OFFSET` for yearly reports on high-volume restaurants.
4. **Add `@socket.io/redis-adapter`:** Required if scaling the Node.js backend beyond `1` PM2 instance.
5. **Hardware Print Bridge (ESC/POS):** Add optional QZ Tray / local print-agent support for silent thermal KOT/receipt printing and cash-drawer kick pulses.

### MEDIUM (Next Product Iteration)
1. **Add Playwright E2E Browser Suite:** Automated visual and functional verification across Desktop (`1440px`), Tablet (`768px` KDS/POS), and Mobile (`375px` Waiter).
2. **Gradual TypeScript Migration:** Start with `backend/src/modules/` and `frontend/src/api/` so Prisma schema changes are type-checked at build time.
3. **External Error Monitoring:** Hook Sentry (or equivalent) into `backend/src/middleware/error.middleware.js` and `frontend/src/components/guards/ErrorBoundary.jsx`.
4. **Commercial Hospitality Add-ons:** Delivery aggregator sync, customer loyalty points, and EPF/ETF payroll export.

### LOW (Polish & Optimization)
1. **Route-Level `React.lazy` Code Splitting:** Further reduce initial load time on older Android kitchen tablets.
2. **Multi-Language Support (i18n):** English / Sinhala / Tamil labels for kitchen and floor staff.
3. **Housekeeping:** Remove unused `frontend/src/pages/common/ModulePreviewPage.jsx` once confirmed unneeded.

---

## 4. Final Sign-Off Recommendation

**RestroCore RMS** is cleanly engineered, secure at its core, financially accurate in LKR (`Asia/Colombo`), and feature-complete across all 20 requested operational modules. It is **ready to enter a Staging Pilot for a single restaurant branch** immediately after configuring `.env`, applying the 12 Prisma migrations, running `npm run seed:prod`, and executing the Critical staging & backup verification steps above.
