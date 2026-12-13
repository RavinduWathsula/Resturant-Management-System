-- Phase 10: Add OTHER payment method, client_payment_id idempotency, method_label, and refund approval workflow

ALTER TABLE `payments`
  MODIFY COLUMN `method` ENUM('CASH', 'CARD', 'BANK_TRANSFER', 'MOBILE_WALLET', 'QR_LANKAQR', 'OTHER') NOT NULL,
  ADD COLUMN `client_payment_id` VARCHAR(80) NULL AFTER `receipt_number`,
  ADD COLUMN `method_label` VARCHAR(60) NULL AFTER `method`,
  ADD UNIQUE INDEX `payments_client_payment_id_key` (`client_payment_id`);

ALTER TABLE `expenses`
  MODIFY COLUMN `payment_method` ENUM('CASH', 'CARD', 'BANK_TRANSFER', 'MOBILE_WALLET', 'QR_LANKAQR', 'OTHER') NOT NULL DEFAULT 'CASH';

ALTER TABLE `refunds`
  MODIFY COLUMN `status` ENUM('PENDING', 'APPROVED', 'COMPLETED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  MODIFY COLUMN `refunded_at` DATETIME(3) NULL,
  ADD COLUMN `requested_by_id` INTEGER NULL AFTER `status`,
  ADD COLUMN `reviewed_at` DATETIME(3) NULL AFTER `processed_by_id`;

ALTER TABLE `refunds`
  ADD CONSTRAINT `refunds_requested_by_id_fkey`
  FOREIGN KEY (`requested_by_id`) REFERENCES `users`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;
