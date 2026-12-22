import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Clock } from 'lucide-react';
import { api } from '../lib/api';
import type { BookDTO, GenreDTO, LiveLoansResponse } from '../types/library';
import { BookInspectorModal } from '../components/books/BookInspectorModal';
import { BookTile } from '../components/books/BookTile';
import { GenreCard } from '../components/books/GenreCard';
import { SearchPill } from '../components/ui/SearchPill';

export function CollectionsPage() {
  const [genres, setGenres] = useState<GenreDTO[]>([]);
  const [books, setBooks] = useState<BookDTO[]>([]);
  const [live, setLive] = useState<LiveLoansResponse | null>(null);
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);

  const loadAll = async () => {
    setError('');
    try {
      const [gRes, bRes, lRes] = await Promise.all([
        api.getGenres(),
        api.getBooks(),
        api.getLiveLoans(),
      ]);
      setGenres(gRes.genres);
      setBooks(bRes.books);
      setLive(lRes);
    } catch {
      setError('Tidak dapat memuat data koleksi dari server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const filteredGenres = useMemo(() => {
    const q = query.trim().toLowerCase();
    return genres.filter((g) => {
      if (availableOnly && g.availableTitles <= 0) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) || g.subtitle.toLowerCase().includes(q)
      );
    });
  }, [genres, query, availableOnly]);

  const matchingBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q && !availableOnly) return [];
    return books.filter((b) => {
      if (availableOnly && b.availableCopies <= 0) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.genreName.toLowerCase().includes(q)
      );
    });
  }, [books, query, availableOnly]);

  const selectedBook = books.find((b) => b.id === selectedBookId) ?? null;

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 pb-32 pt-8 sm:px-6 sm:pt-12">
      <header className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#141414] sm:text-3xl">
          Koleksi Rak
        </h1>
      </header>

      <div className="mx-auto mt-6 max-w-xl">
        <SearchPill
          value={query}
          onChange={setQuery}
          placeholder="Cari genre atau buku"
          onFilterClick={() => setShowFilters((v) => !v)}
          filterActive={showFilters || availableOnly}
        />

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-black/8 bg-white p-3">
                <button
                  type="button"
                  onClick={() => setAvailableOnly(false)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                    !availableOnly
                      ? 'bg-[#141414] text-white'
                      : 'bg-[#F3F2ED] text-[#141414] hover:bg-[#E7E5DD]'
                  }`}
                >
                  Semua Judul
                </button>
                <button
                  type="button"
                  onClick={() => setAvailableOnly(true)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                    availableOnly
                      ? 'bg-[#141414] text-white'
                      : 'bg-[#F3F2ED] text-[#141414] hover:bg-[#E7E5DD]'
                  }`}
                >
                  Hanya Tersedia
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-[#595852]">
          {query.trim()
            ? `Hasil untuk "${query.trim()}"`
            : availableOnly
              ? 'Menampilkan rak dengan stok tersedia'
              : 'Menampilkan semua genre'}
        </p>

        {live && (
          <Link
            to="/dipinjam"
            className="inline-flex items-center gap-2 rounded-full border border-black/8 bg-white px-4 py-2 text-xs font-semibold text-[#141414] transition hover:bg-[#EFEEE9]"
          >
            <Clock className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
            <span>{live.summary.totalActive} buku sedang dipinjam hari ini</span>
          </Link>
        )}
      </div>

      {error ? (
        <div className="mt-8 rounded-2xl border border-[#A61B1B]/20 bg-[#FCEAEA] p-6 text-center">
          <p className="text-sm font-medium text-[#A61B1B]">{error}</p>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="mt-3 h-11 rounded-full bg-[#141414] px-5 text-xs font-semibold text-white"
          >
            Muat Ulang
          </button>
        </div>
      ) : loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-72 animate-pulse rounded-[26px] bg-[#EFEEE9]"
            />
          ))}
        </div>
      ) : (
        <>
          {filteredGenres.length > 0 && (
            <section className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredGenres.map((genre, idx) => (
                <GenreCard key={genre.id} genre={genre} index={idx} />
              ))}
            </section>
          )}

          {matchingBooks.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-5 text-base font-bold text-[#141414]">
                Buku yang cocok ({matchingBooks.length})
              </h2>
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4">
                {matchingBooks.map((book, idx) => (
                  <BookTile
                    key={book.id}
                    book={book}
                    index={idx}
                    onSelect={(b) => setSelectedBookId(b.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {filteredGenres.length === 0 && matchingBooks.length === 0 && (
            <div className="mt-12 rounded-3xl border border-dashed border-black/15 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-[#141414]">
                Tidak ada rak atau buku yang cocok.
              </p>
              <p className="mt-1 text-xs text-[#595852]">
                Coba kata kunci lain atau nonaktifkan filter ketersediaan.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setAvailableOnly(false);
                }}
                className="mt-4 h-11 rounded-full bg-[#141414] px-5 text-xs font-semibold text-white"
              >
                Reset Pencarian
              </button>
            </div>
          )}
        </>
      )}

      <BookInspectorModal
        bookId={selectedBookId}
        initialBook={selectedBook}
        onClose={() => setSelectedBookId(null)}
        onLoanCreated={() => void loadAll()}
      />
    </main>
  );
}
