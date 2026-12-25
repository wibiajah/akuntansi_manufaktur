# Buku Pabrik

Sistem akuntansi manufaktur sederhana: Next.js 16, PostgreSQL, deploy di Vercel. Seluruh data contoh fiktif.

## Deploy ke Vercel
1. Buat repository baru di GitHub, unggah seluruh isi folder ini (tanpa `node_modules` dan `.env`).
2. Di vercel.com pilih **Add New > Project**, impor repository itu.
3. Di **Environment Variables** tambahkan `AUTH_SECRET` berisi teks acak minimal 32 karakter. Klik **Deploy**.
   Deploy pertama akan gagal karena database belum ada. Itu wajar.
4. Buka proyek > **Storage** > buat database **Neon (Postgres)** dan hubungkan ke proyek. `DATABASE_URL` terisi otomatis.
5. Buka **Deployments** > **Redeploy**. Tabel dan data demo dibuat saat build.

Login: `admin@demo.test`, `staf@demo.test`, `pimpinan@demo.test`. Password `demo1234`.
Akun demo ini terbuka untuk umum, jadi jangan masukkan data asli.

## Jalankan di komputer
Salin `.env.example` menjadi `.env`, isi nilainya, lalu:

    npm install
    npm run db:setup
    npm run dev

## Tes
`TEST_DATABASE_URL=postgres://... npm test`
Gunakan database kosong khusus tes, karena tabelnya dihapus lalu dibuat ulang.
