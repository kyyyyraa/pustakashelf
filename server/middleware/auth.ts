import type { NextFunction, Request, Response } from 'express';
import type { JwtPayload } from '../types.js';
import { verifyToken } from '../utils/authCrypto.js';

export interface AuthRequest extends Request {
  auth?: JwtPayload;
}

export const SESSION_COOKIE = 'pustaka_token';

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) out[key] = val;
  }
  return out;
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE] || null;
}

export function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    res
      .status(401)
      .json({ error: 'Sesi login tidak valid atau telah kedaluwarsa.' });
    return;
  }
  req.auth = payload;
  next();
}

export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (req.auth?.role !== 'admin') {
      res
        .status(403)
        .json({ error: 'Akses ditolak. Hanya admin yang dapat membuka fitur ini.' });
      return;
    }
    next();
  });
}
