import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { UserRole, IngredientUnit, StockMovementType } from '@prisma/client';

const router = Router();
router.use(authenticate);

// ─── Ingredients ─────────────────────────────────────────────────────────────

// GET /inventory/ingredients
router.get('/ingredients', async (_req: Request, res: Response) => {
  const ingredients = await prisma.ingredient.findMany({
    orderBy: { name: 'asc' },
  });
  res.json({
    success: true,
    data: ingredients.map((i) => ({
      ...i,
      isLow: i.currentStock <= i.lowStockAlert,
    })),
  });
});

// POST /inventory/ingredients
router.post(
  '/ingredients',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const schema = z.object({
      name: z.string().min(1),
      unit: z.nativeEnum(IngredientUnit),
      currentStock: z.number().min(0).default(0),
      lowStockAlert: z.number().min(0).default(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed' });
      return;
    }
    const ingredient = await prisma.ingredient.create({ data: parsed.data });
    res.status(201).json({ success: true, data: ingredient });
  },
);

// PUT /inventory/ingredients/:id
router.put(
  '/ingredients/:id',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const existing = await prisma.ingredient.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'Ingredient not found');

    const schema = z.object({
      name: z.string().min(1).optional(),
      unit: z.nativeEnum(IngredientUnit).optional(),
      lowStockAlert: z.number().min(0).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed' });
      return;
    }
    const ingredient = await prisma.ingredient.update({
      where: { id: req.params.id },
      data: parsed.data,
    });
    res.json({ success: true, data: ingredient });
  },
);

// ─── Stock Movements ─────────────────────────────────────────────────────────

// GET /inventory/movements
router.get('/movements', async (req: Request, res: Response) => {
  const { ingredientId, limit = '50' } = req.query;
  const movements = await prisma.stockMovement.findMany({
    where: ingredientId ? { ingredientId: String(ingredientId) } : {},
    include: { ingredient: true },
    orderBy: { createdAt: 'desc' },
    take: parseInt(String(limit)),
  });
  res.json({
    success: true,
    data: movements.map((m) => ({
      id: m.id,
      ingredientId: m.ingredientId,
      ingredientName: m.ingredient.name,
      type: m.type,
      quantity: m.quantity,
      note: m.note,
      createdAt: m.createdAt.toISOString(),
    })),
  });
});

// POST /inventory/movements
router.post(
  '/movements',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const schema = z.object({
      ingredientId: z.string(),
      type: z.nativeEnum(StockMovementType),
      quantity: z.number().positive(),
      note: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed' });
      return;
    }

    const ingredient = await prisma.ingredient.findUnique({ where: { id: parsed.data.ingredientId } });
    if (!ingredient) throw new AppError(404, 'Ingredient not found');

    const delta =
      parsed.data.type === StockMovementType.IN
        ? parsed.data.quantity
        : parsed.data.type === StockMovementType.OUT
          ? -parsed.data.quantity
          : parsed.data.quantity - ingredient.currentStock; // ADJUSTMENT sets absolute value

    await prisma.$transaction([
      prisma.stockMovement.create({ data: parsed.data }),
      prisma.ingredient.update({
        where: { id: parsed.data.ingredientId },
        data: {
          currentStock:
            parsed.data.type === StockMovementType.ADJUSTMENT
              ? parsed.data.quantity
              : { increment: delta },
        },
      }),
    ]);

    const updated = await prisma.ingredient.findUnique({ where: { id: parsed.data.ingredientId } });
    res.status(201).json({ success: true, data: updated });
  },
);

// ─── Recipes ─────────────────────────────────────────────────────────────────

// GET /inventory/recipes/:productId
router.get('/recipes/:productId', async (req: Request, res: Response) => {
  const recipes = await prisma.recipe.findMany({
    where: { productId: req.params.productId },
    include: { ingredient: true },
  });
  res.json({
    success: true,
    data: recipes.map((r) => ({
      id: r.id,
      productId: r.productId,
      ingredientId: r.ingredientId,
      ingredientName: r.ingredient.name,
      quantityUsed: r.quantityUsed,
      unit: r.ingredient.unit,
    })),
  });
});

// PUT /inventory/recipes/:productId — replace all recipes for a product
router.put(
  '/recipes/:productId',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const schema = z.object({
      recipes: z.array(
        z.object({
          ingredientId: z.string(),
          quantityUsed: z.number().positive(),
        }),
      ),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed' });
      return;
    }

    await prisma.$transaction([
      prisma.recipe.deleteMany({ where: { productId: req.params.productId } }),
      prisma.recipe.createMany({
        data: parsed.data.recipes.map((r) => ({
          productId: req.params.productId,
          ...r,
        })),
      }),
    ]);

    const recipes = await prisma.recipe.findMany({
      where: { productId: req.params.productId },
      include: { ingredient: true },
    });
    res.json({ success: true, data: recipes });
  },
);

export default router;
