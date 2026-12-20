# Mini Accounting System

An Arabic, RTL, single-store **Mini Accounting System** built with a Modular Monolith + Clean Architecture backend and a feature-based React frontend.

## Technology Stack

- **Frontend:** React + TypeScript + Vite
- **Backend:** NestJS + TypeScript (Clean Architecture)
- **Database:** PostgreSQL
- **ORM:** Prisma
- **API Style:** REST JSON, versioned under `/api/v1`

## Project Structure

```text
Mini-Accounting-System-/
├── frontend/          # React + TypeScript application (feature-based structure)
├── backend/           # NestJS + TypeScript API (Clean Architecture)
├── docs/              # Requirements, architecture, database schema, API contracts
│   ├── requirements/
│   ├── diagrams/
│   ├── database/
│   └── api/
├── README.md
└── .gitignore
```

## Architecture Summary

```text
Frontend (React + TypeScript)
        │  HTTP / REST (/api/v1)
        ▼
Backend (NestJS + TypeScript)
  Presentation → Application → Domain ← Infrastructure
        │  Prisma ORM
        ▼
PostgreSQL Database
```

- **Domain:** Pure business entities, value objects, errors, and rules (no NestJS/Prisma/HTTP imports).
- **Application:** Use cases (commands/queries), DTOs, and repository/service ports.
- **Infrastructure:** Prisma database access, repository adapters, storage, and configuration.
- **Presentation:** Controllers, request DTOs, guards, decorators, filters, and pipes.

> The frontend must never connect directly to PostgreSQL; all operations go through the backend REST API.

## Prerequisites

- Node.js (LTS recommended)
- npm
- PostgreSQL (for later database integration phases)

## Setup & Run

### 1. Environment Variables

Copy the example files and fill in your local values (never commit `.env`):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 2. Run Backend

```bash
cd backend
npm install
npm run start:dev
```

The backend runs on `http://localhost:3000` with global prefix `/api/v1`.

### 3. Run Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:5173`.

*(Run each application in a separate terminal.)*

## Key Documentation

See [`docs/`](./docs) for the authoritative project specifications:

- `docs/PRD-AR.md` — Product Requirements Document
- `docs/ARCHITECTURE_NODEJS_NESTJS_CLEAN_ARCHITECTURE.md` — Technical Architecture Blueprint
- `docs/DATABASE_SCHEMA.md` — Logical Database Schema
- `docs/API_CONTRACTS.md` — REST API Contracts
- `docs/ACCOUNTING_LOGIC.md` — Accounting & Balance Rules
- `docs/OPEN_DECISIONS.md` — Open Decisions Pending Approval
