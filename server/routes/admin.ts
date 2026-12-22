import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { CONFIG } from '../config.js';
import { requireAdmin, type AuthRequest } from '../middleware/auth.js';
import type { JsonDatabase } from '../store/jsonDb.js';
import { hashPassword, sanitizeUser } from '../utils/authCrypto.js';
import {
  computeLoanStatus,
  diffDays,
  getTodayJakarta,
  isValidYmd,
} from '../utils/loanStatus.js';

function isSafeCoverUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/covers/') || trimmed.startsWith('/uploads/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Format warna harus hex 6 digit (#RRGGBB)');

const genreInputSchema = z.object({
  name: z.string().trim().min(2, 'Nama genre minimal 2 karakter').max(50),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'Slug hanya huruf kecil, angka, dan tanda hubung')
    .min(2)
    .max(60)
    .optional(),
  subtitle: z.string().trim().min(3, 'Subjudul minimal 3 karakter').max(120),
  accentColor: hexColorSchema.default('#334155'),
  order: z.number().int().min(1).max(999).default(1),
});

const bookInputSchema = z.object({
  genreId: z.string().trim().min(1, 'Genre wajib dipilih'),
  title: z.string().trim().min(1, 'Judul buku wajib diisi').max(120),
  author: z.string().trim().min(1, 'Penulis wajib diisi').max(100),
  isbn: z.string().trim().max(32).default(''),
  publisher: z.string().trim().max(80).default(''),
  publishedYear: z.number().int().min(1400).max(2100).default(2024),
  pages: z.number().int().min(1).max(9999).default(200),
  language: z.string().trim().min(1).max(40).default('Indonesia'),
  synopsis: z.string().trim().min(10, 'Sinopsis minimal 10 karakter').max(2000),
  coverUrl: z
    .string()
    .trim()
    .refine(isSafeCoverUrl, 'URL cover tidak valid (gunakan path lokal atau https://)'),
  spineColor: hexColorSchema.default('#334155'),
  backColor: hexColorSchema.default('#1E293B'),
  totalCopies: z.number().int().min(1, 'Stok minimal 1').max(500),
  isFeaturedShelf: z.boolean().default(true),
});

const bookPatchSchema = bookInputSchema.partial();

const loanActionSchema = z.object({
  action: z.enum(['approve', 'reject', 'return', 'update']),
  borrowDate: z.string().trim().refine(isValidYmd, 'Tanggal pinjam tidak valid').optional(),
  dueDate: z.string().trim().refine(isValidYmd, 'Tanggal kembali tidak valid').optional(),
  adminNote: z.string().trim().max(300).optional(),
  rejectReason: z.string().trim().max(300).optional(),
});

const userCreateSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80),
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
  password: z.string().min(6, 'Password minimal 6 karakter').max(128),
  nimNik: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z-]{5,24}$/, 'NIM/NIK harus 5 sampai 24 karakter (angka/huruf)'),
  phone: z.string().trim().max(24).optional().default(''),
  role: z.enum(['member', 'admin']).default('member'),
});

const userPatchSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80).optional(),
  email: z.string().trim().email('Format email tidak valid').toLowerCase().optional(),
  password: z.string().min(6, 'Password minimal 6 karakter').max(128).optional(),
  nimNik: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z-]{5,24}$/, 'NIM/NIK harus 5 sampai 24 karakter (angka/huruf)')
    .optional(),
  phone: z.string().trim().max(24).optional(),
  role: z.enum(['member', 'admin']).optional(),
});

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

const MIME_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      if (!fs.existsSync(CONFIG.UPLOADS_DIR)) {
        fs.mkdirSync(CONFIG.UPLOADS_DIR, { recursive: true });
      }
      cb(null, CONFIG.UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = MIME_EXT[file.mimetype] || '.png';
      cb(null, `cover-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: CONFIG.MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!MIME_EXT[file.mimetype]) {
      cb(new Error('Format gambar harus PNG, JPG, atau WEBP.'));
      return;
    }
    cb(null, true);
  },
});

export function createAdminRouter(db: JsonDatabase): Router {
  const router = Router();
  router.use(requireAdmin);

  router.get('/overview', async (_req, res) => {
    const data = await db.read();
    const today = getTodayJakarta();
    const activeLoans = data.loans.filter((l) => l.status === 'ACTIVE');
    const overdueCount = activeLoans.filter(
      (l) => computeLoanStatus(l, today).isOverdue
    ).length;

    res.json({
      today,
      overview: {
        totalGenres: data.genres.length,
        totalTitles: data.books.length,
        totalCopies: data.books.reduce((sum, b) => sum + b.totalCopies, 0),
        availableCopies: data.books.reduce((sum, b) => sum + b.availableCopies, 0),
        pendingCount: data.loans.filter((l) => l.status === 'PENDING').length,
        activeCount: activeLoans.length,
        overdueCount,
        memberCount: data.users.filter((u) => u.role === 'member').length,
      },
    });
  });

  router.get('/loans', async (req, res) => {
    const data = await db.read();
    const today = getTodayJakarta();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const statusFilter =
      typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';

    const bookById = new Map(data.books.map((b) => [b.id, b]));
    const genreById = new Map(data.genres.map((g) => [g.id, g]));

    let loans = data.loans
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
                availableCopies: book.availableCopies,
                totalCopies: book.totalCopies,
                genreName: genre?.name ?? 'Umum',
              }
            : null,
        };
      })
      .sort((a, b) => (a.requestedAt < b.requestedAt ? 1 : -1));

    if (statusFilter && statusFilter !== 'ALL') {
      loans = loans.filter((l) => l.effectiveStatus === statusFilter);
    }

    if (q) {
      loans = loans.filter((l) => {
        return (
          l.orderCode.toLowerCase().includes(q) ||
          l.borrowerSnapshot.name.toLowerCase().includes(q) ||
          l.borrowerSnapshot.nimNik.toLowerCase().includes(q) ||
          l.borrowerSnapshot.email.toLowerCase().includes(q) ||
          (l.book?.title.toLowerCase().includes(q) ?? false)
        );
      });
    }

    res.json({ today, loans });
  });

  router.patch('/loans/:id', async (req: AuthRequest, res) => {
    const parsed = loanActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Perubahan peminjaman tidak valid.',
      });
      return;
    }

    const input = parsed.data;
    const result = await db.mutate((data) => {
      const loan = data.loans.find((l) => l.id === req.params.id);
      if (!loan) {
        return { status: 404 as const, error: 'Pesanan peminjaman tidak ditemukan.' };
      }

      const book = data.books.find((b) => b.id === loan.bookId);

      if (input.action === 'approve') {
        if (loan.status !== 'PENDING') {
          return {
            status: 409 as const,
            error: 'Hanya pesanan menunggu persetujuan yang bisa di-ACC.',
          };
        }
        if (!book) {
          return { status: 404 as const, error: 'Buku untuk pesanan ini tidak ditemukan.' };
        }
        if (book.availableCopies <= 0) {
          return {
            status: 409 as const,
            error: 'Stok tersedia habis. Tunggu pengembalian buku terlebih dahulu.',
          };
        }

        const nextBorrow = input.borrowDate ?? loan.borrowDate;
        const nextDue = input.dueDate ?? loan.dueDate;
        if (diffDays(nextBorrow, nextDue) < 1) {
          return {
            status: 400 as const,
            error: 'Tanggal kembali harus setelah tanggal pinjam.',
          };
        }

        book.availableCopies -= 1;
        book.updatedAt = new Date().toISOString();
        loan.borrowDate = nextBorrow;
        loan.dueDate = nextDue;
        loan.status = 'ACTIVE';
        loan.approvedAt = new Date().toISOString();
        loan.approvedBy = req.auth?.sub ?? 'admin';
        if (input.adminNote !== undefined) loan.adminNote = input.adminNote;
        return { status: 200 as const, loan };
      }

      if (input.action === 'reject') {
        if (loan.status !== 'PENDING') {
          return {
            status: 409 as const,
            error: 'Hanya pesanan menunggu persetujuan yang bisa ditolak.',
          };
        }
        loan.status = 'REJECTED';
        loan.rejectReason = input.rejectReason?.trim() || 'Ditolak oleh pengelola perpustakaan';
        if (input.adminNote !== undefined) loan.adminNote = input.adminNote;
        return { status: 200 as const, loan };
      }

      if (input.action === 'return') {
        if (loan.status !== 'ACTIVE') {
          return {
            status: 409 as const,
            error: 'Hanya buku yang sedang dipinjam yang bisa ditandai kembali.',
          };
        }
        if (book) {
          book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
          book.updatedAt = new Date().toISOString();
        }
        loan.status = 'RETURNED';
        loan.returnedAt = new Date().toISOString();
        if (input.adminNote !== undefined) loan.adminNote = input.adminNote;
        return { status: 200 as const, loan };
      }

      const nextBorrow = input.borrowDate ?? loan.borrowDate;
      const nextDue = input.dueDate ?? loan.dueDate;
      if (diffDays(nextBorrow, nextDue) < 1) {
        return {
          status: 400 as const,
          error: 'Tanggal kembali harus setelah tanggal pinjam.',
        };
      }
      loan.borrowDate = nextBorrow;
      loan.dueDate = nextDue;
      if (input.adminNote !== undefined) loan.adminNote = input.adminNote;
      return { status: 200 as const, loan };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ loan: { ...result.loan, ...computeLoanStatus(result.loan) } });
  });

  router.delete('/loans/:id', async (req, res) => {
    const result = await db.mutate((data) => {
      const idx = data.loans.findIndex((l) => l.id === req.params.id);
      if (idx === -1) {
        return { status: 404 as const, error: 'Pesanan peminjaman tidak ditemukan.' };
      }
      const [removed] = data.loans.splice(idx, 1);
      if (removed.status === 'ACTIVE') {
        const book = data.books.find((b) => b.id === removed.bookId);
        if (book) {
          book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
          book.updatedAt = new Date().toISOString();
        }
      }
      return { status: 200 as const, id: removed.id };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ ok: true, id: result.id });
  });

  router.get('/users', async (req, res) => {
    const data = await db.read();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const roleFilter =
      typeof req.query.role === 'string' ? req.query.role.trim().toLowerCase() : '';

    let users = data.users.map((u) => {
      const userLoans = data.loans.filter((l) => l.userId === u.id);
      const openLoanCount = userLoans.filter(
        (l) => l.status === 'PENDING' || l.status === 'ACTIVE'
      ).length;
      return {
        ...sanitizeUser(u),
        openLoanCount,
        totalLoanCount: userLoans.length,
      };
    });

    if (roleFilter === 'admin' || roleFilter === 'member') {
      users = users.filter((u) => u.role === roleFilter);
    }

    if (q) {
      users = users.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.nimNik.toLowerCase().includes(q)
      );
    }

    res.json({ users });
  });

  router.post('/users', async (req, res) => {
    const parsed = userCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data pengguna tidak valid.',
      });
      return;
    }

    const input = parsed.data;
    const result = await db.mutate((data) => {
      if (data.users.some((u) => u.email.toLowerCase() === input.email)) {
        return { status: 409 as const, error: 'Email sudah terdaftar.' };
      }
      if (
        data.users.some(
          (u) => u.nimNik.toLowerCase() === input.nimNik.toLowerCase()
        )
      ) {
        return { status: 409 as const, error: 'NIM/NIK sudah digunakan.' };
      }
      const user = {
        id: `u-${crypto.randomUUID().slice(0, 8)}`,
        name: input.name,
        email: input.email,
        passwordHash: hashPassword(input.password),
        nimNik: input.nimNik,
        phone: input.phone,
        role: input.role,
        createdAt: new Date().toISOString(),
      };
      data.users.push(user);
      return { status: 201 as const, user: sanitizeUser(user) };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({ user: result.user });
  });

  router.patch('/users/:id', async (req: AuthRequest, res) => {
    const parsed = userPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Perubahan pengguna tidak valid.',
      });
      return;
    }

    const input = parsed.data;
    const result = await db.mutate((data) => {
      const user = data.users.find((u) => u.id === req.params.id);
      if (!user) {
        return { status: 404 as const, error: 'Pengguna tidak ditemukan.' };
      }
      if (
        input.email &&
        data.users.some(
          (u) => u.id !== user.id && u.email.toLowerCase() === input.email!
        )
      ) {
        return { status: 409 as const, error: 'Email sudah digunakan akun lain.' };
      }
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
      if (user.role === 'admin' && input.role === 'member') {
        const adminCount = data.users.filter((u) => u.role === 'admin').length;
        if (adminCount <= 1) {
          return {
            status: 409 as const,
            error: 'Tidak dapat menurunkan peran admin terakhir.',
          };
        }
      }

      if (input.name !== undefined) user.name = input.name;
      if (input.email !== undefined) user.email = input.email;
      if (input.nimNik !== undefined) user.nimNik = input.nimNik;
      if (input.phone !== undefined) user.phone = input.phone;
      if (input.role !== undefined) user.role = input.role;
      if (input.password) user.passwordHash = hashPassword(input.password);

      return { status: 200 as const, user: sanitizeUser(user) };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ user: result.user });
  });

  router.delete('/users/:id', async (req: AuthRequest, res) => {
    const result = await db.mutate((data) => {
      const idx = data.users.findIndex((u) => u.id === req.params.id);
      if (idx === -1) {
        return { status: 404 as const, error: 'Pengguna tidak ditemukan.' };
      }
      const target = data.users[idx];
      if (target.id === req.auth?.sub) {
        return {
          status: 409 as const,
          error: 'Tidak dapat menghapus akun yang sedang digunakan.',
        };
      }
      if (target.role === 'admin') {
        const adminCount = data.users.filter((u) => u.role === 'admin').length;
        if (adminCount <= 1) {
          return {
            status: 409 as const,
            error: 'Tidak dapat menghapus akun admin terakhir.',
          };
        }
      }
      const hasOpenLoan = data.loans.some(
        (l) =>
          l.userId === target.id &&
          (l.status === 'PENDING' || l.status === 'ACTIVE')
      );
      if (hasOpenLoan) {
        return {
          status: 409 as const,
          error: 'Pengguna masih memiliki pinjaman aktif atau menunggu ACC.',
        };
      }
      data.users.splice(idx, 1);
      return { status: 200 as const, id: target.id };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ ok: true, id: result.id });
  });

  router.post('/books', async (req, res) => {
    const parsed = bookInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data buku tidak valid.',
      });
      return;
    }

    const input = parsed.data;
    const result = await db.mutate((data) => {
      const genre = data.genres.find((g) => g.id === input.genreId);
      if (!genre) {
        return { status: 400 as const, error: 'Genre tidak ditemukan.' };
      }
      const now = new Date().toISOString();
      const book = {
        id: `b-${crypto.randomUUID().slice(0, 8)}`,
        ...input,
        availableCopies: input.totalCopies,
        createdAt: now,
        updatedAt: now,
      };
      data.books.unshift(book);
      genre.updatedAt = now;
      return { status: 201 as const, book };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({ book: result.book });
  });

  router.patch('/books/:id', async (req, res) => {
    const parsed = bookPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Perubahan buku tidak valid.',
      });
      return;
    }

    const input = parsed.data;
    const result = await db.mutate((data) => {
      const book = data.books.find((b) => b.id === req.params.id);
      if (!book) {
        return { status: 404 as const, error: 'Buku tidak ditemukan.' };
      }
      if (input.genreId && !data.genres.some((g) => g.id === input.genreId)) {
        return { status: 400 as const, error: 'Genre tujuan tidak ditemukan.' };
      }

      const activeBorrowed = data.loans.filter(
        (l) => l.bookId === book.id && l.status === 'ACTIVE'
      ).length;

      if (input.totalCopies !== undefined && input.totalCopies < activeBorrowed) {
        return {
          status: 409 as const,
          error: `Total stok tidak boleh kurang dari jumlah sedang dipinjam (${activeBorrowed}).`,
        };
      }

      const nextTotal = input.totalCopies ?? book.totalCopies;
      Object.assign(book, input);
      book.totalCopies = nextTotal;
      book.availableCopies = nextTotal - activeBorrowed;
      book.updatedAt = new Date().toISOString();

      const genre = data.genres.find((g) => g.id === book.genreId);
      if (genre) genre.updatedAt = book.updatedAt;

      return { status: 200 as const, book };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ book: result.book });
  });

  router.delete('/books/:id', async (req, res) => {
    const result = await db.mutate((data) => {
      const idx = data.books.findIndex((b) => b.id === req.params.id);
      if (idx === -1) {
        return { status: 404 as const, error: 'Buku tidak ditemukan.' };
      }
      const hasOpenLoan = data.loans.some(
        (l) =>
          l.bookId === req.params.id &&
          (l.status === 'PENDING' || l.status === 'ACTIVE')
      );
      if (hasOpenLoan) {
        return {
          status: 409 as const,
          error: 'Buku tidak dapat dihapus karena masih memiliki pinjaman aktif atau menunggu ACC.',
        };
      }
      const [removed] = data.books.splice(idx, 1);
      return { status: 200 as const, removedId: removed.id };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ ok: true, id: result.removedId });
  });

  router.post('/genres', async (req, res) => {
    const parsed = genreInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data genre tidak valid.',
      });
      return;
    }

    const input = parsed.data;
    const slug = input.slug || toSlug(input.name);
    if (!slug) {
      res.status(400).json({ error: 'Slug genre tidak valid.' });
      return;
    }

    const result = await db.mutate((data) => {
      if (data.genres.some((g) => g.slug === slug)) {
        return { status: 409 as const, error: 'Slug genre sudah digunakan.' };
      }
      const genre = {
        id: `g-${crypto.randomUUID().slice(0, 8)}`,
        slug,
        name: input.name,
        subtitle: input.subtitle,
        accentColor: input.accentColor,
        order: input.order,
        updatedAt: new Date().toISOString(),
      };
      data.genres.push(genre);
      return { status: 201 as const, genre };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({ genre: result.genre });
  });

  router.patch('/genres/:id', async (req, res) => {
    const parsed = genreInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Perubahan genre tidak valid.',
      });
      return;
    }

    const input = parsed.data;
    const result = await db.mutate((data) => {
      const genre = data.genres.find((g) => g.id === req.params.id);
      if (!genre) {
        return { status: 404 as const, error: 'Genre tidak ditemukan.' };
      }
      const nextSlug =
        input.slug !== undefined
          ? input.slug
          : input.name
            ? toSlug(input.name)
            : genre.slug;
      if (data.genres.some((g) => g.id !== genre.id && g.slug === nextSlug)) {
        return { status: 409 as const, error: 'Slug genre sudah digunakan.' };
      }
      Object.assign(genre, input, {
        slug: nextSlug,
        updatedAt: new Date().toISOString(),
      });
      return { status: 200 as const, genre };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ genre: result.genre });
  });

  router.delete('/genres/:id', async (req, res) => {
    const result = await db.mutate((data) => {
      const idx = data.genres.findIndex((g) => g.id === req.params.id);
      if (idx === -1) {
        return { status: 404 as const, error: 'Genre tidak ditemukan.' };
      }
      const hasBooks = data.books.some((b) => b.genreId === req.params.id);
      if (hasBooks) {
        return {
          status: 409 as const,
          error: 'Genre tidak dapat dihapus karena masih memiliki buku di dalamnya.',
        };
      }
      data.genres.splice(idx, 1);
      return { status: 200 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ ok: true });
  });

  router.post('/uploads', (req, res) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message =
          err instanceof Error ? err.message : 'Gagal mengunggah gambar cover.';
        res.status(400).json({ error: message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Pilih file gambar cover terlebih dahulu.' });
        return;
      }
      const safeName = path.basename(req.file.filename);
      res.status(201).json({ url: `/uploads/${safeName}` });
    });
  });

  return router;
}
