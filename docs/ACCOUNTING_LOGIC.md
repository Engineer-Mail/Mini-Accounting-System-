
## Mini Accounting System — Final Business Rules Baseline

**Document status:** Implementation baseline (proposed final decisions for team implementation)  
**Version:** 1.0  
**Date:** 24 November 2026  
**Scope:** Arabic RTL interface, one store, Release 1  
**Technical baseline:** Node.js + NestJS + TypeScript, PostgreSQL + Prisma, Modular Monolith + Clean Architecture  
**Purpose:** Provide one consistent set of accounting, cashbox, invoice, debt, inventory, validation, cancellation, and reporting rules for database/API/UI/testing.

> This document converts open decisions into implementation defaults for the project team. It is a project baseline, not a statement of compliance with local tax, statutory accounting, or audit regulations. The system owner should review and formally approve it before production use.

---

## 1. Final decision register

| Topic | Final baseline decision |
|---|---|
| Deployment | Single-store, local deployment on one designated computer/server in the store's local network. Internet access is not required for core transactions. Remote/cloud hosting is out of scope for Release 1. |
| Target platform | Responsive desktop-first web application. Latest stable Chrome and Edge; desktop/tablet usability prioritized. |
| Store currency | Yemeni Rial (YER), one currency for all records. No multi-currency transactions or exchange-rate handling. |
| Currency precision | Store monetary amounts as decimal values with **2 fractional digits** internally and display 2 digits consistently. Do not use binary floating point for money. |
| Rounding | Round calculated monetary values to 2 decimal places using decimal arithmetic and **half-up** rounding. Round each invoice line after quantity × unit price/cost, then sum rounded line totals; apply invoice discount and round the resulting invoice total. |
| Discounts | Allow a discount on an invoice as either a fixed amount or percentage, applied to the invoice subtotal. Only one invoice-level discount per invoice in Release 1. Discount cannot be negative or exceed subtotal. No discount on payment/collection transactions. Line-level discounts are out of scope. |
| Tax | Taxes, tax invoices, tax rates, tax reporting, and tax authority integration are out of scope for Release 1. |
| Invoice numbering | Separate sequences for sales and purchases. Format: `S-YYYY-000001` and `P-YYYY-000001` respectively, year based on store-local date. Sequence is monotonic and never reused, including voided/cancelled invoices. |
| Default reorder level | Default value is **5 units** for newly created products, editable per product. |
| Roles | Enable multiple user accounts. Baseline roles: System Administrator, Owner/Read-only, Accountant, Cashier, Sales Clerk, Inventory/Purchasing Clerk. Permissions are deny-by-default and must be enforced server-side. |
| Returns | Sales and purchase returns (`FR-055–FR-058`) are **excluded from Release 1**. |
| Overpayment | Reject allocation/payment/collection beyond the selected outstanding balance. Do not create customer-credit or supplier-credit balances in Release 1. |
| Negative stock | Not allowed. A confirmed sale or adjustment that would result in negative stock is rejected. |
| Cashbox | One cashbox only. No bank accounts, payment gateways, or multiple cashboxes in Release 1. |
| Payment methods | Cash only in Release 1. Other payment methods may be recorded as notes but do not create a separate bank/electronic ledger. |
| Transaction lifecycle | Transactions are saved as drafts where supported; draft records do not affect balances, stock, or reports. Effects occur only when confirmed/posted. Posted transactions cannot be edited in place; correction requires reversal/cancellation and a new transaction. |
| Opening balances | Opening cash, stock, customer balances, and supplier balances are entered as documented opening records during initial setup. They are not backdated into ordinary invoices without a traceable opening-balance reference. |
| Stock valuation | Track quantity and unit reference cost. For the stock-value report, use moving weighted-average cost. This is a management valuation, not a full statutory accounting/COGS ledger. |
| Backup | Authorized administrator only. Backup is a full database backup. Restore requires file validation, explicit confirmation, and replaces current system data. |
| Time zone | Store-local system time; timestamps stored consistently by the application/database and displayed in the store's local time. |
| Date convention | Gregorian dates (`YYYY-MM-DD`) in stored records; display date format may be localized consistently in Arabic UI. |

---

## 2. Core accounting model and definitions

- **Draft:** Unconfirmed record. No stock, cashbox, debt, or posted-report effect.
- **Posted/confirmed:** Record validated and committed. It produces the defined stock, cashbox, and party-balance effects.
- **Outstanding:** Invoice amount remaining after allocated payments/collections.
- **Reversal:** A separate, linked transaction that negates the financial and/or stock effects of a posted transaction while retaining the original.
- **Opening balance:** A documented initial value representing the position at system cutover.
- **Cashbox movement:** An actual receipt or payment of cash; invoice totals alone do not change cash.
- **Party:** Customer or supplier.
- **Unallocated receipt/payment:** Not permitted in Release 1; each customer collection or supplier payment must be assigned to a party and an outstanding invoice, except explicitly categorized other-income or expense transactions.

---

## 3. Money, calculation, and validation rules

### 3.1 Monetary calculations
1. Money must be stored and calculated using decimal-safe types, never binary floating-point.
2. Internal/display precision is 2 decimal places.
3. Quantity may support up to 3 decimal places for products sold by weight/measure; unit configuration may restrict quantity precision.
4. Unit price and unit cost must be zero or positive. Negative values are rejected.
5. Invoice line total = quantity × unit price/cost, rounded to 2 decimal places (half-up).
6. Invoice subtotal = sum of rounded line totals.
7. Invoice discount = fixed amount or percentage of subtotal, rounded to 2 decimal places.
8. Invoice total = subtotal − discount, rounded to 2 decimal places.
9. Discount must be between 0 and subtotal inclusive. Discount percentage must be between 0% and 100%.
10. Invoice total must not be negative.
11. Display and print must use the same stored/calculated values as transaction details.

### 3.2 Payments and outstanding
- `Outstanding = Posted Invoice Total − Total Allocated Payments`
- Outstanding must not be negative.
- Allocated payments must be positive.
- Allocation cannot exceed invoice outstanding at the moment of posting.
- A payment/collection can be allocated to one invoice per transaction in Release 1.
- Partial allocations are allowed.
- Payment allocation and its cashbox movement are committed atomically: either both succeed or neither does.

### 3.3 Validation
- Amounts for cashbox movements, collections, payments, expenses, and other income must be greater than zero.
- Invalid, zero, or negative financial amounts are rejected without changing balances.
- Duplicate invoice numbers are rejected.
- At least one valid item is required on an invoice.
- Product, party, and account references must be valid and active where required.
- A failed posting must not partially update stock, cashbox, invoice status, or debt.

---

## 4. Sales rules

1. A sale requires at least one valid invoice line.
2. A sale may be associated with a customer or use the configured walk-in/general-customer option.
3. Each line requires a product, positive quantity, and valid unit selling price.
4. Invoice-level discount is permitted only according to Section 1.
5. The invoice is a draft until confirmed.
6. On confirmation, the system checks available stock for every line.
7. Stock availability must be sufficient; negative stock is not permitted.
8. Confirmation posts the sale and stock-out movements in one atomic operation.
9. Cash received at confirmation is recorded as a cashbox receipt for the actual amount received, not the invoice total.
10. Any unpaid amount becomes customer outstanding if a customer is selected. For a walk-in sale, unpaid credit is not allowed; walk-in sales must be fully paid at posting.
11. The invoice status is derived from its allocated payment total:
    - `Paid`: outstanding = 0
    - `Partially paid`: payment > 0 and outstanding > 0
    - `Unpaid`: payment = 0 and outstanding > 0
12. A posted sales invoice cannot be edited. To correct it, authorized users reverse/cancel it and create a replacement.
13. Invoice cancellation requires a reason and permission. The original invoice remains visible and linked to its reversal.
14. Cancellation restores the stock quantity previously deducted, reverses the outstanding amount, and reverses/returns cash effects only for the amount actually received, using a linked reversal movement. The reversal must not create a cashbox balance below zero.
15. If cash refund is not possible because of insufficient cashbox balance, the cancellation/refund operation is blocked pending a separately approved process. No customer-credit balance is created by default.
16. A sale cannot be cancelled twice.
17. Sales reports exclude drafts and reversed sales from net sales; cancelled/reversed transactions remain available in audit/history views.

---

## 5. Purchase rules

1. A purchase invoice requires a supplier and at least one valid product line.
2. Each line requires a positive quantity and non-negative unit cost.
3. Purchase discount uses the invoice-level policy in Section 1.
4. A purchase remains a draft until confirmed.
5. Confirmation posts stock-in movements in one atomic operation.
6. Cash paid at confirmation is recorded as a cashbox payment for the actual amount paid, not the invoice total.
7. The unpaid amount becomes supplier outstanding.
8. Purchase status is derived from allocated payment:
   - `Paid`: outstanding = 0
   - `Partially paid`: payment > 0 and outstanding > 0
   - `Unpaid`: payment = 0 and outstanding > 0
9. Posted purchases cannot be edited in place; correction requires cancellation/reversal and a new purchase.
10. Purchase cancellation requires reason and permission and must preserve the original.
11. Cancellation reverses stock-in and reverses the paid cashbox effect only as permitted by cashbox balance. If the cash refund/payment cannot be safely posted, cancellation is blocked pending resolution.
12. Purchase cancellation cannot occur twice.
13. Purchase returns are excluded from Release 1.

---

## 6. Cashbox rules

### 6.1 Cashbox balance
`Closing Cashbox Balance = Opening Balance + Posted Receipts − Posted Payments`

The balance is computed from the opening balance and approved movements. Draft movements do not affect it.

### 6.2 Cashbox transactions
- Sale receipts: cash received at sales posting.
- Customer collections: cash received and allocated to an existing outstanding invoice.
- Supplier payments: cash paid and allocated to an outstanding purchase.
- Purchase payments: actual amount paid at purchase posting.
- Expenses: cash payment for the expense.
- Other income: actual cash received for non-sales income.
- Reversal movements: linked opposite movements for permitted cancellations.

### 6.3 Cashbox restrictions
1. Cashbox movements must be positive amounts with a direction (receipt or payment).
2. Payments must not exceed current cashbox balance.
3. Cashbox balance must not become negative.
4. Cashbox movements cannot be edited or deleted after posting.
5. Corrections require a reversal with reason and permission.
6. Cashbox movement references must identify the source transaction.
7. Cashbox balance is not changed by invoice outstanding or by non-cash/unsupported payment methods.
8. Cashbox opening balance is recorded once during setup; subsequent changes must use an authorized documented cashbox adjustment movement, not direct editing.

---

## 7. Customer and supplier debt rules

### 7.1 Customer debt
- A confirmed sale creates a customer receivable equal to invoice total minus allocated receipts.
- A customer collection must be assigned to an existing customer and invoice.
- Collection reduces that invoice's outstanding amount and increases cashbox by the received amount.
- Collection amount cannot exceed the invoice outstanding.
- Customer balance is calculated from posted sales, collections, and approved reversals.
- A customer balance cannot be changed by direct manual editing.

### 7.2 Supplier debt
- A confirmed purchase creates supplier payable equal to invoice total minus allocated payments.
- A supplier payment must be assigned to an existing supplier and purchase invoice.
- Payment reduces invoice outstanding and cashbox by the paid amount.
- Payment cannot exceed the purchase outstanding.
- Supplier balance is calculated from posted purchases, payments, and approved reversals.
- Supplier balance cannot be changed by direct manual editing.

### 7.3 Statements
- Statements show posted transactions only.
- Each row includes date, reference, description, debit/credit amount as appropriate, and running balance.
- Opening balance for the selected period is the balance immediately before the period start.
- Closing statement balance must equal opening balance plus period movements.
- Statement totals must reconcile with underlying invoice and payment records.

### 7.4 Opening party balances
- Initial customer receivables and supplier payables must be entered through designated opening-balance records.
- Each opening record must include party, amount, date, and supporting note/reference.
- Opening balance records are immutable once posted; correction requires reversal and replacement.
- Opening records do not create stock or cash movements.

---

## 8. Expenses and other income

### 8.1 Expenses
- An expense requires date, amount > 0, category, description, and cash payment method for Release 1.
- Posting creates one expense record and one linked cashbox payment atomically.
- Expense cannot be posted if cashbox balance is insufficient.
- Expenses cannot be edited or deleted after posting; correction requires reversal and a new record.
- Expense categories are configurable by an authorized administrator.

### 8.2 Other income
- Other income requires date, amount > 0, source, description, and cash receipt method.
- Posting creates one income record and one linked cashbox receipt atomically.
- Other income must not be classified as sales revenue.
- Other income cannot be edited or deleted after posting; correction requires reversal and a new record.

---

## 9. Inventory rules

### 9.1 Quantity and movement ledger
1. Product stock is the sum of posted stock movements plus the documented opening quantity.
2. Sale posting creates stock-out movement(s).
3. Purchase posting creates stock-in movement(s).
4. Approved sale cancellation creates stock-in reversal movement(s).
5. Approved purchase cancellation creates stock-out reversal movement(s).
6. Stock adjustment creates a movement with reason, before quantity, change, after quantity, user, timestamp, and reference.
7. Drafts do not change stock.
8. Every movement has a source reference and can be applied only once (idempotent posting).
9. No direct stock quantity editing is permitted; quantities are changed by movements.
10. Negative stock is rejected.

### 9.2 Stock adjustment
- Adjustment requires product, date, signed quantity change, and reason.
- Change must not be zero.
- Resulting quantity must be zero or greater.
- Before/after quantity and user/time are stored.
- Posted adjustments cannot be edited or deleted; correction requires a reversal/compensating movement.

### 9.3 Low stock
A product is considered low stock when `Current Quantity ≤ Reorder Level`. The alert/report includes product, current quantity, reorder level, and status. The default reorder level for new products is 5 units.

### 9.4 Stock valuation
- Use moving weighted-average cost for management inventory valuation.
- Purchases and positive adjustments affect the valuation calculation using the recorded unit cost; negative adjustments use the current weighted-average cost.
- The system must not claim to produce statutory accounting inventory/COGS statements in Release 1.
- If unit cost is missing for an opening stock record, the stock valuation is marked incomplete until a cost is supplied.

### 9.5 Product lifecycle
- Product code must be unique within the store.
- Product code, name, unit, category, selling price, reference cost, quantity, reorder level, and active/inactive status are maintained.
- Products with posted movement history cannot be permanently deleted; they may be deactivated.
- Inactive products cannot be added to new invoices, but their historical records remain accessible.

---

## 10. Roles and permissions baseline

Permissions must be checked on the server/API, not only hidden in the interface. All users are denied actions unless explicitly granted.

| Role | Baseline access |
|---|---|
| System Administrator | User management, role assignment, settings, backup/restore; broad operational access subject to audit. |
| Owner | Dashboard and reports read-only; no routine posting/editing unless explicitly granted. |
| Accountant | Read financial records and reports, party statements, cashbox statements; posting rights only if explicitly granted. |
| Cashier | Cashbox receipts/payments, collections, supplier payments, expenses, other income, cashbox statement; limited party/debt access. |
| Sales Clerk | Create sales drafts, view permitted sales; confirm/post or cancel only if assigned permission. |
| Inventory/Purchasing Clerk | Products, purchases, stock movement reports, adjustments; confirm/cancel only if assigned permission. |

### Permission controls
- Role permissions include view, create, edit-draft, post/confirm, cancel/reverse, print, and backup/restore where relevant.
- User account can be disabled; disabled users cannot log in.
- Usernames are unique.
- Passwords are stored using a secure password hash; no plaintext password storage.
- Actions affecting money, stock, users, or settings record actor and timestamp.
- Privilege escalation and direct access to protected routes/API endpoints are rejected.

---

## 11. Reports and dashboard rules

1. Reports include posted records only unless the report explicitly identifies draft data.
2. Sales report excludes cancelled/reversed sales from net totals but provides access to reversal details.
3. Purchase report excludes cancelled/reversed purchases from net totals but provides access to reversal details.
4. Cashbox report includes opening balance, receipts, payments, and closing balance for the selected period.
5. Debt reports show posted invoice outstanding less posted allocations and reversals.
6. Inventory report quantities must reconcile to stock movement ledger.
7. Low-stock report uses the `quantity ≤ reorder level` condition.
8. Expense and other-income reports must reconcile with posted transaction records and cashbox movements.
9. Dashboard figures must reconcile with the corresponding detailed report for the same period and filters.
10. Print views reproduce the displayed totals, currency, date range, and applied filters.
11. Report filters must not silently include records outside the requested period.

---

## 12. Backup, restore, settings, and audit rules

### Backup
- Only authorized administrator can initiate a backup.
- Backup is a complete system-data snapshot.
- The system reports success only after the file has been created and validated.
- Failure must show a useful error without claiming success.
- Backup metadata should include creation date/time and system/version information.

### Restore
- Only authorized administrator can restore.
- Validate file format, integrity, and supported version before restoring.
- Show a clear warning that restore replaces current data.
- Require explicit confirmation.
- Create or require a safety backup before replacement where technically supported.
- Report success only after restore and post-restore validation complete.
- Restore failure must not leave the system in a partially restored state; use a transactional or staged restore approach where feasible.

### Settings
- Store name, currency, invoice sequence settings, and default reorder level are controlled by authorized users.
- Currency is YER and cannot be changed after posting transactions in Release 1 without a controlled migration.
- Sequence numbers cannot be reused or reset to a lower value.
- Configuration changes are logged.

### Audit trail
Record user, timestamp, action, affected entity/reference, and reason for sensitive actions. At minimum audit:
- Posting/confirming and reversal/cancellation of invoices.
- Collections, supplier payments, expenses, other income, and cashbox adjustments.
- Stock adjustments.
- User/role changes.
- Store settings changes.
- Backup and restore events.

Audit records are append-only and cannot be edited or deleted through normal application functions.

---

## 13. Atomicity, duplicate prevention, and concurrency

1. Posting a transaction must be atomic across its invoice, stock, debt, and cashbox effects.
2. If any validation or write fails, no partial posting remains.
3. Posting is idempotent: retrying the same request/reference must not duplicate stock or money movements.
4. The system must prevent two concurrent posts from both consuming the same insufficient stock or cash balance.
5. Reversal must be linked to the original transaction and permitted only once.
6. API validation and UI validation must follow the same business rules; server/API is authoritative.

---

## 14. Release 1 exclusions

- Sales and purchase returns.
- Multi-store/branch operations.
- Multi-currency transactions.
- Tax calculation, tax filings, and electronic tax integration.
- Payroll.
- Bank accounts, bank reconciliation, and bank integration.
- Card, online, and payment-gateway processing.
- Specialized POS hardware integration.
- E-commerce.
- Customer or supplier credit balance caused by overpayment.
- Negative stock.
- Line-level discounts.
- Formal double-entry accounting, general ledger, journal entries, trial balance, statutory financial statements, or tax-compliance claims.
- Remote/cloud deployment as the default deployment model.
- Permanent deletion of posted financial or stock records.

---

## 15. Acceptance tests derived from the baseline

| ID | Test | Expected result |
|---|---|---|
| AL-001 | Post invoice with valid lines and zero discount | Total equals sum of rounded line totals. |
| AL-002 | Apply discount greater than subtotal | Reject; no posting effects. |
| AL-003 | Post sale with insufficient stock | Reject; stock, cashbox, and balances unchanged. |
| AL-004 | Post fully paid sale | Stock decreases; cashbox increases by actual received; outstanding is zero. |
| AL-005 | Post partial-credit sale | Stock decreases; cashbox increases by received amount; remaining receivable is created. |
| AL-006 | Post walk-in sale with unpaid amount | Reject posting. |
| AL-007 | Post purchase with partial payment | Stock increases; cashbox decreases by actual payment; supplier outstanding remains. |
| AL-008 | Collect more than invoice outstanding | Reject; no cashbox or debt change. |
| AL-009 | Pay supplier more than invoice outstanding | Reject; no cashbox or debt change. |
| AL-010 | Post payment exceeding cashbox balance | Reject. |
| AL-011 | Post zero or negative financial movement | Reject. |
| AL-012 | Cancel posted sale | Preserve original; linked reversal restores stock and reverses applicable balances/cash effect; cancellation is not repeatable. |
| AL-013 | Cancel posted purchase | Preserve original; linked reversal undoes stock and applicable cash effect; cancellation is not repeatable. |
| AL-014 | Adjust stock without reason | Reject. |
| AL-015 | Adjust stock to negative quantity | Reject. |
| AL-016 | Stock quantity report vs movement ledger | Quantities match exactly. |
| AL-017 | Cashbox statement vs movements | Closing balance equals opening + receipts − payments. |
| AL-018 | Customer statement vs sales/collections/reversals | Statement balance reconciles. |
| AL-019 | Supplier statement vs purchases/payments/reversals | Statement balance reconciles. |
| AL-020 | Low-stock quantity equals reorder level | Product appears in low-stock report. |
| AL-021 | Post same transaction twice through retry | Effects occur once only. |
| AL-022 | Disabled user attempts login | Access denied. |
| AL-023 | User attempts unauthorized post/cancel via API | Server rejects request. |
| AL-024 | Restore invalid backup | Restore rejected; current data unchanged. |
| AL-025 | Restore valid backup after explicit confirmation | Data restored and validation result reported. |
| AL-026 | Report contains draft invoice | Draft excluded from posted totals. |
| AL-027 | Report contains cancelled invoice | Cancelled/reversed invoice excluded from net totals; history remains accessible. |
| AL-028 | Opening party balance entered | Party balance changes; cashbox and stock do not change. |

---

## 16. Implementation note

This baseline should be used consistently by:
- Database schema and constraints.
- API contracts and validation.
- UI forms, statuses, confirmations, and error messages.
- Transaction/reversal implementation.
- QA test cases and acceptance testing.

Any future change to a rule must be recorded as an approved change to this document and propagated to database, API, UI, and test artifacts. Do not implement conflicting interpretations in individual modules.
