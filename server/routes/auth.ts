import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  extractToken,
  requireAuth,
  SESSION_COOKIE,
  type AuthRequest,
} from '../middleware/auth.js';
import type { JsonDatabase } from '../store/jsonDb.js';
import {
  hashPassword,
  sanitizeUser,
  signToken,
  verifyPassword,
  verifyToken,
} from '../utils/authCrypto.js';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80),
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
  password: z.string().min(6, 'Password minimal 6 karakter').max(128),
  nimNik: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z-]{5,24}$/, 'NIM/NIK harus 5 sampai 24 karakter (angka/huruf)'),
  phone: z.string().trim().max(24).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
  password: z.string().min(1, 'Password wajib diisi'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80).optional(),
  phone: z.string().trim().max(24).optional(),
  nimNik: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z-]{5,24}$/, 'NIM/NIK harus 5 sampai 24 karakter (angka/huruf)')
    .optional(),
});

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 3_600_000,
    path: '/',
  });
}

export function createAuthRouter(db: JsonDatabase): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data registrasi belum lengkap.',
      });
      return;
    }

    const input = parsed.data;
    const result = await db.mutate((data) => {
      const existsEmail = data.users.some(
        (u) => u.email.toLowerCase() === input.email
      );
      if (existsEmail) {
        return { conflict: 'Email sudah terdaftar. Silakan login.' as const };
      }

      const existsNim = data.users.some(
        (u) => u.nimNik.toLowerCase() === input.nimNik.toLowerCase()
      );
      if (existsNim) {
        return { conflict: 'NIM/NIK sudah terdaftar pada akun lain.' as const };
      }

      const user = {
        id: `u-${crypto.randomUUID().slice(0, 8)}`,
        name: input.name,
        email: input.email,
        passwordHash: hashPassword(input.password),
        nimNik: input.nimNik,
        phone: input.phone,
        role: 'member' as const,
        createdAt: new Date().toISOString(),
      };
      data.users.push(user);
      return { user };
    });

    if ('conflict' in result) {
      res.status(409).json({ error: result.conflict });
      return;
    }

    const token = signToken({
      sub: result.user.id,
      role: result.user.role,
      email: result.user.email,
    });
    setSessionCookie(res, token);
    res.status(201).json({
      token,
      user: sanitizeUser(result.user),
    });
  });

  router.post('/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Email dan password wajib diisi.',
      });
      return;
    }

    const data = await db.read();
    const user = data.users.find(
      (u) => u.email.toLowerCase() === parsed.data.email
    );
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Email atau password tidak sesuai.' });
      return;
    }

    const token = signToken({
      sub: user.id,
      role: user.role,
      email: user.email,
    });
    setSessionCookie(res, token);
    res.json({
      token,
      user: sanitizeUser(user),
    });
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  router.get('/session', async (req, res) => {
    const token = extractToken(req);
    if (!token) {
      res.json({ user: null });
      return;
    }
    const payload = verifyToken(token);
    if (!payload) {
      res.json({ user: null });
      return;
    }
    const data = await db.read();
    const user = data.users.find((u) => u.id === payload.sub);
    res.json({ user: user ? sanitizeUser(user) : null });
  });

  router.get('/me', requireAuth, async (req: AuthRequest, res) => {
    const data = await db.read();
    const user = data.users.find((u) => u.id === req.auth?.sub);
    if (!user) {
      res.status(401).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  router.patch('/me', requireAuth, async (req: AuthRequest, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Perubahan profil tidak valid.',
      });
      return;
    }

    const input = parsed.data;
    const result = await db.mutate((data) => {
      const user = data.users.find((u) => u.id === req.auth?.sub);
      if (!user) return { status: 404 as const, error: 'Akun tidak ditemukan.' };
      if (
        input.nimNik &&
        data.users.some(
          (u) =>
            u.id !== user.id &&
            u.nimNik.toLowerCase() === input.nimNik!.toLowerCase()
        )
      ) {
        return { status: 409 as const, error: 'NIM/NIK sudah digunakan akun lain.' };
      }
      if (input.name !== undefined) user.name = input.name;
      if (input.phone !== undefined) user.phone = input.phone;
      if (input.nimNik !== undefined) user.nimNik = input.nimNik;
      return { status: 200 as const, user: sanitizeUser(user) };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ user: result.user });
  });

  return router;
}
