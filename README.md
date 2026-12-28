# Mini Accounting System — نظام المحاسبة المصغر

An Arabic, RTL, single-store **Mini Accounting System** (`YER`, cash-only, unified `parties`) built with a **Modular Monolith + Clean Architecture** NestJS backend and a feature-based React + TypeScript frontend.

---

## Key Rules & Scope (Release 1)

- **Single store, single currency (`YER`)** — no multi-branch or multi-currency transactions.
- **Exact decimal arithmetic** (`decimal.js`, half-up rounding): **2 decimals** for money, **3 decimals** for quantities.
- **Discounts:** Single invoice-level discount (`FIXED` or `PERCENT`); line-level discounts and taxes are out of scope.
- **Cash-only & single cashbox:** Non-negative cashbox balance enforced server-side with row-level locks (`FOR UPDATE`).
- **Unified `parties` table:** Supports `CUSTOMER`, `SUPPLIER`, and `BOTH` with separate `receivableDelta` / `payableDelta` tracking.
- **Immutable posted records:** Drafts have no financial/stock effect; posted records are never deleted or edited in place — corrections use linked reversals with a mandatory reason and append-only audit log entries.
- **No negative stock & no overpayments:** Enforced inside atomic PostgreSQL transactions and SQL `CHECK` constraints.
- **Monotonic numbering:** `S-YYYY-000001` (sales), `P-YYYY-000001` (purchases), `PAY-YYYY-000001`, `ADJ-YYYY-000001`, `EXP-YYYY-000001`, `INC-YYYY-000001`.
- **Excluded from Release 1:** Sales/purchase returns (`FR-055`–`FR-058`), VAT/tax filings, bank accounts/payment gateways, double-entry GL/trial balance.

---

## Implemented Modules

| Module | Backend (`backend/src/modules/`) | Frontend Route(s) |
|---|---|---|
| Identity & Access (JWT + Argon2id, RBAC) | `identity` | `/login`, `/users`, `/roles` |
| Store Settings & Invoice Numbering | `settings` | `/settings` |
| Master Data (Categories, Units, Products) | `master-data` | `/products` |
| Unified Parties & Opening Balances (`AL-028`) | `master-data` | `/parties` |
| Inventory Ledger, Low Stock & Adjustments | `inventory` | `/inventory`, `/inventory/low-stock`, `/inventory/movements`, `/inventory/adjustments`, `/inventory/reconciliation` |
| Cashbox (Opening Balance, Adjustments, Statement) | `cashbox` | `/cashbox` |
| Expenses & Other Income (with Reversals) | `expenses`, `other-income` | `/cashbox` |
| Debts & Party Statements | `debts` | `/debts` |
| Sales Invoices & Customer Receipts (+ Print) | `sales` | `/sales`, `/sales/new`, `/sales/:id`, `/sales/:id/edit`, `/sales/:id/print` |
| Purchase Invoices & Supplier Payments (+ Print) | `purchases` | `/purchases`, `/purchases/new`, `/purchases/:id`, `/purchases/:id/edit`, `/purchases/:id/print` |
| Dashboard & Daily Trend Chart | `dashboard` | `/` |
| Reports (8 reports + Print views) | `reports` | `/reports`, `/reports/*` |
| Audit Trail (Append-only diff viewer) | `audit` | `/audit-logs` |
| Backups & Restore (`pg_dump` / `pg_restore`) | `backups` | `/backups` |
| Health Check | `health` | `GET /api/v1/health` |

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Query v5, React Router v7, Axios, Lucide Icons
- **Backend:** NestJS 12, TypeScript (ESM, Clean Architecture), `class-validator`, `decimal.js`, Argon2id, JWT (Access + Refresh rotation), Swagger/OpenAPI (`/api/docs`)
- **Database:** PostgreSQL 15–19, Prisma ORM v6 (4 applied migrations with SQL `CHECK` constraints & partial unique idempotency indexes)
- **Tooling:** Vitest (`backend`), Oxlint (`backend` & `frontend`)

---

## Project Structure

```text
Mini-Accounting-System-/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma        # Full relational schema
│   │   ├── migrations/          # 4 PostgreSQL migrations + CHECK/unique constraints
│   │   └── seed.ts              # 56 permissions, 6 roles, admin user, defaults
│   └── src/
│       ├── modules/             # Modular monolith feature modules (Clean Architecture)
│       └── shared/              # Money/Quantity VOs, DomainError, filters, interceptors, SequenceService
├── frontend/
│   └── src/
│       ├── app/                 # Providers, RTL AppLayout, permission-gated AppRouter
│       ├── components/ui/       # Reusable RTL UI kit (DataTable, Modal, ConfirmDialog, Toast, etc.)
│       ├── features/            # Feature-based pages, API services & types
│       ├── hooks/               # Permission hooks
│       └── utils/               # Money, quantity, date & error formatters
└── docs/                        # Requirements, ADRs, schema, API contracts, deployment guide
```

---

## Prerequisites

- **Node.js** 20+ (LTS recommended)
- **npm**
- **PostgreSQL** 15–19 (with `pg_dump` and `pg_restore` installed for backups/restore)
- Chrome or Edge (latest stable)

---

## Setup & Run (Development)

### 1. Create Database

```sql
CREATE DATABASE mini_accounting_db;
```

### 2. Configure Environment Variables

Copy the example files (never commit `.env`):

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

**`backend/.env`:**
- `PORT=3000`
- `CORS_ORIGIN=http://localhost:5173`
- `DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/mini_accounting_db"`
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` — generate strong random values with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- `JWT_ACCESS_EXPIRES_IN="15m"` / `JWT_REFRESH_EXPIRES_IN="7d"`
- `BACKUP_ROOT="./var/backups"`
- `PG_BIN_PATH` — path to PostgreSQL binaries on Windows (e.g. `"C:\Program Files\PostgreSQL\19\bin"`)
- `APP_VERSION="1.0.0"`

**`frontend/.env`:**
- `VITE_API_BASE_URL=http://localhost:3000/api/v1`

### 3. Run Backend

```bash
cd backend
npm install
npx prisma migrate deploy
npx prisma generate
npx tsx prisma/seed.ts
npm run start:dev
```

- **API Base URL:** `http://localhost:3000/api/v1`
- **Health Check:** `http://localhost:3000/api/v1/health`
- **Swagger Docs:** `http://localhost:3000/api/docs`

### 4. Run Frontend

```bash
cd frontend
npm install
npm run dev
```

- **Web App (RTL Arabic):** `http://localhost:5173`

> **Windows PowerShell note:** If `npm.ps1` is blocked by execution policy, use `npm.cmd` and `.\node_modules\.bin\prisma.cmd` / `.\node_modules\.bin\tsx.cmd`.

### Default Seeded Account & Roles

`seed.ts` creates **56 permissions**, **6 baseline roles** (`SYSTEM_ADMIN`, `OWNER`, `ACCOUNTANT`, `CASHIER`, `SALES_CLERK`, `INVENTORY_CLERK`), default `store_settings` (`YER`), 6 measurement units, the active cashbox (`الصندوق الرئيسي`), and default expense/income categories.

- **Username:** `admin`
- **Password:** `Admin@12345` *(change immediately after first login from `/users`)*

---

## Testing & Verification

```bash
# Backend build, unit tests & lint
cd backend
npm run build
npm test
npm run lint

# Frontend type-check, build & lint
cd frontend
npm run build
npm run lint
```

### API Response Envelope (ADR-004)
- **Success (single):** `{ "data": { ... }, "meta": { "requestId": "..." } }`
- **Success (paginated list):** `{ "data": [ ... ], "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0, "requestId": "..." } }`
- **Error:** `{ "error": { "code": "...", "message": "...", "details": {}, "requestId": "..." } }`

---

## Deployment

Per Release 1 scope (`docs/ACCOUNTING_LOGIC.md`), the recommended model is **local single-server / store LAN deployment** (works offline with fast local PostgreSQL backups):

1. Build `backend` (`npm run build && npm run start:prod`) and run under **PM2** or **NSSM** (Windows service) / **systemd** (Linux).
2. Build `frontend` (`npm run build`) and serve `frontend/dist/` via **Nginx** or **Caddy** (reverse-proxying `/api` to port `3000`).
3. Keep PostgreSQL (`5432`) bound to `127.0.0.1` only; restrict HTTP access to the private store LAN.
4. Schedule daily `pg_dump` backups to an external drive/folder.

See [`docs/DEPLOYMENT_GUIDE_AR.md`](./docs/DEPLOYMENT_GUIDE_AR.md) for full Arabic step-by-step instructions.

---

## Documentation Index

- [`docs/DEPLOYMENT_GUIDE_AR.md`](./docs/DEPLOYMENT_GUIDE_AR.md) — Arabic local/LAN deployment & backup guide
- [`docs/ACCOUNTING_LOGIC.md`](./docs/ACCOUNTING_LOGIC.md) — Business rules & `AL-001`–`AL-028` acceptance criteria
- [`docs/API_CONTRACTS.md`](./docs/API_CONTRACTS.md) — REST API contracts
- [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md) — Logical database schema
- [`docs/PRD-AR.md`](./docs/PRD-AR.md) — Product Requirements Document (Arabic)
- [`docs/ADR/`](./docs/ADR) — Architecture Decision Records (`001`–`004`)
