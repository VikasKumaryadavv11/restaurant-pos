import { prisma } from '../../../config/database';
import { cache } from '../../../config/redis';

type BillRow = {
  id: string;
  createdAt: Date;
  totalAmount: unknown;
  cgst: unknown;
  sgst: unknown;
  discount: unknown;
  payments: { method: string; amount: unknown }[];
};

type TaxBillRow = {
  billNumber: string;
  createdAt: Date;
  subtotal: unknown;
  cgst: unknown;
  sgst: unknown;
  igst: unknown;
  totalAmount: unknown;
};

type TopItem = { menuItemId: string; _sum: { quantity: number | null } };

type ItemSalesRow = {
  menuItemId: string;
  _sum: { quantity: number | null; totalPrice: unknown };
};

type ExpenseRow = {
  amount: unknown;
  category: { name: string };
};

export const reportsService = {
  async getDashboard(branchId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - 6);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const cacheKey = `reports:dashboard:${branchId}:${today.toISOString().split('T')[0]}`;
    const cached = await cache.get(cacheKey);
    if (cached) return cached;

    const [todaySales, weeklySales, monthlySales, todayOrders, pendingOrders, kitchenOrders, activeOrders, availableTables, occupiedTables, totalMenuItems, topItems, recentOrders, lowStock] = await Promise.all([
      prisma.bill.aggregate({ where: { createdAt: { gte: today, lt: tomorrow }, status: 'PAID', order: { branchId } }, _sum: { totalAmount: true }, _count: true }),
      prisma.bill.aggregate({ where: { createdAt: { gte: weekStart, lt: tomorrow }, status: 'PAID', order: { branchId } }, _sum: { totalAmount: true }, _count: true }),
      prisma.bill.aggregate({ where: { createdAt: { gte: monthStart, lt: tomorrow }, status: 'PAID', order: { branchId } }, _sum: { totalAmount: true }, _count: true }),
      prisma.order.count({ where: { branchId, createdAt: { gte: today, lt: tomorrow } } }),
      prisma.order.count({ where: { branchId, status: { in: ['PENDING', 'CONFIRMED'] } } }),
      prisma.order.count({ where: { branchId, status: 'PREPARING' } }),
      prisma.order.count({ where: { branchId, status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'] } } }),
      prisma.table.count({ where: { floor: { branchId }, isActive: true, status: 'AVAILABLE' } }),
      prisma.table.count({ where: { floor: { branchId }, isActive: true, status: 'OCCUPIED' } }),
      prisma.menuItem.count(),
      prisma.orderItem.groupBy({ by: ['menuItemId'], where: { order: { branchId, createdAt: { gte: today, lt: tomorrow } } }, _sum: { quantity: true }, orderBy: { _sum: { quantity: 'desc' } }, take: 5 }),
      prisma.order.findMany({ where: { branchId }, include: { items: { include: { menuItem: { select: { name: true } } } }, table: true }, orderBy: { createdAt: 'desc' }, take: 8 }),
      prisma.rawMaterial.findMany({ where: { isActive: true } }).then((mats) => mats.filter((m) => Number(m.currentStock) <= Number(m.minStock))).catch(() => []),
    ]);

    // Weekly chart — last 7 days
    const weeklyChart: { date: string; revenue: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dEnd = new Date(d);
      dEnd.setDate(d.getDate() + 1);
      const agg = await prisma.bill.aggregate({ where: { createdAt: { gte: d, lt: dEnd }, status: 'PAID', order: { branchId } }, _sum: { totalAmount: true } });
      weeklyChart.push({ date: d.toISOString().split('T')[0], revenue: Number(agg._sum.totalAmount ?? 0) });
    }

    const topItemsWithNames = await Promise.all(
      topItems.map(async (item: TopItem) => {
        const menuItem = await prisma.menuItem.findUnique({ where: { id: item.menuItemId }, select: { name: true } });
        return { menuItemId: item.menuItemId, name: menuItem?.name, quantity: item._sum.quantity };
      })
    );

    const result = {
      todayRevenue: Number(todaySales._sum.totalAmount ?? 0),
      todayBills: todaySales._count,
      weeklyRevenue: Number(weeklySales._sum.totalAmount ?? 0),
      weeklyBills: weeklySales._count,
      monthlyRevenue: Number(monthlySales._sum.totalAmount ?? 0),
      monthlyBills: monthlySales._count,
      todayOrders,
      pendingOrders,
      kitchenOrders,
      activeOrders,
      availableTables,
      occupiedTables,
      totalMenuItems,
      topItems: topItemsWithNames,
      recentOrders,
      weeklyChart,
      lowStockCount: lowStock.length,
    };

    await cache.set(cacheKey, result, 120);
    return result;
  },

  async getSalesReport(branchId: string, startDate: Date, endDate: Date) {
    const cacheKey = `reports:sales:${branchId}:${startDate.toISOString()}:${endDate.toISOString()}`;
    const cached = await cache.get(cacheKey);
    if (cached) return cached;

    const bills = await prisma.bill.findMany({
      where: { createdAt: { gte: startDate, lte: endDate }, status: 'PAID', order: { branchId } },
      include: { payments: true },
      orderBy: { createdAt: 'asc' },
    });

    type DayGroup = { date: string; revenue: number; bills: number; tax: number; discount: number };

    const grouped = bills.reduce((acc: Record<string, DayGroup>, bill: BillRow) => {
      const date = bill.createdAt.toISOString().split('T')[0];
      if (!acc[date]) acc[date] = { date, revenue: 0, bills: 0, tax: 0, discount: 0 };
      acc[date].revenue += Number(bill.totalAmount);
      acc[date].bills += 1;
      acc[date].tax += Number(bill.cgst) + Number(bill.sgst);
      acc[date].discount += Number(bill.discount);
      return acc;
    }, {});

    const result = {
      totalRevenue: bills.reduce((s: number, b: BillRow) => s + Number(b.totalAmount), 0),
      totalBills: bills.length,
      totalTax: bills.reduce((s: number, b: BillRow) => s + Number(b.cgst) + Number(b.sgst), 0),
      totalDiscount: bills.reduce((s: number, b: BillRow) => s + Number(b.discount), 0),
      avgBillValue: bills.length
        ? bills.reduce((s: number, b: BillRow) => s + Number(b.totalAmount), 0) / bills.length
        : 0,
      byPaymentMethod: bills
        .flatMap((b: BillRow) => b.payments)
        .reduce((acc: Record<string, number>, p: { method: string; amount: unknown }) => {
          acc[p.method] = (acc[p.method] ?? 0) + Number(p.amount);
          return acc;
        }, {}),
      daily: Object.values(grouped),
    };

    await cache.set(cacheKey, result, 600);
    return result;
  },

  async getTaxReport(branchId: string, startDate: Date, endDate: Date) {
    const bills = await prisma.bill.findMany({
      where: { createdAt: { gte: startDate, lte: endDate }, status: 'PAID', order: { branchId } },
      select: {
        billNumber: true,
        createdAt: true,
        subtotal: true,
        cgst: true,
        sgst: true,
        igst: true,
        totalAmount: true,
      },
    });

    return {
      bills,
      totals: {
        subtotal: bills.reduce((s: number, b: TaxBillRow) => s + Number(b.subtotal), 0),
        cgst: bills.reduce((s: number, b: TaxBillRow) => s + Number(b.cgst), 0),
        sgst: bills.reduce((s: number, b: TaxBillRow) => s + Number(b.sgst), 0),
        igst: bills.reduce((s: number, b: TaxBillRow) => s + Number(b.igst), 0),
        total: bills.reduce((s: number, b: TaxBillRow) => s + Number(b.totalAmount), 0),
      },
    };
  },

  async getItemSalesReport(branchId: string, startDate: Date, endDate: Date) {
    const items = await prisma.orderItem.groupBy({
      by: ['menuItemId'],
      where: {
        order: { branchId, createdAt: { gte: startDate, lte: endDate }, status: 'COMPLETED' },
      },
      _sum: { quantity: true, totalPrice: true },
      orderBy: { _sum: { totalPrice: 'desc' } },
    });

    return Promise.all(
      items.map(async (item: ItemSalesRow) => {
        const menuItem = await prisma.menuItem.findUnique({
          where: { id: item.menuItemId },
          select: { name: true, category: { select: { name: true } } },
        });
        return { ...item, name: menuItem?.name, category: menuItem?.category?.name };
      })
    );
  },

  async getCategorySalesReport(branchId: string, startDate: Date, endDate: Date) {
    const items = await prisma.orderItem.findMany({
      where: {
        order: { branchId, createdAt: { gte: startDate, lte: endDate }, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
      },
      select: { quantity: true, totalPrice: true, menuItem: { select: { category: { select: { name: true } } } } },
    });
    const grouped = new Map<string, { category: string; quantity: number; revenue: number }>();
    for (const item of items) {
      const category = item.menuItem.category.name;
      const row = grouped.get(category) ?? { category, quantity: 0, revenue: 0 };
      row.quantity += item.quantity;
      row.revenue += Number(item.totalPrice);
      grouped.set(category, row);
    }
    return [...grouped.values()].sort((a, b) => b.revenue - a.revenue);
  },

  async getExpenseReport(branchId: string, startDate: Date, endDate: Date) {
    const expenses = await prisma.expense.findMany({
      where: { branchId, expenseDate: { gte: startDate, lte: endDate } },
      include: { category: true },
      orderBy: { expenseDate: 'desc' },
    });

    const byCategory = expenses.reduce((acc: Record<string, number>, e: ExpenseRow) => {
      const cat = e.category.name;
      acc[cat] = (acc[cat] ?? 0) + Number(e.amount);
      return acc;
    }, {});

    return {
      expenses,
      total: expenses.reduce((s: number, e: ExpenseRow) => s + Number(e.amount), 0),
      byCategory,
    };
  },
};
