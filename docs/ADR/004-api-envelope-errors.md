# ADR-004: API Envelope, Error Format & Status Enums

- **Status:** Accepted (aligned with `docs/API_CONTRACTS.md`)
- **Date:** 2026-12-19
- **Context:** Earlier docs differed between RFC 7807 Problem Details and `{ data, meta }` / `{ error }` envelopes.
- **Decision:**
  - Base path: `/api/v1`
  - Success envelope: `{ "data": ..., "meta": { "requestId": "..." } }` (lists include `page`, `limit`, `total`, `totalPages`).
  - Error envelope: `{ "error": { "code": "...", "message": "...", "details": {}, "requestId": "..." } }`.
  - Document status enums: `DRAFT`, `POSTED`, `CANCELLED` (payment state derived: `UNPAID`, `PARTIALLY_PAID`, `PAID`).
- **Consequences:** Uniform response parsing and Arabic-friendly error codes across all frontend features.
