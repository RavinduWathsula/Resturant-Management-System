-- Phase 06: Add waiter assignment, combined table group, and table history log

ALTER TABLE `restaurant_tables`
  ADD COLUMN `assigned_waiter_id` INTEGER NULL AFTER `section_id`,
  ADD COLUMN `combined_group_id` VARCHAR(60) NULL AFTER `assigned_waiter_id`,
  ADD INDEX `restaurant_tables_combined_group_id_idx` (`combined_group_id`);

ALTER TABLE `restaurant_tables`
  ADD CONSTRAINT `restaurant_tables_assigned_waiter_id_fkey`
  FOREIGN KEY (`assigned_waiter_id`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE `table_history` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `table_id` INTEGER NOT NULL,
  `action` VARCHAR(50) NOT NULL,
  `from_status` ENUM('AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'OUT_OF_SERVICE') NULL,
  `to_status` ENUM('AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'OUT_OF_SERVICE') NULL,
  `details` VARCHAR(255) NULL,
  `performed_by_id` INTEGER NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `table_history_table_id_created_at_idx` (`table_id`, `created_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `table_history`
  ADD CONSTRAINT `table_history_table_id_fkey`
  FOREIGN KEY (`table_id`) REFERENCES `restaurant_tables`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `table_history`
  ADD CONSTRAINT `table_history_performed_by_id_fkey`
  FOREIGN KEY (`performed_by_id`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
