import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateId, formatDateTimeId } from '../lib/dates';
import type { LiveLoansResponse } from '../types/library';
import { BookInspectorModal } from '../components/books/BookInspectorModal';
import { LiveLoanBadge } from '../components/loans/LiveLoanBadge';
import { SearchPill } from '../components/ui/SearchPill';

const Bookshelf3D = lazy(() =>
  import('../components/three/Bookshelf3D').then((m) => ({
    default: m.Bookshelf3D,
  }))
);

type FilterMode = 'ALL' | 'DUE_TODAY' | 'OVERDUE';

export function LiveBorrowedPage() {
  const [data, setData] = useState<LiveLoansResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('ALL');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);

  const loadLive = async (silent = false) => {
    if (!silent) setError('');
    else setRefreshing(true);
    try {
      const res = await api.getLiveLoans();
      setData(res);
      setError('');
    } catch {
      if (!silent) setError('Gagal memuat status buku yang sedang dipinjam.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadLive(false);
    const timer = window.setInterval(() => {
      void loadLive(true);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const filteredItems = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.items.filter((item) => {
      if (filter === 'OVERDUE' && !item.isOverdue) return false;
      if (filter === 'DUE_TODAY' && item.daysRemaining !== 0) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        item.genreName.toLowerCase().includes(q) ||
        item.orderCodeSuffix.toLowerCase().includes(q)
      );
    });
  }, [data, filter, query]);

  const shelfBooks = useMemo(() => {
    if (!data) return [];
    const seen = new Set<string>();
    return data.items
      .filter((item) => {
        if (seen.has(item.bookId)) return false;
        seen.add(item.bookId);
        return true;
      })
      .map((item) => ({
        id: item.bookId,
        title: item.title,
        author: item.author,
        coverUrl: item.coverUrl,
        spineColor: item.spineColor,
        backColor: item.backColor,
      }));
  }, [data]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 pb-32 pt-8 sm:px-6 sm:pt-12">
      <header className="flex flex-col items-center text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#141414] sm:text-3xl">
          Sedang Dipinjam
        </h1>
        <p className="mt-1.5 max-w-lg text-sm text-[#595852]">
          Kategori khusus buku aktif yang diperbarui otomatis per hari. Nama lengkap
          dan NIM/NIK hanya dapat dilihat pengelola.
        </p>

        {data && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs text-[#595852]">
            <span>Tanggal aktif: {formatDateId(data.today)}</span>
            <span aria-hidden="true">|</span>
            <span>Pembaruan terakhir: {formatDateTimeId(data.updatedAt)}</span>
            <button
              type="button"
              onClick={() => void loadLive(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 font-semibold text-[#141414] transition hover:bg-[#EFEEE9]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Segarkan
            </button>
          </div>
        )}
      </header>

      {data && (
        <div className="mt-7 grid grid-cols-3 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-black/6 bg-white p-4 text-center">
            <p className="font-mono-code text-2xl font-bold text-[#141414]">
              {data.summary.totalActive}
            </p>
            <p className="mt-1 text-xs font-medium text-[#595852]">Aktif</p>
          </div>
          <div className="rounded-2xl border border-black/6 bg-white p-4 text-center">
            <p className="font-mono-code text-2xl font-bold text-[#8C4F08]">
              {data.summary.dueTodayCount}
            </p>
            <p className="mt-1 text-xs font-medium text-[#595852]">
              Jatuh tempo hari ini
            </p>
          </div>
          <div className="rounded-2xl border border-black/6 bg-white p-4 text-center">
            <p className="font-mono-code text-2xl font-bold text-[#A61B1B]">
              {data.summary.overdueCount}
            </p>
            <p className="mt-1 text-xs font-medium text-[#595852]">Terlambat</p>
          </div>
        </div>
      )}

      {shelfBooks.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-bold text-[#141414]">
            Rak buku yang sedang beredar
          </h2>
          <Suspense
            fallback={
              <div className="flex h-[290px] items-center justify-center rounded-[22px] bg-[#F3F2ED] text-xs text-[#595852]">
                Memuat rak 3D...
              </div>
            }
          >
            <Bookshelf3D
              books={shelfBooks}
              ariaLabel="Rak buku sedang dipinjam"
              onSelectBook={(b) => setSelectedBookId(b.id)}
            />
          </Suspense>
        </section>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'ALL', label: 'Semua Aktif' },
              { id: 'DUE_TODAY', label: 'Jatuh Tempo Hari Ini' },
              { id: 'OVERDUE', label: 'Terlambat' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-10 rounded-full px-4 text-xs font-semibold transition ${
                filter === tab.id
                  ? 'bg-[#141414] text-white'
                  : 'border border-black/10 bg-white text-[#141414] hover:bg-[#EFEEE9]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:max-w-xs">
          <SearchPill
            value={query}
            onChange={setQuery}
            placeholder="Cari judul atau genre"
          />
        </div>
      </div>

      {error ? (
        <div className="mt-8 rounded-2xl border border-[#A61B1B]/20 bg-[#FCEAEA] p-6 text-center">
          <p className="text-sm font-medium text-[#A61B1B]">{error}</p>
          <button
            type="button"
            onClick={() => void loadLive(false)}
            className="mt-3 h-11 rounded-full bg-[#141414] px-5 text-xs font-semibold text-white"
          >
            Coba Lagi
          </button>
        </div>
      ) : loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-[#EFEEE9]" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-black/15 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-[#141414]">
            Tidak ada buku pada filter ini.
          </p>
          <p className="mt-1 text-xs text-[#595852]">
            {filter === 'ALL'
              ? 'Semua koleksi sedang berada di rak.'
              : 'Pilih tab "Semua Aktif" untuk melihat seluruh peminjaman.'}
          </p>
        </div>
      ) : (
        <section className="mt-6 grid gap-4 sm:grid-cols-2">
          {filteredItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedBookId(item.bookId)}
              className="flex gap-4 rounded-2xl border border-black/8 bg-white p-4 text-left transition hover:border-black/20 hover:bg-[#FCFBF8]"
            >
              <img
                src={item.coverUrl}
                alt={`Cover ${item.title}`}
                className="book-cover-shadow h-28 w-[76px] shrink-0 rounded-lg border border-white object-cover"
              />
              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#595852]">
                      {item.genreName}
                    </span>
                    <span className="font-mono-code text-[11px] font-semibold text-[#595852]">
                      #{item.orderCodeSuffix}
                    </span>
                  </div>
                  <h3 className="mt-1 line-clamp-1 text-base font-bold text-[#141414]">
                    {item.title}
                  </h3>
                  <p className="line-clamp-1 text-xs text-[#595852]">
                    Peminjam: {item.borrowerMasked}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#595852]">
                    Batas: <strong className="text-[#141414]">{formatDateId(item.dueDate)}</strong>
                  </span>
                  <LiveLoanBadge
                    daysRemaining={item.daysRemaining}
                    isOverdue={item.isOverdue}
                    dueLabel={item.dueLabel}
                  />
                </div>
              </div>
            </button>
          ))}
        </section>
      )}

      <BookInspectorModal
        bookId={selectedBookId}
        onClose={() => setSelectedBookId(null)}
        onLoanCreated={() => void loadLive(true)}
      />
    </main>
  );
}
