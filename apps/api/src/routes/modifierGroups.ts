import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { UserRole } from '@prisma/client';

const router = Router();
router.use(authenticate);

const modifierSchema = z.object({
  name: z.string().min(1),
  priceDelta: z.number().default(0),
});

const groupSchema = z.object({
  name: z.string().min(1),
  minSelect: z.number().int().min(0).default(0),
  maxSelect: z.number().int().min(1).default(1),
  modifiers: z.array(modifierSchema).default([]),
});

// GET /modifier-groups
router.get('/', async (_req: Request, res: Response) => {
  const groups = await prisma.modifierGroup.findMany({
    include: { modifiers: true },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: groups });
});

// GET /modifier-groups/:id
router.get('/:id', async (req: Request, res: Response) => {
  const group = await prisma.modifierGroup.findUnique({
    where: { id: req.params.id },
    include: { modifiers: true },
  });
  if (!group) throw new AppError(404, 'Modifier group not found');
  res.json({ success: true, data: group });
});

// POST /modifier-groups
router.post(
  '/',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const parsed = groupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const { modifiers, ...data } = parsed.data;
    const group = await prisma.modifierGroup.create({
      data: { ...data, modifiers: { create: modifiers } },
      include: { modifiers: true },
    });
    res.status(201).json({ success: true, data: group });
  },
);

// PUT /modifier-groups/:id
router.put(
  '/:id',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const existing = await prisma.modifierGroup.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'Modifier group not found');

    const parsed = groupSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const { modifiers, ...data } = parsed.data;
    const group = await prisma.modifierGroup.update({
      where: { id: req.params.id },
      data: {
        ...data,
        ...(modifiers !== undefined
          ? { modifiers: { deleteMany: {}, create: modifiers } }
          : {}),
      },
      include: { modifiers: true },
    });
    res.json({ success: true, data: group });
  },
);

// DELETE /modifier-groups/:id
router.delete(
  '/:id',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const existing = await prisma.modifierGroup.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'Modifier group not found');
    await prisma.modifierGroup.delete({ where: { id: req.params.id } });
    res.json({ success: true, data: { message: 'Modifier group deleted' } });
  },
);

export default router;
