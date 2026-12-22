import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Copy, Edit3, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { formatDateId, formatDateTimeId } from '../lib/dates';
import type { LoanRecordDTO } from '../types/library';
import { LiveLoanBadge } from '../components/loans/LiveLoanBadge';
import { Modal } from '../components/ui/Modal';
import { StatusPill } from '../components/ui/StatusPill';

type LoanFilter = 'ALL' | 'PENDING' | 'ACTIVE' | 'DONE';

export function AccountPage() {
  const { user, openAuthModal, updateProfile, logout } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [loans, setLoans] = useState<LoanRecordDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<LoanFilter>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profileNimNik, setProfileNimNik] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadMine = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setError('');
    try {
      const res = await api.getMyLoans();
      setLoans(res.loans);
    } catch {
      setError('Gagal memuat riwayat pinjaman Anda.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMine();
  }, [user]);

  const filteredLoans = useMemo(() => {
    return loans.filter((loan) => {
      if (filter === 'ALL') return true;
      if (filter === 'PENDING') return loan.status === 'PENDING';
      if (filter === 'ACTIVE') return loan.status === 'ACTIVE';
      return (
        loan.status === 'RETURNED' ||
        loan.status === 'REJECTED' ||
        loan.status === 'CANCELLED'
      );
    });
  }, [loans, filter]);

  const openEditProfile = () => {
    if (!user) return;
    setProfileName(user.name);
    setProfileNimNik(user.nimNik);
    setProfilePhone(user.phone || '');
    setEditingProfile(true);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({
        name: profileName.trim(),
        nimNik: profileNimNik.trim(),
        phone: profilePhone.trim(),
      });
      pushToast('Profil akun berhasil diperbarui.', 'success');
      setEditingProfile(false);
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Gagal memperbarui profil.',
        'error'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    pushToast('Anda telah keluar dari akun.', 'info');
    navigate('/');
  };

  const handleCopy = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      pushToast(`Kode ${code} disalin.`, 'success');
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      pushToast('Salin kode pesanan secara manual.', 'info');
    }
  };

  const handleCancel = async (id: string) => {
    setCancellingId(id);
    try {
      await api.cancelLoan(id);
      pushToast('Permintaan peminjaman dibatalkan.', 'info');
      await loadMine();
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Gagal membatalkan pesanan.',
        'error'
      );
    } finally {
      setCancellingId(null);
    }
  };

  if (!user) {
    return (
      <main className="mx-auto flex min-h-[75vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-bold text-[#141414]">Akun Saya</h1>
        <p className="mt-2 text-sm text-[#595852]">
          Masuk ke akun Anda untuk mengelola profil dan melihat daftar buku yang
          sedang Anda pinjam beserta kode pesanannya.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal({ mode: 'login' })}
          className="mt-6 h-12 rounded-full bg-[#141414] px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A27]"
        >
          Masuk atau Buat Akun
        </button>
      </main>
    );
  }

  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const activeCount = loans.filter((l) => l.status === 'ACTIVE').length;
  const pendingCount = loans.filter((l) => l.status === 'PENDING').length;

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 pb-32 pt-8 sm:px-6 sm:pt-12">
      <section className="rounded-[26px] border border-black/8 bg-white p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#141414] text-lg font-bold text-[#F8F7F4]">
              {initials || 'U'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold tracking-tight text-[#141414] sm:text-2xl">
                  {user.name}
                </h1>
                <span className="rounded-md bg-[#EFEEE9] px-2 py-0.5 text-[11px] font-semibold text-[#43423D]">
                  {user.role === 'admin' ? 'Admin' : 'Member'}
                </span>
              </div>
              <p className="truncate text-xs text-[#595852] sm:text-sm">{user.email}</p>
              <p className="font-mono-code mt-1 text-xs text-[#595852]">
                NIM/NIK: <span className="text-[#141414]">{user.nimNik}</span>
                {user.phone ? ` · ${user.phone}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openEditProfile}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-black/12 bg-white px-4 text-xs font-semibold text-[#141414] transition hover:bg-[#EFEEE9]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Profil
            </button>
            <button
              type="button"
              onClick={() => navigate('/?preview=landing')}
              className="inline-flex h-10 items-center rounded-full border border-black/12 bg-white px-4 text-xs font-semibold text-[#141414] transition hover:bg-[#EFEEE9]"
            >
              Landing Page
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#A61B1B]/25 bg-white px-4 text-xs font-semibold text-[#A61B1B] transition hover:bg-[#FCEAEA]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-black/6 pt-5 text-center">
          <div>
            <p className="font-mono-code text-xl font-bold text-[#1D4ED8]">{activeCount}</p>
            <p className="mt-0.5 text-xs text-[#595852]">Sedang Dipinjam</p>
          </div>
          <div>
            <p className="font-mono-code text-xl font-bold text-[#8C4F08]">{pendingCount}</p>
            <p className="mt-0.5 text-xs text-[#595852]">Menunggu ACC</p>
          </div>
          <div>
            <p className="font-mono-code text-xl font-bold text-[#141414]">{loans.length}</p>
            <p className="mt-0.5 text-xs text-[#595852]">Total Riwayat</p>
          </div>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#141414] sm:text-xl">
              Buku yang Saya Pinjam
            </h2>
            <p className="mt-0.5 text-xs text-[#595852]">
              Riwayat pesanan dan kode peminjaman pribadi akun Anda.
            </p>
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'ALL', label: 'Semua' },
                { id: 'ACTIVE', label: 'Aktif' },
                { id: 'PENDING', label: 'Menunggu ACC' },
                { id: 'DONE', label: 'Selesai' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`h-9 shrink-0 rounded-full px-3.5 text-xs font-semibold transition ${
                  filter === item.id
                    ? 'bg-[#141414] text-white'
                    : 'border border-black/10 bg-white text-[#141414] hover:bg-[#EFEEE9]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className="mt-6 rounded-2xl border border-[#A61B1B]/20 bg-[#FCEAEA] p-6 text-center">
            <p className="text-sm font-medium text-[#A61B1B]">{error}</p>
            <button
              type="button"
              onClick={() => void loadMine()}
              className="mt-3 h-11 rounded-full bg-[#141414] px-5 text-xs font-semibold text-white"
            >
              Muat Ulang
            </button>
          </div>
        ) : loading ? (
          <div className="mt-6 space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl bg-[#EFEEE9]" />
            ))}
          </div>
        ) : filteredLoans.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-dashed border-black/15 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-[#141414]">
              {loans.length === 0
                ? 'Anda belum memiliki riwayat peminjaman.'
                : 'Tidak ada pesanan pada filter ini.'}
            </p>
            <p className="mt-1 text-xs text-[#595852]">
              Pilih buku dari rak genre untuk mendapatkan kode pesanan pertama Anda.
            </p>
            <Link
              to="/koleksi"
              className="mt-5 inline-flex h-11 items-center rounded-full bg-[#141414] px-6 text-xs font-semibold text-white"
            >
              Jelajahi Koleksi
            </Link>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {filteredLoans.map((loan) => (
              <article
                key={loan.id}
                className="rounded-2xl border border-black/8 bg-white p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/6 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code text-sm font-bold text-[#141414]">
                      {loan.orderCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy(loan.id, loan.orderCode)}
                      aria-label={`Salin kode ${loan.orderCode}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#595852] transition hover:bg-[#EFEEE9] hover:text-[#141414]"
                    >
                      {copiedId === loan.id ? (
                        <Check className="h-3.5 w-3.5 text-[#16653E]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <StatusPill status={loan.effectiveStatus} />
                </div>

                <div className="mt-4 flex flex-col gap-4 sm:flex-row">
                  {loan.book && (
                    <img
                      src={loan.book.coverUrl}
                      alt={`Cover ${loan.book.title}`}
                      className="book-cover-shadow h-24 w-16 shrink-0 rounded-md border border-white object-cover"
                    />
                  )}

                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <h3 className="text-base font-bold text-[#141414]">
                        {loan.book?.title ?? 'Buku dihapus dari katalog'}
                      </h3>
                      {loan.book && (
                        <p className="text-xs text-[#595852]">
                          {loan.book.author} · {loan.book.genreName}
                        </p>
                      )}
                    </div>

                    <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                      <div>
                        <dt className="text-[#595852]">Diajukan</dt>
                        <dd className="mt-0.5 font-medium text-[#141414]">
                          {formatDateTimeId(loan.requestedAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#595852]">Tanggal Pinjam</dt>
                        <dd className="mt-0.5 font-semibold text-[#141414]">
                          {formatDateId(loan.borrowDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#595852]">Tanggal Kembali</dt>
                        <dd className="mt-0.5 font-semibold text-[#141414]">
                          {formatDateId(loan.dueDate)}
                        </dd>
                      </div>
                    </dl>

                    {loan.status === 'ACTIVE' && (
                      <div className="pt-1">
                        <LiveLoanBadge
                          daysRemaining={loan.daysRemaining}
                          isOverdue={loan.isOverdue}
                          dueLabel={loan.dueLabel}
                        />
                      </div>
                    )}

                    {loan.rejectReason && (
                      <p className="rounded-xl bg-[#FCEAEA] px-3 py-2 text-xs text-[#A61B1B]">
                        Alasan penolakan: {loan.rejectReason}
                      </p>
                    )}

                    {loan.adminNote && (
                      <p className="rounded-xl bg-[#F8F7F4] px-3 py-2 text-xs text-[#43423D]">
                        Catatan admin: {loan.adminNote}
                      </p>
                    )}

                    {loan.status === 'PENDING' && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={cancellingId === loan.id}
                          onClick={() => void handleCancel(loan.id)}
                          className="inline-flex h-9 items-center rounded-full border border-[#A61B1B]/25 px-4 text-xs font-semibold text-[#A61B1B] transition hover:bg-[#FCEAEA] disabled:opacity-50"
                        >
                          {cancellingId === loan.id
                            ? 'Membatalkan...'
                            : 'Batalkan Permintaan'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={editingProfile}
        onClose={() => setEditingProfile(false)}
        size="md"
        title="Edit Profil Akun"
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#141414]">
              Nama Lengkap
            </label>
            <input
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#141414]">
              NIM / NIK
            </label>
            <input
              required
              value={profileNimNik}
              onChange={(e) => setProfileNimNik(e.target.value)}
              className="font-mono-code h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#141414]">
              Nomor Telepon / WhatsApp
            </label>
            <input
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="h-11 w-full rounded-xl border border-black/14 px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="h-11 w-full rounded-full bg-[#141414] text-xs font-semibold text-white transition hover:bg-[#2A2A27] disabled:opacity-50"
          >
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </form>
      </Modal>
    </main>
  );
}
