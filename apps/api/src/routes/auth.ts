import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// POST /auth/login
router.post('/login', async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Invalid email or password format' });
    return;
  }

  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    include: { business: true },
  });

  if (!user || !user.isActive) {
    res.status(401).json({ success: false, error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ success: false, error: 'Invalid credentials' });
    return;
  }

  const payload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    branchId: user.branchId ?? undefined,
    businessId: user.businessId,
  };

  const token = jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });

  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        branchId: user.branchId,
        businessId: user.businessId,
        businessName: user.business.name,
        currency: user.business.currency,
        taxRate: user.business.taxRate,
        createdAt: user.createdAt.toISOString(),
      },
    },
  });
});

// GET /auth/me
router.get('/me', authenticate, async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    include: { business: true, branch: true },
  });

  if (!user) throw new AppError(404, 'User not found');

  res.json({
    success: true,
    data: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      branchId: user.branchId,
      businessId: user.businessId,
      businessName: user.business.name,
      currency: user.business.currency,
      taxRate: user.business.taxRate,
      createdAt: user.createdAt.toISOString(),
    },
  });
});

// POST /auth/logout (client-side — just confirm)
router.post('/logout', authenticate, (_req: Request, res: Response) => {
  res.json({ success: true, data: { message: 'Logged out successfully' } });
});

export default router;
