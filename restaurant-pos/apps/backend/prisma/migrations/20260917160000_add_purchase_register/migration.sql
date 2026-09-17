-- CreateTable
CREATE TABLE `purchase_register_items` (
    `id` VARCHAR(191) NOT NULL,
    `branchId` VARCHAR(191) NOT NULL,
    `productName` VARCHAR(200) NOT NULL,
    `category` VARCHAR(100) NOT NULL,
    `supplierName` VARCHAR(200) NOT NULL,
    `purchaseDate` DATETIME(3) NOT NULL,
    `quantity` DECIMAL(10, 3) NOT NULL,
    `unit` VARCHAR(50) NOT NULL,
    `pricePerUnit` DECIMAL(10, 2) NOT NULL,
    `totalAmount` DECIMAL(10, 2) NOT NULL,
    `paymentMethod` ENUM('CASH', 'CARD', 'UPI', 'WALLET', 'SPLIT') NOT NULL DEFAULT 'CASH',
    `notes` TEXT NULL,
    `productImage` VARCHAR(500) NULL,
    `billImage` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `purchase_register_items_branchId_idx`(`branchId`),
    INDEX `purchase_register_items_purchaseDate_idx`(`purchaseDate`),
    INDEX `purchase_register_items_category_idx`(`category`),
    INDEX `purchase_register_items_supplierName_idx`(`supplierName`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `purchase_register_items` ADD CONSTRAINT `purchase_register_items_branchId_fkey`
  FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
