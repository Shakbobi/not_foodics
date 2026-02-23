import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { UserRole } from '@prisma/client';

const router = Router();
router.use(authenticate);

const productSchema = z.object({
  categoryId: z.string(),
  name: z.string().min(1),
  sku: z.string().optional(),
  price: z.number().positive(),
  cost: z.number().min(0).default(0),
  image: z.string().optional(),
  isActive: z.boolean().default(true),
  modifierGroupIds: z.array(z.string()).default([]),
});

const productInclude = {
  category: true,
  modifierGroups: {
    include: {
      modifierGroup: {
        include: { modifiers: true },
      },
    },
  },
  recipes: {
    include: { ingredient: true },
  },
};

function mapProduct(p: any) {
  return {
    id: p.id,
    categoryId: p.categoryId,
    name: p.name,
    sku: p.sku,
    price: p.price,
    cost: p.cost,
    image: p.image,
    isActive: p.isActive,
    modifierGroups: p.modifierGroups.map((pmg: any) => ({
      id: pmg.modifierGroup.id,
      name: pmg.modifierGroup.name,
      minSelect: pmg.modifierGroup.minSelect,
      maxSelect: pmg.modifierGroup.maxSelect,
      modifiers: pmg.modifierGroup.modifiers,
    })),
    recipes: p.recipes?.map((r: any) => ({
      ingredientId: r.ingredientId,
      ingredientName: r.ingredient.name,
      quantityUsed: r.quantityUsed,
      unit: r.ingredient.unit,
    })),
  };
}

// GET /products
router.get('/', async (req: Request, res: Response) => {
  const { categoryId, isActive, search } = req.query;
  const products = await prisma.product.findMany({
    where: {
      ...(categoryId ? { categoryId: String(categoryId) } : {}),
      ...(isActive !== undefined ? { isActive: isActive === 'true' } : {}),
      ...(search ? { name: { contains: String(search), mode: 'insensitive' } } : {}),
    },
    include: productInclude,
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: products.map(mapProduct) });
});

// GET /products/:id
router.get('/:id', async (req: Request, res: Response) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    include: productInclude,
  });
  if (!product) throw new AppError(404, 'Product not found');
  res.json({ success: true, data: mapProduct(product) });
});

// POST /products
router.post(
  '/',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const { modifierGroupIds, ...data } = parsed.data;
    const product = await prisma.product.create({
      data: {
        ...data,
        modifierGroups: {
          create: modifierGroupIds.map((id) => ({ modifierGroupId: id })),
        },
      },
      include: productInclude,
    });
    res.status(201).json({ success: true, data: mapProduct(product) });
  },
);

// PUT /products/:id
router.put(
  '/:id',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'Product not found');

    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const { modifierGroupIds, ...data } = parsed.data;

    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        ...data,
        ...(modifierGroupIds !== undefined
          ? {
              modifierGroups: {
                deleteMany: {},
                create: modifierGroupIds.map((id) => ({ modifierGroupId: id })),
              },
            }
          : {}),
      },
      include: productInclude,
    });
    res.json({ success: true, data: mapProduct(product) });
  },
);

// DELETE /products/:id
router.delete(
  '/:id',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'Product not found');
    await prisma.product.delete({ where: { id: req.params.id } });
    res.json({ success: true, data: { message: 'Product deleted' } });
  },
);

export default router;
