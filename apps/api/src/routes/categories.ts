import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { UserRole } from '@prisma/client';

const router = Router();

router.use(authenticate);

const categorySchema = z.object({
  name: z.string().min(1),
  image: z.string().optional(),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

// GET /categories
router.get('/', async (_req: Request, res: Response) => {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  res.json({ success: true, data: categories });
});

// GET /categories/:id
router.get('/:id', async (req: Request, res: Response) => {
  const category = await prisma.category.findUnique({ where: { id: req.params.id } });
  if (!category) throw new AppError(404, 'Category not found');
  res.json({ success: true, data: category });
});

// POST /categories
router.post(
  '/',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const category = await prisma.category.create({ data: parsed.data });
    res.status(201).json({ success: true, data: category });
  },
);

// PUT /categories/:id
router.put(
  '/:id',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const existing = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'Category not found');

    const parsed = categorySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const category = await prisma.category.update({
      where: { id: req.params.id },
      data: parsed.data,
    });
    res.json({ success: true, data: category });
  },
);

// DELETE /categories/:id
router.delete(
  '/:id',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const existing = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'Category not found');
    await prisma.category.delete({ where: { id: req.params.id } });
    res.json({ success: true, data: { message: 'Category deleted' } });
  },
);

export default router;
