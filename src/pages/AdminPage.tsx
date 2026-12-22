import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Edit3, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { formatDateId, formatDateTimeId } from '../lib/dates';
import type {
  AdminOverviewDTO,
  BookDTO,
  GenreDTO,
  LoanRecordDTO,
  PublicUser,
  Role,
} from '../types/library';
import { LiveLoanBadge } from '../components/loans/LiveLoanBadge';
import { Modal } from '../components/ui/Modal';
import { SearchPill } from '../components/ui/SearchPill';
import { StatusPill } from '../components/ui/StatusPill';

type AdminTab = 'loans' | 'books' | 'genres' | 'users';
type AdminUserRow = PublicUser & { openLoanCount: number; totalLoanCount: number };

const COVER_PRESETS = [
  '/covers/laskar-pelangi.jpg',
  '/covers/bumi-manusia.jpg',
  '/covers/laut-bercerita.jpg',
  '/covers/data-intensive.jpg',
  '/covers/clean-code.jpg',
  '/covers/atomic-habits.jpg',
  '/covers/deep-work.jpg',
  '/covers/psychology-of-money.jpg',
  '/covers/sapiens.jpg',
  '/covers/design-everyday-things.jpg',
];

interface BookFormState {
  id?: string;
  genreId: string;
  title: string;
  author: string;
  isbn: string;
  publisher: string;
  publishedYear: number;
  pages: number;
  language: string;
  synopsis: string;
  coverUrl: string;
  spineColor: string;
  backColor: string;
  totalCopies: number;
  isFeaturedShelf: boolean;
}

interface GenreFormState {
  id?: string;
  name: string;
  slug: string;
  subtitle: string;
  accentColor: string;
  order: number;
}

interface UserFormState {
  id?: string;
  name: string;
  email: string;
  password: string;
  nimNik: string;
  phone: string;
  role: Role;
}

export function AdminPage() {
  const { user, openAuthModal } = useAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('loans');
  const [overview, setOverview] = useState<AdminOverviewDTO | null>(null);
  const [loans, setLoans] = useState<LoanRecordDTO[]>([]);
  const [books, setBooks] = useState<BookDTO[]>([]);
  const [genres, setGenres] = useState<GenreDTO[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [loanQuery, setLoanQuery] = useState('');
  const [loanStatus, setLoanStatus] = useState('ALL');
  const [bookQuery, setBookQuery] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [userRole, setUserRole] = useState('ALL');

  const [editingLoan, setEditingLoan] = useState<LoanRecordDTO | null>(null);
  const [loanBorrowDate, setLoanBorrowDate] = useState('');
  const [loanDueDate, setLoanDueDate] = useState('');
  const [loanNote, setLoanNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [rejectingLoan, setRejectingLoan] = useState<LoanRecordDTO | null>(null);

  const [bookForm, setBookForm] = useState<BookFormState | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [genreForm, setGenreForm] = useState<GenreFormState | null>(null);
  const [userForm, setUserForm] = useState<UserFormState | null>(null);
  const [saving, setSaving] = useState(false);

  const isAdmin = user?.role === 'admin';

  const loadAll = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setError('');
    try {
      const [ov, lRes, bRes, gRes, uRes] = await Promise.all([
        api.adminOverview(),
        api.adminLoans({ q: loanQuery.trim(), status: loanStatus }),
        api.getBooks({ q: bookQuery.trim() }),
        api.getGenres(),
        api.adminUsers({
          q: userQuery.trim(),
          role: userRole === 'ALL' ? '' : userRole,
        }),
      ]);
      setOverview(ov.overview);
      setLoans(lRes.loans);
      setBooks(bRes.books);
      setGenres(gRes.genres);
      setUsers(uRes.users);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Gagal memuat panel admin.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isAdmin, loanStatus, userRole]);

  const handleLoanSearchSubmit = async (q: string) => {
    setLoanQuery(q);
    if (!isAdmin) return;
    try {
      const res = await api.adminLoans({ q: q.trim(), status: loanStatus });
      setLoans(res.loans);
    } catch {
      // ignore transient error while typing
    }
  };

  const handleBookSearch = async (q: string) => {
    setBookQuery(q);
    try {
      const res = await api.getBooks({ q: q.trim() });
      setBooks(res.books);
    } catch {
      // ignore transient error while typing
    }
  };

  const handleUserSearch = async (q: string) => {
    setUserQuery(q);
    if (!isAdmin) return;
    try {
      const res = await api.adminUsers({
        q: q.trim(),
        role: userRole === 'ALL' ? '' : userRole,
      });
      setUsers(res.users);
    } catch {
      // ignore transient error while typing
    }
  };

  const openEditLoan = (loan: LoanRecordDTO) => {
    setEditingLoan(loan);
    setLoanBorrowDate(loan.borrowDate);
    setLoanDueDate(loan.dueDate);
    setLoanNote(loan.adminNote || '');
  };

  const runLoanAction = async (
    id: string,
    body: {
      action: 'approve' | 'reject' | 'return' | 'update';
      borrowDate?: string;
      dueDate?: string;
      adminNote?: string;
      rejectReason?: string;
    },
    successMsg: string
  ) => {
    setSaving(true);
    try {
      await api.adminUpdateLoan(id, body);
      pushToast(successMsg, 'success');
      setEditingLoan(null);
      setRejectingLoan(null);
      await loadAll();
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : 'Aksi gagal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLoan = async (loan: LoanRecordDTO) => {
    const note =
      loan.status === 'ACTIVE'
        ? ' Stok buku akan otomatis dikembalikan.'
        : '';
    if (!window.confirm(`Hapus catatan pesanan ${loan.orderCode}?${note}`)) return;
    try {
      await api.adminDeleteLoan(loan.id);
      pushToast(`Pesanan ${loan.orderCode} dihapus.`, 'info');
      await loadAll();
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Gagal menghapus pesanan.',
        'error'
      );
    }
  };

  const openNewBook = () => {
    setBookForm({
      genreId: genres[0]?.id ?? '',
      title: '',
      author: '',
      isbn: '',
      publisher: '',
      publishedYear: new Date().getFullYear(),
      pages: 250,
      language: 'Indonesia',
      synopsis: '',
      coverUrl: COVER_PRESETS[0],
      spineColor: '#1E3A5F',
      backColor: '#142740',
      totalCopies: 2,
      isFeaturedShelf: true,
    });
  };

  const openEditBook = (book: BookDTO) => {
    setBookForm({
      id: book.id,
      genreId: book.genreId,
      title: book.title,
      author: book.author,
      isbn: book.isbn,
      publisher: book.publisher,
      publishedYear: book.publishedYear,
      pages: book.pages,
      language: book.language,
      synopsis: book.synopsis,
      coverUrl: book.coverUrl,
      spineColor: book.spineColor,
      backColor: book.backColor,
      totalCopies: book.totalCopies,
      isFeaturedShelf: book.isFeaturedShelf,
    });
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !bookForm) return;
    setUploadingCover(true);
    try {
      const res = await api.adminUploadCover(file);
      setBookForm({ ...bookForm, coverUrl: res.url });
      pushToast('Gambar cover berhasil diunggah.', 'success');
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Gagal mengunggah gambar.',
        'error'
      );
    } finally {
      setUploadingCover(false);
    }
  };

  const submitBookForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!bookForm) return;
    setSaving(true);
    try {
      const payload = {
        genreId: bookForm.genreId,
        title: bookForm.title.trim(),
        author: bookForm.author.trim(),
        isbn: bookForm.isbn.trim(),
        publisher: bookForm.publisher.trim(),
        publishedYear: Number(bookForm.publishedYear),
        pages: Number(bookForm.pages),
        language: bookForm.language.trim(),
        synopsis: bookForm.synopsis.trim(),
        coverUrl: bookForm.coverUrl.trim(),
        spineColor: bookForm.spineColor,
        backColor: bookForm.backColor,
        totalCopies: Number(bookForm.totalCopies),
        isFeaturedShelf: bookForm.isFeaturedShelf,
      };
      if (bookForm.id) {
        await api.adminUpdateBook(bookForm.id, payload);
        pushToast('Data buku diperbarui.', 'success');
      } else {
        await api.adminCreateBook(payload);
        pushToast('Buku baru ditambahkan ke rak.', 'success');
      }
      setBookForm(null);
      await loadAll();
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Gagal menyimpan buku.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBook = async (book: BookDTO) => {
    if (!window.confirm(`Hapus buku "${book.title}" dari katalog?`)) return;
    try {
      await api.adminDeleteBook(book.id);
      pushToast(`"${book.title}" telah dihapus.`, 'info');
      await loadAll();
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Gagal menghapus buku.',
        'error'
      );
    }
  };

  const submitGenreForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!genreForm) return;
    setSaving(true);
    try {
      const payload = {
        name: genreForm.name.trim(),
        slug: genreForm.slug.trim() || undefined,
        subtitle: genreForm.subtitle.trim(),
        accentColor: genreForm.accentColor,
        order: Number(genreForm.order),
      };
      if (genreForm.id) {
        await api.adminUpdateGenre(genreForm.id, payload);
        pushToast('Genre diperbarui.', 'success');
      } else {
        await api.adminCreateGenre(payload);
        pushToast('Genre baru ditambahkan.', 'success');
      }
      setGenreForm(null);
      await loadAll();
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Gagal menyimpan genre.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGenre = async (genre: GenreDTO) => {
    if (!window.confirm(`Hapus genre "${genre.name}"?`)) return;
    try {
      await api.adminDeleteGenre(genre.id);
      pushToast(`Genre "${genre.name}" dihapus.`, 'info');
      await loadAll();
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Gagal menghapus genre.',
        'error'
      );
    }
  };

  const submitUserForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!userForm) return;
    setSaving(true);
    try {
      if (userForm.id) {
        const patch: Record<string, unknown> = {
          name: userForm.name.trim(),
          email: userForm.email.trim(),
          nimNik: userForm.nimNik.trim(),
          phone: userForm.phone.trim(),
          role: userForm.role,
        };
        if (userForm.password.trim()) {
          patch.password = userForm.password;
        }
        await api.adminUpdateUser(userForm.id, patch);
        pushToast('Data pengguna diperbarui.', 'success');
      } else {
        await api.adminCreateUser({
          name: userForm.name.trim(),
          email: userForm.email.trim(),
          password: userForm.password,
          nimNik: userForm.nimNik.trim(),
          phone: userForm.phone.trim(),
          role: userForm.role,
        });
        pushToast('Akun pengguna baru ditambahkan.', 'success');
      }
      setUserForm(null);
      await loadAll();
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Gagal menyimpan pengguna.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (target: AdminUserRow) => {
    if (!window.confirm(`Hapus akun "${target.name}" (${target.email})?`)) return;
    try {
      await api.adminDeleteUser(target.id);
      pushToast(`Akun "${target.name}" dihapus.`, 'info');
      await loadAll();
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Gagal menghapus akun.',
        'error'
      );
    }
  };

  if (!user || !isAdmin) {
    return (
      <main className="mx-auto flex min-h-[75vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-bold text-[#141414]">Panel Admin</h1>
        <p className="mt-2 text-sm text-[#595852]">
          Halaman ini khusus akun admin perpustakaan untuk menyetujui kode pesanan
          dan mengelola CRUD buku, genre, serta pengguna.
        </p>
        <button
          type="button"
          onClick={() =>
            openAuthModal({
              mode: 'login',
              reason: 'Masuk dengan akun admin perpustakaan.',
            })
          }
          className="mt-6 h-12 rounded-full bg-[#141414] px-7 text-sm font-semibold text-white"
        >
          Masuk sebagai Admin
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 pb-32 pt-8 sm:px-6 sm:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141414] sm:text-3xl">
            Panel Admin Perpustakaan
          </h1>
          <p className="mt-1 text-sm text-[#595852]">
            Kelola CRUD penuh untuk pesanan peminjaman, buku, genre, dan pengguna.
          </p>
        </div>
      </header>

      {overview && (
        <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Menunggu ACC', value: overview.pendingCount, tone: 'text-[#8C4F08]' },
            { label: 'Sedang Dipinjam', value: overview.activeCount, tone: 'text-[#1D4ED8]' },
            { label: 'Terlambat', value: overview.overdueCount, tone: 'text-[#A61B1B]' },
            { label: 'Total Judul', value: overview.totalTitles, tone: 'text-[#141414]' },
            {
              label: 'Stok Tersedia',
              value: `${overview.availableCopies}/${overview.totalCopies}`,
              tone: 'text-[#16653E]',
            },
            { label: 'Anggota', value: overview.memberCount, tone: 'text-[#141414]' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-black/6 bg-white p-3.5"
            >
              <p className={`font-mono-code text-xl font-bold ${stat.tone}`}>
                {stat.value}
              </p>
              <p className="mt-1 text-xs font-medium text-[#595852]">{stat.label}</p>
            </div>
          ))}
        </section>
      )}

      <div className="no-scrollbar mt-7 flex gap-1.5 overflow-x-auto rounded-2xl bg-[#EFEEE9] p-1 sm:w-fit">
        {(
          [
            { id: 'loans', label: 'Pesanan & ACC' },
            { id: 'books', label: 'Katalog Buku' },
            { id: 'genres', label: 'Genre & Rak' },
            { id: 'users', label: 'Anggota & User' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`h-10 shrink-0 rounded-xl px-4 text-xs font-semibold transition sm:px-5 ${
              tab === item.id
                ? 'bg-white text-[#141414] shadow-sm'
                : 'text-[#595852] hover:text-[#141414]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="mt-6 rounded-2xl bg-[#FCEAEA] p-5 text-sm text-[#A61B1B]">
          {error}
        </div>
      ) : loading ? (
        <div className="mt-6 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#EFEEE9]" />
          ))}
        </div>
      ) : tab === 'loans' ? (
        <section className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="w-full md:max-w-md">
              <SearchPill
                value={loanQuery}
                onChange={(v) => void handleLoanSearchSubmit(v)}
                placeholder="Cari kode (PRP-...), nama, NIM/NIK, buku"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'ALL', label: 'Semua' },
                { id: 'PENDING', label: 'Menunggu ACC' },
                { id: 'ACTIVE', label: 'Aktif' },
                { id: 'OVERDUE', label: 'Terlambat' },
                { id: 'RETURNED', label: 'Kembali' },
                { id: 'REJECTED', label: 'Ditolak' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setLoanStatus(s.id)}
                  className={`h-9 rounded-full px-3.5 text-xs font-semibold transition ${
                    loanStatus === s.id
                      ? 'bg-[#141414] text-white'
                      : 'border border-black/10 bg-white text-[#141414] hover:bg-[#EFEEE9]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {loans.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-black/15 bg-white p-10 text-center text-sm text-[#595852]">
              Tidak ada pesanan peminjaman yang cocok dengan filter ini.
            </div>
          ) : (
            <div className="space-y-3.5">
              {loans.map((loan) => (
                <article
                  key={loan.id}
                  className="rounded-2xl border border-black/8 bg-white p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/6 pb-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-code text-sm font-bold text-[#141414]">
                        {loan.orderCode}
                      </span>
                      <StatusPill status={loan.effectiveStatus} />
                      {loan.status === 'ACTIVE' && (
                        <LiveLoanBadge
                          daysRemaining={loan.daysRemaining}
                          isOverdue={loan.isOverdue}
                          dueLabel={loan.dueLabel}
                        />
                      )}
                    </div>
                    <span className="text-xs text-[#595852]">
                      Diajukan: {formatDateTimeId(loan.requestedAt)}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex gap-3.5">
                      {loan.book && (
                        <img
                          src={loan.book.coverUrl}
                          alt={`Cover ${loan.book.title}`}
                          className="book-cover-shadow h-24 w-16 shrink-0 rounded-md border border-white object-cover"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <h3 className="text-base font-bold text-[#141414]">
                          {loan.book?.title ?? 'Buku tidak tersedia'}
                        </h3>
                        <p className="text-xs text-[#595852]">
                          Peminjam:{' '}
                          <strong className="text-[#141414]">
                            {loan.borrowerSnapshot.name}
                          </strong>{' '}
                          ({loan.borrowerSnapshot.email})
                        </p>
                        <p className="font-mono-code text-xs font-medium text-[#141414]">
                          NIM/NIK: {loan.borrowerSnapshot.nimNik}
                        </p>
                        <p className="text-xs text-[#595852]">
                          Periode:{' '}
                          <strong className="text-[#141414]">
                            {formatDateId(loan.borrowDate)}
                          </strong>{' '}
                          s.d.{' '}
                          <strong className="text-[#141414]">
                            {formatDateId(loan.dueDate)}
                          </strong>
                          {loan.book?.availableCopies !== undefined && (
                            <span>
                              {' '}
                              · Sisa stok: {loan.book.availableCopies}/{loan.book.totalCopies}
                            </span>
                          )}
                        </p>
                        {loan.adminNote && (
                          <p className="text-xs text-[#43423D]">
                            Catatan: {loan.adminNote}
                          </p>
                        )}
                        {loan.rejectReason && (
                          <p className="text-xs text-[#A61B1B]">
                            Alasan ditolak: {loan.rejectReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {loan.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void runLoanAction(
                                loan.id,
                                { action: 'approve' },
                                `Pesanan ${loan.orderCode} berhasil di-ACC.`
                              )
                            }
                            className="h-10 rounded-full bg-[#16653E] px-4 text-xs font-semibold text-white transition hover:bg-[#125232] disabled:opacity-50"
                          >
                            ACC Pinjaman
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => {
                              setRejectingLoan(loan);
                              setRejectReason('');
                            }}
                            className="h-10 rounded-full border border-[#A61B1B]/30 px-4 text-xs font-semibold text-[#A61B1B] transition hover:bg-[#FCEAEA]"
                          >
                            Tolak
                          </button>
                        </>
                      )}

                      {loan.status === 'ACTIVE' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void runLoanAction(
                              loan.id,
                              { action: 'return' },
                              `Buku ${loan.orderCode} ditandai kembali.`
                            )
                          }
                          className="h-10 rounded-full bg-[#141414] px-4 text-xs font-semibold text-white transition hover:bg-[#2A2A27] disabled:opacity-50"
                        >
                          Tandai Kembali
                        </button>
                      )}

                      {(loan.status === 'PENDING' || loan.status === 'ACTIVE') && (
                        <button
                          type="button"
                          onClick={() => openEditLoan(loan)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-black/12 bg-white px-4 text-xs font-semibold text-[#141414] transition hover:bg-[#EFEEE9]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Ubah
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleDeleteLoan(loan)}
                        aria-label={`Hapus pesanan ${loan.orderCode}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#A61B1B]/25 bg-white text-[#A61B1B] transition hover:bg-[#FCEAEA]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : tab === 'books' ? (
        <section className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-md">
              <SearchPill
                value={bookQuery}
                onChange={(v) => void handleBookSearch(v)}
                placeholder="Cari judul, penulis, atau ISBN"
              />
            </div>
            <button
              type="button"
              onClick={openNewBook}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#141414] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2A27]"
            >
              <Plus className="h-4 w-4" />
              Tambah Buku
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-black/8 bg-white">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-black/8 bg-[#F8F7F4] text-[#595852]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Buku</th>
                  <th className="px-4 py-3 font-semibold">Genre</th>
                  <th className="px-4 py-3 font-semibold">Stok</th>
                  <th className="px-4 py-3 font-semibold">Rak 3D</th>
                  <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6">
                {books.map((book) => (
                  <tr key={book.id} className="hover:bg-[#FCFBF8]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={book.coverUrl}
                          alt={`Cover ${book.title}`}
                          className="h-14 w-10 rounded object-cover shadow-sm"
                        />
                        <div>
                          <p className="font-semibold text-[#141414]">{book.title}</p>
                          <p className="text-[#595852]">{book.author}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#43423D]">{book.genreName}</td>
                    <td className="font-mono-code px-4 py-3 font-semibold text-[#141414]">
                      {book.availableCopies}/{book.totalCopies}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-1 font-semibold ${
                          book.isFeaturedShelf
                            ? 'bg-[#E7F5EE] text-[#16653E]'
                            : 'bg-[#EEEDE8] text-[#595852]'
                        }`}
                      >
                        {book.isFeaturedShelf ? 'Unggulan' : 'Standar'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditBook(book)}
                          aria-label={`Edit ${book.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/10 bg-white text-[#141414] hover:bg-[#EFEEE9]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBook(book)}
                          aria-label={`Hapus ${book.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#A61B1B]/20 bg-white text-[#A61B1B] hover:bg-[#FCEAEA]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : tab === 'genres' ? (
        <section className="mt-6 space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setGenreForm({
                  name: '',
                  slug: '',
                  subtitle: '',
                  accentColor: '#334155',
                  order: genres.length + 1,
                })
              }
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#141414] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2A27]"
            >
              <Plus className="h-4 w-4" />
              Tambah Genre
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {genres.map((genre) => (
              <div
                key={genre.id}
                className="flex flex-col justify-between rounded-2xl border border-black/8 bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: genre.accentColor }}
                      aria-hidden="true"
                    />
                    <span className="font-mono-code text-xs text-[#595852]">
                      Urutan {genre.order} · {genre.bookCount} buku
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-[#141414]">
                    {genre.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#595852]">{genre.subtitle}</p>
                </div>

                <div className="mt-5 flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setGenreForm({
                        id: genre.id,
                        name: genre.name,
                        slug: genre.slug,
                        subtitle: genre.subtitle,
                        accentColor: genre.accentColor,
                        order: genre.order,
                      })
                    }
                    className="h-9 flex-1 rounded-full border border-black/12 text-xs font-semibold text-[#141414] hover:bg-[#EFEEE9]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteGenre(genre)}
                    className="h-9 rounded-full border border-[#A61B1B]/25 px-4 text-xs font-semibold text-[#A61B1B] hover:bg-[#FCEAEA]"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="w-full sm:max-w-sm">
                <SearchPill
                  value={userQuery}
                  onChange={(v) => void handleUserSearch(v)}
                  placeholder="Cari nama, email, atau NIM/NIK"
                />
              </div>
              <div className="flex gap-1.5">
                {[
                  { id: 'ALL', label: 'Semua' },
                  { id: 'member', label: 'Member' },
                  { id: 'admin', label: 'Admin' },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setUserRole(r.id)}
                    className={`h-9 rounded-full px-3.5 text-xs font-semibold transition ${
                      userRole === r.id
                        ? 'bg-[#141414] text-white'
                        : 'border border-black/10 bg-white text-[#141414] hover:bg-[#EFEEE9]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setUserForm({
                  name: '',
                  email: '',
                  password: '',
                  nimNik: '',
                  phone: '',
                  role: 'member',
                })
              }
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#141414] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2A27]"
            >
              <Plus className="h-4 w-4" />
              Tambah Pengguna
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-black/8 bg-white">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-black/8 bg-[#F8F7F4] text-[#595852]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nama &amp; Email</th>
                  <th className="px-4 py-3 font-semibold">NIM / NIK</th>
                  <th className="px-4 py-3 font-semibold">Peran</th>
                  <th className="px-4 py-3 font-semibold">Pinjaman</th>
                  <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#FCFBF8]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#141414]">{u.name}</p>
                      <p className="text-[#595852]">{u.email}</p>
                    </td>
                    <td className="font-mono-code px-4 py-3 text-[#141414]">
                      {u.nimNik}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-1 font-semibold ${
                          u.role === 'admin'
                            ? 'bg-[#141414] text-white'
                            : 'bg-[#EEEDE8] text-[#43423D]'
                        }`}
                      >
                        {u.role === 'admin' ? 'Admin' : 'Member'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#43423D]">
                      {u.openLoanCount} aktif / {u.totalLoanCount} total
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setUserForm({
                              id: u.id,
                              name: u.name,
                              email: u.email,
                              password: '',
                              nimNik: u.nimNik,
                              phone: u.phone || '',
                              role: u.role,
                            })
                          }
                          aria-label={`Edit ${u.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/10 bg-white text-[#141414] hover:bg-[#EFEEE9]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={u.id === user.id}
                          onClick={() => void handleDeleteUser(u)}
                          aria-label={`Hapus ${u.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#A61B1B]/20 bg-white text-[#A61B1B] hover:bg-[#FCEAEA] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Modal
        open={Boolean(editingLoan)}
        onClose={() => setEditingLoan(null)}
        size="md"
        title={`Ubah Pesanan ${editingLoan?.orderCode ?? ''}`}
      >
        {editingLoan && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runLoanAction(
                editingLoan.id,
                {
                  action: 'update',
                  borrowDate: loanBorrowDate,
                  dueDate: loanDueDate,
                  adminNote: loanNote,
                },
                `Pesanan ${editingLoan.orderCode} diperbarui.`
              );
            }}
            className="space-y-4"
          >
            <div className="rounded-xl bg-[#F8F7F4] p-3 text-xs text-[#43423D]">
              <p className="font-semibold text-[#141414]">
                {editingLoan.borrowerSnapshot.name} ({editingLoan.borrowerSnapshot.nimNik})
              </p>
              <p className="mt-0.5">{editingLoan.book?.title}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Tanggal Pinjam</label>
                <input
                  type="date"
                  required
                  value={loanBorrowDate}
                  onChange={(e) => setLoanBorrowDate(e.target.value)}
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Tanggal Kembali</label>
                <input
                  type="date"
                  required
                  value={loanDueDate}
                  onChange={(e) => setLoanDueDate(e.target.value)}
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Catatan Admin</label>
              <textarea
                rows={3}
                value={loanNote}
                onChange={(e) => setLoanNote(e.target.value)}
                placeholder="Contoh: Diperpanjang atas izin petugas"
                className="w-full rounded-xl border border-black/14 p-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-11 w-full rounded-full bg-[#141414] text-xs font-semibold text-white"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(rejectingLoan)}
        onClose={() => setRejectingLoan(null)}
        size="md"
        title={`Tolak Pesanan ${rejectingLoan?.orderCode ?? ''}`}
      >
        {rejectingLoan && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runLoanAction(
                rejectingLoan.id,
                { action: 'reject', rejectReason },
                `Pesanan ${rejectingLoan.orderCode} ditolak.`
              );
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold">Alasan Penolakan</label>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Kartu mahasiswa belum diverifikasi di loket"
                className="w-full rounded-xl border border-black/14 p-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-11 w-full rounded-full bg-[#A61B1B] text-xs font-semibold text-white"
            >
              {saving ? 'Memproses...' : 'Konfirmasi Tolak'}
            </button>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(bookForm)}
        onClose={() => setBookForm(null)}
        size="lg"
        title={bookForm?.id ? 'Edit Data Buku' : 'Tambah Buku Baru'}
      >
        {bookForm && (
          <form onSubmit={submitBookForm} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Judul Buku</label>
                <input
                  required
                  value={bookForm.title}
                  onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Penulis</label>
                <input
                  required
                  value={bookForm.author}
                  onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Genre / Rak</label>
                <select
                  required
                  value={bookForm.genreId}
                  onChange={(e) => setBookForm({ ...bookForm, genreId: e.target.value })}
                  className="h-11 w-full rounded-xl border border-black/14 bg-white px-3 text-sm"
                >
                  {genres.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Total Stok</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={bookForm.totalCopies}
                  onChange={(e) =>
                    setBookForm({ ...bookForm, totalCopies: Number(e.target.value) })
                  }
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Tahun Terbit</label>
                <input
                  type="number"
                  min={1400}
                  max={2100}
                  required
                  value={bookForm.publishedYear}
                  onChange={(e) =>
                    setBookForm({ ...bookForm, publishedYear: Number(e.target.value) })
                  }
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Penerbit</label>
                <input
                  value={bookForm.publisher}
                  onChange={(e) =>
                    setBookForm({ ...bookForm, publisher: e.target.value })
                  }
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Halaman</label>
                <input
                  type="number"
                  min={1}
                  value={bookForm.pages}
                  onChange={(e) =>
                    setBookForm({ ...bookForm, pages: Number(e.target.value) })
                  }
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ISBN</label>
                <input
                  value={bookForm.isbn}
                  onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
                  className="font-mono-code h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Sinopsis</label>
              <textarea
                required
                rows={3}
                value={bookForm.synopsis}
                onChange={(e) =>
                  setBookForm({ ...bookForm, synopsis: e.target.value })
                }
                className="w-full rounded-xl border border-black/14 p-3 text-sm"
              />
            </div>

            <div className="space-y-2 rounded-2xl bg-[#F8F7F4] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold">Cover Buku (URL atau Upload)</label>
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-black/12 bg-white px-3 text-xs font-semibold hover:bg-[#EFEEE9]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingCover ? 'Mengunggah...' : 'Upload PNG/JPG'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleCoverUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                required
                value={bookForm.coverUrl}
                onChange={(e) => setBookForm({ ...bookForm, coverUrl: e.target.value })}
                placeholder="/covers/judul.jpg atau https://..."
                className="h-10 w-full rounded-xl border border-black/14 bg-white px-3 text-xs"
              />
              <div className="flex items-center gap-2 overflow-x-auto py-1">
                {COVER_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setBookForm({ ...bookForm, coverUrl: preset })}
                    className={`shrink-0 overflow-hidden rounded border-2 ${
                      bookForm.coverUrl === preset
                        ? 'border-[#141414]'
                        : 'border-transparent'
                    }`}
                  >
                    <img src={preset} alt="Preset cover" className="h-14 w-9 object-cover" />
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3">
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="color"
                    value={bookForm.spineColor}
                    onChange={(e) =>
                      setBookForm({ ...bookForm, spineColor: e.target.value })
                    }
                  />
                  Warna Punggung
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="color"
                    value={bookForm.backColor}
                    onChange={(e) =>
                      setBookForm({ ...bookForm, backColor: e.target.value })
                    }
                  />
                  Warna Belakang
                </label>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={bookForm.isFeaturedShelf}
                    onChange={(e) =>
                      setBookForm({ ...bookForm, isFeaturedShelf: e.target.checked })
                    }
                  />
                  Tampil di Rak 3D
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="h-12 w-full rounded-full bg-[#141414] text-sm font-semibold text-white"
            >
              {saving ? 'Menyimpan...' : 'Simpan Buku'}
            </button>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(genreForm)}
        onClose={() => setGenreForm(null)}
        size="md"
        title={genreForm?.id ? 'Edit Genre / Rak' : 'Tambah Genre Baru'}
      >
        {genreForm && (
          <form onSubmit={submitGenreForm} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold">Nama Genre</label>
              <input
                required
                value={genreForm.name}
                onChange={(e) => setGenreForm({ ...genreForm, name: e.target.value })}
                className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Subjudul Rak</label>
              <input
                required
                value={genreForm.subtitle}
                onChange={(e) =>
                  setGenreForm({ ...genreForm, subtitle: e.target.value })
                }
                className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Urutan Tampil</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={genreForm.order}
                  onChange={(e) =>
                    setGenreForm({ ...genreForm, order: Number(e.target.value) })
                  }
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                Warna Aksen
                <input
                  type="color"
                  value={genreForm.accentColor}
                  onChange={(e) =>
                    setGenreForm({ ...genreForm, accentColor: e.target.value })
                  }
                  className="h-11 w-full rounded-xl border border-black/14 p-1"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-11 w-full rounded-full bg-[#141414] text-xs font-semibold text-white"
            >
              {saving ? 'Menyimpan...' : 'Simpan Genre'}
            </button>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(userForm)}
        onClose={() => setUserForm(null)}
        size="md"
        title={userForm?.id ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}
      >
        {userForm && (
          <form onSubmit={submitUserForm} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold">Nama Lengkap</label>
              <input
                required
                value={userForm.name}
                onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Email</label>
                <input
                  required
                  type="email"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">NIM / NIK</label>
                <input
                  required
                  value={userForm.nimNik}
                  onChange={(e) => setUserForm({ ...userForm, nimNik: e.target.value })}
                  className="font-mono-code h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Peran</label>
                <select
                  value={userForm.role}
                  onChange={(e) =>
                    setUserForm({ ...userForm, role: e.target.value as Role })
                  }
                  className="h-11 w-full rounded-xl border border-black/14 bg-white px-3 text-sm"
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Telepon (opsional)</label>
                <input
                  value={userForm.phone}
                  onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                  className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {userForm.id ? 'Password Baru (kosongkan jika tidak diganti)' : 'Password'}
              </label>
              <input
                type="password"
                required={!userForm.id}
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                placeholder="Minimal 6 karakter"
                className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-11 w-full rounded-full bg-[#141414] text-xs font-semibold text-white"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengguna'}
            </button>
          </form>
        )}
      </Modal>
    </main>
  );
}
