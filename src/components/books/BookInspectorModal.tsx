import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { formatDateId } from '../../lib/dates';
import type { BookDTO } from '../../types/library';
import { BorrowForm } from './BorrowForm';

const BookPreview3D = lazy(() =>
  import('../three/BookPreview3D').then((m) => ({ default: m.BookPreview3D }))
);

export function BookInspectorModal({
  bookId,
  initialBook,
  onClose,
  onLoanCreated,
}: {
  bookId: string | null;
  initialBook?: BookDTO | null;
  onClose: () => void;
  onLoanCreated?: () => void;
}) {
  const { user, openAuthModal } = useAuth();
  const [book, setBook] = useState<BookDTO | null>(initialBook ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [borrowing, setBorrowing] = useState(false);

  useEffect(() => {
    if (!bookId) {
      setBook(null);
      setBorrowing(false);
      setError('');
      return;
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);

    let active = true;
    setBook(initialBook ?? null);
    setBorrowing(false);
    setError('');
    setLoading(true);

    api
      .getBook(bookId)
      .then((res) => {
        if (active) setBook(res.book);
      })
      .catch(() => {
        if (active && !initialBook) setError('Gagal memuat detail buku.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [bookId, initialBook, onClose]);

  const handleRequestBorrow = () => {
    if (!book) return;
    if (!user) {
      openAuthModal({
        mode: 'login',
        reason: `Masuk atau buat akun untuk mengajukan peminjaman "${book.title}".`,
        onSuccess: () => setBorrowing(true),
      });
      return;
    }
    setBorrowing(true);
  };

  return (
    <AnimatePresence>
      {bookId && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto p-4 sm:p-6 lg:p-10"
          role="dialog"
          aria-modal="true"
          aria-label={book?.title ?? 'Detail Buku'}
        >
          <motion.button
            type="button"
            aria-label="Tutup detail buku"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 cursor-default bg-[#F8F7F4]/90 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="relative z-10 my-auto grid w-full max-w-5xl items-center gap-6 lg:grid-cols-12 lg:gap-10"
          >
            <div className="lg:col-span-5">
              {book ? (
                <Suspense
                  fallback={
                    <div className="flex h-[320px] items-center justify-center text-xs text-[#595852]">
                      Memuat tampilan buku...
                    </div>
                  }
                >
                  <BookPreview3D
                    title={book.title}
                    author={book.author}
                    synopsis={book.synopsis}
                    coverUrl={book.coverUrl}
                    spineColor={book.spineColor}
                    backColor={book.backColor}
                  />
                </Suspense>
              ) : (
                <div className="h-[300px]" />
              )}
            </div>

            <div className="relative rounded-[26px] border border-black/8 bg-white p-6 shadow-[0_24px_60px_-28px_rgba(20,20,20,0.22)] sm:p-8 lg:col-span-7">
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#595852] transition hover:bg-black/6 hover:text-[#141414]"
              >
                <X className="h-5 w-5" />
              </button>

              {error ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-medium text-[#A61B1B]">{error}</p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-4 h-11 rounded-full bg-[#141414] px-5 text-xs font-semibold text-white"
                  >
                    Tutup
                  </button>
                </div>
              ) : !book && loading ? (
                <div className="space-y-3 py-6">
                  <div className="h-7 w-2/3 animate-pulse rounded-lg bg-[#EFEEE9]" />
                  <div className="h-4 w-1/3 animate-pulse rounded bg-[#EFEEE9]" />
                  <div className="h-24 w-full animate-pulse rounded-xl bg-[#EFEEE9]" />
                </div>
              ) : book ? (
                <div className="flex flex-col">
                  <div className="flex flex-wrap items-center gap-2 pr-10 text-xs">
                    <Link
                      to={`/koleksi/${book.genreSlug}`}
                      onClick={onClose}
                      className="font-semibold text-[#595852] transition hover:text-[#141414]"
                    >
                      {book.genreName}
                    </Link>
                    <span className="text-black/20" aria-hidden="true">
                      /
                    </span>
                    <span
                      className={`font-semibold ${
                        book.availableCopies > 0
                          ? 'text-[#16653E]'
                          : 'text-[#A61B1B]'
                      }`}
                    >
                      {book.availableCopies > 0
                        ? `${book.availableCopies} dari ${book.totalCopies} tersedia`
                        : 'Sedang dipinjam semua'}
                    </span>
                  </div>

                  <h2 className="mt-2.5 pr-8 text-2xl font-bold leading-tight tracking-tight text-[#141414] sm:text-3xl">
                    {book.title}
                  </h2>
                  <p className="mt-1 text-sm text-[#595852]">{book.author}</p>

                  <p className="mt-5 text-sm leading-relaxed text-[#2A2A27]">
                    {book.synopsis}
                  </p>

                  <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-black/8 pt-5 text-xs sm:grid-cols-3">
                    <div>
                      <dt className="text-[#6C6B64]">Penerbit</dt>
                      <dd className="mt-0.5 font-semibold text-[#141414]">
                        {book.publisher || '-'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#6C6B64]">Tahun</dt>
                      <dd className="mt-0.5 font-semibold text-[#141414]">
                        {book.publishedYear}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#6C6B64]">Halaman</dt>
                      <dd className="mt-0.5 font-semibold text-[#141414]">
                        {book.pages} hlm
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#6C6B64]">Bahasa</dt>
                      <dd className="mt-0.5 font-semibold text-[#141414]">
                        {book.language}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#6C6B64]">ISBN</dt>
                      <dd className="font-mono-code mt-0.5 font-medium text-[#141414]">
                        {book.isbn || '-'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#6C6B64]">Dipinjam</dt>
                      <dd className="mt-0.5 font-semibold text-[#141414]">
                        {book.borrowedCount} eksemplar
                      </dd>
                    </div>
                  </dl>

                  {book.availableCopies === 0 && book.nearestDueDate && (
                    <p className="mt-3 text-xs font-medium text-[#8C4F08]">
                      Estimasi pengembalian terdekat: {formatDateId(book.nearestDueDate)}.
                    </p>
                  )}

                  <div className="mt-6">
                    {borrowing && user ? (
                      <BorrowForm
                        book={book}
                        onCancel={() => setBorrowing(false)}
                        onSuccess={() => {
                          onLoanCreated?.();
                        }}
                      />
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={book.availableCopies <= 0}
                          onClick={handleRequestBorrow}
                          className="inline-flex h-12 items-center justify-center rounded-full bg-[#141414] px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A27] disabled:cursor-not-allowed disabled:bg-black/25"
                        >
                          {book.availableCopies <= 0
                            ? 'Stok Sedang Dipinjam'
                            : user
                              ? 'Ajukan Pinjam'
                              : 'Masuk untuk Pinjam'}
                        </button>
                        <Link
                          to="/dipinjam"
                          onClick={onClose}
                          className="inline-flex h-12 items-center justify-center rounded-full px-4 text-sm font-semibold text-[#595852] transition hover:text-[#141414]"
                        >
                          Lihat Sedang Dipinjam
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
