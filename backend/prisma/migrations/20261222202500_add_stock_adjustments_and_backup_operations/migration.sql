-- CreateEnum
CREATE TYPE "StockAdjustmentDirection" AS ENUM ('INCREASE', 'DECREASE');

-- CreateEnum
CREATE TYPE "BackupOperationType" AS ENUM ('CREATE', 'RESTORE');

-- CreateEnum
CREATE TYPE "BackupOperationStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateTable
CREATE TABLE "stock_adjustments" (
    "id" UUID NOT NULL,
    "adjustment_number" VARCHAR(50) NOT NULL,
    "adjustment_date" TIMESTAMPTZ(6) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'DRAFT',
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

    CONSTRAINT "stock_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_adjustment_items" (
    "id" UUID NOT NULL,
    "stock_adjustment_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "direction" "StockAdjustmentDirection" NOT NULL,
    "quantity" DECIMAL(19,3) NOT NULL,
    "unit_cost" DECIMAL(19,2),
    "quantity_before" DECIMAL(19,3),
    "quantity_after" DECIMAL(19,3),
    "inventory_movement_id" UUID,

    CONSTRAINT "stock_adjustment_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backup_operations" (
    "id" UUID NOT NULL,
    "operation_type" "BackupOperationType" NOT NULL,
    "status" "BackupOperationStatus" NOT NULL DEFAULT 'PENDING',
    "file_name" VARCHAR(300) NOT NULL,
    "file_path" VARCHAR(1000) NOT NULL,
    "file_size_bytes" BIGINT,
    "checksum_sha256" VARCHAR(64),
    "app_version" VARCHAR(40),
    "schema_migration" VARCHAR(120),
    "safety_backup_id" UUID,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "initiated_by" UUID NOT NULL,
    "error_code" VARCHAR(80),
    "error_message" VARCHAR(1000),
    "metadata" JSONB,

    CONSTRAINT "backup_operations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stock_adjustments_adjustment_number_key" ON "stock_adjustments"("adjustment_number");

-- CreateIndex
CREATE UNIQUE INDEX "stock_adjustments_idempotency_key_key" ON "stock_adjustments"("idempotency_key");

-- CreateIndex
CREATE INDEX "stock_adjustments_status_adjustment_date_idx" ON "stock_adjustments"("status", "adjustment_date");

-- CreateIndex
CREATE UNIQUE INDEX "stock_adjustment_items_inventory_movement_id_key" ON "stock_adjustment_items"("inventory_movement_id");

-- CreateIndex
CREATE INDEX "stock_adjustment_items_stock_adjustment_id_idx" ON "stock_adjustment_items"("stock_adjustment_id");

-- CreateIndex
CREATE INDEX "stock_adjustment_items_product_id_idx" ON "stock_adjustment_items"("product_id");

-- CreateIndex
CREATE INDEX "backup_operations_operation_type_started_at_idx" ON "backup_operations"("operation_type", "started_at");

-- CreateIndex
CREATE INDEX "backup_operations_status_idx" ON "backup_operations"("status");

-- AddForeignKey
ALTER TABLE "stock_adjustment_items" ADD CONSTRAINT "stock_adjustment_items_stock_adjustment_id_fkey" FOREIGN KEY ("stock_adjustment_id") REFERENCES "stock_adjustments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_adjustment_items" ADD CONSTRAINT "stock_adjustment_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_adjustment_items" ADD CONSTRAINT "stock_adjustment_items_inventory_movement_id_fkey" FOREIGN KEY ("inventory_movement_id") REFERENCES "inventory_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "backup_operations" ADD CONSTRAINT "backup_operations_initiated_by_fkey" FOREIGN KEY ("initiated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
