import { CONFIG } from '../config.js';
import type { EffectiveLoanStatus, Loan } from '../types.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidYmd(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getTodayJakarta(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CONFIG.TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function diffDays(fromYmd: string, toYmd: string): number {
  const [fy, fm, fd] = fromYmd.split('-').map(Number);
  const [ty, tm, td] = toYmd.split('-').map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86_400_000);
}

export function addDays(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export interface LoanStatusComputed {
  effectiveStatus: EffectiveLoanStatus;
  daysRemaining: number;
  overdueDays: number;
  isOverdue: boolean;
  dueLabel: string;
}

export function computeLoanStatus(
  loan: Pick<Loan, 'status' | 'dueDate'>,
  todayYmd: string = getTodayJakarta()
): LoanStatusComputed {
  const daysRemaining = diffDays(todayYmd, loan.dueDate);

  if (loan.status === 'ACTIVE' && daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    return {
      effectiveStatus: 'OVERDUE',
      daysRemaining,
      overdueDays,
      isOverdue: true,
      dueLabel: `Terlambat ${overdueDays} hari`,
    };
  }

  if (loan.status === 'ACTIVE') {
    if (daysRemaining === 0) {
      return {
        effectiveStatus: 'ACTIVE',
        daysRemaining: 0,
        overdueDays: 0,
        isOverdue: false,
        dueLabel: 'Jatuh tempo hari ini',
      };
    }
    return {
      effectiveStatus: 'ACTIVE',
      daysRemaining,
      overdueDays: 0,
      isOverdue: false,
      dueLabel: `Kembali dalam ${daysRemaining} hari`,
    };
  }

  const labelMap: Record<Exclude<Loan['status'], 'ACTIVE'>, string> = {
    PENDING: 'Menunggu persetujuan admin',
    RETURNED: 'Sudah dikembalikan',
    REJECTED: 'Permintaan ditolak',
    CANCELLED: 'Dibatalkan peminjam',
  };

  return {
    effectiveStatus: loan.status,
    daysRemaining,
    overdueDays: 0,
    isOverdue: false,
    dueLabel: labelMap[loan.status],
  };
}

export function maskBorrowerName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return 'Peminjam';
  return trimmed
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => `${word[0]?.toUpperCase() ?? ''}***`)
    .join(' ');
}
