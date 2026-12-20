# ADR-002: Money & Quantity Decimal Policy

- **Status:** Accepted (aligned with `docs/ACCOUNTING_LOGIC.md`)
- **Date:** 2026-12-19
- **Context:** Binary floating-point causes rounding drift in accounting calculations.
- **Decision:**
  - Currency: single store currency **`YER`**.
  - Money precision: **2 decimal places**, **half-up** rounding (`decimal.js`).
  - Quantity precision: up to **3 decimal places**.
  - Discounts: **invoice-level only** (`FIXED` or `PERCENT`); line-level discounts are out of scope.
  - API JSON serialization: represent money and quantities as **decimal strings** (e.g. `"150.00"`, `"2.500"`).
  - Server always recalculates authoritative totals.
- **Consequences:** Eliminates JS floating-point bugs and keeps backend, DB, UI, and reports reconciled.
