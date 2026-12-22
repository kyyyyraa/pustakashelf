# Jawaban Tugas-9: CAK3EAB3 Komputasi Awan dan Terdistribusi

> Dokumen ini berisi seluruh materi tertulis dan referensi gambar PNG di folder `docs/tugas-9/` untuk disalin ke lembar soal **Tugas-9 (Telkom University, 2026)**.

---

## Checklist Halaman 1 & 2 (Diisi Sendiri oleh Kelompok)

- **Halaman 1 (Cover):** Lengkapi `Kelompok`, `KELAS IF-XX-XX`, `Dosen`, dan `PROGRAM STUDI`.
- **Halaman 2 (Tabel Pernyataan):** Isi `Nama`, `NIM`, `Kontribusi Tugas`, dan `Tanda Tangan` hanya untuk anggota yang benar-benar berkontribusi.

---

## 1. Create an AWS Account (10 points - ONSITE)

> **Tindakan manual oleh kelompok:** buat akun AWS pribadi/kelompok dan ambil screenshot **AWS Management Console** (Home Dashboard) yang memperlihatkan bahwa akun telah aktif, lalu tempel di lembar soal (sensor informasi pembayaran/sensitif bila muncul).

---

## 2. Cloud Web Application: PustakaShelf (45 points - IA 2 ONSITE)

### 2a. Problem Statement (10 points)

**English:**

Many campus and small community libraries still rely on manual logbooks, spreadsheets, or scattered chat messages to record book borrowing, check real-time availability, and verify return deadlines. Addressing this problem is important because manual tracking frequently leads to stock discrepancies, missed overdue items, slow verification when borrowers pick up books, and a lack of privacy when borrower identification numbers (NIM/NIK) are written in shared registers. To solve this, our team built **PustakaShelf**, a responsive cloud-ready web application consisting of a React and Vite frontend (with interactive genre bookshelves and 3D book previews) and an Express REST API backend that stores all persistent data in a structured JSON file (`server/data/db.json`) without using a traditional database. Users can browse books by genre, check a live daily list of currently borrowed books with masked borrower names, and submit loan requests that generate unique order codes (`PRP-YYYYMMDD-XXXX`), while administrators manage full CRUD operations across genres, books, loans, and user accounts, verify order codes along with borrower NIM/NIK, approve or reject requests, and automatically keep stock counts synchronized.

**Bahasa Indonesia:**

Banyak perpustakaan kampus maupun komunitas skala kecil masih mengandalkan buku catatan manual, spreadsheet terpisah, atau pesan chat untuk mencatat peminjaman buku, memeriksa ketersediaan stok secara langsung, serta memantau tanggal pengembalian. Masalah ini penting diselesaikan karena pencatatan manual rawan menimbulkan selisih stok, keterlambatan yang tidak terpantau, proses verifikasi lambat di loket pengambilan, dan risiko privasi ketika data identitas seperti NIM/NIK tertulis terbuka pada buku daftar bersama. Untuk mengatasinya, kami mengembangkan **PustakaShelf**, sebuah aplikasi web responsif yang terdiri dari frontend React + Vite (lengkap dengan rak buku per genre dan pratinjau buku 3D) serta backend Express REST API yang menyimpan seluruh data dalam format JSON terstruktur (`server/data/db.json`) tanpa menggunakan database konvensional. Pengunjung dapat menjelajahi koleksi dan memantau rak buku *Sedang Dipinjam* secara live per hari dengan identitas peminjam yang disamarkan, anggota yang login dapat mengajukan pinjaman hingga memperoleh kode pesanan unik (`PRP-YYYYMMDD-XXXX`), sementara admin memiliki kendali CRUD penuh atas genre, buku, pesanan peminjaman, dan pengguna sehingga persetujuan maupun pengembalian buku langsung memperbarui stok secara konsisten.

---

### 2b. CRUD Matrix & Feature Table (20 points)

| Entity | Create | Read | Update | Delete |
|---|---|---|---|---|
| **Genre** | `POST /api/admin/genres` | `GET /api/genres` | `PATCH /api/admin/genres/:id` | `DELETE /api/admin/genres/:id` |
| **Book** | `POST /api/admin/books` | `GET /api/books`, `GET /api/books/:id` | `PATCH /api/admin/books/:id` | `DELETE /api/admin/books/:id` |
| **Loan** | `POST /api/loans` | `GET /api/loans/live`, `GET /api/loans/mine`, `GET /api/admin/loans` | `PATCH /api/loans/:id/cancel`, `PATCH /api/admin/loans/:id` | `DELETE /api/admin/loans/:id` |
| **User** | `POST /api/auth/register`, `POST /api/admin/users` | `GET /api/auth/me`, `GET /api/admin/users` | `PATCH /api/auth/me`, `PATCH /api/admin/users/:id` | `DELETE /api/admin/users/:id` |

#### 2b.iv.1 Feature Table (10 points)

| Feature | Description | Entity involved |
|---|---|---|
| Genre Shelf Catalog & Search | Menampilkan 6 rak genre beserta jumlah buku, waktu pembaruan terakhir, 3 preview cover asli, dan filter ketersediaan stok. | `Genre`, `Book` |
| 3D Book Shelf & Inspector Modal | Menampilkan buku unggulan per genre di atas rak kayu 3D serta modal detail dengan sinopsis lengkap, metadata, dan pratinjau buku 3D (*Depan*, *Punggung*, *Belakang*). | `Book`, `Genre`, `Loan` |
| Live Borrowed Books Monitoring | Kategori khusus *Sedang Dipinjam* yang menghitung status aktif, jatuh tempo hari ini, atau terlambat secara live per hari (`Asia/Jakarta`) dengan nama peminjam disamarkan. | `Loan`, `Book`, `Genre` |
| Account Registration, Login & Profile | Registrasi anggota baru (dengan NIM/NIK), login menggunakan hash `scrypt` dan sesi JWT, serta pembaruan profil sendiri. | `User` |
| Loan Request & Order Code (`PRP-...`) | Anggota mengajukan tanggal pinjam dan kembali (maks 14 hari, kuota maks 3 buku aktif), lalu sistem menerbitkan kode pesanan unik berstatus `PENDING` yang dapat dibatalkan sebelum di-ACC. | `User`, `Book`, `Loan` |
| My Loans History | Menampilkan seluruh riwayat pesanan milik anggota yang login lengkap dengan kode pesanan, status persetujuan, catatan admin, dan hitung mundur tenggat hari. | `Loan`, `Book`, `Genre`, `User` |
| Admin Loan Verification & Approval | Admin mencari pesanan berdasarkan kode `PRP-...`, nama, NIM/NIK, atau buku; melihat waktu pengajuan dan detail lengkap; lalu melakukan ACC (mengurangi stok), Tolak, Ubah tanggal, Tandai Kembali (memulihkan stok), atau Hapus (memulihkan stok bila aktif). | `Loan`, `Book`, `User`, `Genre` |
| Admin Book CRUD & Cover Upload | Admin menambah, mengubah, dan menghapus buku (terblokir bila masih memiliki pinjaman aktif) serta mengunggah gambar cover lokal atau memilih preset cover. | `Book`, `Genre`, `Loan` |
| Admin Genre CRUD | Admin menambah, mengubah urutan/warna aksen, dan menghapus genre (terblokir bila masih berisi buku). | `Genre`, `Book` |
| Admin User CRUD | Admin melihat daftar anggota dan admin beserta jumlah pinjaman aktif/total, menambah akun baru, mengubah peran/profil/password, serta menghapus akun (dengan proteksi admin terakhir, akun sendiri, dan pinjaman aktif). | `User`, `Loan` |
| Admin Overview KPI | Menghitung ringkasan langsung jumlah buku, eksemplar tersedia, menunggu ACC, sedang dipinjam, terlambat, dan total anggota dari JSON store. | `Genre`, `Book`, `Loan`, `User` |

#### 2b.iv.2 Sketch of Frontend (10 points)

![Frontend Wireframe Sketch PustakaShelf](./01_sketch_frontend.png)

*Referensi screenshot UI jadi:*

![Tampilan Landing Page PustakaShelf](./ref_ui_landing.png)
![Tampilan Rak Buku 3D Teknologi dan Cloud](./ref_ui_shelf_3d.png)

### 2c. Use Case Diagram (5 points)

![Use Case Diagram PustakaShelf](./02_use_case_diagram.png)

---

## 3. Vertical Scalability & Horizontal Scalability (20 points - ONSITE)

![Ilustrasi Vertical dan Horizontal Scalability](./03_scalability_vertical_horizontal.png)

### Vertical Scalability (Scale-Up & Scale-Down)

Vertical scalability adalah pendekatan meningkatkan atau menurunkan kapasitas komputasi (CPU, RAM, dan penyimpanan) pada **satu server/instance yang sama**. Pada ilustrasi di atas, saat trafik perpustakaan rendah, server berjalan pada spesifikasi kecil (`t3.small`: 2 vCPU, 2 GB RAM, 30 GB SSD) agar biaya tetap hemat. Ketika trafik melonjak (misalnya masa UTS/UAS atau puncak peminjaman), dilakukan **scale-up** menjadi spesifikasi lebih besar (`t3.xlarge`: 4 vCPU, 16 GB RAM, 100 GB SSD) tanpa perlu mengubah arsitektur aplikasi atau memecah file `db.json`. Setelah puncak trafik selesai, server dapat di-**scale-down** kembali ke `t3.small` untuk menekan biaya operasional. Kelemahan utamanya adalah adanya batas maksimum perangkat keras (*hardware ceiling*), potensi *downtime* singkat saat *restart/resize* instance, serta *single point of failure* karena seluruh aplikasi hanya bertumpu pada satu node.

### Horizontal Scalability (Scale-Out & Scale-In)

Horizontal scalability adalah pendekatan menambah atau mengurangi **jumlah server/instance** yang berjalan secara paralel di belakang sebuah *Load Balancer*. Pada kondisi normal, cukup 1 node aktif untuk melayani permintaan. Ketika trafik meningkat tajam, dilakukan **scale-out** dengan menambahkan 2 node tambahan (total 3 node: Server 1, Server 2, Server 3) secara dinamis tanpa *downtime*, sehingga beban request terbagi merata dan ketersediaan layanan (*high availability*) meningkat karena kegagalan satu node masih dapat ditangani node lain. Saat trafik kembali turun, node yang menganggur dihentikan (**scale-in**) agar kembali ke 1 node demi efisiensi biaya cloud. Khusus pada **PustakaShelf**, karena versi Tugas-9 masih memakai file JSON lokal (`db.json`), penerapan *scale-out* produksi di masa depan mengharuskan penyimpanan data dipindahkan ke *shared storage* atau database cloud terkelola (misalnya Amazon EFS, RDS, atau DynamoDB) agar semua node membaca dan menulis state yang konsisten.

---

## 4. Load Balancing Algorithms Step-by-Step (25 points - Homework AI-2)

### 4a. Round-Robin

![Load Balancing Round-Robin](./04_lb_round_robin.png)

Pada algoritma **Round-Robin**, *Load Balancer* mendistribusikan setiap permintaan (*request*) secara bergiliran menggunakan penunjuk indeks (*pointer*) melingkar tanpa melihat beban CPU, jumlah koneksi aktif, ataupun waktu respons tiap server. Pada **Step 1**, request `R1` tiba di *Load Balancer* saat pointer menunjuk index 0 sehingga langsung dikirim ke **Server 1 (S1)** dan pointer bergeser ke index 1. Pada **Step 2**, request `R2` diarahkan ke **Server 2 (S2)**, lalu pada **Step 3** request `R3` diarahkan ke **Server 3 (S3)** sehingga satu siklus penuh selesai dan pointer kembali ke index 0. Pada **Step 4**, request `R4` kembali masuk ke **S1** (diikuti `R5` ke `S2` dan `R6` ke `S3`). Pendekatan ini sangat sederhana dan adil ketika seluruh backend server memiliki spesifikasi perangkat keras identik dan waktu pemrosesan request relatif seragam, namun kurang optimal bila salah satu server sedang sibuk memproses tugas berat.

### 4b. Least Connection

![Load Balancing Least Connection](./05_lb_least_connection.png)

Pada algoritma **Least Connection**, *Load Balancer* memantau jumlah koneksi aktif pada setiap server secara *real-time* dan selalu mengarahkan request baru ke server dengan koneksi aktif paling sedikit. Dalam ilustrasi dengan kondisi awal `S1 = 5`, `S2 = 2`, dan `S3 = 4`, pada **Step 1** request `R1` dipilih menuju **S2** (terendah: 2) sehingga koneksi `S2` bertambah menjadi 3. Pada **Step 2**, kondisi menjadi `[5, 3, 4]`, sehingga `R2` kembali dikirim ke **S2** hingga menjadi 4. Pada **Step 3**, terjadi seri antara `S2` dan `S3` (`[5, 4, 4]`), maka mekanisme *tie-breaker* (Round-Robin) memilih **S3** sehingga menjadi 5. Pada **Step 4**, dua koneksi lama pada **S1** selesai (turun dari 5 menjadi 3), sehingga `[3, 4, 5]` membuat **S1** menjadi paling lengang dan menerima `R4`. Algoritma ini ideal untuk aplikasi dengan durasi koneksi yang bervariasi atau panjang (seperti upload gambar cover buku, pemrosesan API peminjaman kompleks, atau koneksi *keep-alive*).

### 4c. Least Response Time

![Load Balancing Least Response Time](./06_lb_least_response_time.png)

Pada algoritma **Least Response Time**, *Load Balancer* menggabungkan metrik **waktu respons rata-rata (*latency* dalam ms)** dan jumlah koneksi aktif agar request selalu menuju server yang paling cepat merespons. Pada **Step 1**, `S1` memiliki rata-rata `180 ms` (3 koneksi), `S2` memiliki `45 ms` (1 koneksi), dan `S3` memiliki `110 ms` (2 koneksi), sehingga request `R1` langsung dikirim ke **S2**. Pada **Step 2**, meskipun waktu respons `S2` sedikit naik ke `65 ms` (2 koneksi), nilainya tetap paling rendah sehingga `R2` kembali diarahkan ke **S2**. Pada **Step 3**, akibat menerima beban beruntun, latensi `S2` meningkat menjadi `140 ms` (3 koneksi) sementara `S3` turun ke `95 ms` (1 koneksi), sehingga *Load Balancer* mengalihkan `R3` ke **S3**. Pada **Step 4**, proses berat di **S1** selesai sehingga latensinya turun tajam ke `55 ms` (1 koneksi) dan `R4` langsung diarahkan ke **S1**. Algoritma ini paling cocok saat backend server memiliki spesifikasi heterogen atau kondisi jaringan/beban yang berubah dinamis sehingga pengalaman waktu tunggu pengguna tetap minimal.

| Algoritma | Dasar Pemilihan | Kelebihan Utama | Cocok Untuk |
|---|---|---|---|
| **Round-Robin** | Urutan giliran siklis | Paling ringan & sederhana | Server identik dengan durasi request seragam |
| **Least Connection** | Koneksi aktif paling sedikit | Mencegah penumpukan koneksi di satu server | Request berdurasi panjang atau bervariasi |
| **Least Response Time** | Waktu respons tercepat + koneksi | Respons pengguna paling rendah secara adaptif | Server heterogen atau latensi jaringan fluktuatif |
