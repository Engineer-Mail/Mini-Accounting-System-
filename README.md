# Mini Accounting System — نظام المحاسبة المصغر

An Arabic, RTL, single-store **Mini Accounting System** (`YER`, cash-only, unified `parties`) built with a **Modular Monolith + Clean Architecture** NestJS backend and a feature-based React + TypeScript frontend.

## Implemented Modules (Release 1 Complete)

- **Identity & Access:** JWT Access/Refresh rotation (Argon2id), Users CRUD, Roles & Permissions matrix (56 permissions, 6 baseline roles, deny-by-default server-side guards).
- **Store Settings & Invoice Numbering:** Store profile (`YER`), default reorder level, walk-in sales toggle, monotonic sequences (`S-YYYY-000001`, `P-YYYY-000001`, etc.).
- **Master Data:** Categories, Units (`allowDecimals`), Products (live stock + optional `OPENING_STOCK`), Unified Parties (`CUSTOMER` / `SUPPLIER` / `BOTH`) with documented opening balances (`AL-028`).
- **Inventory:** Stock overview, low-stock alerts (`qty <= reorderLevel`), full movement ledger, reconciliation check, draft/post/reverse stock adjustments, moving weighted-average valuation.
- **Cashbox, Expenses & Other Income:** Single cashbox (opening balance + adjustments + running statement), expense/income categories, atomic create & reversal with non-negative balance guard.
- **Debts & Statements:** Customer receivables, supplier payables, unified party running-balance statements, payment transaction history.
- **Sales & Purchases:** Draft CRUD, server-side `decimal.js` half-up calculations, invoice-level discounts (`FIXED`/`PERCENT`), atomic posting with row-level locks (`FOR UPDATE`), partial/full cash collections & supplier payments, overpayment protection, safe reversals, Arabic print views.
- **Dashboard & Reports:** Reconciled KPIs, daily trend chart, 8 reports (sales, purchases, expenses/incomes, customer balances, supplier balances, cashbox, inventory, low stock) with print views.
- **Audit Logs:** Append-only audit trail API (`GET /api/v1/audit-logs`) and Arabic diff viewer (`/audit-logs`).
- **Backups & Restore:** Local PostgreSQL `pg_dump` / `pg_restore` backups with checksum, validation, safety rollback backup, and explicit confirmation modal.

## Technology Stack

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 + TanStack Query + React Router + Axios
- **Backend:** NestJS 12 + TypeScript (Clean Architecture) + `decimal.js` + Swagger (`/api/docs`)
- **Database:** PostgreSQL + Prisma 6 (4 applied migrations with SQL `CHECK` constraints and partial unique idempotency indexes)

## Quick Start

1. **Copy environment files** and configure your PostgreSQL credentials & JWT secrets:
   - `backend/.env.example` → `backend/.env`
   - `frontend/.env.example` → `frontend/.env`
2. **Backend setup & run:**
   ```bash
   cd backend
   npm install
   npx prisma migrate deploy
   npx prisma generate
   npx tsx prisma/seed.ts
   npm run start:dev
   ```
   - API: `http://localhost:3000/api/v1` · Swagger: `http://localhost:3000/api/docs`
   - Default seeded admin: `admin` / `Admin@12345` *(change immediately after first login)*
3. **Frontend setup & run:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   - UI: `http://localhost:5173`

> **PowerShell tip:** If `npm.ps1` is blocked by execution policy on Windows, use `npm.cmd` and `.\node_modules\.bin\prisma.cmd`.

## Key Documentation

- [`docs/DEPLOYMENT_GUIDE_AR.md`](./docs/DEPLOYMENT_GUIDE_AR.md) — Arabic local/LAN deployment & backup guide
- [`docs/ACCOUNTING_LOGIC.md`](./docs/ACCOUNTING_LOGIC.md) — Final Release 1 business rules & `AL-001`–`AL-028` acceptance tests
- [`docs/API_CONTRACTS.md`](./docs/API_CONTRACTS.md) — REST API contracts
- [`docs/ADR/`](./docs/ADR) — Architecture Decision Records (`001`–`004`)
