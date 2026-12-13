-- Phase 07: Add menu item sold-out flag, modifier type (toppings/modifiers), and recipe versioning

ALTER TABLE `menu_items`
  ADD COLUMN `is_sold_out` BOOLEAN NOT NULL DEFAULT false AFTER `is_available`;

ALTER TABLE `modifiers`
  ADD COLUMN `modifier_type` VARCHAR(30) NOT NULL DEFAULT 'MODIFIER' AFTER `name`;

ALTER TABLE `recipes`
  ADD COLUMN `version_number` INTEGER NOT NULL DEFAULT 1 AFTER `menu_item_id`,
  ADD COLUMN `estimated_cost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00 AFTER `yield_quantity`;

CREATE TABLE `recipe_versions` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `recipe_id` INTEGER NOT NULL,
  `version_number` INTEGER NOT NULL,
  `yield_quantity` DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
  `estimated_cost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  `instructions` TEXT NULL,
  `ingredients_json` JSON NOT NULL,
  `change_notes` VARCHAR(255) NULL,
  `created_by_id` INTEGER NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `recipe_versions_recipe_id_version_number_key` (`recipe_id`, `version_number`),
  INDEX `recipe_versions_recipe_id_created_at_idx` (`recipe_id`, `created_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `recipe_versions`
  ADD CONSTRAINT `recipe_versions_recipe_id_fkey`
  FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
