import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../../config/database';
import { env } from '../../../config/env';
import { AppError } from '../../../middleware/errorHandler';
import { AuthPayload } from '../../../middleware/authenticate';
import { cache } from '../../../config/redis';

const SALT_ROUNDS = 12;

export const authService = {
  async register(data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role?: string;
    branchId?: string;
  }) {
    const exists = await prisma.user.findUnique({ where: { email: data.email } });
    if (exists) throw new AppError('Email already registered', 409);

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        passwordHash,
        role: (data.role as any) ?? 'CASHIER',
        branchId: data.branchId,
      },
      select: { id: true, name: true, email: true, role: true, branchId: true },
    });

    return user;
  },

  async login(email: string, password: string) {
    const user = await prisma.user.findUnique({
      where: { email, isActive: true },
      select: { id: true, name: true, email: true, role: true, branchId: true, passwordHash: true },
    });
    if (!user) throw new AppError('Invalid credentials', 401);

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new AppError('Invalid credentials', 401);

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    const { passwordHash: _, ...userWithoutPassword } = user;
    const tokens = this.generateTokens({ userId: user.id, role: user.role, branchId: user.branchId ?? undefined });

    await prisma.refreshToken.create({
      data: { userId: user.id, token: tokens.refreshToken, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
    });

    return { user: userWithoutPassword, ...tokens };
  },

  async refreshTokens(refreshToken: string) {
    const stored = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: { select: { id: true, role: true, branchId: true, isActive: true } } },
    });

    if (!stored || stored.expiresAt < new Date() || !stored.user.isActive) {
      throw new AppError('Invalid refresh token', 401);
    }

    try {
      jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
    } catch {
      await prisma.refreshToken.delete({ where: { id: stored.id } });
      throw new AppError('Invalid refresh token', 401);
    }

    await prisma.refreshToken.delete({ where: { id: stored.id } });

    const tokens = this.generateTokens({
      userId: stored.user.id,
      role: stored.user.role,
      branchId: stored.user.branchId ?? undefined,
    });

    await prisma.refreshToken.create({
      data: { userId: stored.user.id, token: tokens.refreshToken, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
    });

    return tokens;
  },

  async logout(refreshToken: string) {
    await prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new AppError('Current password is incorrect', 400);

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    await prisma.refreshToken.deleteMany({ where: { userId } });
    await cache.del(`user:${userId}`);
  },

  generateTokens(payload: AuthPayload) {
    const accessToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN } as any);
    const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_EXPIRES_IN } as any);
    return { accessToken, refreshToken };
  },
};
