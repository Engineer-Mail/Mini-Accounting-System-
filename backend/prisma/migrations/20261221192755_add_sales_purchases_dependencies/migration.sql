-- CreateEnum
CREATE TYPE "DocumentSequenceType" AS ENUM ('SALES', 'PURCHASE', 'PAYMENT', 'ADJUSTMENT', 'EXPENSE', 'OTHER_INCOME');

-- CreateEnum
CREATE TYPE "PartyType" AS ENUM ('CUSTOMER', 'SUPPLIER', 'BOTH');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('DRAFT', 'POSTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('NONE', 'FIXED', 'PERCENT');

-- CreateEnum
CREATE TYPE "InventoryMovementType" AS ENUM ('OPENING_STOCK', 'PURCHASE', 'SALE', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'REVERSAL');

-- CreateEnum
CREATE TYPE "CashboxDirection" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "CashboxSourceType" AS ENUM ('OPENING_BALANCE', 'SALES_RECEIPT', 'CUSTOMER_COLLECTION', 'PURCHASE_PAYMENT', 'SUPPLIER_PAYMENT', 'EXPENSE', 'OTHER_INCOME', 'ADJUSTMENT', 'REVERSAL');

-- CreateEnum
CREATE TYPE "PaymentTransactionType" AS ENUM ('RECEIPT', 'PAYMENT');

-- CreateEnum
CREATE TYPE "PaymentInvoiceType" AS ENUM ('SALES', 'PURCHASE');

-- CreateEnum
CREATE TYPE "PartyLedgerEntryType" AS ENUM ('OPENING_RECEIVABLE', 'OPENING_PAYABLE', 'SALE', 'PURCHASE', 'CUSTOMER_RECEIPT', 'SUPPLIER_PAYMENT', 'REVERSAL');

-- CreateTable
CREATE TABLE "store_settings" (
    "id" UUID NOT NULL,
    "store_name" VARCHAR(200) NOT NULL,
    "currency_code" VARCHAR(10) NOT NULL DEFAULT 'YER',
    "currency_name" VARCHAR(60) NOT NULL DEFAULT 'ريال يمني',
    "default_reorder_level" DECIMAL(19,3) NOT NULL DEFAULT 5.000,
    "allow_walk_in_sales" BOOLEAN NOT NULL DEFAULT true,
    "store_phone" VARCHAR(50),
    "store_address" VARCHAR(300),
    "invoice_footer_note" VARCHAR(500),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "store_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_sequences" (
    "doc_type" "DocumentSequenceType" NOT NULL,
    "year" INTEGER NOT NULL,
    "last_number" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "document_sequences_pkey" PRIMARY KEY ("doc_type","year")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" VARCHAR(500),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "units" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "symbol" VARCHAR(30),
    "allow_decimals" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "category_id" UUID,
    "unit_id" UUID NOT NULL,
    "selling_price" DECIMAL(19,2) NOT NULL,
    "reference_cost" DECIMAL(19,2) NOT NULL,
    "avg_cost" DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    "reorder_level" DECIMAL(19,3) NOT NULL DEFAULT 5.000,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parties" (
    "id" UUID NOT NULL,
    "party_type" "PartyType" NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "phone" VARCHAR(50),
    "email" VARCHAR(150),
    "address" VARCHAR(300),
    "notes" VARCHAR(1000),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "parties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_balances" (
    "product_id" UUID NOT NULL,
    "quantity_on_hand" DECIMAL(19,3) NOT NULL DEFAULT 0.000,
    "avg_unit_cost" DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    "has_incomplete_cost" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "inventory_balances_pkey" PRIMARY KEY ("product_id")
);

-- CreateTable
CREATE TABLE "inventory_movements" (
    "id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "movement_date" TIMESTAMPTZ(6) NOT NULL,
    "movement_type" "InventoryMovementType" NOT NULL,
    "quantity_in" DECIMAL(19,3) NOT NULL DEFAULT 0.000,
    "quantity_out" DECIMAL(19,3) NOT NULL DEFAULT 0.000,
    "unit_cost" DECIMAL(19,2),
    "balance_after" DECIMAL(19,3) NOT NULL,
    "source_type" VARCHAR(40) NOT NULL,
    "source_id" UUID NOT NULL,
    "source_item_id" UUID,
    "reversal_of_id" UUID,
    "description" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,

    CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cashboxes" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL DEFAULT 'الصندوق الرئيسي',
    "opening_balance" DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    "opening_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "opening_posted_at" TIMESTAMPTZ(6),
    "opening_posted_by" UUID,
    "current_balance" DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "cashboxes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cashbox_transactions" (
    "id" UUID NOT NULL,
    "cashbox_id" UUID NOT NULL,
    "transaction_date" TIMESTAMPTZ(6) NOT NULL,
    "direction" "CashboxDirection" NOT NULL,
    "amount" DECIMAL(19,2) NOT NULL,
    "balance_after" DECIMAL(19,2) NOT NULL,
    "source_type" "CashboxSourceType" NOT NULL,
    "source_id" UUID NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "reversal_of_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,

    CONSTRAINT "cashbox_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "party_ledger_entries" (
    "id" UUID NOT NULL,
    "party_id" UUID NOT NULL,
    "entry_date" TIMESTAMPTZ(6) NOT NULL,
    "entry_type" "PartyLedgerEntryType" NOT NULL,
    "receivable_delta" DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    "payable_delta" DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    "source_type" VARCHAR(40) NOT NULL,
    "source_id" UUID NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "reversal_of_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,

    CONSTRAINT "party_ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_invoices" (
    "id" UUID NOT NULL,
    "invoice_number" VARCHAR(50) NOT NULL,
    "invoice_date" TIMESTAMPTZ(6) NOT NULL,
    "customer_id" UUID,
    "is_walk_in" BOOLEAN NOT NULL DEFAULT false,
    "status" "DocumentStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotal" DECIMAL(19,2) NOT NULL,
    "discount_type" "DiscountType" NOT NULL DEFAULT 'NONE',
    "discount_value" DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    "discount_amount" DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    "total_amount" DECIMAL(19,2) NOT NULL,
    "notes" VARCHAR(1000),
    "idempotency_key" VARCHAR(120),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "posted_at" TIMESTAMPTZ(6),
    "posted_by" UUID,
    "cancelled_at" TIMESTAMPTZ(6),
    "cancelled_by" UUID,
    "cancellation_reason" VARCHAR(500),

    CONSTRAINT "sales_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_invoice_items" (
    "id" UUID NOT NULL,
    "sales_invoice_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "product_code_snapshot" VARCHAR(80) NOT NULL,
    "product_name_snapshot" VARCHAR(200) NOT NULL,
    "unit_name_snapshot" VARCHAR(100) NOT NULL,
    "quantity" DECIMAL(19,3) NOT NULL,
    "unit_price" DECIMAL(19,2) NOT NULL,
    "line_total" DECIMAL(19,2) NOT NULL,

    CONSTRAINT "sales_invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_invoices" (
    "id" UUID NOT NULL,
    "invoice_number" VARCHAR(50) NOT NULL,
    "supplier_invoice_number" VARCHAR(100),
    "invoice_date" TIMESTAMPTZ(6) NOT NULL,
    "supplier_id" UUID NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotal" DECIMAL(19,2) NOT NULL,
    "discount_type" "DiscountType" NOT NULL DEFAULT 'NONE',
    "discount_value" DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    "discount_amount" DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    "total_amount" DECIMAL(19,2) NOT NULL,
    "notes" VARCHAR(1000),
    "idempotency_key" VARCHAR(120),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "posted_at" TIMESTAMPTZ(6),
    "posted_by" UUID,
    "cancelled_at" TIMESTAMPTZ(6),
    "cancelled_by" UUID,
    "cancellation_reason" VARCHAR(500),

    CONSTRAINT "purchase_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_invoice_items" (
    "id" UUID NOT NULL,
    "purchase_invoice_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "product_code_snapshot" VARCHAR(80) NOT NULL,
    "product_name_snapshot" VARCHAR(200) NOT NULL,
    "unit_name_snapshot" VARCHAR(100) NOT NULL,
    "quantity" DECIMAL(19,3) NOT NULL,
    "unit_cost" DECIMAL(19,2) NOT NULL,
    "line_total" DECIMAL(19,2) NOT NULL,

    CONSTRAINT "purchase_invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_transactions" (
    "id" UUID NOT NULL,
    "transaction_number" VARCHAR(50) NOT NULL,
    "transaction_type" "PaymentTransactionType" NOT NULL,
    "party_id" UUID,
    "cashbox_id" UUID NOT NULL,
    "transaction_date" TIMESTAMPTZ(6) NOT NULL,
    "amount" DECIMAL(19,2) NOT NULL,
    "payment_method" VARCHAR(30) NOT NULL DEFAULT 'CASH',
    "description" VARCHAR(500),
    "status" "DocumentStatus" NOT NULL DEFAULT 'POSTED',
    "reversal_of_id" UUID,
    "idempotency_key" VARCHAR(120),
    "cancelled_at" TIMESTAMPTZ(6),
    "cancelled_by" UUID,
    "cancellation_reason" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,

    CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_allocations" (
    "id" UUID NOT NULL,
    "payment_transaction_id" UUID NOT NULL,
    "invoice_type" "PaymentInvoiceType" NOT NULL,
    "sales_invoice_id" UUID,
    "purchase_invoice_id" UUID,
    "allocated_amount" DECIMAL(19,2) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,

    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_name_key" ON "categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "units_name_key" ON "units"("name");

-- CreateIndex
CREATE UNIQUE INDEX "products_code_key" ON "products"("code");

-- CreateIndex
CREATE INDEX "products_category_id_idx" ON "products"("category_id");

-- CreateIndex
CREATE INDEX "products_unit_id_idx" ON "products"("unit_id");

-- CreateIndex
CREATE INDEX "products_name_idx" ON "products"("name");

-- CreateIndex
CREATE INDEX "parties_party_type_is_active_idx" ON "parties"("party_type", "is_active");

-- CreateIndex
CREATE INDEX "parties_name_idx" ON "parties"("name");

-- CreateIndex
CREATE INDEX "inventory_movements_product_id_movement_date_idx" ON "inventory_movements"("product_id", "movement_date");

-- CreateIndex
CREATE INDEX "inventory_movements_source_type_source_id_idx" ON "inventory_movements"("source_type", "source_id");

-- CreateIndex
CREATE INDEX "cashbox_transactions_cashbox_id_transaction_date_idx" ON "cashbox_transactions"("cashbox_id", "transaction_date");

-- CreateIndex
CREATE UNIQUE INDEX "cashbox_transactions_source_type_source_id_key" ON "cashbox_transactions"("source_type", "source_id");

-- CreateIndex
CREATE INDEX "party_ledger_entries_party_id_entry_date_idx" ON "party_ledger_entries"("party_id", "entry_date");

-- CreateIndex
CREATE INDEX "party_ledger_entries_source_type_source_id_idx" ON "party_ledger_entries"("source_type", "source_id");

-- CreateIndex
CREATE UNIQUE INDEX "sales_invoices_invoice_number_key" ON "sales_invoices"("invoice_number");

-- CreateIndex
CREATE UNIQUE INDEX "sales_invoices_idempotency_key_key" ON "sales_invoices"("idempotency_key");

-- CreateIndex
CREATE INDEX "sales_invoices_status_invoice_date_idx" ON "sales_invoices"("status", "invoice_date");

-- CreateIndex
CREATE INDEX "sales_invoices_customer_id_invoice_date_idx" ON "sales_invoices"("customer_id", "invoice_date");

-- CreateIndex
CREATE INDEX "sales_invoice_items_sales_invoice_id_idx" ON "sales_invoice_items"("sales_invoice_id");

-- CreateIndex
CREATE INDEX "sales_invoice_items_product_id_idx" ON "sales_invoice_items"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_invoices_invoice_number_key" ON "purchase_invoices"("invoice_number");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_invoices_idempotency_key_key" ON "purchase_invoices"("idempotency_key");

-- CreateIndex
CREATE INDEX "purchase_invoices_status_invoice_date_idx" ON "purchase_invoices"("status", "invoice_date");

-- CreateIndex
CREATE INDEX "purchase_invoices_supplier_id_invoice_date_idx" ON "purchase_invoices"("supplier_id", "invoice_date");

-- CreateIndex
CREATE INDEX "purchase_invoice_items_purchase_invoice_id_idx" ON "purchase_invoice_items"("purchase_invoice_id");

-- CreateIndex
CREATE INDEX "purchase_invoice_items_product_id_idx" ON "purchase_invoice_items"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_transaction_number_key" ON "payment_transactions"("transaction_number");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_reversal_of_id_key" ON "payment_transactions"("reversal_of_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_idempotency_key_key" ON "payment_transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "payment_transactions_transaction_type_status_transaction_da_idx" ON "payment_transactions"("transaction_type", "status", "transaction_date");

-- CreateIndex
CREATE INDEX "payment_transactions_party_id_idx" ON "payment_transactions"("party_id");

-- CreateIndex
CREATE INDEX "payment_allocations_payment_transaction_id_idx" ON "payment_allocations"("payment_transaction_id");

-- CreateIndex
CREATE INDEX "payment_allocations_sales_invoice_id_idx" ON "payment_allocations"("sales_invoice_id");

-- CreateIndex
CREATE INDEX "payment_allocations_purchase_invoice_id_idx" ON "payment_allocations"("purchase_invoice_id");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_balances" ADD CONSTRAINT "inventory_balances_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cashbox_transactions" ADD CONSTRAINT "cashbox_transactions_cashbox_id_fkey" FOREIGN KEY ("cashbox_id") REFERENCES "cashboxes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "party_ledger_entries" ADD CONSTRAINT "party_ledger_entries_party_id_fkey" FOREIGN KEY ("party_id") REFERENCES "parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_invoice_items" ADD CONSTRAINT "sales_invoice_items_sales_invoice_id_fkey" FOREIGN KEY ("sales_invoice_id") REFERENCES "sales_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_invoice_items" ADD CONSTRAINT "sales_invoice_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_invoices" ADD CONSTRAINT "purchase_invoices_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_invoice_items" ADD CONSTRAINT "purchase_invoice_items_purchase_invoice_id_fkey" FOREIGN KEY ("purchase_invoice_id") REFERENCES "purchase_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_invoice_items" ADD CONSTRAINT "purchase_invoice_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_party_id_fkey" FOREIGN KEY ("party_id") REFERENCES "parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_cashbox_id_fkey" FOREIGN KEY ("cashbox_id") REFERENCES "cashboxes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_transaction_id_fkey" FOREIGN KEY ("payment_transaction_id") REFERENCES "payment_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_sales_invoice_id_fkey" FOREIGN KEY ("sales_invoice_id") REFERENCES "sales_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_purchase_invoice_id_fkey" FOREIGN KEY ("purchase_invoice_id") REFERENCES "purchase_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================
-- Integrity CHECK constraints & partial unique idempotency indexes
-- ============================================================

ALTER TABLE "products"
  ADD CONSTRAINT "chk_products_prices_non_negative"
  CHECK ("selling_price" >= 0 AND "reference_cost" >= 0 AND "avg_cost" >= 0 AND "reorder_level" >= 0);

ALTER TABLE "inventory_balances"
  ADD CONSTRAINT "chk_inventory_balances_non_negative"
  CHECK ("quantity_on_hand" >= 0 AND "avg_unit_cost" >= 0);

ALTER TABLE "inventory_movements"
  ADD CONSTRAINT "chk_inventory_movements_direction"
  CHECK (("quantity_in" > 0 AND "quantity_out" = 0) OR ("quantity_out" > 0 AND "quantity_in" = 0));

CREATE UNIQUE INDEX "uq_inv_mov_source_item"
  ON "inventory_movements" ("source_type", "source_id", "source_item_id", "movement_type")
  WHERE "source_item_id" IS NOT NULL;

CREATE UNIQUE INDEX "uq_inv_mov_source_no_item"
  ON "inventory_movements" ("source_type", "source_id", "movement_type")
  WHERE "source_item_id" IS NULL;

ALTER TABLE "cashboxes"
  ADD CONSTRAINT "chk_cashboxes_non_negative"
  CHECK ("opening_balance" >= 0 AND "current_balance" >= 0);

ALTER TABLE "cashbox_transactions"
  ADD CONSTRAINT "chk_cashbox_tx_positive_amount"
  CHECK ("amount" > 0 AND "balance_after" >= 0);

ALTER TABLE "sales_invoices"
  ADD CONSTRAINT "chk_sales_invoices_amounts"
  CHECK ("subtotal" >= 0 AND "discount_value" >= 0 AND "discount_amount" >= 0 AND "total_amount" >= 0 AND "discount_amount" <= "subtotal");

ALTER TABLE "sales_invoice_items"
  ADD CONSTRAINT "chk_sales_invoice_items_values"
  CHECK ("quantity" > 0 AND "unit_price" >= 0 AND "line_total" >= 0);

ALTER TABLE "purchase_invoices"
  ADD CONSTRAINT "chk_purchase_invoices_amounts"
  CHECK ("subtotal" >= 0 AND "discount_value" >= 0 AND "discount_amount" >= 0 AND "total_amount" >= 0 AND "discount_amount" <= "subtotal");

ALTER TABLE "purchase_invoice_items"
  ADD CONSTRAINT "chk_purchase_invoice_items_values"
  CHECK ("quantity" > 0 AND "unit_cost" >= 0 AND "line_total" >= 0);

ALTER TABLE "payment_transactions"
  ADD CONSTRAINT "chk_payment_transactions_positive"
  CHECK ("amount" > 0);

ALTER TABLE "payment_allocations"
  ADD CONSTRAINT "chk_payment_allocations_target"
  CHECK (
    "allocated_amount" > 0 AND (
      ("invoice_type" = 'SALES' AND "sales_invoice_id" IS NOT NULL AND "purchase_invoice_id" IS NULL) OR
      ("invoice_type" = 'PURCHASE' AND "purchase_invoice_id" IS NOT NULL AND "sales_invoice_id" IS NULL)
    )
  );
