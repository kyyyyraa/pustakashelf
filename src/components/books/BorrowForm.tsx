import { useState, type FormEvent } from 'react';
import { Check, Copy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { addDaysYmd, diffDaysYmd, formatDateId, getTodayJakarta } from '../../lib/dates';
import type { BookDTO, LoanRecordDTO } from '../../types/library';

export function BorrowForm({
  book,
  onSuccess,
  onCancel,
}: {
  book: BookDTO;
  onSuccess: (loan: LoanRecordDTO) => void;
  onCancel: () => void;
}) {
  const { pushToast } = useToast();
  const today = getTodayJakarta();
  const [borrowDate, setBorrowDate] = useState(today);
  const [dueDate, setDueDate] = useState(addDaysYmd(today, 7));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdLoan, setCreatedLoan] = useState<LoanRecordDTO | null>(null);
  const [copied, setCopied] = useState(false);

  const duration = diffDaysYmd(borrowDate, dueDate);

  const handleBorrowDateChange = (nextStart: string) => {
    setBorrowDate(nextStart);
    if (diffDaysYmd(nextStart, dueDate) < 1) {
      setDueDate(addDaysYmd(nextStart, 7));
    } else if (diffDaysYmd(nextStart, dueDate) > 14) {
      setDueDate(addDaysYmd(nextStart, 14));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (duration < 1 || duration > 14) {
      setError('Durasi peminjaman harus antara 1 sampai 14 hari.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createLoan({
        bookId: book.id,
        borrowDate,
        dueDate,
      });
      setCreatedLoan(res.loan);
      onSuccess(res.loan);
      pushToast(`Permintaan terkirim. Kode pesanan: ${res.loan.orderCode}`, 'success');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengirim permintaan.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyCode = async () => {
    if (!createdLoan) return;
    try {
      await navigator.clipboard.writeText(createdLoan.orderCode);
      setCopied(true);
      pushToast('Kode pesanan disalin.', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast('Salin manual kode pesanan di atas.', 'info');
    }
  };

  if (createdLoan) {
    return (
      <div className="space-y-4 rounded-2xl border border-[#16653E]/25 bg-[#E7F5EE] p-5">
        <div>
          <p className="text-xs font-semibold text-[#16653E]">
            Permintaan Peminjaman Terkirim
          </p>
          <p className="mt-1 text-sm text-[#141414]">
            Tunjukkan kode pesanan ini kepada admin perpustakaan untuk ACC dan
            pengambilan buku.
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-black/10 bg-white px-4 py-3">
          <span className="font-mono-code text-base font-bold tracking-wide text-[#141414]">
            {createdLoan.orderCode}
          </span>
          <button
            type="button"
            onClick={copyCode}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#141414] px-3 text-xs font-semibold text-white transition hover:bg-[#2A2A27]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Disalin' : 'Salin'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs text-[#31302C]">
          <div>
            <p className="text-[#595852]">Tanggal Pinjam</p>
            <p className="mt-0.5 font-semibold">{formatDateId(createdLoan.borrowDate)}</p>
          </div>
          <div>
            <p className="text-[#595852]">Tanggal Kembali</p>
            <p className="mt-0.5 font-semibold">{formatDateId(createdLoan.dueDate)}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            to="/akun"
            className="inline-flex h-11 items-center rounded-full bg-[#141414] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2A27]"
          >
            Lihat di Akun Saya
          </Link>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-11 items-center rounded-full border border-black/12 bg-white px-5 text-xs font-semibold text-[#141414] transition hover:bg-[#F3F2ED]"
          >
            Tutup
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-black/10 bg-[#F8F7F4] p-4 sm:p-5"
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-[#141414]">Atur Jadwal Peminjaman</p>
        <span className="font-mono-code text-xs font-medium text-[#595852]">
          {duration > 0 ? `${duration} hari` : 'cek tanggal'}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#43423D]">
            Tanggal Ambil
          </label>
          <input
            type="date"
            required
            min={today}
            value={borrowDate}
            onChange={(e) => handleBorrowDateChange(e.target.value)}
            className="h-11 w-full rounded-xl border border-black/14 bg-white px-3 text-sm text-[#141414] focus:border-[#141414] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#43423D]">
            Tanggal Kembali (maks 14 hari)
          </label>
          <input
            type="date"
            required
            min={addDaysYmd(borrowDate, 1)}
            max={addDaysYmd(borrowDate, 14)}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-11 w-full rounded-xl border border-black/14 bg-white px-3 text-sm text-[#141414] focus:border-[#141414] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[3, 7, 14].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDueDate(addDaysYmd(borrowDate, d))}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              duration === d
                ? 'border-[#141414] bg-[#141414] text-white'
                : 'border-black/10 bg-white text-[#141414] hover:bg-[#EFEEE9]'
            }`}
          >
            {d} hari
          </button>
        ))}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-[#FCEAEA] px-3.5 py-2.5 text-xs font-medium text-[#A61B1B]"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-[#141414] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2A27] disabled:opacity-50"
        >
          {submitting ? 'Membuat Kode Pesanan...' : 'Konfirmasi & Buat Kode Pesanan'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-11 items-center justify-center rounded-full border border-black/12 bg-white px-4 text-xs font-semibold text-[#141414] transition hover:bg-[#EFEEE9]"
        >
          Batal
        </button>
      </div>
    </form>
  );
}
