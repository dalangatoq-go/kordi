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
- **Beranda** (`feed.js`): beranda sosial tim wilayah, sama konsepnya dengan Beranda kader. Komposer (teks + 1 foto), kartu postingan dengan nama/foto/peran penulis, suka, komentar & balasan, bagikan (Web Share/salin tautan), ubah/hapus postingan sendiri, laporkan postingan, gulir tanpa batas, pembaruan realtime, dan bel notifikasi interaksi. Akses dibatasi RLS ke satu tim (koordinator + kader binaan).
- **Kader**: pencarian, filter, detail, pendaftaran NIK, status, dan catatan pembinaan.
- **Penugasan**: kirim dan pantau tugas kader.
- **Monitoring**: pilihan periode (minggu/bulan ini), ringkasan kader aktif, pemeriksaan, temuan jentik, ABJ terhadap target 95%, daftar "Perlu perhatian" (ketuk untuk membuka daftar kader/tindak lanjut/detail kader), dan kinerja per kader.
- **Laporan**: tab *Laporan harian* (navigasi tanggal + filter kategori, tiap laporan ditampilkan sebagai ringkasan terbaca) dan tab *Tindak lanjut* (temuan, demam, kasus, dan kendala yang perlu dipantau).
- **Obrolan**: daftar kontak kader aktif, pesan masuk/keluar, tanda baca, dan kirim pesan.
- **Profil**: identitas, wilayah penugasan, dan edit kontak.
- Login, aktivasi bertahap NIK, dan verifikasi email.

Ringkasan dashboard lama (kartu statistik, "Perlu perhatian", aktivitas terbaru) sudah dipindahkan ke Monitoring dan Laporan; halaman "Beranda Sosial" terpisah digabung ke Beranda. Tidak ada perubahan database: semua tabel, kebijakan RLS, dan bucket `feed-media` yang dipakai sudah tersedia.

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
- Setelah koordinator berhasil login/aktivasi, portal menampilkan popup izin notifikasi satu kali selama izin browser masih `default`. Izin hanya diminta setelah pengguna menekan **Izinkan**; setelah itu perangkat didaftarkan ke server (lihat Web Push di bawah).
- Portal tidak meminta izin lokasi, kamera, mikrofon, atau kontak karena fitur yang ada tidak memerlukannya.
- Instalasi dan notifikasi membutuhkan secure context (HTTPS; `localhost` untuk pengembangan). Pilihan pemasangan tetap mengikuti kelayakan yang ditentukan Chrome/Safari.


## Identitas aplikasi, splash, dan instalasi (revisi v2)

- Ikon launcher, maskable, favicon, dan Apple Touch Icon menggunakan emblem yang sama dengan PWA Kader; hanya latar indigo disesuaikan menjadi gradasi cyan/teal Koordinator.
- Manifest menetapkan `background_color` dan `theme_color` yang serasi agar splash sistem Android/Chrome memakai warna identitas Koordinator. Situs tidak dapat menggambar splash sistem browser secara langsung; browser membangunnya dari manifest dan ikon aplikasi.
- Layar pembuka internal memakai logo yang sama dan ditutup setelah pemulihan sesi selesai, dengan batas waktu pengaman.
- Popup instalasi tidak ditampilkan otomatis saat halaman dimuat. Popup baru muncul jika browser mengirim `beforeinstallprompt` dan aplikasi belum terdeteksi terpasang. Status `appinstalled` disimpan; mode standalone/fullscreen juga menyembunyikan tombol dan popup. Jika browser tidak mendukung prompt native, petunjuk manual hanya muncul saat pengguna menekan tombol Pasang aplikasi.
- Service worker memakai cache baru `jw-coordinator-shell-v6` dan mem-precache seluruh varian ikon.
- Ukuran teks utama, navigasi, label, tombol, dan konten mobile dinaikkan agar lebih terbaca.

## Catatan audit Beranda lintas-role

PWA Kader yang ditinjau mempunyai UI feed sosial (postingan, foto, reaksi, komentar). Namun pada berkas konfigurasi yang diunggah, `API_BASE_URL` masih kosong dan `Api()` memilih adapter `Mock` kecuali mode `rest`; karena itu feed yang terlihat pada paket Kader tersebut belum terbukti memakai backend sosial bersama yang dapat dipakai akun Koordinator. PWA Koordinator saat ini memiliki RPC Supabase untuk data kader, monitoring, laporan, dan obrolan, tetapi tidak ditemukan kontrak/API feed sosial lintas-role pada paket yang diperiksa.

Agar feed Koordinator benar-benar berbagi postingan, foto, reaksi, dan komentar dengan Kader (bukan sekadar meniru tampilannya atau menyimpan data lokal), backend feed bersama perlu disediakan/dikonfirmasi terlebih dahulu. Revisi ini tidak membuat interaksi sosial palsu dan tidak mengubah data Supabase yang ada.


## Web Push (v11)

- Perangkat didaftarkan lewat fungsi Edge `push-pengguna` (`GET /kunci`, `POST /langganan`, `POST /berhenti`, `POST /uji`) dengan token Supabase pengguna. Kunci VAPID dibuat dan disimpan server; tidak ada rahasia di browser.
- `sw.js` menangani `push` (selalu menampilkan notifikasi sistem, termasuk saat aplikasi ditutup), `notificationclick` (fokus ke aplikasi atau membukanya, lalu menuju `?p=pesan&c=<id kader>`), dan `pushsubscriptionchange`.
- Saat aplikasi terbuka, service worker juga mengirim pesan ke halaman sehingga muncul toast dan obrolan yang sedang dibuka dimuat ulang.
- Pendaftaran diperbarui setiap login dan saat aplikasi dibuka kembali (maks. 1x per 30 menit). Saat keluar, perangkat dilepas dari akun tersebut agar pengguna berikutnya di HP yang sama tidak menerima pesan akun lama.
- Menu **Profil → Notifikasi** menampilkan status perangkat, tombol aktifkan/matikan, dan **Kirim uji notifikasi**.
- iPhone/iPad: push hanya bekerja bila aplikasi sudah dipasang ke Layar Utama (iOS 16.4+).
- Pemicu server saat ini: pesan baru (`pesan_push`) dan uji kirim. Peringatan (`notifikasi`) hanya dikirim ke admin/operator oleh `push-kirim`, sehingga koordinator belum menerima push untuk peringatan jika tidak ditambahkan di sisi server.
- Nada alarm khusus tidak dapat diatur dari web; notifikasi darurat memakai getar panjang dan tetap tampil sampai disentuh (`requireInteraction`).

## Login & aktivasi (v11)

- Kolom password di login dan aktivasi memiliki ikon mata (tampilkan/sembunyikan) yang berganti ikon.
- Aktivasi meminta **Konfirmasi password** dengan petunjuk langsung cocok/tidak cocok.
- Login memiliki opsi **Ingat login saya**. Aktif: sesi disimpan permanen dan email terakhir terisi otomatis. Tidak aktif: sesi hanya selama aplikasi/tab terbuka. Password tidak pernah disimpan.
- Nomor HP boleh memakai spasi, tanda hubung, atau tanda kurung; dibersihkan sebelum dikirim.
- Aktivasi memerlukan **Confirm email dimatikan** di Supabase Auth (Sign In / Providers → Email). Bila masih aktif, pesan error kini menjelaskan hal itu.

## Toast bermaskot (v12)

- Toast membaca preset dari tabel `toast_preset` dan data gambar dari tabel `maskot`; berkas gambar diambil dari bucket publik `maskot` (`/storage/v1/object/public/maskot/<berkas>?v=<versi>`). Kebijakan baca terbuka untuk baris yang aktif, jadi toast juga tampil sebelum login.
- API: `toast(pesan, jenis, {judul, maskot, durasi})`. `jenis` boleh kunci preset (mis. `simpan_berhasil`, `pesan_baru`, `login_berhasil`) atau nada (`sukses`, `error`, `peringatan`, `info`). Pesan kosong memakai teks bawaan preset. Preset yang memuat lebih dari satu maskot dipilih acak.
- Pesan error yang menyebut jaringan/koneksi otomatis memakai preset `gagal_jaringan`.
- Data preset disimpan di localStorage 12 jam. Bila server atau gambar tidak tersedia, toast tetap tampil sebagai teks (gambar yang gagal dimuat disembunyikan otomatis).
- Ketuk toast untuk menutupnya. Animasi dimatikan untuk pengguna dengan `prefers-reduced-motion`.
- Catatan: saat paket ini dibuat, bucket `maskot` belum berisi berkas apa pun (tabel mencatat 23 berkas `.webp`, mis. `17-halo.webp`). Unggah berkas tersebut agar maskot muncul; tidak perlu mengubah kode.


## Integrasi lintas-PWA (2026-12-07)
- Obrolan menggunakan RPC `chat_contacts`, `chat_thread`, dan `chat_send`; aturan kontak divalidasi server berdasarkan tim/wilayah.
- Menu Penugasan memakai `koor_tugas_buat`, `tugas_penugasan_saya`, dan `tugas_penugasan_status`.
- Beranda Sosial menggunakan tabel feed bersama dan policy team-scoped.
- Laporan menggunakan `laporan_terpadu` agar data `rumah_periksa` dan `tugas_lapor` tampil bersama.
