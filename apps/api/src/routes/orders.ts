import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { OrderType, OrderStatus, PaymentMethod, TableStatus } from '@prisma/client';
import { Server as SocketServer } from 'socket.io';

const router = Router();
router.use(authenticate);

// Injected from the main app
let io: SocketServer | undefined;
export function setSocketServer(socketIo: SocketServer) {
  io = socketIo;
}

const orderItemSchema = z.object({
  productId: z.string(),
  quantity: z.number().int().positive(),
  notes: z.string().optional(),
  modifierIds: z.array(z.string()).default([]),
});

const createOrderSchema = z.object({
  branchId: z.string(),
  tableId: z.string().optional(),
  type: z.nativeEnum(OrderType).default(OrderType.TAKEAWAY),
  items: z.array(orderItemSchema).min(1),
  discount: z.number().min(0).default(0),
});

async function computeOrderTotals(
  items: z.infer<typeof orderItemSchema>[],
  discount: number,
  taxRate: number,
) {
  let subtotal = 0;
  const enrichedItems = [];

  for (const item of items) {
    const product = await prisma.product.findUnique({ where: { id: item.productId } });
    if (!product) throw new AppError(404, `Product ${item.productId} not found`);

    let modifierTotal = 0;
    const modifiers = [];
    for (const modId of item.modifierIds) {
      const modifier = await prisma.modifier.findUnique({ where: { id: modId } });
      if (modifier) {
        modifierTotal += modifier.priceDelta;
        modifiers.push({ modifierId: modId, price: modifier.priceDelta });
      }
    }

    const unitPrice = product.price + modifierTotal;
    subtotal += unitPrice * item.quantity;
    enrichedItems.push({ ...item, unitPrice, modifiers, product });
  }

  const tax = (subtotal - discount) * (taxRate / 100);
  const total = subtotal - discount + tax;

  return { subtotal, tax, total, enrichedItems };
}

// GET /orders
router.get('/', async (req: Request, res: Response) => {
  const { branchId, status, type, date, page = '1', limit = '20' } = req.query;
  const skip = (parseInt(String(page)) - 1) * parseInt(String(limit));

  const where: any = {};
  if (branchId) where.branchId = String(branchId);
  if (status) where.status = String(status);
  if (type) where.type = String(type);
  if (date) {
    const d = new Date(String(date));
    where.createdAt = {
      gte: new Date(d.setHours(0, 0, 0, 0)),
      lte: new Date(d.setHours(23, 59, 59, 999)),
    };
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        items: { include: { product: true, modifiers: { include: { modifier: true } } } },
        table: true,
        createdBy: { select: { name: true } },
        payment: true,
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: parseInt(String(limit)),
    }),
    prisma.order.count({ where }),
  ]);

  res.json({
    success: true,
    data: orders.map(mapOrder),
    total,
    page: parseInt(String(page)),
    limit: parseInt(String(limit)),
  });
});

// GET /orders/:id
router.get('/:id', async (req: Request, res: Response) => {
  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: {
      items: { include: { product: true, modifiers: { include: { modifier: true } } } },
      table: true,
      createdBy: { select: { name: true } },
      payment: true,
    },
  });
  if (!order) throw new AppError(404, 'Order not found');
  res.json({ success: true, data: mapOrder(order) });
});

// POST /orders
router.post('/', async (req: Request, res: Response) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Validation failed', details: parsed.error.flatten() });
    return;
  }

  const { branchId, tableId, type, items, discount } = parsed.data;
  const branch = await prisma.branch.findUnique({
    where: { id: branchId },
    include: { business: true },
  });
  if (!branch) throw new AppError(404, 'Branch not found');

  const { subtotal, tax, total, enrichedItems } = await computeOrderTotals(
    items,
    discount,
    branch.business.taxRate,
  );

  const order = await prisma.order.create({
    data: {
      branchId,
      tableId,
      type,
      status: OrderStatus.PENDING,
      subtotal,
      tax,
      discount,
      total,
      createdById: req.user!.userId,
      items: {
        create: enrichedItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          notes: item.notes,
          modifiers: {
            create: item.modifiers,
          },
        })),
      },
    },
    include: {
      items: { include: { product: true, modifiers: { include: { modifier: true } } } },
      table: true,
      createdBy: { select: { name: true } },
      payment: true,
    },
  });

  // Update table status
  if (tableId) {
    await prisma.table.update({
      where: { id: tableId },
      data: { status: TableStatus.OCCUPIED, currentOrderId: order.id },
    });
  }

  // Emit to kitchen via Socket.io
  if (io) {
    io.to(`branch:${branchId}`).emit('order:new', mapOrder(order));
  }

  res.status(201).json({ success: true, data: mapOrder(order) });
});

// PATCH /orders/:id/status
router.patch('/:id/status', async (req: Request, res: Response) => {
  const schema = z.object({ status: z.nativeEnum(OrderStatus) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Invalid status' });
    return;
  }

  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: { items: { include: { product: { include: { recipes: true } } } } },
  });
  if (!order) throw new AppError(404, 'Order not found');

  const newStatus = parsed.data.status;

  // Deduct inventory when order is completed
  if (newStatus === OrderStatus.COMPLETED && order.status !== OrderStatus.COMPLETED) {
    for (const item of order.items) {
      for (const recipe of item.product.recipes) {
        const consumed = recipe.quantityUsed * item.quantity;
        await prisma.ingredient.update({
          where: { id: recipe.ingredientId },
          data: { currentStock: { decrement: consumed } },
        });
        await prisma.stockMovement.create({
          data: {
            ingredientId: recipe.ingredientId,
            type: 'OUT',
            quantity: consumed,
            note: `Order #${order.id.slice(-6)}`,
          },
        });
      }
    }

    // Free up table
    if (order.tableId) {
      await prisma.table.update({
        where: { id: order.tableId },
        data: { status: TableStatus.AVAILABLE, currentOrderId: null },
      });
    }
  }

  const updated = await prisma.order.update({
    where: { id: req.params.id },
    data: { status: newStatus },
    include: {
      items: { include: { product: true, modifiers: { include: { modifier: true } } } },
      table: true,
      createdBy: { select: { name: true } },
      payment: true,
    },
  });

  if (io) {
    io.to(`branch:${order.branchId}`).emit('order:status_updated', {
      orderId: order.id,
      status: newStatus,
    });
  }

  res.json({ success: true, data: mapOrder(updated) });
});

// POST /orders/:id/payment
router.post('/:id/payment', async (req: Request, res: Response) => {
  const schema = z.object({
    method: z.nativeEnum(PaymentMethod),
    amountTendered: z.number().positive(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Validation failed' });
    return;
  }

  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: { payment: true },
  });
  if (!order) throw new AppError(404, 'Order not found');
  if (order.payment) throw new AppError(400, 'Order is already paid');
  if (parsed.data.amountTendered < order.total) {
    throw new AppError(400, 'Insufficient payment amount');
  }

  const changeDue = parsed.data.amountTendered - order.total;

  await prisma.$transaction([
    prisma.payment.create({
      data: {
        orderId: order.id,
        method: parsed.data.method,
        amount: parsed.data.amountTendered,
        changeDue,
      },
    }),
    prisma.order.update({
      where: { id: order.id },
      data: { status: OrderStatus.COMPLETED },
    }),
  ]);

  // Deduct inventory
  const fullOrder = await prisma.order.findUnique({
    where: { id: order.id },
    include: { items: { include: { product: { include: { recipes: true } } } } },
  });
  if (fullOrder) {
    for (const item of fullOrder.items) {
      for (const recipe of item.product.recipes) {
        const consumed = recipe.quantityUsed * item.quantity;
        await prisma.ingredient.update({
          where: { id: recipe.ingredientId },
          data: { currentStock: { decrement: consumed } },
        });
        await prisma.stockMovement.create({
          data: {
            ingredientId: recipe.ingredientId,
            type: 'OUT',
            quantity: consumed,
            note: `Order #${order.id.slice(-6)} payment`,
          },
        });
      }
    }
  }

  // Free table
  if (order.tableId) {
    await prisma.table.update({
      where: { id: order.tableId },
      data: { status: TableStatus.AVAILABLE, currentOrderId: null },
    });
  }

  const updated = await prisma.order.findUnique({
    where: { id: order.id },
    include: {
      items: { include: { product: true, modifiers: { include: { modifier: true } } } },
      table: true,
      createdBy: { select: { name: true } },
      payment: true,
    },
  });

  if (io) {
    io.to(`branch:${order.branchId}`).emit('order:status_updated', {
      orderId: order.id,
      status: OrderStatus.COMPLETED,
    });
  }

  res.json({ success: true, data: mapOrder(updated!) });
});

// POST /orders/:id/cancel
router.post('/:id/cancel', async (req: Request, res: Response) => {
  const order = await prisma.order.findUnique({ where: { id: req.params.id } });
  if (!order) throw new AppError(404, 'Order not found');
  if (([OrderStatus.COMPLETED, OrderStatus.CANCELLED] as OrderStatus[]).includes(order.status)) {
    throw new AppError(400, 'Cannot cancel a completed or already cancelled order');
  }

  const updated = await prisma.order.update({
    where: { id: req.params.id },
    data: { status: OrderStatus.CANCELLED },
    include: {
      items: { include: { product: true, modifiers: { include: { modifier: true } } } },
      table: true,
      createdBy: { select: { name: true } },
      payment: true,
    },
  });

  if (order.tableId) {
    await prisma.table.update({
      where: { id: order.tableId },
      data: { status: TableStatus.AVAILABLE, currentOrderId: null },
    });
  }

  res.json({ success: true, data: mapOrder(updated) });
});

function mapOrder(order: any) {
  return {
    id: order.id,
    branchId: order.branchId,
    tableId: order.tableId,
    tableName: order.table?.name,
    type: order.type,
    status: order.status,
    items: order.items.map((item: any) => ({
      id: item.id,
      productId: item.productId,
      productName: item.product.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      notes: item.notes,
      modifiers: item.modifiers.map((m: any) => ({
        modifierId: m.modifierId,
        modifierName: m.modifier?.name,
        price: m.price,
      })),
      subtotal: item.unitPrice * item.quantity,
    })),
    subtotal: order.subtotal,
    tax: order.tax,
    discount: order.discount,
    total: order.total,
    createdBy: order.createdBy?.name,
    createdAt: order.createdAt?.toISOString(),
    updatedAt: order.updatedAt?.toISOString(),
    payment: order.payment
      ? {
          id: order.payment.id,
          method: order.payment.method,
          amount: order.payment.amount,
          changeDue: order.payment.changeDue,
          paidAt: order.payment.paidAt?.toISOString(),
        }
      : null,
  };
}

export default router;
