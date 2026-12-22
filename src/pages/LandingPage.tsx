import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatDateId } from '../lib/dates';
import type { BookDTO, GenreDTO, LiveLoansResponse } from '../types/library';
import { BookInspectorModal } from '../components/books/BookInspectorModal';
import { GenreCard } from '../components/books/GenreCard';
import { TopHeader } from '../components/layout/TopHeader';
import { LiveLoanBadge } from '../components/loans/LiveLoanBadge';

function GenreSpeechBubble({
  label,
  color,
  visible,
}: {
  label: string;
  color: string;
  visible: boolean;
}) {
  return (
    <motion.span
      initial={false}
      animate={{
        opacity: visible ? 1 : 0,
        y: visible ? 0 : 6,
        scale: visible ? 1 : 0.92,
      }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      style={{ backgroundColor: color }}
      className="pointer-events-none absolute -top-11 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-semibold leading-none text-white shadow-md"
    >
      {label}
      <span
        style={{ backgroundColor: color }}
        className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 rounded-[1px]"
        aria-hidden="true"
      />
    </motion.span>
  );
}

export function LandingPage() {
  const { user, openAuthModal } = useAuth();
  const [genres, setGenres] = useState<GenreDTO[]>([]);
  const [books, setBooks] = useState<BookDTO[]>([]);
  const [live, setLive] = useState<LiveLoansResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'peminjam' | 'pengelola'>('peminjam');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [hoveredHeroId, setHoveredHeroId] = useState<string | null>(null);
  const [stripProgress, setStripProgress] = useState(0.2);

  const heroRef = useRef<HTMLElement>(null);
  const shelvesRef = useRef<HTMLElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const fanSpread = useTransform(scrollYProgress, [0, 1], [1, 1.18]);
  const fanLift = useTransform(scrollYProgress, [0, 1], [0, -34]);

  const loadData = async () => {
    setError('');
    try {
      const [gRes, bRes, lRes] = await Promise.all([
        api.getGenres(),
        api.getBooks({ featured: true }),
        api.getLiveLoans(),
      ]);
      setGenres(gRes.genres);
      setBooks(bRes.books);
      setLive(lRes);
    } catch {
      setError('Gagal memuat koleksi dari server. Pastikan backend berjalan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const genreColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of genres) map.set(g.id, g.accentColor);
    return map;
  }, [genres]);

  // Select 1 iconic book from each genre (6 genres -> 6 diverse hero covers)
  const heroCovers = useMemo(() => {
    if (books.length === 0 || genres.length === 0) return [];
    const byGenre = genres
      .map((g) => books.find((b) => b.genreId === g.id))
      .filter((b): b is BookDTO => Boolean(b));
    return byGenre.slice(0, 6);
  }, [books, genres]);

  // Default resting speech bubbles point accurately at their exact matching books
  const defaultBubbleIndices = useMemo(() => new Set([0, 2, 5]), []);

  const selectedBook = books.find((b) => b.id === selectedBookId) ?? null;

  const scrollShelvesIntoView = () => {
    shelvesRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollStrip = (dir: -1 | 1) => {
    const el = stripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const handleStripScroll = () => {
    const el = stripRef.current;
    if (!el) return;
    const max = Math.max(1, el.scrollWidth - el.clientWidth);
    setStripProgress(Math.max(0.15, Math.min(1, el.scrollLeft / max)));
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] pb-24 text-[#141414]">
      <TopHeader onJumpShelves={scrollShelvesIntoView} />

      <section
        ref={heroRef}
        className="relative overflow-x-clip px-4 pb-16 pt-12 sm:px-6 sm:pt-18 lg:px-8 lg:pb-24"
      >
        <div className="mx-auto max-w-5xl text-center">
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="text-4xl font-bold leading-[1.06] tracking-[-0.035em] text-[#141414] sm:text-6xl lg:text-[68px]"
          >
            Rak perpustakaan yang terasa nyata di browser Anda.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-[#595852] sm:text-base"
          >
            Jelajahi koleksi buku per genre, baca sinopsis serta cek ketersediaan
            stok, dan pantau peminjaman secara live setiap hari.
          </motion.p>

          <div className="relative mx-auto mt-16 flex min-h-[205px] max-w-4xl items-end justify-center sm:mt-20 sm:min-h-[250px]">
            <motion.div
              style={{ y: fanLift }}
              className="flex items-end justify-center px-2"
            >
              {loading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="-mx-2.5 h-36 w-24 animate-pulse rounded-xl bg-[#EFEEE9] sm:h-48 sm:w-32"
                    />
                  ))
                : heroCovers.map((book, idx) => {
                    const center = (heroCovers.length - 1) / 2;
                    const offset = idx - center;
                    const rotate = offset * 5.2;
                    const translateY = Math.abs(offset) * 9;
                    const isHovered = hoveredHeroId === book.id;
                    const bubbleVisible =
                      hoveredHeroId !== null
                        ? isHovered
                        : defaultBubbleIndices.has(idx);
                    const bubbleColor = genreColorMap.get(book.genreId) ?? '#141414';

                    return (
                      <motion.div
                        key={book.id}
                        style={{
                          rotate,
                          transformOrigin: 'bottom center',
                        }}
                        initial={{ y: translateY }}
                        animate={{
                          y: isHovered ? translateY - 18 : translateY,
                          scale: isHovered ? 1.06 : 1,
                          zIndex: isHovered ? 40 : 10 + Math.round(6 - Math.abs(offset)),
                        }}
                        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                        onMouseEnter={() => setHoveredHeroId(book.id)}
                        onMouseLeave={() => setHoveredHeroId(null)}
                        onFocus={() => setHoveredHeroId(book.id)}
                        onBlur={() => setHoveredHeroId(null)}
                        className={`relative shrink-0 ${
                          idx > 0 ? '-ml-4 sm:-ml-3' : ''
                        } ${idx === 0 || idx === 5 ? 'hidden sm:block' : ''} w-[94px] sm:w-[122px] lg:w-[138px]`}
                      >
                        <div className="hidden sm:block">
                          <GenreSpeechBubble
                            label={book.genreName}
                            color={bubbleColor}
                            visible={bubbleVisible}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedBookId(book.id)}
                          aria-label={`Lihat sinopsis ${book.title} (${book.genreName})`}
                          className="book-cover-shadow block aspect-[2/3] w-full overflow-hidden rounded-[10px] border-2 border-white bg-[#EFEEE9]"
                        >
                          <motion.img
                            style={{ scale: fanSpread }}
                            src={book.coverUrl}
                            alt={`Cover ${book.title}`}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      </motion.div>
                    );
                  })}
            </motion.div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={scrollShelvesIntoView}
              className="inline-flex h-12 items-center rounded-full bg-[#141414] px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A27]"
            >
              Lihat Rak Buku
            </button>
            <button
              type="button"
              onClick={() =>
                user
                  ? scrollShelvesIntoView()
                  : openAuthModal({
                      mode: 'register',
                      reason:
                        'Buat akun agar dapat mengajukan peminjaman dan menerima kode pesanan.',
                    })
              }
              className="inline-flex h-12 items-center rounded-full border border-black/14 bg-white px-6 text-sm font-semibold text-[#141414] transition hover:bg-[#F8F7F4]"
            >
              {user ? 'Masuk ke Koleksi' : 'Buat Akun Peminjam'}
            </button>
          </div>
        </div>
      </section>

      <section
        id="alur-pinjam"
        className="border-t border-black/6 bg-[#F8F7F4] px-4 py-20 sm:px-6 lg:px-8"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-3xl font-bold leading-tight tracking-[-0.03em] text-[#141414] sm:text-4xl">
              Sederhana untuk peminjam. Rapi untuk pengelola.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#595852]">
              Setiap pengajuan buku menghasilkan kode pesanan unik yang mencatat
              waktu pengajuan, nama peminjam, NIM/NIK, judul buku, dan tanggal
              pengembalian.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                to="/dipinjam"
                className="inline-flex h-11 items-center rounded-full bg-[#141414] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2A27]"
              >
                Pantau Sedang Dipinjam
              </Link>
              <Link
                to="/koleksi"
                className="inline-flex h-11 items-center rounded-full border border-black/14 bg-white px-5 text-xs font-semibold text-[#141414] transition hover:bg-[#EFEEE9]"
              >
                Buka Semua Koleksi
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-[26px] border border-black/8 bg-white shadow-[0_20px_50px_-28px_rgba(20,20,20,0.22)]">
              <div className="relative grid grid-cols-2 bg-[#EFEEE9]">
                <button
                  type="button"
                  onClick={() => setActiveTab('peminjam')}
                  className="relative z-10 px-5 py-4 text-left text-sm font-semibold focus-visible:outline-offset-[-3px]"
                >
                  {activeTab === 'peminjam' && (
                    <motion.span
                      layoutId="landing-role-tab"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-t-[20px] bg-[#141414]"
                    />
                  )}
                  <span
                    className={`transition-colors duration-200 ${
                      activeTab === 'peminjam'
                        ? 'text-white'
                        : 'text-[#595852] hover:text-[#141414]'
                    }`}
                  >
                    Peminjam
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('pengelola')}
                  className="relative z-10 px-5 py-4 text-left text-sm font-semibold focus-visible:outline-offset-[-3px]"
                >
                  {activeTab === 'pengelola' && (
                    <motion.span
                      layoutId="landing-role-tab"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-t-[20px] bg-[#141414]"
                    />
                  )}
                  <span
                    className={`transition-colors duration-200 ${
                      activeTab === 'pengelola'
                        ? 'text-white'
                        : 'text-[#595852] hover:text-[#141414]'
                    }`}
                  >
                    Admin Perpustakaan
                  </span>
                </button>
              </div>

              <div className="min-h-[220px] p-6">
                <AnimatePresence mode="wait">
                  {activeTab === 'peminjam' ? (
                    <motion.div
                      key="peminjam"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-4"
                    >
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl bg-[#F8F7F4] p-4">
                          <p className="font-mono-code text-xs font-semibold text-[#595852]">
                            01
                          </p>
                          <p className="mt-1.5 text-sm font-semibold text-[#141414]">
                            Pilih buku dari rak koleksi
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#595852]">
                            Cari judul atau telusuri rak per genre, cek stok yang
                            tersedia, dan baca sinopsis sebelum meminjam.
                          </p>
                        </div>
                        <div className="rounded-2xl bg-[#F8F7F4] p-4">
                          <p className="font-mono-code text-xs font-semibold text-[#595852]">
                            02
                          </p>
                          <p className="mt-1.5 text-sm font-semibold text-[#141414]">
                            Terima kode pesanan PRP
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#595852]">
                            Tentukan tanggal kembali (maks 14 hari) dan pantau status
                            persetujuan di halaman Pinjaman Saya.
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-[#595852]">
                        Batas kuota peminjaman aktif per akun: 3 buku dalam waktu
                        bersamaan.
                      </p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="pengelola"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-4"
                    >
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl bg-[#F8F7F4] p-4">
                          <p className="font-mono-code text-xs font-semibold text-[#595852]">
                            ACC &amp; VERIFIKASI
                          </p>
                          <p className="mt-1.5 text-sm font-semibold text-[#141414]">
                            Cari kode pesanan secara instan
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#595852]">
                            Lihat waktu pengajuan, nama, NIM/NIK, buku, dan ubah
                            tanggal kembali sebelum menyetujui.
                          </p>
                        </div>
                        <div className="rounded-2xl bg-[#F8F7F4] p-4">
                          <p className="font-mono-code text-xs font-semibold text-[#595852]">
                            CRUD KATALOG &amp; USER
                          </p>
                          <p className="mt-1.5 text-sm font-semibold text-[#141414]">
                            Kelola rak genre, buku, dan anggota
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#595852]">
                            Tambah atau ubah data buku, unggah cover, atur stok, dan
                            kelola akun peminjam dari satu tempat.
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-[#595852]">
                        Stok tersedia berkurang otomatis saat pesanan di-ACC dan
                        kembali saat buku diterima.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#141414] sm:text-4xl">
                Sorotan di Rak Utama
              </h2>
              <p className="mt-2 text-sm text-[#595852]">
                Pilih sampul buku untuk melihat detail informasi dan sinopsis lengkap.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollStrip(-1)}
                aria-label="Geser sorotan ke kiri"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-black/12 bg-white text-[#141414] transition hover:bg-[#F3F2ED]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollStrip(1)}
                aria-label="Geser sorotan ke kanan"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-black/12 bg-white text-[#141414] transition hover:bg-[#F3F2ED]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div
            ref={stripRef}
            onScroll={handleStripScroll}
            className="no-scrollbar mt-8 flex snap-x gap-5 overflow-x-auto pb-4"
          >
            {books.slice(0, 12).map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => setSelectedBookId(book.id)}
                className="group w-44 shrink-0 snap-start text-left sm:w-52"
              >
                <div className="book-cover-shadow aspect-[2/3] w-full overflow-hidden rounded-[12px] border-2 border-white bg-[#EFEEE9] transition duration-300 group-hover:-translate-y-2">
                  <img
                    src={book.coverUrl}
                    alt={`Cover ${book.title}`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <p className="mt-3 line-clamp-1 text-sm font-semibold text-[#141414] group-hover:underline">
                  {book.title}
                </p>
                <p className="line-clamp-1 text-xs text-[#595852]">{book.author}</p>
              </button>
            ))}
          </div>

          <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-black/8">
            <div
              className="h-full rounded-full bg-[#141414] transition-all duration-200"
              style={{ width: `${Math.round(stripProgress * 100)}%` }}
            />
          </div>
        </div>
      </section>

      <section
        ref={shelvesRef}
        id="rak-genre"
        className="border-t border-black/6 bg-[#F8F7F4] px-4 py-20 sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#141414] sm:text-4xl">
                Rak Koleksi per Genre
              </h2>
              <p className="mt-2 text-sm text-[#595852]">
                Pilih genre untuk menelusuri rak beserta seluruh judul buku di
                dalamnya.
              </p>
            </div>
            <Link
              to="/koleksi"
              className="inline-flex h-11 items-center rounded-full bg-[#141414] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2A27]"
            >
              Semua Koleksi
            </Link>
          </div>

          {error ? (
            <div className="mt-8 rounded-2xl border border-[#A61B1B]/20 bg-[#FCEAEA] p-6 text-center">
              <p className="text-sm font-medium text-[#A61B1B]">{error}</p>
              <button
                type="button"
                onClick={() => void loadData()}
                className="mt-3 h-10 rounded-full bg-[#141414] px-5 text-xs font-semibold text-white"
              >
                Coba Muat Ulang
              </button>
            </div>
          ) : loading ? (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-[26px] bg-[#EFEEE9]"
                />
              ))}
            </div>
          ) : (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {genres.map((genre, idx) => (
                <GenreCard key={genre.id} genre={genre} index={idx} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#141414] sm:text-4xl">
                Sedang Dipinjam Hari Ini
              </h2>
              <p className="mt-2 text-sm text-[#595852]">
                {live
                  ? `Status diperbarui live per ${formatDateId(live.today)}. Identitas peminjam disamarkan pada halaman publik.`
                  : 'Status peminjaman aktif diperbarui otomatis setiap hari.'}
              </p>
            </div>
            <Link
              to="/dipinjam"
              className="inline-flex h-11 items-center rounded-full border border-black/14 bg-white px-5 text-xs font-semibold text-[#141414] transition hover:bg-[#F3F2ED]"
            >
              Buka Kategori Dipinjam
            </Link>
          </div>

          {live && live.items.length > 0 ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {live.items.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedBookId(item.bookId)}
                  className="flex flex-col rounded-2xl border border-black/8 bg-[#F8F7F4] p-4 text-left transition hover:border-black/18 hover:bg-[#F1F0EB]"
                >
                  <div className="flex gap-3.5">
                    <img
                      src={item.coverUrl}
                      alt={`Cover ${item.title}`}
                      className="book-cover-shadow h-24 w-16 shrink-0 rounded-md border border-white object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold text-[#141414]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#595852]">
                        {item.borrowerMasked}
                      </p>
                      <p className="mt-2 text-xs text-[#595852]">
                        Kembali: {formatDateId(item.dueDate)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3.5">
                    <LiveLoanBadge
                      daysRemaining={item.daysRemaining}
                      isOverdue={item.isOverdue}
                      dueLabel={item.dueLabel}
                    />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-8 rounded-2xl border border-dashed border-black/15 p-8 text-center text-sm text-[#595852]">
              Belum ada buku yang sedang dipinjam saat ini.
            </p>
          )}
        </div>
      </section>

      <footer className="border-t border-black/8 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-bold text-[#141414]">PustakaShelf</p>
            <p className="mt-0.5 text-xs text-[#595852]">
              Perpustakaan digital berbasis rak genre interaktif.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs font-medium text-[#595852]">
            <Link to="/koleksi" className="hover:text-[#141414]">
              Koleksi
            </Link>
            <Link to="/dipinjam" className="hover:text-[#141414]">
              Sedang Dipinjam
            </Link>
            <button
              type="button"
              onClick={() => openAuthModal({ mode: 'login' })}
              className="hover:text-[#141414]"
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => openAuthModal({ mode: 'register' })}
              className="hover:text-[#141414]"
            >
              Buat Akun
            </button>
          </div>
        </div>
      </footer>

      <BookInspectorModal
        bookId={selectedBookId}
        initialBook={selectedBook}
        onClose={() => setSelectedBookId(null)}
        onLoanCreated={() => void loadData()}
      />
    </div>
  );
}
