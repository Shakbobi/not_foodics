import { Router, Request, Response } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { UserRole } from '@prisma/client';

const router = Router();
router.use(authenticate);

// GET /employees
router.get('/', authorize(UserRole.OWNER, UserRole.MANAGER), async (req: Request, res: Response) => {
  const employees = await prisma.user.findMany({
    where: { businessId: req.user!.businessId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      branchId: true,
      isActive: true,
      createdAt: true,
      branch: { select: { name: true } },
    },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: employees });
});

// GET /employees/:id
router.get('/:id', authorize(UserRole.OWNER, UserRole.MANAGER), async (req: Request, res: Response) => {
  const employee = await prisma.user.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      branchId: true,
      isActive: true,
      createdAt: true,
      branch: { select: { name: true } },
      shifts: { orderBy: { clockIn: 'desc' }, take: 10 },
    },
  });
  if (!employee) throw new AppError(404, 'Employee not found');
  res.json({ success: true, data: employee });
});

// POST /employees
router.post(
  '/',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const schema = z.object({
      name: z.string().min(1),
      email: z.string().email(),
      password: z.string().min(6),
      role: z.nativeEnum(UserRole),
      branchId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (existing) {
      res.status(409).json({ success: false, error: 'Email already in use' });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const employee = await prisma.user.create({
      data: {
        businessId: req.user!.businessId,
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        role: parsed.data.role,
        branchId: parsed.data.branchId,
      },
      select: {
        id: true, name: true, email: true, role: true, branchId: true, isActive: true, createdAt: true,
      },
    });
    res.status(201).json({ success: true, data: employee });
  },
);

// PUT /employees/:id
router.put(
  '/:id',
  authorize(UserRole.OWNER, UserRole.MANAGER),
  async (req: Request, res: Response) => {
    const schema = z.object({
      name: z.string().min(1).optional(),
      email: z.string().email().optional(),
      role: z.nativeEnum(UserRole).optional(),
      branchId: z.string().optional(),
      isActive: z.boolean().optional(),
      password: z.string().min(6).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Validation failed' });
      return;
    }

    const { password, ...rest } = parsed.data;
    const data: any = { ...rest };
    if (password) {
      data.passwordHash = await bcrypt.hash(password, 10);
    }

    const employee = await prisma.user.update({
      where: { id: req.params.id },
      data,
      select: {
        id: true, name: true, email: true, role: true, branchId: true, isActive: true, createdAt: true,
      },
    });
    res.json({ success: true, data: employee });
  },
);

// POST /employees/:id/clock-in
router.post('/:id/clock-in', async (req: Request, res: Response) => {
  const shift = await prisma.shift.create({
    data: { userId: req.params.id },
  });
  res.status(201).json({ success: true, data: shift });
});

// POST /employees/:id/clock-out
router.post('/:id/clock-out', async (req: Request, res: Response) => {
  const openShift = await prisma.shift.findFirst({
    where: { userId: req.params.id, clockOut: null },
    orderBy: { clockIn: 'desc' },
  });
  if (!openShift) throw new AppError(404, 'No open shift found');

  const shift = await prisma.shift.update({
    where: { id: openShift.id },
    data: { clockOut: new Date() },
  });
  res.json({ success: true, data: shift });
});

export default router;
