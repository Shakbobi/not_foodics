import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { UserRole, TableStatus } from '@prisma/client';

const router = Router();
router.use(authenticate);

// GET /tables — all sections with their tables for the user's branch
router.get('/', async (req: Request, res: Response) => {
  const branchId = req.query.branchId as string ?? req.user!.branchId;
  if (!branchId) {
    res.status(400).json({ success: false, error: 'branchId required' });
    return;
  }
  const sections = await prisma.tableSection.findMany({
    where: { branchId },
    include: {
      tables: {
        orderBy: { name: 'asc' },
      },
    },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: sections });
});

// GET /tables/:id
router.get('/:id', async (req: Request, res: Response) => {
  const table = await prisma.table.findUnique({
    where: { id: req.params.id },
    include: { section: true },
  });
  if (!table) throw new AppError(404, 'Table not found');
  res.json({ success: true, data: table });
});

// POST /tables/sections — create a section
router.post(
  '/sections',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const schema = z.object({ branchId: z.string(), name: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed' });
      return;
    }
    const section = await prisma.tableSection.create({ data: parsed.data });
    res.status(201).json({ success: true, data: section });
  },
);

// POST /tables — create a table
router.post(
  '/',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const schema = z.object({
      sectionId: z.string(),
      name: z.string().min(1),
      capacity: z.number().int().positive().default(4),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed' });
      return;
    }
    const table = await prisma.table.create({ data: parsed.data });
    res.status(201).json({ success: true, data: table });
  },
);

// PATCH /tables/:id/status
router.patch('/:id/status', async (req: Request, res: Response) => {
  const schema = z.object({ status: z.nativeEnum(TableStatus) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Invalid status' });
    return;
  }
  const table = await prisma.table.update({
    where: { id: req.params.id },
    data: { status: parsed.data.status },
  });
  res.json({ success: true, data: table });
});

// DELETE /tables/:id
router.delete(
  '/:id',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const existing = await prisma.table.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError(404, 'Table not found');
    await prisma.table.delete({ where: { id: req.params.id } });
    res.json({ success: true, data: { message: 'Table deleted' } });
  },
);

export default router;
