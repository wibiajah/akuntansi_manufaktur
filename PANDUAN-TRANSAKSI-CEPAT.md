# Panduan: untung Rp400.000 lewat Transaksi cepat

## Isi otomatis (seeder)

    node scripts/seed-contoh.mjs --hapus

Semua jurnal lama dihapus untuk semua pengguna (dicadangkan dulu di database).
Seeder memakai `DATABASE_URL` dari `.env.local` atau `.env`.

## Isi manual (menu Transaksi cepat)

Mulai dari data kosong. Isi berurutan, karena stok tidak boleh minus.
Untuk beli dan jual, ubah **PPN (%) menjadi 0** (bawaannya 11).

| No | Jenis transaksi | Nilai | Cara bayar | Isian lain |
|----|-----------------|------:|------------|------------|
| 1 | Setor modal | 2.000.000 | Bank | |
| 2 | Beli bahan baku | 1.200.000 | Utang | Toko Sumber Jaya, jatuh tempo akhir bulan |
| 3 | Bahan baku dipakai produksi | 900.000 | | |
| 4 | Upah operator | 300.000 | Bank | |
| 5 | Biaya pabrik | 200.000 | Bank | |
| 6 | Masukkan upah operator ke produksi | 300.000 | | |
| 7 | Masukkan biaya pabrik ke produksi | 200.000 | | |
| 8 | Barang selesai diproduksi | 1.400.000 | | |
| 9 | Jual barang | 800.000 | Bank | Harga pokok 500.000 |
| 10 | Jual barang | 700.000 | Kas | Harga pokok 450.000 |
| 11 | Jual barang | 500.000 | Piutang | Harga pokok 300.000, Bu Rina, jatuh tempo akhir bulan |
| 12 | Listrik, air, internet kantor | 150.000 | Bank | |
| 13 | Gaji kantor | 200.000 | Kas | |
| 14 | Bayar utang usaha | 500.000 | Bank | Toko Sumber Jaya |

## Cara membaca hasilnya

**Untung** (menu Laporan keuangan, bagian Laba rugi)

| Pos | Nilai |
|-----|------:|
| Penjualan (800rb + 700rb + 500rb) | 2.000.000 |
| Harga pokok penjualan | -1.250.000 |
| Laba kotor | 750.000 |
| Gaji kantor | -200.000 |
| Listrik dan internet | -150.000 |
| **Laba bersih** | **400.000** |

**Utang dan piutang** (menu Piutang dan utang)
- Utang ke Toko Sumber Jaya: 1.200.000 - 500.000 = **700.000**
- Piutang dari Bu Rina: **500.000**

**Kas dan bank** (menu Ringkasan): **2.150.000** (Bank 1.650.000, Kas 500.000)

**Neraca** harus seimbang di 3.100.000:
- Aset: kas dan bank 2.150.000 + piutang 500.000 + bahan baku 300.000 + barang jadi 150.000
- Utang 700.000 + modal 2.000.000 + laba 400.000

## Yang sering bikin salah paham
- Untung bukan uang di rekening. Untung 400rb, tapi kas dan bank 2,15 juta karena ada modal, utang, dan piutang.
- Membayar utang mengurangi kas, tetapi tidak mengurangi untung.
- Penjualan yang belum dibayar sudah dihitung sebagai untung.
- Beli bahan baku belum jadi biaya. Biayanya muncul saat barangnya terjual (harga pokok).
