# PWA Koordinator Jumantik (Paket Terpisah)

Paket standalone khusus portal Koordinator. Tidak menyertakan PWA Kader atau PWA Admin.

## Menjalankan
Unggah seluruh isi folder ini ke hosting static, atau jalankan server lokal dari folder ini:

```bash
python -m http.server 8080
```

Buka `http://localhost:8080/`. Gunakan HTTPS untuk instalasi PWA pada hosting.

## Mode
Paket ini disetel ke mode `mock` agar dapat dipreview sebagai frontend tanpa koneksi database. Data perubahan hanya bersifat demo dan tidak tersimpan ke Supabase.

Untuk integrasi backend, ubah konfigurasi `window.JW_COORDINATOR_CONFIG` di `index.html` menjadi `mode: "supabase"` setelah skema/RPC backend yang diperlukan tersedia dan telah diverifikasi. Jangan pernah menaruh service-role key di frontend.
