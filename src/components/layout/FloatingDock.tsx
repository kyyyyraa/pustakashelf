import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { Clock, LayoutGrid, LogIn, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function FloatingDock() {
  const { user, openAuthModal } = useAuth();
  const location = useLocation();

  const navItems = [
    {
      to: '/koleksi',
      label: 'Koleksi',
      icon: LayoutGrid,
      match:
        location.pathname === '/koleksi' ||
        location.pathname.startsWith('/koleksi/'),
    },
    {
      to: '/dipinjam',
      label: 'Dipinjam',
      icon: Clock,
      match: location.pathname === '/dipinjam',
    },
    ...(user?.role === 'admin'
      ? [
          {
            to: '/admin',
            label: 'Admin',
            icon: ShieldCheck,
            match: location.pathname === '/admin',
          },
        ]
      : []),
  ];

  const isAccountActive =
    location.pathname === '/akun' || location.pathname === '/pinjaman-saya';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center px-4 sm:bottom-6">
      <nav
        aria-label="Navigasi utama"
        className="pointer-events-auto flex items-center gap-1 rounded-full bg-[#171717]/92 p-1.5 text-white shadow-[0_16px_38px_-10px_rgba(0,0,0,0.42)] backdrop-blur-md"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              aria-label={item.label}
              title={item.label}
              className="relative flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3.5 text-xs font-medium transition focus-visible:outline-white"
            >
              {item.match && (
                <motion.span
                  layoutId="dock-active-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-white/20"
                />
              )}
              <Icon
                className={`relative z-10 h-[18px] w-[18px] ${
                  item.match ? 'text-white' : 'text-white/70'
                }`}
              />
              <span
                className={`relative z-10 hidden sm:inline ${
                  item.match ? 'text-white' : 'text-white/75'
                }`}
              >
                {item.label}
              </span>
            </NavLink>
          );
        })}

        <div className="mx-0.5 h-6 w-px bg-white/15" aria-hidden="true" />

        {user ? (
          <NavLink
            to="/akun"
            aria-label="Akun dan pinjaman saya"
            title="Akun & Pinjaman Saya"
            className="relative flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3.5 text-xs font-medium transition focus-visible:outline-white"
          >
            {isAccountActive && (
              <motion.span
                layoutId="dock-active-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-white/20"
              />
            )}
            <User
              className={`relative z-10 h-[18px] w-[18px] ${
                isAccountActive ? 'text-white' : 'text-white/75'
              }`}
            />
            <span
              className={`relative z-10 hidden max-w-24 truncate sm:inline ${
                isAccountActive ? 'text-white' : 'text-white/80'
              }`}
            >
              {user.name.split(' ')[0]}
            </span>
          </NavLink>
        ) : (
          <button
            type="button"
            onClick={() =>
              openAuthModal({
                mode: 'login',
                reason:
                  'Masuk untuk mengajukan peminjaman buku dan melihat riwayat di akun Anda.',
              })
            }
            aria-label="Masuk atau daftar"
            className="flex h-11 items-center gap-2 rounded-full bg-white px-4 text-xs font-semibold text-[#141414] transition hover:bg-[#EFEEE9] focus-visible:outline-white"
          >
            <LogIn className="h-4 w-4" />
            <span>Masuk</span>
          </button>
        )}
      </nav>
    </div>
  );
}
