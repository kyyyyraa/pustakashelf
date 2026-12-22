import { Router } from 'express';
import type { JsonDatabase } from '../store/jsonDb.js';

export function createCatalogRouter(db: JsonDatabase): Router {
  const router = Router();

  router.get('/genres', async (_req, res) => {
    const data = await db.read();
    const sorted = [...data.genres].sort((a, b) => a.order - b.order);

    const payload = sorted.map((genre) => {
      const books = data.books.filter((b) => b.genreId === genre.id);
      const latestBookUpdate = books.reduce(
        (max, b) => (b.updatedAt > max ? b.updatedAt : max),
        genre.updatedAt
      );
      return {
        ...genre,
        bookCount: books.length,
        availableTitles: books.filter((b) => b.availableCopies > 0).length,
        previewCovers: books.slice(0, 3).map((b) => ({
          id: b.id,
          title: b.title,
          coverUrl: b.coverUrl,
          spineColor: b.spineColor,
        })),
        updatedAt: latestBookUpdate,
      };
    });

    res.json({ genres: payload });
  });

  router.get('/books', async (req, res) => {
    const data = await db.read();
    const genreParam =
      typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const qParam =
      typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const availableOnly = req.query.availableOnly === 'true';
    const featuredOnly = req.query.featured === 'true';

    const genreById = new Map(data.genres.map((g) => [g.id, g]));

    let books = data.books;
    if (genreParam) {
      const matchGenre = data.genres.find(
        (g) => g.id === genreParam || g.slug === genreParam
      );
      books = matchGenre
        ? books.filter((b) => b.genreId === matchGenre.id)
        : [];
    }

    if (qParam) {
      books = books.filter((b) => {
        const gName = genreById.get(b.genreId)?.name.toLowerCase() ?? '';
        return (
          b.title.toLowerCase().includes(qParam) ||
          b.author.toLowerCase().includes(qParam) ||
          b.isbn.toLowerCase().includes(qParam) ||
          b.synopsis.toLowerCase().includes(qParam) ||
          gName.includes(qParam)
        );
      });
    }

    if (availableOnly) {
      books = books.filter((b) => b.availableCopies > 0);
    }

    if (featuredOnly) {
      books = books.filter((b) => b.isFeaturedShelf);
    }

    const enriched = books.map((book) => {
      const genre = genreById.get(book.genreId);
      const borrowedCount = data.loans.filter(
        (l) => l.bookId === book.id && l.status === 'ACTIVE'
      ).length;
      const pendingCount = data.loans.filter(
        (l) => l.bookId === book.id && l.status === 'PENDING'
      ).length;
      return {
        ...book,
        genreName: genre?.name ?? 'Umum',
        genreSlug: genre?.slug ?? 'umum',
        borrowedCount,
        pendingCount,
      };
    });

    res.json({ books: enriched });
  });

  router.get('/books/:id', async (req, res) => {
    const data = await db.read();
    const book = data.books.find((b) => b.id === req.params.id);
    if (!book) {
      res.status(404).json({ error: 'Buku tidak ditemukan.' });
      return;
    }
    const genre = data.genres.find((g) => g.id === book.genreId);
    const activeLoans = data.loans.filter(
      (l) => l.bookId === book.id && l.status === 'ACTIVE'
    );
    const nearestDueDate =
      activeLoans
        .map((l) => l.dueDate)
        .sort()[0] || null;

    res.json({
      book: {
        ...book,
        genreName: genre?.name ?? 'Umum',
        genreSlug: genre?.slug ?? 'umum',
        borrowedCount: activeLoans.length,
        pendingCount: data.loans.filter(
          (l) => l.bookId === book.id && l.status === 'PENDING'
        ).length,
        nearestDueDate,
      },
    });
  });

  return router;
}
