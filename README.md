# PWA Koordinator Jumantik — Supabase Live

Paket PWA mandiri untuk Koordinator, terpisah dari PWA Kader dan Admin. Antarmuka mobile-first menggunakan bahasa visual referensi: cyan/turquoise sebagai warna utama, permukaan putih, aksen tombol pink, kartu ringkas, dan navigasi bawah pada layar ponsel. Pada layar lebar tersedia sidebar.

## Integrasi Supabase yang sudah dipasang
- Project: `jumantik 2027` (`wkldfxdehvqkxoyvwuzp`, region `ap-southeast-1`).
- Client menggunakan Supabase JS v2 dan publishable key. Tidak ada service-role/secret key di browser.
- Mode aplikasi: `supabase` (bukan mock/demo).
- Login email/password: `signInWithPassword`, lalu profil/role diverifikasi lewat `koor_saya()`. Akun yang bukan koordinator aktif ditolak dan sesi dibersihkan.
- Sesi: persist, auto refresh, PKCE, dan pemulihan profil saat PWA dibuka ulang.
- Aktivasi: langkah 1 `koordinator_cek_nik(p_nik)` untuk memeriksa NIK yang didaftarkan Admin dan belum diaktivasi; langkah 2 Supabase Auth sign-up/verifikasi email; finalisasi melalui `koordinator_aktivasi(p_nik,p_nama,p_alamat,p_hp)`. Fungsi aktivasi memeriksa kembali NIK di database, jadi pemeriksaan frontend bukan satu-satunya kontrol.
- Data: `koor_dashboard()`, `koor_saya()`, `koor_kader_list()`, `koor_kader_detail()`, `koor_tugas()`, `koor_kinerja()`, serta RPC administrasi kader/profil yang sudah tersedia.
- Obrolan: tabel `pesan` dengan kebijakan RLS yang ditemukan pada proyek; aplikasi hanya menampilkan kader aktif dari wilayah Koordinator sebagai kontak.

## Halaman
- Beranda: ringkasan wilayah, kader, aktivitas, dan item yang perlu perhatian.
- Data kader: pencarian, filter, detail, pendaftaran NIK, status, dan catatan pembinaan.
- Monitoring: ringkasan kinerja per periode.
- Laporan kegiatan: rangkuman aktivitas/tindak lanjut yang berasal dari data backend.
- Obrolan: daftar kontak kader aktif, pesan masuk/keluar, tanda baca, dan kirim pesan.
- Profil: identitas, wilayah penugasan, dan edit kontak.
- Login, aktivasi bertahap NIK, dan verifikasi email.

## Deployment
1. Ekstrak isi ZIP ke folder hosting khusus, misalnya `/koordinator/`.
2. Aktifkan HTTPS.
3. Tambahkan URL halaman PWA pada Supabase Dashboard → Authentication → URL Configuration → Redirect URLs.
4. Pastikan provider Email aktif dan template email Supabase mendukung verifikasi yang dipakai proyek.
5. Publishable key boleh berada di frontend; jangan pernah memasukkan service-role/secret key.
6. Jalankan lokal dengan `python -m http.server 8080`, lalu buka `http://localhost:8080/`.

## Pemeriksaan yang dilakukan
- Struktur tabel, kolom, RPC, dan policy RLS terkait Koordinator/obrolan diperiksa pada proyek Supabase.
- Uji fungsi `koordinator_cek_nik` dengan NIK acak menghasilkan `{ok:false}` sebagaimana diharapkan.
- Pemeriksaan sintaks JavaScript dan manifest dilakukan sebelum pengemasan.

## Batasan / tindak lanjut produksi
- Belum dilakukan uji end-to-end memakai akun Koordinator riil karena memerlukan kredensial akun/email yang sah.
- RLS tabel `pesan` yang ditemukan mengizinkan penerima/pengirim berbasis UID; sebelum deployment publik, disarankan menambahkan validasi relasi Koordinator–Kader di policy/trigger database agar akun terautentikasi tidak dapat mengirim pesan ke UID sembarang.
- Offline mode hanya menyimpan app shell; permintaan data/Auth tetap memerlukan jaringan.


## Daftar NIK Kader oleh Koordinator

Koordinator memiliki menu **Data Kader → Daftar NIK Kader**. Form hanya meminta NIK 16 digit. Pendaftaran diproses melalui RPC `koor_kader_daftar(p_nik)` setelah login Supabase; backend menentukan koordinator dan wilayah dari `auth.uid()` sehingga frontend tidak dapat memilih atau memalsukan wilayah. NIK yang sudah ada pada profil, pendaftaran kader, atau daftar koordinator ditolak. Pendaftaran masuk status menunggu aktivasi dan kader melanjutkan aktivasi akun secara mandiri.

Koordinator juga dapat mengoreksi atau membatalkan pendaftaran yang belum diaktivasi melalui RPC terpisah. Aksi tersebut tidak menghapus profil kader aktif.

## Instalasi PWA dan izin perangkat

- Popup instalasi memakai alur resmi browser: `beforeinstallprompt` disimpan dan `prompt()` hanya dipanggil setelah pengguna menekan tombol **Pasang ke perangkat**. Tidak ada APK, bypass, atau pemasangan paksa.
- Jika browser belum menyediakan `beforeinstallprompt`, popup menampilkan langkah pemasangan manual untuk Chrome Android atau Safari iOS. Tombol **Pasang aplikasi** tetap tersedia untuk membuka petunjuk kembali.
- Setelah koordinator berhasil login/aktivasi, portal menampilkan popup izin notifikasi satu kali selama izin browser masih `default`. Izin hanya diminta setelah pengguna menekan **Izinkan notifikasi**.
- Jika diizinkan, service worker menampilkan satu notifikasi uji agar pengguna dapat memastikan izin perangkat bekerja. Ini menguji izin notifikasi lokal; notifikasi push jarak jauh tetap memerlukan konfigurasi push server dan subscription.
- Portal tidak meminta izin lokasi, kamera, mikrofon, atau kontak karena fitur yang ada tidak memerlukannya.
- Instalasi dan notifikasi membutuhkan secure context (HTTPS; `localhost` untuk pengembangan). Pilihan pemasangan tetap mengikuti kelayakan yang ditentukan Chrome/Safari.
