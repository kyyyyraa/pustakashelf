import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../lib/api';
import { Modal } from '../ui/Modal';

export function AuthModal() {
  const { authModal, closeAuthModal, setAuthMode, login, register } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nimNik, setNimNik] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setError('');
    setPassword('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const callback = authModal.onSuccess;
      if (authModal.mode === 'login') {
        const loggedUser = await login(email.trim(), password);
        pushToast(`Selamat datang kembali, ${loggedUser.name}.`, 'success');
        resetForm();
        closeAuthModal();
        if (callback) callback();
        else navigate('/koleksi');
      } else {
        const createdUser = await register({
          name: name.trim(),
          email: email.trim(),
          password,
          nimNik: nimNik.trim(),
          phone: phone.trim(),
        });
        pushToast(`Akun berhasil dibuat. Halo, ${createdUser.name}.`, 'success');
        resetForm();
        closeAuthModal();
        if (callback) callback();
        else navigate('/koleksi');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memproses akun.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (targetEmail: string, targetPass: string) => {
    setAuthMode('login');
    setEmail(targetEmail);
    setPassword(targetPass);
    setError('');
  };

  return (
    <Modal
      open={authModal.open}
      onClose={closeAuthModal}
      size="md"
      title={authModal.mode === 'login' ? 'Masuk ke PustakaShelf' : 'Buat Akun Peminjam'}
    >
      <div className="space-y-5">
        {authModal.reason && (
          <p className="rounded-xl bg-[#F3F2ED] px-4 py-3 text-sm text-[#43423D]">
            {authModal.reason}
          </p>
        )}

        <div className="grid grid-cols-2 rounded-xl bg-[#EFEEE9] p-1">
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setError('');
            }}
            className={`h-10 rounded-lg text-sm font-semibold transition ${
              authModal.mode === 'login'
                ? 'bg-white text-[#141414] shadow-sm'
                : 'text-[#595852] hover:text-[#141414]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setError('');
            }}
            className={`h-10 rounded-lg text-sm font-semibold transition ${
              authModal.mode === 'register'
                ? 'bg-white text-[#141414] shadow-sm'
                : 'text-[#595852] hover:text-[#141414]'
            }`}
          >
            Buat Akun
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {authModal.mode === 'register' && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#141414]">
                  Nama Lengkap
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama lengkap sesuai kartu identitas"
                  className="h-11 w-full rounded-xl border border-black/14 bg-white px-3.5 text-sm text-[#141414] placeholder:text-[#7B7A73] focus:border-[#141414] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#141414]">
                    NIM / NIK
                  </label>
                  <input
                    required
                    type="text"
                    value={nimNik}
                    onChange={(e) => setNimNik(e.target.value)}
                    placeholder="Contoh: 220101123"
                    className="font-mono-code h-11 w-full rounded-xl border border-black/14 bg-white px-3.5 text-sm text-[#141414] placeholder:text-[#7B7A73] focus:border-[#141414] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#141414]">
                    Nomor WhatsApp (opsional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="h-11 w-full rounded-xl border border-black/14 bg-white px-3.5 text-sm text-[#141414] placeholder:text-[#7B7A73] focus:border-[#141414] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#141414]">
              Email
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="h-11 w-full rounded-xl border border-black/14 bg-white px-3.5 text-sm text-[#141414] placeholder:text-[#7B7A73] focus:border-[#141414] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#141414]">
              Password
            </label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                authModal.mode === 'register' ? 'Minimal 6 karakter' : 'Masukkan password'
              }
              className="h-11 w-full rounded-xl border border-black/14 bg-white px-3.5 text-sm text-[#141414] placeholder:text-[#7B7A73] focus:border-[#141414] focus:outline-none"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-[#FCEAEA] px-3.5 py-2.5 text-xs font-medium text-[#A61B1B]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-12 w-full rounded-full bg-[#141414] text-sm font-semibold text-white transition hover:bg-[#2A2A27] disabled:opacity-50"
          >
            {submitting
              ? 'Memproses...'
              : authModal.mode === 'login'
                ? 'Masuk'
                : 'Daftar & Lanjutkan'}
          </button>
        </form>

        {authModal.mode === 'login' && (
          <div className="rounded-xl border border-black/8 bg-[#F8F7F4] p-3.5">
            <p className="mb-2 text-xs font-semibold text-[#43423D]">
              Akun Demo Lokal (khusus pengujian)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fillDemo('budi@kampus.ac.id', 'Member123!')}
                className="rounded-lg border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-[#141414] transition hover:bg-[#EFEEE9]"
              >
                Isi Akun Member
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@pustakashelf.id', 'Admin123!')}
                className="rounded-lg border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-[#141414] transition hover:bg-[#EFEEE9]"
              >
                Isi Akun Admin
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
