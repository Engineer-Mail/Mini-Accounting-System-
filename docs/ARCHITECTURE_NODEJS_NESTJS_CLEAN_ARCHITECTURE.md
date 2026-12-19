# Mini Accounting System
## Node.js + NestJS + Clean Architecture — Technical Architecture & Implementation Blueprint

**Document type:** Architecture / Engineering Design  
**Version:** 1.0  
**Status:** Proposed implementation baseline  
**Product:** Arabic, RTL, single-store Mini Accounting System  
**Backend:** Node.js + NestJS + TypeScript  
**Architecture:** Modular Monolith + Clean Architecture + Domain-Driven Module Boundaries  
**Database proposal:** PostgreSQL  
**ORM proposal:** Prisma  
**API style:** REST, JSON, versioned under `/api/v1`

---

## 1. Purpose and scope

This document translates the Mini Accounting System requirements and the four-person task split into an implementable Node.js/NestJS backend architecture. It defines:

- The application architecture and dependency rules.
- A feature-oriented repository and file structure.
- Module ownership by teammate.
- Database entities, relationships, constraints, and indexes.
- REST API resources, endpoints, request/response conventions.
- Cross-module workflows for sales, purchases, cashbox, debts, and inventory.
- Authentication, authorization, validation, testing, migrations, and delivery practices.

The source product scope is a **single store**, Arabic interface, and one configured currency. Sales, purchases, cashbox movements, expenses, other income, debts, inventory, reports, settings, and backup/restore are included in Release 1. Returns (`FR-055–FR-058`) remain optional and must not be treated as committed until the owner approves them.

This is a technical proposal. It does not silently decide business questions left open by the requirements. Those are listed in [Section 17](#17-open-decisions-that-must-be-approved).

## 2. Source requirements translated into technical constraints

The implementation must preserve these behaviors:

1. Draft/unconfirmed sales and purchases do not affect stock, cashbox, or party balances.
2. Confirmed sales decrease stock; confirmed purchases increase stock.
3. The cashbox changes by the amount actually received or paid, not by the invoice total.
4. Invoice remaining amount is calculated from the invoice total minus allocations/payments.
5. Customer and supplier balances must be traceable to invoices and financial movements.
6. Financial movements must have an amount greater than zero.
7. Cashbox outgoing movements must not exceed available cash by default.
8. Customer/supplier overpayment is rejected unless an approved credit-balance policy exists.
9. Negative stock is prevented by default.
10. Every stock adjustment requires a reason and stores before/after quantity, actor, and time.
11. Confirmed financial and stock records must not be permanently deleted. Cancellation/reversal preserves the original record.
12. Reports must reconcile with detailed source records.
13. Restore must validate the backup and warn that current data will be replaced.
14. Store scope is one store and one currency. Multi-branch and multi-currency workflows are out of scope.
15. Returns are optional pending owner approval.

The source also identifies unresolved decisions such as deployment mode, target devices/browsers, currency, discount policy, rounding precision, invoice numbering, roles/permissions, credit balance policy, and negative-stock policy.

## 3. Recommended technical decisions

| Area | Proposed baseline | Reason / note |
|---|---|---|
| Runtime | Node.js LTS + TypeScript | Stable server-side TypeScript platform |
| Framework | NestJS | Modules, DI, guards, pipes, testing, OpenAPI support |
| Architecture | Modular monolith + Clean Architecture | Clear boundaries without premature microservices |
| Database | PostgreSQL | Transactions, constraints, indexing, reliable relational data |
| ORM | Prisma | Typed schema/client and migration workflow |
| API | REST `/api/v1` | Straightforward integration with web UI |
| Authentication | Username/password + server-side session or JWT | Choose one after deployment model is approved |
| Password hashing | Argon2id | Store only password hashes |
| Validation | DTO validation at API boundary + domain invariants | Reject invalid input at multiple layers |
| API documentation | OpenAPI / Swagger | Shared contract for frontend and backend |
| Tests | Jest + Supertest + database integration tests | Unit, use-case, API, and workflow coverage |
| Logging | Structured logs with request/correlation ID | Troubleshooting and auditability |
| Money | PostgreSQL `NUMERIC`, represented as decimal strings in API | Avoid binary floating-point money calculations |
| IDs | UUID | Safe identifiers across modules |
| Time | `TIMESTAMPTZ`, ISO-8601 API values | Consistent timestamps |
| UI | Separate frontend application | Backend exposes APIs; UI follows Arabic RTL design |

### 3.1 Modular monolith, not microservices

Start with one deployable NestJS application and one PostgreSQL database. Each business module owns its application use cases, domain rules, persistence adapters, and HTTP controllers. Cross-module workflows are coordinated through application services and explicit ports.

Do not split sales, inventory, cashbox, or debts into separate services in Release 1. A sale confirmation needs one atomic database transaction across those records. A modular monolith makes that consistency simpler.

### 3.2 ORM boundary

Prisma is an infrastructure detail. Do not import Prisma types or `PrismaClient` into domain entities or use cases. Repositories expose domain-oriented interfaces; Prisma repository implementations live in infrastructure.

---

## 4. High-level architecture

```mermaid
flowchart TB
    UI[Arabic RTL Web Client] --> HTTP[NestJS HTTP / REST]
    HTTP --> AUTH[Authentication & Authorization]
    HTTP --> APP[Application Use Cases]
    APP --> DOMAIN[Domain Model & Business Rules]
    APP --> PORTS[Repository / Unit of Work Ports]
    PORTS --> INFRA[Prisma Repository Adapters]
    INFRA --> DB[(PostgreSQL)]
    APP --> AUDIT[Audit / Activity Port]
    APP --> FILES[Backup File Storage Port]
    INFRA --> DB
    FILES --> STORAGE[Local or Approved Backup Storage]
```

### 4.1 Dependency rule

Dependencies point inward:

- **Domain** depends on no framework, database, or HTTP package.
- **Application** depends on Domain and interfaces/ports.
- **Infrastructure** implements application ports using Prisma, filesystem, logging, and other technical libraries.
- **Presentation** (NestJS controllers, guards, DTOs) calls application use cases.
- NestJS modules wire the layers together through dependency injection.

Never let a controller directly update Prisma tables or implement accounting rules.

### 4.2 Layer responsibilities

| Layer | Contains | Must not contain |
|---|---|---|
| Domain | Entities, value objects, domain services, invariants, domain errors | NestJS decorators, Prisma, HTTP DTOs |
| Application | Use cases, command/query handlers, ports, transaction orchestration | SQL/Prisma query syntax, HTTP request objects |
| Infrastructure | Prisma repositories, transaction adapter, file storage, password hasher, logging | Business decisions that belong to Domain |
| Presentation | Controllers, request DTOs, response presenters, guards, pipes | Multi-step business workflows or direct DB access |

---

## 5. Team ownership and module mapping

The original team split is UI/UX-oriented. For implementation, each teammate owns the backend/frontend vertical slice for their assigned business area, while shared contracts and integration are coordinated centrally.

### Teammate 1 — Foundation, Login & Master Data

**Requirements:** `FR-001–FR-016`

**Owns modules:**
- `auth`
- `users`
- `roles-permissions`
- `products`
- `categories`
- `customers`
- `suppliers`

**Backend deliverables:**
- Login/logout/current-user endpoints.
- Password hashing and session/token handling.
- User activation/deactivation.
- Role/permission checks.
- Product and category CRUD/search.
- Customer/supplier CRUD/search.
- Read-only party balance and statement entry points, coordinated with Teammate 3.

**Database tables:**
- `users`
- `roles`
- `permissions`
- `user_roles`
- `role_permissions`
- `products`
- `categories`
- `customers`
- `suppliers`

**Integration contracts:**
- Teammate 2 consumes product/customer/supplier lookup interfaces.
- Teammate 3 consumes customer/supplier identity and profile interfaces.
- Teammate 4 consumes product/category data for stock and reports.

**Ownership rule:** Teammate 1 owns master-data schemas and APIs. Other teammates reference their IDs; they must not create duplicate customer, supplier, or product tables.

### Teammate 2 — Sales & Purchases

**Requirements:** `FR-017–FR-032`

**Owns modules:**
- `sales`
- `purchases`

**Backend deliverables:**
- Sales invoice create, edit draft, list, details, confirm, print view data, cancel/reverse.
- Purchase invoice create, edit draft, list, details, confirm.
- Invoice line calculations and payment-state derivation.
- Confirm workflow coordination with Inventory, Cashbox, and Party Balances.

**Database tables:**
- `sales_invoices`
- `sales_invoice_items`
- `purchase_invoices`
- `purchase_invoice_items`
- `invoice_number_sequences` (or equivalent numbering configuration)

**Integration contracts:**
- Read product/customer/supplier records through repository ports or application query interfaces.
- On sale confirmation: create stock OUT movements, cash IN movement for actual received amount, and customer receivable/payment allocation as applicable.
- On purchase confirmation: create stock IN movements, cash OUT movement for actual amount paid, and supplier payable/payment allocation as applicable.

**Ownership rule:** Teammate 2 owns invoice records and invoice lifecycle. It does not own the stock ledger or cashbox ledger tables.

### Teammate 3 — Cashbox, Financial Transactions & Debts

**Requirements:** `FR-033–FR-048`, plus `FR-015–FR-016` statement behavior

**Owns modules:**
- `cashbox`
- `financial-transactions`
- `expenses`
- `other-income`
- `debts`
- `party-statements`

**Backend deliverables:**
- Cashbox balance and statement.
- Receipts and payments.
- Customer collections and supplier payments.
- Expense and other-income records.
- Customer/supplier receivable/payable allocations.
- Debt summaries and party statements.
- Overpayment and insufficient-cash validation.

**Database tables:**
- `cashboxes`
- `cashbox_transactions`
- `expenses`
- `expense_categories`
- `other_income`
- `customer_receipts`
- `supplier_payments`
- `party_account_entries` (if using a unified party ledger)
- `payment_allocations`

**Integration contracts:**
- Teammate 2 calls application ports to record the actual invoice payment/receipt during confirmation.
- Teammate 4 reads cashbox and debt query services for reports/dashboard.
- Party master records remain owned by Teammate 1.

**Ownership rule:** This teammate owns the financial movement ledger and allocation logic. Invoice modules must not directly insert cashbox transactions.

### Teammate 4 — Inventory, Dashboard, Reports, Settings & Backup

**Requirements:** `FR-049–FR-054`, `FR-059–FR-073`, and relevant `NFR`

**Owns modules:**
- `inventory`
- `dashboard`
- `reports`
- `settings`
- `backups`

**Backend deliverables:**
- Current stock and stock movement history.
- Stock adjustment with reason and audit data.
- Reorder-level report.
- Dashboard/report query endpoints.
- Store settings and invoice numbering settings (coordinate invoice sequence ownership with Teammate 2).
- Backup creation, validation, restore, and operation status.

**Database tables:**
- `stock_movements`
- `stock_adjustments` (or adjustment metadata on stock movements)
- `store_settings`
- `backup_operations`
- `audit_logs` (shared technical ownership; integration owner defines schema)

**Integration contracts:**
- Teammate 2 requests stock movement creation/checks during invoice confirmation.
- Teammate 1 supplies products/categories.
- Teammate 3 supplies cashbox/debt/expense query interfaces.
- Reports aggregate confirmed records only and must reconcile to detailed screens.

**Ownership rule:** Reports are read models; they do not become a second source of truth. Inventory quantity is derived from the stock ledger or a transactionally maintained balance reconciled against it.

### Project lead / Integration owner

The project lead owns cross-cutting integration rather than duplicating a teammate's module:

- Approves shared architecture and database conventions.
- Maintains API contracts and common error format.
- Defines module dependency rules and shared interfaces.
- Reviews migrations and transaction boundaries.
- Coordinates end-to-end flows and integration tests.
- Resolves merge conflicts and ensures no duplicated ownership.
- Maintains `OPEN_DECISIONS.md` until the system owner approves decisions.

---

## 6. Proposed repository / file structure

Use a monorepo so frontend, backend, API contracts, and documentation can evolve together. The following is the recommended initial layout.

```text
mini-accounting-system/
├── apps/
│   ├── api/                              # NestJS backend
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/
│   │   │   └── seed.ts
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── config/
│   │   │   │   ├── configuration.ts
│   │   │   │   ├── env.validation.ts
│   │   │   │   └── config.module.ts
│   │   │   ├── shared/
│   │   │   │   ├── domain/
│   │   │   │   │   ├── value-objects/
│   │   │   │   │   └── errors/
│   │   │   │   ├── application/
│   │   │   │   │   ├── ports/
│   │   │   │   │   ├── pagination/
│   │   │   │   │   └── clock/
│   │   │   │   ├── infrastructure/
│   │   │   │   │   ├── database/
│   │   │   │   │   │   ├── prisma.service.ts
│   │   │   │   │   │   └── prisma-unit-of-work.ts
│   │   │   │   │   ├── logging/
│   │   │   │   │   └── file-storage/
│   │   │   │   └── presentation/
│   │   │   │       ├── filters/
│   │   │   │       ├── interceptors/
│   │   │   │       ├── decorators/
│   │   │   │       └── http/
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   │   ├── domain/
│   │   │   │   │   ├── application/
│   │   │   │   │   │   ├── commands/
│   │   │   │   │   │   ├── queries/
│   │   │   │   │   │   └── ports/
│   │   │   │   │   ├── infrastructure/
│   │   │   │   │   ├── presentation/
│   │   │   │   │   │   ├── auth.controller.ts
│   │   │   │   │   │   └── dto/
│   │   │   │   │   └── auth.module.ts
│   │   │   │   ├── users/
│   │   │   │   ├── roles-permissions/
│   │   │   │   ├── products/
│   │   │   │   ├── categories/
│   │   │   │   ├── customers/
│   │   │   │   ├── suppliers/
│   │   │   │   ├── sales/
│   │   │   │   ├── purchases/
│   │   │   │   ├── inventory/
│   │   │   │   ├── cashbox/
│   │   │   │   ├── financial-transactions/
│   │   │   │   ├── expenses/
│   │   │   │   ├── other-income/
│   │   │   │   ├── debts/
│   │   │   │   ├── dashboard/
│   │   │   │   ├── reports/
│   │   │   │   ├── settings/
│   │   │   │   ├── backups/
│   │   │   │   └── audit/
│   │   │   └── health/
│   │   ├── test/
│   │   │   ├── e2e/
│   │   │   └── fixtures/
│   │   ├── Dockerfile
│   │   ├── nest-cli.json
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── web/                              # Frontend application (framework choice separate)
│       ├── src/
│       │   ├── app/
│       │   ├── shared/
│       │   ├── features/
│       │   │   ├── auth/
│       │   │   ├── users/
│       │   │   ├── master-data/
│       │   │   ├── sales/
│       │   │   ├── purchases/
│       │   │   ├── cashbox/
│       │   │   ├── debts/
│       │   │   ├── inventory/
│       │   │   ├── reports/
│       │   │   ├── settings/
│       │   │   └── backups/
│       │   ├── i18n/
│       │   └── styles/
│       └── package.json
│
├── packages/
│   ├── api-contracts/                    # OpenAPI-generated/shared API types
│   ├── eslint-config/
│   └── tsconfig/
│
├── docs/
│   ├── PRD.md
│   ├── ACCOUNTING_LOGIC.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_CONTRACTS.md
│   ├── ERD.md
│   ├── OPEN_DECISIONS.md
│   ├── ARCHITECTURE.md                   # This document
│   ├── WORKFLOWS.md
│   └── ADR/
│       ├── 001-modular-monolith.md
│       ├── 002-postgresql-prisma.md
│       └── 003-money-representation.md
│
├── infra/
│   ├── docker/
│   │   └── docker-compose.yml
│   ├── scripts/
│   └── backup/
│
├── .env.example
├── .gitignore
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

### 6.1 Standard module structure

Each module should follow the same shape. Example: `sales`.

```text
sales/
├── domain/
│   ├── entities/
│   │   ├── sales-invoice.entity.ts
│   │   └── sales-invoice-item.entity.ts
│   ├── value-objects/
│   │   ├── invoice-number.vo.ts
│   │   └── invoice-status.vo.ts
│   ├── services/
│   │   └── sales-invoice-calculator.service.ts
│   ├── policies/
│   │   └── sales-confirmation.policy.ts
│   └── errors/
│       └── sales-domain.errors.ts
├── application/
│   ├── commands/
│   │   ├── create-sales-draft/
│   │   ├── update-sales-draft/
│   │   ├── confirm-sales-invoice/
│   │   └── reverse-sales-invoice/
│   ├── queries/
│   │   ├── get-sales-invoice/
│   │   └── list-sales-invoices/
│   └── ports/
│       ├── sales-invoice.repository.ts
│       ├── inventory-operations.port.ts
│       ├── cashbox-operations.port.ts
│       └── party-balance.port.ts
├── infrastructure/
│   ├── persistence/
│   │   ├── prisma-sales-invoice.repository.ts
│   │   └── sales.persistence.mapper.ts
│   └── integrations/
├── presentation/
│   ├── sales.controller.ts
│   ├── sales.presenter.ts
│   └── dto/
│       ├── create-sales-draft.dto.ts
│       ├── update-sales-draft.dto.ts
│       └── sales-list-query.dto.ts
└── sales.module.ts
```

The same pattern applies to purchases, inventory, cashbox, debts, products, customers, and reports. Keep use cases small and named after business actions.

---

## 7. Database design

### 7.1 Database conventions

- Primary key: UUID (`id`).
- Timestamps: `created_at`, `updated_at`; transaction records also store `created_by`.
- Soft deactivation for master data (`is_active`), not hard deletion of referenced records.
- Confirmed financial/inventory documents are immutable in their financial effect; use reversal records.
- Money: `NUMERIC(19,4)` is a technical placeholder, **not an approved business precision**. Confirm currency and rounding policy before production.
- API monetary values are decimal strings, e.g. `"1250.50"`, never JavaScript floating-point numbers.
- Quantities: `NUMERIC(19,4)` placeholder; precision depends on supported units and must be confirmed.
- All persisted business dates use timezone-aware timestamps where time matters.
- Every operation that affects multiple ledgers runs in one database transaction.
- Store is single-tenant for Release 1. Do not add branch/store scoping workflows.

### 7.2 Entity groups and tables

#### A. Identity and access

**`users`**
- `id` UUID PK
- `username` VARCHAR unique, not null
- `password_hash` TEXT, not null
- `display_name` VARCHAR not null
- `is_active` BOOLEAN default true
- `last_login_at` TIMESTAMPTZ nullable
- `created_at`, `updated_at`

**`roles`**
- `id`, `name` unique, `description`, `created_at`

**`permissions`**
- `id`, `code` unique, `description`

**`user_roles`**
- `user_id` FK users
- `role_id` FK roles
- composite PK (`user_id`, `role_id`)

**`role_permissions`**
- `role_id` FK roles
- `permission_id` FK permissions
- composite PK (`role_id`, `permission_id`)

Permissions are data-driven. Initial role names and exact permissions remain owner-approved configuration, not hardcoded assumptions.

#### B. Master data

**`categories`**
- `id` PK
- `name` not null
- `description` nullable
- `is_active`
- `created_at`, `updated_at`

**`products`**
- `id` PK
- `code` unique, not null
- `name` not null
- `category_id` FK categories nullable if uncategorized is allowed
- `unit_name` not null
- `selling_price` NUMERIC not null, non-negative
- `reference_cost` NUMERIC nullable, non-negative
- `reorder_level` NUMERIC not null, non-negative
- `is_active`
- `created_at`, `updated_at`

Do not store current stock as the authoritative value in the product row. Stock is derived from movements. A cached balance may be added later for performance if it is updated atomically and reconciled against the ledger.

**`customers`**
- `id` PK
- `name` not null
- `phone`, `email`, `address`, `notes` nullable
- `is_active`
- `created_at`, `updated_at`

**`suppliers`**
- `id` PK
- `name` not null
- `phone`, `email`, `address`, `notes` nullable
- `is_active`
- `created_at`, `updated_at`

#### C. Sales

**`sales_invoices`**
- `id` PK
- `invoice_number` unique, not null
- `customer_id` FK customers nullable for general/walk-in sale if permitted by product flow
- `invoice_date` TIMESTAMPTZ
- `status` enum: `DRAFT`, `CONFIRMED`, `CANCELLED`
- `subtotal` NUMERIC
- `discount_amount` NUMERIC default 0
- `total_amount` NUMERIC
- `paid_amount` NUMERIC (derived or maintained through allocations)
- `remaining_amount` NUMERIC (derived or maintained through allocations)
- `notes` nullable
- `confirmed_at`, `confirmed_by` nullable
- `cancelled_at`, `cancelled_by`, `cancellation_reason` nullable
- `created_by`, `created_at`, `updated_at`

**`sales_invoice_items`**
- `id` PK
- `sales_invoice_id` FK sales_invoices
- `product_id` FK products
- `description_snapshot`
- `quantity` NUMERIC > 0
- `unit_price` NUMERIC >= 0
- `line_discount` NUMERIC default 0
- `line_total` NUMERIC
- `created_at`

Snapshot product name/code and price on invoice lines so historical invoices do not change when master data changes.

#### D. Purchases

**`purchase_invoices`**
- `id` PK
- `invoice_number` unique
- `supplier_id` FK suppliers
- `invoice_date` TIMESTAMPTZ
- `status` enum: `DRAFT`, `CONFIRMED`, `CANCELLED`
- `subtotal`, `discount_amount`, `total_amount`
- `paid_amount`, `remaining_amount`
- `notes`
- `confirmed_at`, `confirmed_by`
- `cancelled_at`, `cancelled_by`, `cancellation_reason`
- `created_by`, `created_at`, `updated_at`

**`purchase_invoice_items`**
- `id` PK
- `purchase_invoice_id` FK purchase_invoices
- `product_id` FK products
- `description_snapshot`
- `quantity` NUMERIC > 0
- `unit_cost` NUMERIC >= 0
- `line_discount` NUMERIC default 0
- `line_total` NUMERIC
- `created_at`

#### E. Inventory

**`stock_movements`**
- `id` PK
- `product_id` FK products
- `movement_type` enum: `PURCHASE_IN`, `SALE_OUT`, `ADJUSTMENT_IN`, `ADJUSTMENT_OUT`, optional future return types
- `quantity` NUMERIC > 0
- `quantity_delta` NUMERIC signed
- `source_type` VARCHAR (e.g. `SALES_INVOICE`, `PURCHASE_INVOICE`, `STOCK_ADJUSTMENT`)
- `source_id` UUID
- `reason` nullable (required for adjustments)
- `quantity_before`, `quantity_after` NUMERIC
- `created_by` FK users
- `created_at` TIMESTAMPTZ

A source reference plus uniqueness/idempotency protection prevents applying the same invoice movement twice. For a document with multiple items, source reference must include line identity or use a dedicated `source_line_id`.

**`stock_adjustments`**
- `id` PK
- `product_id` FK products
- `movement_id` FK stock_movements unique
- `adjustment_type` enum `INCREASE` / `DECREASE`
- `quantity` NUMERIC > 0
- `reason` TEXT not null
- `created_by`, `created_at`

#### F. Cashbox and financial transactions

**`cashboxes`**
- `id` PK
- `name`
- `opening_balance` NUMERIC
- `is_active`
- `created_at`, `updated_at`

One active cashbox is expected for the single-store baseline. Do not implement multiple cashboxes unless separately approved.

**`cashbox_transactions`**
- `id` PK
- `cashbox_id` FK cashboxes
- `direction` enum `IN` / `OUT`
- `transaction_type` enum: `SALE_RECEIPT`, `CUSTOMER_COLLECTION`, `PURCHASE_PAYMENT`, `SUPPLIER_PAYMENT`, `EXPENSE`, `OTHER_INCOME`, `MANUAL_RECEIPT`, `MANUAL_PAYMENT`, `REVERSAL`
- `amount` NUMERIC > 0
- `transaction_date` TIMESTAMPTZ
- `description`
- `reference_type`, `reference_id` nullable
- `reversal_of_id` FK cashbox_transactions nullable
- `created_by` FK users
- `created_at`

Cashbox balance = opening balance + IN movements − OUT movements. Only confirmed transactions are included.

**`expenses`**
- `id` PK
- `expense_category_id` FK expense_categories
- `amount` NUMERIC > 0
- `expense_date` TIMESTAMPTZ
- `description`
- `payment_method` (initially only methods approved by owner)
- `cashbox_transaction_id` FK cashbox_transactions unique
- `created_by`, `created_at`

**`expense_categories`**
- `id`, `name` unique, `is_active`

**`other_income`**
- `id` PK
- `source` not null
- `amount` NUMERIC > 0
- `income_date` TIMESTAMPTZ
- `description`
- `cashbox_transaction_id` FK cashbox_transactions unique
- `created_by`, `created_at`

#### G. Debts and payment allocation

Use explicit payment allocation records so partial payments can be traced to one or more invoices.

**`payment_allocations`**
- `id` PK
- `cashbox_transaction_id` FK cashbox_transactions
- `invoice_type` enum `SALES` / `PURCHASE`
- `invoice_id` UUID
- `amount` NUMERIC > 0
- `created_by`, `created_at`

Because `invoice_id` is polymorphic, enforce invoice existence and ownership in the application transaction. An alternative is two nullable foreign keys (`sales_invoice_id`, `purchase_invoice_id`) with a check constraint requiring exactly one.

**`party_account_entries`** (recommended unified party ledger)
- `id` PK
- `party_type` enum `CUSTOMER` / `SUPPLIER`
- `party_id` UUID
- `entry_type` enum `SALE_DEBIT`, `CUSTOMER_RECEIPT_CREDIT`, `PURCHASE_CREDIT`, `SUPPLIER_PAYMENT_DEBIT`, `REVERSAL`, `OPENING_BALANCE` (opening balance only if owner approves)
- `debit_amount` NUMERIC default 0
- `credit_amount` NUMERIC default 0
- `source_type`, `source_id`
- `description`
- `created_by`, `created_at`

The application validates that customer entries reference customers and supplier entries reference suppliers. If strict database foreign keys are required, split this into `customer_account_entries` and `supplier_account_entries`.

**Balance direction convention must be documented consistently.** For example, customer amount owed to the store increases with debit and decreases with credit. Supplier amount owed by the store increases with credit and decreases with debit. Do not expose raw debit/credit semantics without clear UI labels.

#### H. Settings, audit, and backup

**`store_settings`**
- `id` PK (single row for Release 1)
- `store_name`
- `currency_code`
- `invoice_prefix`
- `next_sales_invoice_number`
- `next_purchase_invoice_number`
- `default_reorder_level`
- `settings_json` for approved general settings only
- `updated_by`, `updated_at`

**`audit_logs`**
- `id` PK
- `actor_user_id` FK users nullable for system events
- `action`
- `entity_type`
- `entity_id`
- `before_data` JSONB nullable
- `after_data` JSONB nullable
- `reason` nullable
- `request_id` nullable
- `created_at`

Record sensitive operations: login/security events as appropriate, user/role changes, invoice confirmation/cancellation, stock adjustments, cashbox transactions, settings changes, backup and restore.

**`backup_operations`**
- `id` PK
- `operation_type` enum `CREATE` / `RESTORE`
- `status` enum `PENDING` / `RUNNING` / `SUCCEEDED` / `FAILED`
- `file_path` or storage key
- `file_name`
- `file_size_bytes`
- `started_at`, `completed_at`
- `initiated_by` FK users
- `error_code`, `error_message` nullable

Do not store backup file contents in the relational database.

### 7.3 Relationship overview

```mermaid
erDiagram
    USERS ||--o{ SALES_INVOICES : creates
    USERS ||--o{ PURCHASE_INVOICES : creates
    CATEGORIES ||--o{ PRODUCTS : classifies
    CUSTOMERS ||--o{ SALES_INVOICES : customer
    SUPPLIERS ||--o{ PURCHASE_INVOICES : supplier
    SALES_INVOICES ||--|{ SALES_INVOICE_ITEMS : contains
    PURCHASE_INVOICES ||--|{ PURCHASE_INVOICE_ITEMS : contains
    PRODUCTS ||--o{ SALES_INVOICE_ITEMS : sold
    PRODUCTS ||--o{ PURCHASE_INVOICE_ITEMS : purchased
    PRODUCTS ||--o{ STOCK_MOVEMENTS : changes
    CASHBOXES ||--o{ CASHBOX_TRANSACTIONS : records
    CASHBOX_TRANSACTIONS ||--o{ PAYMENT_ALLOCATIONS : allocates
    EXPENSE_CATEGORIES ||--o{ EXPENSES : categorizes
    CASHBOX_TRANSACTIONS ||--o| EXPENSES : pays
    CASHBOX_TRANSACTIONS ||--o| OTHER_INCOME : receives
    USERS ||--o{ STOCK_MOVEMENTS : performs
    USERS ||--o{ AUDIT_LOGS : generates
```

### 7.4 Important indexes and constraints

At minimum:

- Unique `users.username`.
- Unique `products.code`.
- Unique invoice number per invoice type; if one shared sequence table is used, enforce uniqueness by `(document_type, invoice_number)`.
- Index invoice tables on `(invoice_date)`, `(status, invoice_date)`, `(customer_id, invoice_date)` and `(supplier_id, invoice_date)`.
- Index invoice lines on invoice ID and product ID.
- Index stock movements on `(product_id, created_at)` and `(source_type, source_id)`.
- Unique source-line movement identity to prevent duplicate stock posting.
- Index cashbox transactions on `(transaction_date)`, `(cashbox_id, transaction_date)`, and `(reference_type, reference_id)`.
- Index party account entries on `(party_type, party_id, created_at)`.
- Index audit logs on `(entity_type, entity_id, created_at)` and `(actor_user_id, created_at)`.
- Check constraints: amounts greater than zero where applicable; quantities greater than zero; discount and totals non-negative; status timestamps consistent where feasible.
- Restrict deletion of records referenced by confirmed transactions (`ON DELETE RESTRICT`).
- Use database transactions and row locking / conditional updates to prevent two concurrent operations from overspending cash or stock.

### 7.5 Stock and cash balance strategy

**Stock:** The stock ledger is the source of truth. Current quantity is `SUM(quantity_delta)` for the product, optionally plus an approved opening balance movement. If performance requires a `product_stock_balances` projection, update it in the same DB transaction as the movement and provide a reconciliation job.

**Cashbox:** The cashbox ledger is the source of truth. Current balance is opening balance plus incoming minus outgoing confirmed movements. A cached balance is optional only if transactionally maintained and reconcilable.

**Debts:** Use invoice totals and payment allocations / party ledger entries. Never manually edit an invoice remaining amount as an independent truth. It is computed as total minus allocated payments, with reversals handled explicitly.

---

## 8. REST API design

Base path: `/api/v1`

### 8.1 Conventions

- JSON request/response bodies.
- UUID path identifiers.
- ISO-8601 timestamps.
- Money and precise quantities represented as decimal strings.
- Pagination: `page`, `limit`, `sort`, `order`.
- Filters: `from`, `to`, `status`, `q`, and module-specific IDs.
- Use `POST` for commands that change business state, such as confirm, cancel, collect, pay, adjust, backup, and restore.
- Use `PATCH` for editing drafts and master data.
- Never expose Prisma models directly; map to API response DTOs.
- Do not return password hashes or internal storage paths to ordinary users.

### 8.2 Standard success envelope

```json
{
  "data": {
    "id": "uuid",
    "status": "CONFIRMED"
  },
  "meta": {
    "requestId": "request-uuid"
  }
}
```

For lists:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

### 8.3 Standard error envelope

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "The requested quantity is not available.",
    "details": {
      "productId": "uuid",
      "available": "3",
      "requested": "5"
    },
    "requestId": "request-uuid"
  }
}
```

Use stable machine-readable error codes. Suggested HTTP statuses:
- `400` malformed request / DTO validation.
- `401` unauthenticated.
- `403` authenticated but not permitted.
- `404` resource not found.
- `409` business conflict (duplicate number, insufficient stock, overpayment, already confirmed/cancelled).
- `422` valid JSON but invalid business input if the API chooses to distinguish it.
- `500` unexpected server failure.

### 8.4 Authentication and users — Teammate 1

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/login` | Authenticate user |
| POST | `/auth/logout` | End session / invalidate token |
| GET | `/auth/me` | Current user and permissions |
| GET | `/users` | List users |
| POST | `/users` | Create user |
| GET | `/users/:id` | User details |
| PATCH | `/users/:id` | Update profile/status |
| PUT | `/users/:id/roles` | Assign roles |
| GET | `/roles` | List roles |
| POST | `/roles` | Create role |
| PATCH | `/roles/:id` | Update role |
| GET | `/permissions` | List permission catalogue |

Permission codes should be action-oriented, e.g. `sales.invoice.create`, `sales.invoice.confirm`, `sales.invoice.cancel`, `cashbox.payment.create`, `inventory.adjustment.create`, `reports.view`, `settings.update`, `backup.restore`. The exact role-to-permission matrix requires owner approval.

### 8.5 Master data — Teammate 1

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/products` | Search/list products |
| POST | `/products` | Create product |
| GET | `/products/:id` | Product details |
| PATCH | `/products/:id` | Update product |
| PATCH | `/products/:id/activation` | Activate/deactivate product |
| GET | `/categories` | List categories |
| POST | `/categories` | Create category |
| PATCH | `/categories/:id` | Update category |
| PATCH | `/categories/:id/activation` | Activate/deactivate category |
| GET | `/customers` | Search/list customers |
| POST | `/customers` | Create customer |
| GET | `/customers/:id` | Customer profile |
| PATCH | `/customers/:id` | Update customer |
| GET | `/suppliers` | Search/list suppliers |
| POST | `/suppliers` | Create supplier |
| GET | `/suppliers/:id` | Supplier profile |
| PATCH | `/suppliers/:id` | Update supplier |

Do not hard-delete products, customers, suppliers, or categories already referenced by transactions. Deactivate instead.

### 8.6 Sales — Teammate 2

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/sales-invoices` | List/filter sales invoices |
| POST | `/sales-invoices` | Create draft invoice |
| GET | `/sales-invoices/:id` | Invoice details |
| PATCH | `/sales-invoices/:id` | Update draft |
| POST | `/sales-invoices/:id/confirm` | Confirm invoice and post related ledgers |
| POST | `/sales-invoices/:id/cancel` | Cancel/reverse with reason and permission |
| GET | `/sales-invoices/:id/print` | Printable invoice data/view |

**Create sales draft example**

```json
{
  "invoiceDate": "2026-12-03T10:30:00+03:00",
  "customerId": "customer-uuid",
  "items": [
    {
      "productId": "product-uuid",
      "quantity": "2",
      "unitPrice": "150.00",
      "lineDiscount": "0.00"
    }
  ],
  "discountAmount": "10.00",
  "notes": ""
}
```

**Confirm sales invoice example**

```json
{
  "receivedAmount": "200.00",
  "paymentMethod": "CASH"
}
```

The server recalculates all totals and validates the submitted values. The client must not be trusted to supply authoritative totals. `receivedAmount` is the actual money received; the remaining amount is calculated by the server.

### 8.7 Purchases — Teammate 2

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/purchase-invoices` | List/filter purchase invoices |
| POST | `/purchase-invoices` | Create draft |
| GET | `/purchase-invoices/:id` | Purchase details |
| PATCH | `/purchase-invoices/:id` | Update draft |
| POST | `/purchase-invoices/:id/confirm` | Confirm and post related ledgers |
| GET | `/purchase-invoices/:id/print` | Optional print view if required |

**Confirm purchase invoice example**

```json
{
  "paidAmount": "500.00",
  "paymentMethod": "CASH"
}
```

Confirmation must check the cashbox balance before recording an outgoing cash movement, according to the default policy.

### 8.8 Inventory — Teammate 4

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/inventory` | Current stock by product |
| GET | `/inventory/products/:productId` | Product stock details |
| GET | `/inventory/products/:productId/movements` | Movement history |
| POST | `/inventory/adjustments` | Increase/decrease stock with reason |
| GET | `/inventory/low-stock` | Reorder-level products |
| GET | `/inventory/reconciliation` | Authorized stock reconciliation report |

Adjustment request:

```json
{
  "productId": "product-uuid",
  "direction": "DECREASE",
  "quantity": "2",
  "reason": "Physical count correction"
}
```

Server calculates `quantity_before` and `quantity_after`; the client must not submit trusted before/after values.

### 8.9 Cashbox and financial operations — Teammate 3

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/cashbox` | Current cashbox summary |
| GET | `/cashbox/statement` | Statement by date range |
| GET | `/cashbox/transactions` | List cash movements |
| POST | `/cashbox/receipts` | Manual receipt if permitted |
| POST | `/cashbox/payments` | Manual payment if permitted |
| POST | `/customers/:id/collections` | Collect customer debt |
| POST | `/suppliers/:id/payments` | Pay supplier debt |
| GET | `/expenses` | List expenses |
| POST | `/expenses` | Create expense |
| GET | `/expenses/:id` | Expense details |
| PATCH | `/expenses/:id` | Edit only if allowed by lifecycle rules |
| GET | `/other-income` | List other income |
| POST | `/other-income` | Create other income |
| GET | `/other-income/:id` | Other income details |

Collection request:

```json
{
  "amount": "100.00",
  "transactionDate": "2026-12-03T11:00:00+03:00",
  "invoiceId": "sales-invoice-uuid",
  "description": "Partial payment"
}
```

Supplier payment request uses the same shape with a purchase invoice ID.

### 8.10 Debts and statements — Teammate 3

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/debts/summary` | Total customer receivables and supplier payables |
| GET | `/debts/customers` | Customer debt list |
| GET | `/debts/suppliers` | Supplier debt list |
| GET | `/customers/:id/statement` | Customer statement and running balance |
| GET | `/suppliers/:id/statement` | Supplier statement and running balance |
| GET | `/sales-invoices/:id/payment-summary` | Invoice paid/remaining breakdown |
| GET | `/purchase-invoices/:id/payment-summary` | Purchase paid/remaining breakdown |

### 8.11 Dashboard, reports, settings, backup — Teammate 4

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/dashboard/summary` | Summary cards for a date range |
| GET | `/reports/sales` | Sales report |
| GET | `/reports/purchases` | Purchase report |
| GET | `/reports/expenses-income` | Expenses and other income |
| GET | `/reports/customer-balances` | Customer balances |
| GET | `/reports/supplier-balances` | Supplier balances |
| GET | `/reports/cashbox` | Cashbox movement report |
| GET | `/reports/inventory` | Inventory status/movements |
| GET | `/settings/store` | Read store settings |
| PATCH | `/settings/store` | Update store settings |
| GET | `/settings/invoice-numbering` | Read numbering settings |
| PATCH | `/settings/invoice-numbering` | Update numbering settings |
| POST | `/backups` | Start backup creation |
| GET | `/backups` | List backup operations |
| GET | `/backups/:id` | Backup operation status |
| POST | `/backups/validate` | Validate a selected backup file |
| POST | `/backups/:id/restore` | Confirm and execute restore |

Backup and restore must be permission-protected. Restore requires explicit confirmation and an auditable record. The API must not report success until the underlying operation and post-restore verification succeed.

---

## 9. Critical business workflows and transaction boundaries

These flows are the most important integration points. The use case is the transaction coordinator. It calls module ports and commits all ledger effects together.

### 9.1 Confirm a sales invoice

```mermaid
sequenceDiagram
    actor User
    participant API
    participant Sales as Sales Use Case
    participant Inventory
    participant Cashbox
    participant Debts
    participant DB as PostgreSQL

    User->>API: POST /sales-invoices/:id/confirm
    API->>Sales: ConfirmSalesInvoice
    Sales->>DB: Begin transaction + lock invoice
    Sales->>Inventory: Validate available stock
    Inventory->>DB: Insert SALE_OUT movements
    Sales->>Cashbox: Record actual received amount
    Cashbox->>DB: Insert cash IN transaction
    Sales->>Debts: Record customer receivable/payment allocation
    Debts->>DB: Insert party ledger/allocation
    Sales->>DB: Mark invoice CONFIRMED + audit log
    DB-->>Sales: Commit
    Sales-->>API: Confirmed invoice summary
    API-->>User: 200 OK
```

Within one database transaction:

1. Lock the invoice row and ensure it is `DRAFT`.
2. Recalculate line totals, discount, and invoice total using server-side rules.
3. Ensure at least one valid invoice line.
4. Check products are active and stock is sufficient (unless owner changes the policy).
5. Insert one stock-out movement per invoice line.
6. Record only the actual received amount as a cashbox IN movement.
7. Create payment allocation for the amount received.
8. Create the customer's receivable entry for the remaining amount if any.
9. Mark invoice confirmed and store actor/time.
10. Add audit record.
11. Commit.

If any step fails, roll back all effects. Do not allow a confirmed invoice with no corresponding stock/cash/debt effects.

### 9.2 Confirm a purchase invoice

Within one transaction:

1. Lock invoice; ensure it is a draft.
2. Recalculate totals.
3. Validate supplier, lines, quantities, and costs.
4. Ensure actual paid amount is not greater than the amount due.
5. Ensure cashbox has enough funds for the outgoing amount by default.
6. Insert stock-in movements for invoice lines.
7. Insert cashbox OUT movement for actual paid amount only.
8. Create supplier payable for the remaining amount and payment allocation for the paid amount.
9. Mark invoice confirmed and audit.
10. Commit.

### 9.3 Collect customer debt

Within one transaction:

1. Lock the relevant outstanding balance/invoice allocation scope.
2. Validate amount > 0.
3. Ensure amount does not exceed the amount due unless an approved credit-balance policy allows it.
4. Insert cashbox IN movement.
5. Insert allocation to the selected invoice/debt.
6. Insert customer account credit entry.
7. Audit and commit.

### 9.4 Pay supplier debt

Within one transaction:

1. Lock relevant supplier payable.
2. Validate amount > 0 and not greater than amount due by default.
3. Ensure cashbox balance is sufficient.
4. Insert cashbox OUT movement.
5. Insert allocation to purchase invoice/debt.
6. Insert supplier account debit entry.
7. Audit and commit.

### 9.5 Stock adjustment

Within one transaction:

1. Lock product stock balance (or serialize movement calculation).
2. Read current stock.
3. Validate quantity > 0 and reason not blank.
4. Calculate after quantity.
5. Reject negative result by default.
6. Insert stock movement and adjustment record.
7. Audit actor, reason, before/after, and timestamp.
8. Commit.

### 9.6 Cancel/reverse a sale

Never delete the original invoice. The reversal use case must:

- Require the relevant permission and a non-empty reason.
- Reject repeat cancellation.
- Create compensating stock movements for quantities previously issued.
- Reverse or compensate the cashbox movement according to the actual amount received and the approved refund/settlement behavior.
- Reverse party balance effects and payment allocations consistently.
- Mark the invoice cancelled and preserve the original.
- Write an audit record and reversal references.

**Important:** The exact handling of a refund when cash was already received is not fully specified in the source. Confirm the refund method and cashbox behavior before implementing the final reversal rules. Do not silently assume that a cancellation always means cash is refunded.

---

## 10. Cross-module contracts

Modules should communicate through application ports, not by importing another module's Prisma repository.

Example interfaces (illustrative):

```ts
export interface InventoryOperationsPort {
  getAvailableQuantity(productId: string): Promise<string>;
  postSaleMovements(input: {
    invoiceId: string;
    lines: Array<{ productId: string; quantity: string }>;
    actorUserId: string;
  }): Promise<void>;
}

export interface CashboxOperationsPort {
  recordReceipt(input: {
    amount: string;
    referenceType: string;
    referenceId: string;
    actorUserId: string;
  }): Promise<string | null>;
  recordPayment(input: {
    amount: string;
    referenceType: string;
    referenceId: string;
    actorUserId: string;
  }): Promise<string | null>;
}

export interface PartyBalancePort {
  recordCustomerSale(input: {
    customerId: string;
    invoiceId: string;
    invoiceTotal: string;
    receivedAmount: string;
  }): Promise<void>;
  recordSupplierPurchase(input: {
    supplierId: string;
    invoiceId: string;
    invoiceTotal: string;
    paidAmount: string;
  }): Promise<void>;
}
```

These operations must share the same transaction context. The concrete port implementations receive a transaction-scoped Prisma client from the Unit of Work. Avoid opening independent transactions inside each adapter.

---

## 11. Security and authorization

### Authentication
- Hash passwords using Argon2id.
- Never store or log plaintext passwords.
- Use secure, HTTP-only, same-site cookies for browser sessions where the deployment model supports it; otherwise use short-lived access tokens and carefully managed refresh tokens.
- Rate-limit login attempts and return generic authentication errors.
- Invalidate sessions/tokens on logout and account deactivation.

### Authorization
- Apply NestJS guards to every protected endpoint.
- Use permission codes, not frontend-only hiding.
- Enforce permission checks at the use-case boundary for sensitive commands.
- Separate view, create, edit, confirm, cancel, adjust, backup, and restore permissions.
- Record who performed financial and stock actions.

### Data protection
- Validate and normalize all input.
- Use parameterized database access through Prisma.
- Restrict CORS to approved frontend origins.
- Keep secrets in environment variables or a secrets manager.
- Do not expose backup filesystem paths.
- Protect backup files with OS permissions and encryption if required by deployment policy.
- Add request IDs and structured audit logs.

---

## 12. Validation and domain rules

DTO validation is not enough. Use cases and domain entities must enforce business invariants too.

Examples:

- Product code is unique.
- Product price, reference cost, reorder level, and stock quantity are non-negative.
- Invoice has at least one valid line before confirmation.
- Quantity on an invoice line is greater than zero.
- Invoice total is calculated on the server.
- Received/paid amount is greater than or equal to zero for invoice confirmation; standalone financial movement amount must be greater than zero.
- Remaining amount cannot be negative.
- A draft does not post ledger movements.
- A confirmed invoice cannot be edited as a draft.
- A confirmed invoice cannot be confirmed twice.
- A cancelled invoice cannot be cancelled twice.
- Stock does not go below zero by default.
- Adjustment requires reason.
- Payment cannot exceed outstanding amount by default.
- Cashbox outgoing movement cannot exceed current cash balance by default.
- Reports exclude drafts and treat cancelled documents according to the approved net-reporting rule.

### Money calculation

Do not use JavaScript `number` for money arithmetic. Use a decimal library (for example `decimal.js`) or a domain Money value object backed by decimal strings. Persist with PostgreSQL `NUMERIC`. The exact scale and rounding mode remain owner decisions.

---

## 13. Testing strategy

### Unit tests
- Invoice calculator.
- Discount validation (after policy approved).
- Remaining balance calculation.
- Payment allocation rules.
- Customer/supplier balance calculations.
- Cashbox balance calculation.
- Stock quantity calculation.
- Negative stock prevention.
- Reversal rules.

### Application/use-case tests
- Confirm sale with full payment.
- Confirm sale with partial payment.
- Confirm sale with no payment.
- Confirm purchase with full/partial/no payment.
- Reject insufficient stock.
- Reject insufficient cashbox balance.
- Reject overpayment by default.
- Reject duplicate confirmation.
- Reject duplicate reversal.
- Stock adjustment with/without reason.

### Integration tests
- Prisma repositories against a test PostgreSQL database.
- Transaction rollback when any part of sale confirmation fails.
- Concurrency: two sales cannot both consume the same last stock.
- Concurrency: two cash payments cannot spend the same available cash.
- Duplicate API requests do not post duplicate movements (idempotency).
- Foreign-key and unique constraints.

### End-to-end tests
1. Login and permission enforcement.
2. Create customer/product.
3. Create and confirm sale; verify stock, cashbox, customer balance, invoice and audit.
4. Create and confirm purchase; verify stock, cashbox, supplier balance.
5. Collect customer debt; verify all ledgers.
6. Pay supplier debt; verify all ledgers.
7. Adjust stock and inspect movement history.
8. Run reports and reconcile totals.
9. Create backup and restore it in a safe test environment.

### Reconciliation tests
Automated checks should compare:
- Product current stock vs sum of stock movements.
- Cashbox balance vs opening balance plus cash movements.
- Invoice remaining amount vs invoice total less allocations.
- Party balances vs party ledger and outstanding invoice totals.
- Report totals vs source transactions.

---

## 14. Development workflow and team integration

### Branching and pull requests
- Use one branch per feature: `feat/sales-confirmation`, `feat/inventory-adjustment`.
- Every PR must include tests and migration notes if schema changes.
- Require at least one reviewer for shared contracts and migrations.
- Avoid multiple teammates editing the same Prisma schema section without coordination.

### Shared ownership rules
1. Project lead owns schema integration and migration review.
2. Each teammate owns their module's domain/application/presentation code.
3. Cross-module API changes require updating `docs/API_CONTRACTS.md`.
4. Cross-module database changes require updating `docs/DATABASE_SCHEMA.md` and `docs/ERD.md`.
5. Never create duplicate copies of products, customers, suppliers, cashbox, or stock ledgers.
6. Every endpoint must declare required permission.
7. Every business workflow must have an integration test.

### Suggested implementation order
1. Repository setup, config, logging, Prisma, health endpoint.
2. Shared error handling, auth, users, permissions.
3. Categories/products/customers/suppliers.
4. Inventory ledger and stock query.
5. Cashbox ledger and party balances.
6. Sales and purchases draft workflows.
7. Atomic invoice confirmation integration.
8. Collections, supplier payments, expenses, other income.
9. Statements and reports.
10. Settings, numbering, backup/restore.
11. End-to-end tests, reconciliation, deployment hardening.

---

## 15. Environment and local development

Example `.env.example`:

```dotenv
NODE_ENV=development
PORT=3000
API_PREFIX=api/v1
DATABASE_URL=postgresql://app:app@localhost:5432/mini_accounting
SESSION_SECRET=replace_me
PASSWORD_HASH_MEMORY_COST=65536
PASSWORD_HASH_TIME_COST=3
LOG_LEVEL=debug
BACKUP_ROOT=./var/backups
```

Example local infrastructure:

```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_DB: mini_accounting
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d mini_accounting"]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  postgres_data:
```

Use non-production credentials locally only. Production secrets, backup storage, TLS, and deployment topology must be configured after the owner selects local/offline versus remote-server operation.

---

## 16. Definition of done

A module is ready for integration when:

- Domain rules are independent of NestJS and Prisma.
- Use cases cover the module's assigned requirements.
- Controllers expose documented REST endpoints.
- DTOs validate inputs and response presenters hide persistence details.
- Permissions are enforced server-side.
- Unit and integration tests pass.
- Database migrations are reviewed and reversible where feasible.
- Audit fields exist for financial/stock changes.
- Cross-module effects use shared transaction context.
- API contracts and architecture docs are updated.
- The feature passes its relevant end-to-end workflow.

The product is ready for Release 1 only when the integrated flows reconcile across invoice, inventory, cashbox, party balances, and reports.

---

## 17. Open decisions that must be approved

These items are not settled by this architecture document:

| Decision | Current source position | Required owner decision |
|---|---|---|
| Deployment | Local/offline vs remote server is unresolved | Choose deployment topology |
| Target devices/browsers | Not finalized | Confirm supported devices and browsers |
| Currency | One currency per store; actual currency not specified | Select currency code |
| Decimal precision and rounding | Must be confirmed | Specify money scale, quantity scale, rounding mode and rounding stage |
| Discounts | Discount feature exists; detailed policy unresolved | Define fixed/percentage, line/invoice scope, limits and permissions |
| Invoice numbering | Starting number and sequence details unresolved | Define prefix, starting number, reset policy and uniqueness scope |
| Roles/permissions | Multiple users and detailed roles unresolved | Approve roles and permission matrix |
| Returns | `FR-055–FR-058` optional | Include or exclude from Release 1 |
| Overpayment | Reject by default | Decide whether customer/supplier credit balances are allowed |
| Negative stock | Prevent by default | Decide whether any role/workflow can override |
| Sale cancellation/refund | Reversal required; exact refund method not fully defined | Define refund/cashbox and debt reversal policy |
| Opening balances | Not fully specified | Decide whether initial stock, cashbox, customer and supplier balances must be entered |
| Payment methods | Cashbox behavior specified; full method catalogue not specified | Define accepted payment methods |
| Backup storage | Local path is mentioned in requirements | Confirm allowed storage destination, encryption, retention, and restore procedure |

Do not implement assumptions as permanent business rules until approved. Where a decision blocks development, implement a clearly isolated policy/configuration seam and document the temporary behavior.

---

## 18. Final recommendation

Build this as a **NestJS modular monolith using Clean Architecture, PostgreSQL, and Prisma**. Organize the code by business module, not by technical type alone. Keep domain rules framework-independent. Let application use cases coordinate atomic transactions across sales, inventory, cashbox, and debts. Keep the stock and cashbox ledgers as sources of truth, and expose stable REST contracts to the Arabic RTL frontend.

This structure gives the four teammates clear ownership while preserving the most important requirement of an accounting system: every confirmed business operation must produce one consistent, traceable result across all affected records.
