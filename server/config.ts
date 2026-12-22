import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export const CONFIG = {
  PORT: Number(process.env.PORT || 3001),
  JWT_SECRET:
    process.env.JWT_SECRET ||
    'pustakashelf-local-dev-secret-replace-before-production',
  TIMEZONE: 'Asia/Jakarta',
  MAX_LOAN_DAYS: 14,
  MAX_ACTIVE_LOANS_PER_USER: 3,
  MAX_UPLOAD_BYTES: 2 * 1024 * 1024,
  ROOT_DIR,
  DATA_DIR: path.resolve(process.env.DATA_DIR || path.join(ROOT_DIR, 'server', 'data')),
  DB_FILE: path.resolve(
    process.env.DB_FILE || path.join(ROOT_DIR, 'server', 'data', 'db.json')
  ),
  UPLOADS_DIR: path.resolve(
    process.env.UPLOADS_DIR || path.join(ROOT_DIR, 'server', 'uploads')
  ),
  DIST_DIR: path.join(ROOT_DIR, 'dist'),
};
