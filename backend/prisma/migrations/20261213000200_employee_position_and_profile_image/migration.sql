-- Phase 05: Add employee job position and profile image URL

ALTER TABLE `employees`
  ADD COLUMN `position` VARCHAR(100) NULL AFTER `full_name`,
  ADD COLUMN `profile_image_url` VARCHAR(500) NULL AFTER `position`;
