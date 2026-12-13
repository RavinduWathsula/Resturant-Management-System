-- Phase 08: Add PICKUP order type, idempotency client_request_id, and cancellation_reason on orders

ALTER TABLE `orders`
  MODIFY COLUMN `order_type` ENUM('DINE_IN', 'TAKEAWAY', 'DELIVERY', 'PICKUP') NOT NULL DEFAULT 'DINE_IN',
  ADD COLUMN `client_request_id` VARCHAR(80) NULL AFTER `order_number`,
  ADD COLUMN `cancellation_reason` VARCHAR(255) NULL AFTER `notes`,
  ADD UNIQUE INDEX `orders_client_request_id_key` (`client_request_id`);
