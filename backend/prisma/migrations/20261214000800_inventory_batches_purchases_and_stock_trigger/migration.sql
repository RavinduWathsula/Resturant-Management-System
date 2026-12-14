-- Phase 11: Inventory min/max/batches/expiry, PO payment tracking, damaged goods, and configurable stock deduction trigger

ALTER TABLE `orders`
  ADD COLUMN `stock_deducted_at` DATETIME(3) NULL AFTER `cancellation_reason`;

ALTER TABLE `ingredients`
  ADD COLUMN `min_stock` DECIMAL(12, 3) NOT NULL DEFAULT 0.000 AFTER `unit`,
  ADD COLUMN `max_stock` DECIMAL(12, 3) NOT NULL DEFAULT 0.000 AFTER `min_stock`;

ALTER TABLE `stock`
  ADD COLUMN `batch_number` VARCHAR(60) NULL AFTER `quantity_available`,
  ADD COLUMN `expiry_date` DATE NULL AFTER `batch_number`;

ALTER TABLE `stock_movements`
  ADD COLUMN `branch_id` INTEGER NULL AFTER `id`,
  ADD COLUMN `batch_number` VARCHAR(60) NULL AFTER `unit_cost`,
  ADD COLUMN `expiry_date` DATE NULL AFTER `batch_number`;

ALTER TABLE `suppliers`
  ADD COLUMN `products_supplied` VARCHAR(255) NULL AFTER `payment_terms`;

ALTER TABLE `purchase_orders`
  ADD COLUMN `payment_status` ENUM('UNPAID', 'PARTIAL', 'PAID', 'REFUNDED', 'VOID') NOT NULL DEFAULT 'UNPAID' AFTER `status`,
  ADD COLUMN `paid_amount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00 AFTER `total_amount`;

ALTER TABLE `purchase_order_items`
  ADD COLUMN `quantity_damaged` DECIMAL(12, 3) NOT NULL DEFAULT 0.000 AFTER `quantity_received`;

ALTER TABLE `goods_receipts`
  ADD COLUMN `items_json` JSON NULL AFTER `supplier_invoice`;

ALTER TABLE `system_settings`
  ADD COLUMN `stock_consumption_trigger` VARCHAR(30) NOT NULL DEFAULT 'CONFIRMED' AFTER `service_charge_rate`;
