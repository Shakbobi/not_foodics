import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middleware/auth';
import { UserRole, OrderStatus } from '@prisma/client';

const router = Router();
router.use(authenticate, authorize(UserRole.OWNER, UserRole.MANAGER));

// GET /reports/dashboard?branchId=&date=
router.get('/dashboard', async (req: Request, res: Response) => {
  const branchId = (req.query.branchId as string) ?? req.user!.branchId;
  const dateStr = (req.query.date as string) ?? new Date().toISOString().split('T')[0];
  const date = new Date(dateStr);
  const dayStart = new Date(date.setHours(0, 0, 0, 0));
  const dayEnd = new Date(date.setHours(23, 59, 59, 999));

  const where = {
    ...(branchId ? { branchId } : {}),
    status: OrderStatus.COMPLETED,
    createdAt: { gte: dayStart, lte: dayEnd },
  };

  const orders = await prisma.order.findMany({
    where,
    include: { items: { include: { product: true } } },
  });

  const totalSalesToday = orders.reduce((s, o) => s + o.total, 0);
  const orderCountToday = orders.length;
  const averageOrderValue = orderCountToday > 0 ? totalSalesToday / orderCountToday : 0;

  // Top products
  const productMap: Record<string, { productName: string; count: number; revenue: number }> = {};
  for (const order of orders) {
    for (const item of order.items) {
      if (!productMap[item.productId]) {
        productMap[item.productId] = { productName: item.product.name, count: 0, revenue: 0 };
      }
      productMap[item.productId].count += item.quantity;
      productMap[item.productId].revenue += item.unitPrice * item.quantity;
    }
  }
  const topProducts = Object.values(productMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Sales by hour
  const salesByHour: { hour: number; total: number }[] = Array.from({ length: 24 }, (_, i) => ({
    hour: i,
    total: 0,
  }));
  for (const order of orders) {
    const hour = new Date(order.createdAt).getHours();
    salesByHour[hour].total += order.total;
  }

  res.json({
    success: true,
    data: {
      totalSalesToday,
      orderCountToday,
      averageOrderValue,
      topProducts,
      salesByHour,
    },
  });
});

// GET /reports/sales?branchId=&from=&to=
router.get('/sales', async (req: Request, res: Response) => {
  const branchId = (req.query.branchId as string) ?? req.user!.branchId;
  const from = req.query.from ? new Date(String(req.query.from)) : new Date(Date.now() - 30 * 86400000);
  const to = req.query.to ? new Date(String(req.query.to)) : new Date();
  to.setHours(23, 59, 59, 999);

  const orders = await prisma.order.findMany({
    where: {
      ...(branchId ? { branchId } : {}),
      status: OrderStatus.COMPLETED,
      createdAt: { gte: from, lte: to },
    },
    orderBy: { createdAt: 'asc' },
  });

  // Group by date
  const byDate: Record<string, { orderCount: number; subtotal: number; tax: number; discount: number; total: number }> = {};
  for (const order of orders) {
    const key = order.createdAt.toISOString().split('T')[0];
    if (!byDate[key]) byDate[key] = { orderCount: 0, subtotal: 0, tax: 0, discount: 0, total: 0 };
    byDate[key].orderCount++;
    byDate[key].subtotal += order.subtotal;
    byDate[key].tax += order.tax;
    byDate[key].discount += order.discount;
    byDate[key].total += order.total;
  }

  const rows = Object.entries(byDate).map(([date, stats]) => ({ date, ...stats }));
  const summary = {
    totalOrders: orders.length,
    totalRevenue: orders.reduce((s, o) => s + o.total, 0),
    totalTax: orders.reduce((s, o) => s + o.tax, 0),
    totalDiscount: orders.reduce((s, o) => s + o.discount, 0),
  };

  res.json({ success: true, data: { rows, summary } });
});

// GET /reports/products?branchId=&from=&to=
router.get('/products', async (req: Request, res: Response) => {
  const branchId = (req.query.branchId as string) ?? req.user!.branchId;
  const from = req.query.from ? new Date(String(req.query.from)) : new Date(Date.now() - 30 * 86400000);
  const to = req.query.to ? new Date(String(req.query.to)) : new Date();
  to.setHours(23, 59, 59, 999);

  const items = await prisma.orderItem.findMany({
    where: {
      order: {
        ...(branchId ? { branchId } : {}),
        status: OrderStatus.COMPLETED,
        createdAt: { gte: from, lte: to },
      },
    },
    include: { product: { include: { category: true } } },
  });

  const byProduct: Record<
    string,
    { productName: string; category: string; quantitySold: number; revenue: number; cost: number; profit: number }
  > = {};

  for (const item of items) {
    if (!byProduct[item.productId]) {
      byProduct[item.productId] = {
        productName: item.product.name,
        category: item.product.category.name,
        quantitySold: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
      };
    }
    byProduct[item.productId].quantitySold += item.quantity;
    byProduct[item.productId].revenue += item.unitPrice * item.quantity;
    byProduct[item.productId].cost += item.product.cost * item.quantity;
    byProduct[item.productId].profit +=
      (item.unitPrice - item.product.cost) * item.quantity;
  }

  const rows = Object.values(byProduct).sort((a, b) => b.revenue - a.revenue);
  res.json({ success: true, data: rows });
});

export default router;
