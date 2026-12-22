import crypto from 'node:crypto';
import { getTodayJakarta } from './loanStatus.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateOrderCode(
  existingCodes: Set<string>,
  now: Date = new Date()
): string {
  const datePart = getTodayJakarta(now).replaceAll('-', '');
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const bytes = crypto.randomBytes(4);
    let suffix = '';
    for (let i = 0; i < 4; i += 1) {
      suffix += ALPHABET[bytes[i] % ALPHABET.length];
    }
    const candidate = `PRP-${datePart}-${suffix}`;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  return `PRP-${datePart}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}
