import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { CONFIG } from '../config.js';
import type { JwtPayload, PublicUser, User } from '../types.js';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const original = Buffer.from(originalHex, 'hex');
  const candidate = crypto.scryptSync(password, salt, original.length);
  if (original.length !== candidate.length) return false;
  return crypto.timingSafeEqual(original, candidate);
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, CONFIG.JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, CONFIG.JWT_SECRET);
    if (
      typeof decoded === 'object' &&
      decoded !== null &&
      typeof decoded.sub === 'string' &&
      (decoded.role === 'admin' || decoded.role === 'member') &&
      typeof decoded.email === 'string'
    ) {
      return {
        sub: decoded.sub,
        role: decoded.role,
        email: decoded.email,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeUser(user: User): PublicUser {
  const { passwordHash: _removed, ...rest } = user;
  void _removed;
  return rest;
}
