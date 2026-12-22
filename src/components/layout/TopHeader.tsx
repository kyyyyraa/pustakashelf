import { Link } from 'react-router-dom';
import { BookMarked } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function TopHeader({ onJumpShelves }: { onJumpShelves?: () => void }) {
  const { user, openAuthModal } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-black/6 bg-[#F8F7F4]/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to={user ? '/koleksi' : '/'}
          className="flex items-center gap-2.5 text-[#141414] transition hover:opacity-80"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#141414] text-[#F8F7F4]">
            <BookMarked className="h-4 w-4" />
          </span>
          <span className="text-[15px] font-bold tracking-tight">PustakaShelf</span>
        </Link>

        <nav
          aria-label="Navigasi beranda"
          className="hidden items-center gap-6 text-sm font-medium text-[#595852] md:flex"
        >
          {onJumpShelves ? (
            <button
              type="button"
              onClick={onJumpShelves}
              className="transition hover:text-[#141414]"
            >
              Rak Genre
            </button>
          ) : (
            <Link to="/koleksi" className="transition hover:text-[#141414]">
              Rak Genre
            </Link>
          )}
          <Link to="/dipinjam" className="transition hover:text-[#141414]">
            Sedang Dipinjam
          </Link>
          <a href="#alur-pinjam" className="transition hover:text-[#141414]">
            Alur Pinjam
          </a>
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <Link
              to="/koleksi"
              className="inline-flex h-11 items-center rounded-full bg-[#141414] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2A27]"
            >
              Buka Koleksi
            </Link>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuthModal({ mode: 'login' })}
                className="inline-flex h-11 items-center rounded-full px-4 text-xs font-semibold text-[#141414] transition hover:bg-black/6"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => openAuthModal({ mode: 'register' })}
                className="inline-flex h-11 items-center rounded-full bg-[#141414] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2A27]"
              >
                Buat Akun
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
