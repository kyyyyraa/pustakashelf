import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { CONFIG } from '../config.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import type { JsonDatabase } from '../store/jsonDb.js';
import {
  computeLoanStatus,
  diffDays,
  getTodayJakarta,
  isValidYmd,
  maskBorrowerName,
} from '../utils/loanStatus.js';
import { generateOrderCode } from '../utils/orderCode.js';

const createLoanSchema = z.object({
  bookId: z.string().trim().min(1, 'ID buku wajib diisi'),
  borrowDate: z.string().trim().refine(isValidYmd, 'Tanggal pinjam tidak valid'),
  dueDate: z.string().trim().refine(isValidYmd, 'Tanggal kembali tidak valid'),
});

export function createLoansRouter(db: JsonDatabase): Router {
  const router = Router();

  router.get('/live', async (_req, res) => {
    const data = await db.read();
    const today = getTodayJakarta();
    const bookById = new Map(data.books.map((b) => [b.id, b]));
    const genreById = new Map(data.genres.map((g) => [g.id, g]));

    const items = data.loans
      .filter((l) => l.status === 'ACTIVE')
      .map((loan) => {
        const book = bookById.get(loan.bookId);
        if (!book) return null;
        const genre = genreById.get(book.genreId);
        const computed = computeLoanStatus(loan, today);
        return {
          id: loan.id,
          orderCodeSuffix: loan.orderCode.slice(-4),
          bookId: book.id,
          title: book.title,
          author: book.author,
          genreId: book.genreId,
          genreName: genre?.name ?? 'Umum',
          genreSlug: genre?.slug ?? 'umum',
          coverUrl: book.coverUrl,
          spineColor: book.spineColor,
          backColor: book.backColor,
          borrowerMasked: maskBorrowerName(loan.borrowerSnapshot.name),
          borrowDate: loan.borrowDate,
          dueDate: loan.dueDate,
          ...computed,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);

    res.json({
      today,
      updatedAt: new Date().toISOString(),
      summary: {
        totalActive: items.length,
        overdueCount: items.filter((i) => i.isOverdue).length,
        dueTodayCount: items.filter((i) => i.daysRemaining === 0).length,
      },
      items,
    });
  });

  router.get('/mine', requireAuth, async (req: AuthRequest, res) => {
    const data = await db.read();
    const today = getTodayJakarta();
    const bookById = new Map(data.books.map((b) => [b.id, b]));
    const genreById = new Map(data.genres.map((g) => [g.id, g]));

    const loans = data.loans
      .filter((l) => l.userId === req.auth?.sub)
      .sort((a, b) => (a.requestedAt < b.requestedAt ? 1 : -1))
      .map((loan) => {
        const book = bookById.get(loan.bookId);
        const genre = book ? genreById.get(book.genreId) : undefined;
        const computed = computeLoanStatus(loan, today);
        return {
          ...loan,
          ...computed,
          book: book
            ? {
                id: book.id,
                title: book.title,
                author: book.author,
                coverUrl: book.coverUrl,
                spineColor: book.spineColor,
                genreName: genre?.name ?? 'Umum',
                genreSlug: genre?.slug ?? 'umum',
              }
            : null,
        };
      });

    res.json({ today, loans });
  });

  router.post('/', requireAuth, async (req: AuthRequest, res) => {
    const parsed = createLoanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data peminjaman tidak valid.',
      });
      return;
    }

    const { bookId, borrowDate, dueDate } = parsed.data;
    const today = getTodayJakarta();

    if (borrowDate < today) {
      res.status(400).json({
        error: 'Tanggal mulai pinjam tidak boleh sebelum hari ini.',
      });
      return;
    }

    const duration = diffDays(borrowDate, dueDate);
    if (duration < 1) {
      res.status(400).json({
        error: 'Tanggal pengembalian harus minimal 1 hari setelah tanggal pinjam.',
      });
      return;
    }
    if (duration > CONFIG.MAX_LOAN_DAYS) {
      res.status(400).json({
        error: `Durasi peminjaman maksimal ${CONFIG.MAX_LOAN_DAYS} hari.`,
      });
      return;
    }

    const result = await db.mutate((data) => {
      const user = data.users.find((u) => u.id === req.auth?.sub);
      if (!user) {
        return { status: 401 as const, error: 'Akun tidak ditemukan.' };
      }

      const book = data.books.find((b) => b.id === bookId);
      if (!book) {
        return { status: 404 as const, error: 'Buku tidak ditemukan.' };
      }
      if (book.availableCopies <= 0) {
        return {
          status: 409 as const,
          error: 'Semua eksemplar buku ini sedang dipinjam.',
        };
      }

      const userOpenLoans = data.loans.filter(
        (l) =>
          l.userId === user.id &&
          (l.status === 'PENDING' || l.status === 'ACTIVE')
      );

      if (userOpenLoans.length >= CONFIG.MAX_ACTIVE_LOANS_PER_USER) {
        return {
          status: 409 as const,
          error: `Batas maksimal ${CONFIG.MAX_ACTIVE_LOANS_PER_USER} buku aktif/menunggu per akun telah tercapai.`,
        };
      }

      const alreadyHolding = userOpenLoans.some((l) => l.bookId === book.id);
      if (alreadyHolding) {
        return {
          status: 409 as const,
          error: 'Anda sudah memiliki permintaan atau pinjaman aktif untuk buku ini.',
        };
      }

      const existingCodes = new Set(data.loans.map((l) => l.orderCode));
      const orderCode = generateOrderCode(existingCodes);

      const loan = {
        id: `l-${crypto.randomUUID().slice(0, 8)}`,
        orderCode,
        bookId: book.id,
        userId: user.id,
        borrowerSnapshot: {
          name: user.name,
          nimNik: user.nimNik,
          email: user.email,
        },
        requestedAt: new Date().toISOString(),
        borrowDate,
        dueDate,
        approvedAt: null,
        approvedBy: null,
        returnedAt: null,
        status: 'PENDING' as const,
        adminNote: '',
        rejectReason: '',
      };

      data.loans.push(loan);
      return { status: 201 as const, loan, bookTitle: book.title };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({
      loan: {
        ...result.loan,
        ...computeLoanStatus(result.loan, today),
        bookTitle: result.bookTitle,
      },
    });
  });

  router.patch('/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
    const result = await db.mutate((data) => {
      const loan = data.loans.find((l) => l.id === req.params.id);
      if (!loan) {
        return { status: 404 as const, error: 'Pesanan tidak ditemukan.' };
      }
      if (loan.userId !== req.auth?.sub && req.auth?.role !== 'admin') {
        return { status: 403 as const, error: 'Tidak diizinkan membatalkan pesanan ini.' };
      }
      if (loan.status !== 'PENDING') {
        return {
          status: 409 as const,
          error: 'Hanya pesanan berstatus menunggu persetujuan yang dapat dibatalkan.',
        };
      }
      loan.status = 'CANCELLED';
      return { status: 200 as const, loan };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ loan: { ...result.loan, ...computeLoanStatus(result.loan) } });
  });

  return router;
}
