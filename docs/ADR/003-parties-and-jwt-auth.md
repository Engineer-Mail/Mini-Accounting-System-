# ADR-003: Unified `parties` Table & JWT Authentication

- **Status:** Accepted (Owner Decision)
- **Date:** 2026-12-19
- **Context:** Earlier docs diverged between separate `customers`/`suppliers` tables vs. a unified `parties` table, and between JWT vs. sessions.
- **Decision:**
  1. **Unified `parties` table:** Use a single `parties` table with `party_type` (`CUSTOMER`, `SUPPLIER`, `BOTH`) and a single `party_ledger_entries` ledger for unified statements. Service/domain logic enforces that sales invoices reference `CUSTOMER`/`BOTH` and purchase invoices reference `SUPPLIER`/`BOTH`.
  2. **Authentication:** Use **JWT (Access + Refresh tokens)** with Argon2id password hashing. Access tokens are short-lived; refresh tokens are stored hashed (revokable on logout/deactivation). Permissions are deny-by-default and enforced server-side.
- **Consequences:** Simplifies unified statements for parties that act as both customer and supplier; supports stateless API calls with revokable refresh flow.
