-- Phase 12: Attendance late/early/overtime, shift types, leave balances, attendance corrections, shift change requests, and HR documents

ALTER TABLE `employees`
  ADD COLUMN `annual_leave_balance` INTEGER NOT NULL DEFAULT 14 AFTER `emergency_contact`,
  ADD COLUMN `sick_leave_balance` INTEGER NOT NULL DEFAULT 7 AFTER `annual_leave_balance`,
  ADD COLUMN `casual_leave_balance` INTEGER NOT NULL DEFAULT 7 AFTER `sick_leave_balance`;

ALTER TABLE `shifts`
  ADD COLUMN `shift_type` VARCHAR(20) NOT NULL DEFAULT 'CUSTOM' AFTER `name`;

ALTER TABLE `attendance`
  ADD COLUMN `late_minutes` INTEGER NOT NULL DEFAULT 0 AFTER `worked_minutes`,
  ADD COLUMN `early_departure_minutes` INTEGER NOT NULL DEFAULT 0 AFTER `late_minutes`,
  ADD COLUMN `overtime_minutes` INTEGER NOT NULL DEFAULT 0 AFTER `early_departure_minutes`;

CREATE TABLE `attendance_corrections` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `attendance_id` INTEGER NOT NULL,
  `employee_id` INTEGER NOT NULL,
  `requested_clock_in` DATETIME(3) NULL,
  `requested_clock_out` DATETIME(3) NULL,
  `reason` VARCHAR(255) NOT NULL,
  `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  `reviewed_by_id` INTEGER NULL,
  `reviewed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `attendance_corrections_status_created_at_idx` (`status`, `created_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `shift_change_requests` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `employee_id` INTEGER NOT NULL,
  `employee_shift_id` INTEGER NULL,
  `requested_shift_id` INTEGER NOT NULL,
  `requested_date` DATE NOT NULL,
  `reason` VARCHAR(255) NOT NULL,
  `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  `reviewed_by_id` INTEGER NULL,
  `reviewed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `shift_change_requests_status_requested_date_idx` (`status`, `requested_date`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `employee_documents` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `employee_id` INTEGER NOT NULL,
  `title` VARCHAR(140) NOT NULL,
  `document_type` VARCHAR(60) NOT NULL,
  `file_url` VARCHAR(500) NOT NULL,
  `uploaded_by_id` INTEGER NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `deleted_at` DATETIME(3) NULL,
  INDEX `employee_documents_employee_id_deleted_at_idx` (`employee_id`, `deleted_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `attendance_corrections`
  ADD CONSTRAINT `attendance_corrections_attendance_id_fkey` FOREIGN KEY (`attendance_id`) REFERENCES `attendance`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `attendance_corrections_employee_id_fkey` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `shift_change_requests`
  ADD CONSTRAINT `shift_change_requests_employee_id_fkey` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `shift_change_requests_requested_shift_id_fkey` FOREIGN KEY (`requested_shift_id`) REFERENCES `shifts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `employee_documents`
  ADD CONSTRAINT `employee_documents_employee_id_fkey` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
