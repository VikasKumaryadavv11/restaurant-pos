import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database';
import { AppError } from '../../../middleware/errorHandler';
import { generateOrderNumber, generateKOTNumber } from '../../../utils/generators';
import { cache } from '../../../config/redis';
import { io } from '../../../server';

type TxClient = Prisma.TransactionClient;

interface OrderItemInput {
  menuItemId: string;
  variantId?: string;
  quantity: number;
  notes?: string;
  addons?: { addonId: string; quantity: number }[];
}

interface CreateOrderInput {
  branchId: string;
  tableId?: string;
  customerId?: string;
  userId: string;
  type: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY' | 'ONLINE' | 'QR';
  guestCount?: number;
  notes?: string;
  items: OrderItemInput[];
}

export const orderService = {
  async create(input: CreateOrderInput) {
    if (input.type === 'DINE_IN' && !input.tableId) throw new AppError('Select an available table for dine-in', 400);
    if (input.tableId) {
      const table = await prisma.table.findUnique({ where: { id: input.tableId }, include: { floor: true } });
      if (!table || !table.isActive || table.floor.branchId !== input.branchId) throw new AppError('Table not found for this branch', 404);
      if (table.status !== 'AVAILABLE') throw new AppError('Table is not available', 409);
    }
    const orderNumber = await generateOrderNumber();

    // Validate and price items
    const pricedItems = await Promise.all(
      input.items.map(async (item) => {
        const menuItem = await prisma.menuItem.findUnique({
          where: { id: item.menuItemId, isAvailable: true },
          include: { variants: true, addons: true },
        });
        if (!menuItem) throw new AppError(`Menu item not found: ${item.menuItemId}`, 404);

        let unitPrice = Number(menuItem.basePrice);
        if (item.variantId) {
          const variant = menuItem.variants.find((v: { id: string; price: unknown }) => v.id === item.variantId);
          if (!variant) throw new AppError('Variant not found', 404);
          unitPrice = Number(variant.price);
        }

        const addonTotal = (item.addons ?? []).reduce((sum, a) => {
          const addon = menuItem.addons.find((ad: { id: string; price: unknown }) => ad.id === a.addonId);
          if (!addon) throw new AppError(`Addon not found: ${a.addonId}`, 404);
          return sum + Number(addon.price) * a.quantity;
        }, 0);

        const taxAmount = (unitPrice + addonTotal) * item.quantity * (Number(menuItem.taxRate) / 100);
        const totalPrice = (unitPrice + addonTotal) * item.quantity + taxAmount;

        return { ...item, unitPrice, taxRate: Number(menuItem.taxRate), taxAmount, totalPrice, addonTotal };
      })
    );

    const subtotal = pricedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity + i.addonTotal * i.quantity, 0);
    const taxAmount = pricedItems.reduce((sum, i) => sum + i.taxAmount, 0);
    const totalAmount = subtotal + taxAmount;

    const order = await prisma.$transaction(async (tx: TxClient) => {
      const newOrder = await tx.order.create({
        data: {
          branchId: input.branchId,
          tableId: input.tableId,
          customerId: input.customerId,
          userId: input.userId,
          orderNumber,
          type: input.type,
          guestCount: input.guestCount ?? 1,
          notes: input.notes,
          subtotal,
          taxAmount,
          totalAmount,
          items: {
            create: pricedItems.map((item) => ({
              menuItemId: item.menuItemId,
              variantId: item.variantId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              taxRate: item.taxRate,
              taxAmount: item.taxAmount,
              totalPrice: item.totalPrice,
              notes: item.notes,
              addons: item.addons?.length
                ? {
                    create: item.addons.map((a) => ({
                      addonId: a.addonId,
                      quantity: a.quantity,
                      price: 0, // will be set from addon
                    })),
                  }
                : undefined,
            })),
          },
        },
        include: { items: { include: { menuItem: true } }, table: true },
      });

      // Update table status
      if (input.tableId) {
        const result = await tx.table.updateMany({ where: { id: input.tableId, status: 'AVAILABLE' }, data: { status: 'OCCUPIED' } });
        if (result.count !== 1) throw new AppError('Table is no longer available', 409);
      }

      // Create KOT
      const kotNumber = await generateKOTNumber();
      await tx.kOT.create({ data: { orderId: newOrder.id, kotNumber } });

      return newOrder;
    });

    // Emit to kitchen via Socket.IO
    io.to(`branch:${input.branchId}`).emit('new-order', { order });
    io.to(`kitchen:${input.branchId}`).emit('new-kot', { orderId: order.id, orderNumber });

    await cache.invalidatePattern(`orders:${input.branchId}:*`);
    return order;
  },

  async addItems(orderId: string, items: OrderItemInput[], userId: string) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError('Order not found', 404);
    if (['COMPLETED', 'CANCELLED'].includes(order.status)) {
      throw new AppError('Cannot add items to a completed or cancelled order', 400);
    }

    // Price each item
    const pricedItems = await Promise.all(
      items.map(async (item) => {
        const menuItem = await prisma.menuItem.findUnique({
          where: { id: item.menuItemId, isAvailable: true },
        });
        if (!menuItem) throw new AppError(`Menu item not found: ${item.menuItemId}`, 404);
        const unitPrice = Number(menuItem.basePrice);
        const taxAmount = unitPrice * item.quantity * (Number(menuItem.taxRate) / 100);
        const totalPrice = unitPrice * item.quantity + taxAmount;
        return { ...item, unitPrice, taxRate: Number(menuItem.taxRate), taxAmount, totalPrice };
      })
    );

    const addedSubtotal = pricedItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const addedTax = pricedItems.reduce((s, i) => s + i.taxAmount, 0);

    const kotNumber = await generateKOTNumber();
    await prisma.$transaction(async (tx: TxClient) => {
      await tx.orderItem.createMany({
        data: pricedItems.map((item) => ({
          orderId,
          menuItemId: item.menuItemId,
          variantId: item.variantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          taxRate: item.taxRate,
          taxAmount: item.taxAmount,
          totalPrice: item.totalPrice,
          notes: item.notes,
        })),
      });
      await tx.kOT.create({ data: { orderId, kotNumber } });
      // Update order totals
      await tx.order.update({
        where: { id: orderId },
        data: {
          subtotal: { increment: addedSubtotal },
          taxAmount: { increment: addedTax },
          totalAmount: { increment: addedSubtotal + addedTax },
        },
      });
    });

    io.to(`kitchen:${order.branchId}`).emit('new-kot', { orderId, kotNumber });
    return prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  },

  async updateStatus(orderId: string, status: string) {
    if (!['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'CANCELLED', 'REFUNDED'].includes(status)) {
      throw new AppError('Invalid order status', 400);
    }
    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status: status as any },
      include: { table: true },
    });

    if (status === 'COMPLETED' || status === 'CANCELLED') {
      if (order.tableId) {
        await prisma.table.update({ where: { id: order.tableId }, data: { status: 'AVAILABLE' } });
      }
    }

    io.to(`branch:${order.branchId}`).emit('order-status-updated', { orderId, status });
    await cache.invalidatePattern(`orders:${order.branchId}:*`);
    await cache.invalidatePattern('reports:*');
    return order;
  },

  async transferTable(orderId: string, newTableId: string) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new AppError('Order not found', 404);

    const newTable = await prisma.table.findUnique({ where: { id: newTableId } });
    if (!newTable || newTable.status !== 'AVAILABLE') throw new AppError('Table not available', 400);

    return prisma.$transaction(async (tx: TxClient) => {
      if (order.tableId) await tx.table.update({ where: { id: order.tableId }, data: { status: 'AVAILABLE' } });
      await tx.table.update({ where: { id: newTableId }, data: { status: 'OCCUPIED' } });
      return tx.order.update({ where: { id: orderId }, data: { tableId: newTableId } });
    });
  },

  async getOrders(branchId: string, filters: { status?: string; type?: string; date?: string; page?: number; limit?: number }) {
    const { status, type, date, page = 1, limit = 20 } = filters;
    const cacheKey = `orders:${branchId}:${JSON.stringify(filters)}`;
    const cached = await cache.get(cacheKey);
    if (cached) return cached;

    const where: any = { branchId };
    if (status) where.status = status;
    if (type) where.type = type;
    if (date) {
      const start = new Date(date);
      const end = new Date(date);
      end.setDate(end.getDate() + 1);
      where.createdAt = { gte: start, lt: end };
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: { items: { include: { menuItem: true } }, table: true, customer: true, bill: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    const result = { orders, total, page, limit, totalPages: Math.ceil(total / limit) };
    await cache.set(cacheKey, result, 30);
    return result;
  },
};
