-- Phase 14: Extended System Settings (order numbering, receipt header, reservation duration, kitchen stations, notifications) & User Preferences
ALTER TABLE `users`
  ADD COLUMN `preferences_json` JSON NULL AFTER `last_login_at`;

ALTER TABLE `system_settings`
  ADD COLUMN `order_number_prefix` VARCHAR(16) NOT NULL DEFAULT 'ORD' AFTER `stock_consumption_trigger`,
  ADD COLUMN `receipt_number_prefix` VARCHAR(16) NOT NULL DEFAULT 'RCP' AFTER `order_number_prefix`,
  ADD COLUMN `receipt_header` VARCHAR(255) NULL AFTER `receipt_number_prefix`,
  ADD COLUMN `default_reservation_duration` INT NOT NULL DEFAULT 90 AFTER `receipt_footer`,
  ADD COLUMN `kitchen_stations_json` JSON NULL AFTER `default_reservation_duration`,
  ADD COLUMN `notification_settings_json` JSON NULL AFTER `kitchen_stations_json`;
