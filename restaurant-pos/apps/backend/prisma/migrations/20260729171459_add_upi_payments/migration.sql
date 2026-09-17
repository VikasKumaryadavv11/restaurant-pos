-- CreateTable
CREATE TABLE `upi_payments` (
    `id` VARCHAR(191) NOT NULL,
    `billId` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(100) NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `upiId` VARCHAR(100) NOT NULL,
    `merchantName` VARCHAR(200) NOT NULL,
    `transactionRef` VARCHAR(100) NOT NULL,
    `qrData` TEXT NOT NULL,
    `qrImageBase64` LONGTEXT NOT NULL,
    `status` ENUM('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `providerTxnId` VARCHAR(200) NULL,
    `paidAt` DATETIME(3) NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `webhookVerified` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `upi_payments_billId_key`(`billId`),
    UNIQUE INDEX `upi_payments_transactionRef_key`(`transactionRef`),
    INDEX `upi_payments_billId_idx`(`billId`),
    INDEX `upi_payments_transactionRef_idx`(`transactionRef`),
    INDEX `upi_payments_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_logs` (
    `id` VARCHAR(191) NOT NULL,
    `upiPaymentId` VARCHAR(191) NOT NULL,
    `event` VARCHAR(100) NOT NULL,
    `details` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `payment_logs_upiPaymentId_idx`(`upiPaymentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_webhooks` (
    `id` VARCHAR(191) NOT NULL,
    `upiPaymentId` VARCHAR(191) NULL,
    `provider` VARCHAR(50) NOT NULL,
    `payload` JSON NOT NULL,
    `signature` VARCHAR(500) NULL,
    `isVerified` BOOLEAN NOT NULL DEFAULT false,
    `isProcessed` BOOLEAN NOT NULL DEFAULT false,
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `payment_webhooks_upiPaymentId_idx`(`upiPaymentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `upi_payments` ADD CONSTRAINT `upi_payments_billId_fkey` FOREIGN KEY (`billId`) REFERENCES `bills`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_logs` ADD CONSTRAINT `payment_logs_upiPaymentId_fkey` FOREIGN KEY (`upiPaymentId`) REFERENCES `upi_payments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_webhooks` ADD CONSTRAINT `payment_webhooks_upiPaymentId_fkey` FOREIGN KEY (`upiPaymentId`) REFERENCES `upi_payments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
