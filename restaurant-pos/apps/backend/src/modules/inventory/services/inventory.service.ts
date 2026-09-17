import { prisma } from '../../../config/database';
import { AppError } from '../../../middleware/errorHandler';
import { io } from '../../../server';

export const inventoryService = {
  async adjustStock(rawMaterialId: string, type: 'IN' | 'OUT' | 'WASTAGE' | 'ADJUSTMENT', quantity: number, notes?: string) {
    const material = await prisma.rawMaterial.findUnique({ where: { id: rawMaterialId } });
    if (!material) throw new AppError('Raw material not found', 404);

    const currentStock = Number(material.currentStock);
    let newStock: number;

    if (type === 'IN' || type === 'ADJUSTMENT') {
      newStock = type === 'IN' ? currentStock + quantity : quantity;
    } else {
      newStock = currentStock - quantity;
      if (newStock < 0) throw new AppError('Insufficient stock', 400);
    }

    const [updated] = await prisma.$transaction([
      prisma.rawMaterial.update({ where: { id: rawMaterialId }, data: { currentStock: newStock } }),
      prisma.stockMovement.create({
        data: { rawMaterialId, type, quantity, balanceAfter: newStock, notes },
      }),
    ]);

    // Low stock alert
    if (newStock <= Number(material.minStock)) {
      io.emit('low-stock-alert', { material: { id: material.id, name: material.name, currentStock: newStock, minStock: material.minStock } });
    }

    return updated;
  },

  async receivePurchaseOrder(purchaseOrderId: string) {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: purchaseOrderId },
      include: { items: true },
    });
    if (!po) throw new AppError('Purchase order not found', 404);
    if (po.status === 'RECEIVED') throw new AppError('Purchase order already received', 400);

    await prisma.$transaction(async (tx) => {
      for (const item of po.items) {
        const material = await tx.rawMaterial.findUnique({ where: { id: item.rawMaterialId } });
        if (!material) continue;
        const newStock = Number(material.currentStock) + Number(item.quantity);
        await tx.rawMaterial.update({ where: { id: item.rawMaterialId }, data: { currentStock: newStock } });
        await tx.stockMovement.create({
          data: {
            rawMaterialId: item.rawMaterialId,
            type: 'IN',
            quantity: Number(item.quantity),
            balanceAfter: newStock,
            reference: `PO-${po.poNumber}`,
          },
        });
      }
      await tx.purchaseOrder.update({ where: { id: purchaseOrderId }, data: { status: 'RECEIVED', receivedAt: new Date() } });
    });

    return prisma.purchaseOrder.findUnique({ where: { id: purchaseOrderId }, include: { items: true } });
  },

  async getLowStockItems() {
    const materials = await prisma.rawMaterial.findMany({
      where: { isActive: true },
    });
    return materials.filter((m) => Number(m.currentStock) <= Number(m.minStock));
  },

  async getStockReport(rawMaterialId?: string, startDate?: Date, endDate?: Date) {
    const where: any = {};
    if (rawMaterialId) where.rawMaterialId = rawMaterialId;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = startDate;
      if (endDate) where.createdAt.lte = endDate;
    }

    return prisma.stockMovement.findMany({
      where,
      include: { rawMaterial: true },
      orderBy: { createdAt: 'desc' },
    });
  },
};
