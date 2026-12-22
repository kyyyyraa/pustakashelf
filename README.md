# PustakaShelf

Aplikasi web peminjaman perpustakaan responsif berbasis **React + Vite + Motion + React Three Fiber** dengan backend **Express REST API** dan penyimpanan **JSON atomik** (`server/data/db.json`), dibuat untuk kebutuhan proyek **CAK3EAB3 Komputasi Awan dan Terdistribusi (Tugas-9)**.

## Fitur Utama

- **Landing Page Parallax (Guest):** Hero dengan 6 buku unggulan (1 mewakili tiap genre) lengkap dengan *bubble chat* genre berekor, animasi scroll parallax, folder tab (*Peminjam* / *Admin Perpustakaan*), strip sorotan horizontal, pratinjau 6 rak genre, dan cuplikan **Sedang Dipinjam Hari Ini** (identitas peminjam disamarkan tanpa NIM/NIK).
- **Koleksi Rak per Genre (`/koleksi`):** Grid 2×3 seimbang untuk **6 genre × 10 buku = 60 judul** dengan **cover buku asli** lokal (`public/covers/*.jpg`), pencarian, dan filter ketersediaan stok.
- **Rak Kayu 3D & Modal Sinopsis (`/koleksi/:slug`):** Rak kayu *light-oak* 3D interaktif (`@react-three/fiber`) dengan 10 buku per genre, grid cover miring, dan modal detail minimalis di mana buku 3D melayang langsung di atas backdrop buram dengan switcher *Depan / Punggung / Belakang*.
- **Sedang Dipinjam Live (`/dipinjam`):** Kategori khusus seluruh buku yang sedang dipinjam secara global, dihitung otomatis per hari (`Asia/Jakarta`) untuk status *Aktif*, *Jatuh tempo hari ini*, dan *Terlambat* dengan nama peminjam disamarkan.
- **Akun & Buku yang Saya Pinjam (`/akun`):** Profil pengguna, edit profil (`PATCH /api/auth/me`), riwayat peminjaman pribadi lengkap dengan kode pesanan (`PRP-YYYYMMDD-XXXX`), tombol salin kode, hitung mundur hari live, pembatalan pesanan `PENDING`, dan tombol keluar.
- **Panel Admin CRUD 4 Entitas (`/admin`):** Ringkasan KPI langsung dari JSON store serta CRUD penuh untuk **Pesanan Peminjaman (`Loan`)**, **Katalog Buku (`Book` + upload cover)**, **Genre & Rak (`Genre`)**, dan **Anggota & User (`User`)**.

## Struktur Folder Project

```text
pustakashelf/
├── index.html                        # Entry HTML & font imports
├── package.json                      # Dependencies & scripts
├── tsconfig.json                     # TypeScript config (frontend)
├── tsconfig.server.json              # TypeScript config (backend)
├── vite.config.ts                    # Vite proxy (/api, /uploads) & terser build
├── Dockerfile                        # Multi-stage Docker image + persistent volumes
├── public/
│   └── covers/                       # 60 cover buku asli lokal (.jpg, bebas CORS WebGL)
├── docs/
│   └── tugas-9/                      # Dokumen jawaban & diagram PNG Tugas-9
│       ├── TUGAS_9_JAWABAN.md
│       ├── 01_sketch_frontend.png
│       ├── 02_use_case_diagram.png
│       ├── 03_scalability_vertical_horizontal.png
│       ├── 04_lb_round_robin.png
│       ├── 05_lb_least_connection.png
│       ├── 06_lb_least_response_time.png
│       ├── ref_ui_landing.png
│       └── ref_ui_shelf_3d.png
├── server/
│   ├── index.ts                      # Entry Express 5 API & static dist server
│   ├── config.ts                     # Port, timezone, batas pinjam, path data/upload
│   ├── types.ts                      # Skema TypeScript JSON database
│   ├── middleware/
│   │   └── auth.ts                   # JWT parser, requireAuth, requireAdmin
│   ├── store/
│   │   ├── jsonDb.ts                 # Serialized write queue + atomic tmp->rename
│   │   └── seed.ts                   # Data awal (6 genre, 60 buku, 3 user, 7 loan)
│   ├── utils/
│   │   ├── authCrypto.ts             # Hash/verify scryptSync & JWT sign/verify
│   │   ├── loanStatus.ts             # Hitung status OVERDUE live & masking nama
│   │   └── orderCode.ts              # Generator kode unik PRP-YYYYMMDD-XXXX
│   ├── routes/
│   │   ├── auth.ts                   # Register, login, session, me, update profile
│   │   ├── catalog.ts                # Public genres & books API
│   │   ├── loans.ts                  # Public live borrowed, mine, create, cancel
│   │   └── admin.ts                  # Admin overview & CRUD 4 entitas + upload cover
│   ├── tests/
│   │   └── api.test.ts               # Unit & integration test (9 test cases)
│   ├── data/                         # File db.json dibuat otomatis dari seed (gitignored)
│   └── uploads/                      # Folder hasil upload cover admin (gitignored)
└── src/
    ├── main.tsx
    ├── index.css                     # Tailwind v4 & design tokens
    ├── App.tsx                       # Router & redirect Guest vs Member/Admin
    ├── types/
    │   └── library.ts                # Shared DTO types
    ├── context/
    │   ├── AuthContext.tsx           # Session hydration, login, register, updateProfile
    │   └── ToastContext.tsx          # Global toast notifications
    ├── lib/
    │   ├── api.ts                    # Typed fetch client
    │   ├── dates.ts                  # Formatter tanggal Indonesia & Asia/Jakarta
    │   └── webgl.ts                  # Deteksi WebGL & prefers-reduced-motion
    ├── components/
    │   ├── layout/
    │   │   ├── FloatingDock.tsx      # Dark pill dock (Koleksi, Dipinjam, Admin, Akun)
    │   │   └── TopHeader.tsx         # Header landing page bersih
    │   ├── three/
    │   │   ├── bookTextures.ts       # CanvasTexture cover sinkron, spine, back, light-oak wood
    │   │   ├── Book3D.tsx            # Mesh buku 3D dengan hover spring
    │   │   ├── Bookshelf3D.tsx       # Rak kayu 3D responsif desktop & mobile
    │   │   ├── BookPreview3D.tsx     # Preview buku 3D mengambang + switcher sisi
    │   │   └── ShelfFallback2D.tsx   # Fallback CSS 2D bila WebGL mati
    │   ├── books/
    │   │   ├── GenreCard.tsx         # Kartu folder genre 3 cover kipas
    │   │   ├── BookTile.tsx          # Kartu grid buku miring halus
    │   │   ├── BookInspectorModal.tsx # Split modal: buku 3D transparan + panel info
    │   │   └── BorrowForm.tsx        # Form pilih tanggal & kode pesanan PRP-...
    │   ├── loans/
    │   │   └── LiveLoanBadge.tsx     # Indikator sisa hari / terlambat live
    │   ├── auth/
    │   │   └── AuthModal.tsx         # Modal login & registrasi (+ NIM/NIK)
    │   └── ui/
    │       ├── Modal.tsx
    │       ├── SearchPill.tsx
    │       └── StatusPill.tsx
    └── pages/
        ├── LandingPage.tsx           # Hero parallax + bubble chat genre + tabs
        ├── CollectionsPage.tsx       # Home 6 rak genre (2×3)
        ├── CollectionDetailPage.tsx  # Rak kayu 3D + grid 10 buku per genre
        ├── LiveBorrowedPage.tsx      # Semua buku yang sedang dipinjam (live)
        ├── AccountPage.tsx           # Profil akun + Edit + Buku yang Saya Pinjam
        └── AdminPage.tsx             # Console Admin CRUD 4 entitas
```

## Ringkasan API Endpoint

| Entitas | Create | Read | Update | Delete |
|---|---|---|---|---|
| **Genre** | `POST /api/admin/genres` | `GET /api/genres` | `PATCH /api/admin/genres/:id` | `DELETE /api/admin/genres/:id` |
| **Book** | `POST /api/admin/books` | `GET /api/books`, `GET /api/books/:id` | `PATCH /api/admin/books/:id` | `DELETE /api/admin/books/:id` |
| **Loan** | `POST /api/loans` | `GET /api/loans/live`, `GET /api/loans/mine`, `GET /api/admin/loans` | `PATCH /api/loans/:id/cancel`, `PATCH /api/admin/loans/:id` | `DELETE /api/admin/loans/:id` |
| **User** | `POST /api/auth/register`, `POST /api/admin/users` | `GET /api/auth/session`, `GET /api/auth/me`, `GET /api/admin/users` | `PATCH /api/auth/me`, `PATCH /api/admin/users/:id` | `DELETE /api/admin/users/:id` |

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend API (Express): `http://localhost:3001`
- Database JSON (`server/data/db.json`) akan dibuat otomatis dari `server/store/seed.ts` saat server pertama kali dijalankan.

### Build, Test & Produksi

```bash
npm run typecheck   # Cek TypeScript frontend & server
npm test            # Jalankan unit & integration test (node:test via tsx)
npm run build       # Build Vite (dist/) & TypeScript server (dist-server/)
npm start           # Jalankan server produksi di http://localhost:3001
```

### Akun Demo Lokal (Seed)

> Khusus pengujian lokal/demo kuliah. Ganti kredensial dan `JWT_SECRET` bila dijalankan di server publik.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@pustakashelf.id` | `Admin123!` |
| Member | `budi@kampus.ac.id` | `Member123!` |
| Member | `nadia@kampus.ac.id` | `Member123!` |

## Catatan Deployment & Docker

Aplikasi menggunakan `Dockerfile` multi-stage. Karena data disimpan pada file JSON lokal (`server/data/db.json`), gunakan container/VPS (mis. AWS EC2, Railway, Render) dengan **Persistent Volume** yang diarahkan ke `/app/server/data` dan `/app/server/uploads`:

```bash
docker build -t pustakashelf .
docker run -d -p 3001:3001 \
  -e JWT_SECRET="ganti-dengan-secret-panjang" \
  -v pustaka_data:/app/server/data \
  -v pustaka_uploads:/app/server/uploads \
  --name pustakashelf pustakashelf
```

## Kredit Aset & Dokumentasi Tugas

- Gambar cover buku (`public/covers/*.jpg`) bersumber dari **Open Library Covers API** dan disimpan lokal untuk keperluan demo akademik serta mencegah kendala CORS pada tekstur WebGL Three.js.
- Dokumentasi lengkap **Tugas-9** (Problem Statement, tabel fitur, wireframe, Use Case Diagram, ilustrasi *Vertical/Horizontal Scalability*, dan *Load Balancing*) tersedia di [`docs/tugas-9/TUGAS_9_JAWABAN.md`](./docs/tugas-9/TUGAS_9_JAWABAN.md).
