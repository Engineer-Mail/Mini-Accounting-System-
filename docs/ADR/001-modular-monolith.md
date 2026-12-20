# ADR-001: Modular Monolith with Clean Architecture

- **Status:** Accepted
- **Date:** 2026-12-19
- **Context:** Release 1 serves a single store with local PostgreSQL deployment. Posting sales/purchases requires atomic transactions across inventory, cashbox, and party ledgers.
- **Decision:** Keep a single deployable NestJS backend (`backend/`) and React frontend (`frontend/`). Organize backend features as modules under `src/modules/<name>/` with Clean Architecture layers (`domain`, `application`, `infrastructure`, `presentation`). Shared primitives live in `src/shared/`.
- **Consequences:** Strong transactional consistency without microservices overhead; clear module ownership boundaries aligned to team tasks.
