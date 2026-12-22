import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';
import type { BookDTO, GenreDTO } from '../types/library';
import { BookInspectorModal } from '../components/books/BookInspectorModal';
import { BookTile } from '../components/books/BookTile';
import { SearchPill } from '../components/ui/SearchPill';

const Bookshelf3D = lazy(() =>
  import('../components/three/Bookshelf3D').then((m) => ({
    default: m.Bookshelf3D,
  }))
);

export function CollectionDetailPage() {
  const { slug = '' } = useParams();
  const [genre, setGenre] = useState<GenreDTO | null>(null);
  const [books, setBooks] = useState<BookDTO[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);

  const loadCollection = async () => {
    setError('');
    try {
      const [gRes, bRes] = await Promise.all([
        api.getGenres(),
        api.getBooks({ genre: slug }),
      ]);
      const found = gRes.genres.find((g) => g.slug === slug || g.id === slug) ?? null;
      setGenre(found);
      setBooks(bRes.books);
      if (!found) {
        setError('Genre atau rak yang dicari tidak ditemukan.');
      }
    } catch {
      setError('Gagal memuat isi rak koleksi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    void loadCollection();
  }, [slug]);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q)
    );
  }, [books, query]);

  const featuredShelfBooks = useMemo(() => {
    const flagged = books.filter((b) => b.isFeaturedShelf);
    return (flagged.length > 0 ? flagged : books).slice(0, 10);
  }, [books]);

  const selectedBook = books.find((b) => b.id === selectedBookId) ?? null;

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 pb-32 pt-6 sm:px-6 sm:pt-10">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/koleksi"
          className="inline-flex h-11 items-center gap-2 rounded-full border border-black/8 bg-white px-4 text-xs font-semibold text-[#141414] transition hover:bg-[#EFEEE9]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Semua Koleksi</span>
        </Link>
        {genre && (
          <span className="font-mono-code text-xs font-semibold text-[#595852]">
            {books.length} judul
          </span>
        )}
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="mx-auto h-10 w-56 animate-pulse rounded-xl bg-[#EFEEE9]" />
          <div className="h-72 animate-pulse rounded-[22px] bg-[#EFEEE9]" />
        </div>
      ) : error && !genre ? (
        <div className="mt-10 rounded-3xl border border-black/10 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-[#141414]">{error}</p>
          <Link
            to="/koleksi"
            className="mt-4 inline-flex h-11 items-center rounded-full bg-[#141414] px-5 text-xs font-semibold text-white"
          >
            Kembali ke Koleksi
          </Link>
        </div>
      ) : (
        <>
          <header className="text-center">
            <h1 className="text-2xl font-bold tracking-tight text-[#141414] sm:text-4xl">
              {genre?.name}
            </h1>
            {genre?.subtitle && (
              <p className="mt-1.5 text-sm text-[#595852]">{genre.subtitle}</p>
            )}
          </header>

          <div className="mx-auto mt-6 max-w-lg">
            <SearchPill
              value={query}
              onChange={setQuery}
              placeholder={`Cari buku di ${genre?.name ?? 'koleksi ini'}`}
            />
          </div>

          {featuredShelfBooks.length > 0 && !query.trim() && (
            <section className="mt-9">
              <h2 className="mb-3 text-sm font-bold text-[#141414]">
                Buku unggulan di rak koleksi
              </h2>
              <Suspense
                fallback={
                  <div className="flex h-[290px] items-center justify-center rounded-[22px] bg-[#F3F2ED] text-xs text-[#595852]">
                    Memuat rak kayu 3D...
                  </div>
                }
              >
                <Bookshelf3D
                  books={featuredShelfBooks}
                  ariaLabel={`Rak kayu 3D ${genre?.name ?? ''}`}
                  onSelectBook={(item) => setSelectedBookId(item.id)}
                />
              </Suspense>
            </section>
          )}

          <section className="mt-10">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#141414]">
                {query.trim()
                  ? `Hasil pencarian (${filteredBooks.length})`
                  : 'Menampilkan semua buku'}
              </h2>
            </div>

            {filteredBooks.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-black/15 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-[#141414]">
                  {query.trim()
                    ? 'Tidak ada buku yang cocok di rak ini.'
                    : 'Rak ini belum berisi buku.'}
                </p>
                {query.trim() && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="mt-4 h-10 rounded-full bg-[#141414] px-5 text-xs font-semibold text-white"
                  >
                    Tampilkan Semua
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4">
                {filteredBooks.map((book, idx) => (
                  <BookTile
                    key={book.id}
                    book={book}
                    index={idx}
                    onSelect={(b) => setSelectedBookId(b.id)}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <BookInspectorModal
        bookId={selectedBookId}
        initialBook={selectedBook}
        onClose={() => setSelectedBookId(null)}
        onLoanCreated={() => void loadCollection()}
      />
    </main>
  );
}
