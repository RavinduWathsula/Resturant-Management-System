-- Phase 13: Expense approval workflow, void authorization, and receipt attachments
ALTER TABLE `expenses`
  ADD COLUMN `receipt_url` VARCHAR(500) NULL AFTER `reference_no`,
  ADD COLUMN `receipt_file_name` VARCHAR(200) NULL AFTER `receipt_url`,
  ADD COLUMN `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'VOIDED') NOT NULL DEFAULT 'PENDING' AFTER `receipt_file_name`,
  ADD COLUMN `approved_by_id` INT NULL AFTER `recorded_by_id`,
  ADD COLUMN `approved_at` DATETIME(3) NULL AFTER `approved_by_id`,
  ADD COLUMN `rejection_reason` VARCHAR(255) NULL AFTER `approved_at`,
  ADD COLUMN `voided_by_id` INT NULL AFTER `rejection_reason`,
  ADD COLUMN `voided_at` DATETIME(3) NULL AFTER `voided_by_id`,
  ADD COLUMN `void_reason` VARCHAR(255) NULL AFTER `voided_at`,
  ADD INDEX `expenses_status_expense_date_idx` (`status`, `expense_date`),
  ADD CONSTRAINT `expenses_approved_by_id_fkey` FOREIGN KEY (`approved_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `expenses_voided_by_id_fkey` FOREIGN KEY (`voided_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
