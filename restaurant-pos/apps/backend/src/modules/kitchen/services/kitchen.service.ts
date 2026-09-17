import { prisma } from '../../../config/database';
import { AppError } from '../../../middleware/errorHandler';
import { io } from '../../../server';

export const kitchenService = {
  async getLiveOrders(branchId: string) {
    return prisma.kOT.findMany({
      where: {
        status: { in: ['PENDING', 'PREPARING'] },
        order: { branchId, status: { in: ['CONFIRMED', 'PREPARING'] } },
      },
      include: {
        order: {
          include: {
            items: { include: { menuItem: true, variant: true, addons: { include: { addon: true } } } },
            table: { include: { floor: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  async updateKOTStatus(kotId: string, status: 'PREPARING' | 'READY' | 'DELIVERED') {
    const kot = await prisma.kOT.findUnique({ where: { id: kotId }, include: { order: true } });
    if (!kot) throw new AppError('KOT not found', 404);

    const updateData: any = { status };
    if (status === 'READY') updateData.readyAt = new Date();

    const updated = await prisma.kOT.update({ where: { id: kotId }, data: updateData });

    // Notify front-of-house
    io.to(`branch:${kot.order.branchId}`).emit('kot-status-updated', {
      kotId,
      kotNumber: kot.kotNumber,
      status,
      orderId: kot.orderId,
    });

    // If all KOTs for order are ready, update order status
    if (status === 'READY') {
      const pendingKots = await prisma.kOT.count({
        where: { orderId: kot.orderId, status: { in: ['PENDING', 'PREPARING'] } },
      });
      if (pendingKots === 0) {
        await prisma.order.update({ where: { id: kot.orderId }, data: { status: 'READY' } });
        io.to(`branch:${kot.order.branchId}`).emit('order-ready', { orderId: kot.orderId });
      }
    }

    return updated;
  },

  async updateItemStatus(orderItemId: string, kotStatus: 'PREPARING' | 'READY') {
    return prisma.orderItem.update({ where: { id: orderItemId }, data: { kotStatus } });
  },
};
