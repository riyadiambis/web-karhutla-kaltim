# Panduan untuk AI Coding

Proyek: Web Peringatan Dini Risiko Karhutla Kaltim.
Web statis yang menampilkan peta risiko karhutla 203 titik grid (resolusi 0,25 derajat / ~28 km) untuk 11 hari (H-3 sampai H+7).

## Baca ini dulu

1. `docs/PRD.md` adalah spesifikasi lengkap. Ikuti ini.
2. `data/risiko.json` adalah satu-satunya sumber data untuk tampilan.

Kalau ada yang bertentangan antara permintaan dan PRD, tanya dulu, jangan langsung ubah PRD.

## Stack (jangan diganti)

- HTML5, CSS3, Vanilla JavaScript
- Peta: Leaflet.js 1.9.4 di `pustaka/leaflet/` (jangan lewat CDN, halaman memakai Content-Security-Policy)
- DILARANG: framework (React, Vue, dll), bundler, npm build step, dan library berat
- Web harus bisa jalan sebagai file statis di GitHub Pages

## Pembagian file

| File | Pemilik |
|---|---|
| `js/peta.js`, bagian peta di `index.html` | Fahri (Pengembang A) |
| `css/gaya.css`, `js/tabel.js`, `tentang.html`, bagian info di `index.html` | Pengembang B (Richo atau Husein, belum final) |
| `python/`, `.github/`, `data/risiko.json` dan `data/kondisi_fwi.json` (isi asli) | Rahmat (JANGAN DISENTUH) |
| `pratinjau.html` | Rahmat (acuan, boleh dibaca dan ditiru logikanya, jangan diedit) |

Hanya edit file milik peran yang sedang dikerjakan, supaya tidak bentrok saat merge.

## Aturan data

- Frontend membaca `data/risiko.json` lewat `fetch`.
- JANGAN ubah struktur JSON. Kalau butuh field baru, minta persetujuan tim dulu.
- `data/risiko.json` sudah berisi data ASLI dan diperbarui otomatis setiap hari sekitar 05.30 WITA oleh GitHub Actions (commit dari github-actions[bot]).
- JANGAN edit `data/risiko.json` dan `data/kondisi_fwi.json` secara manual. Berkas kondisi menyimpan FFMC, DMC, dan DC terakhir tiap titik; kalau hilang, FWI dihitung ulang dari nilai awal.
- Angka halaman penjelasan (`validasi.json`, `cara_kerja.json`, `contoh_hitung.json`) dibuat oleh `python python/buat_data_halaman.py`, jangan diketik tangan.
- Selalu `git pull --rebase` sebelum mulai kerja dan sebelum push, karena bot commit setiap hari.
- Nama kabupaten di data sudah berspasi (contoh "Kutai Kartanegara"). Saat ini ada 8 kabupaten/kota: Balikpapan, Berau, Kutai Barat, Kutai Kartanegara, Kutai Timur, Paser, Penajam Paser Utara, Samarinda.
- Kalau `fetch` gagal, tampilkan pesan ramah ("Data belum bisa dimuat, coba lagi nanti"), jangan biarkan halaman kosong atau error.

Struktur singkat:

```
diperbarui: string ISO 8601 (WITA)
tanggal: array string tanggal
titik[]: id, lat, lon, kabupaten, kerawanan (% hari bertitik panas 2019-2022), prakiraan[]
prakiraan[]: tanggal, skor (0-100), kelas, suhu, kelembapan, hujan, angin, hari_tanpa_hujan, fwi
```

## Kelas risiko dan warna

| Kelas | Skor | Warna | Teks rekomendasi |
|---|---|---|---|
| Rendah | 0-25 | Hijau | Kondisi relatif aman. Tetap jangan membakar lahan atau sampah. |
| Sedang | 25-50 | Kuning | Hindari pembakaran lahan. Pastikan sisa api padam sepenuhnya. |
| Tinggi | 50-75 | Merah | Dilarang membakar lahan. Siapkan pasokan air dan sarana pemadam. |
| Sangat Tinggi | 75-100 | Merah Tua | Dilarang total membakar. Laporkan kemunculan asap/api ke petugas. |

Saran kode warna (boleh disesuaikan, tapi harus SAMA di peta, legenda, tabel, dan ringkasan):
- Rendah `#3A9D5D`, Sedang `#F2C94C`, Tinggi `#E46A2E`, Sangat Tinggi `#9B1C1C` (sumber: `css/gaya.css`)

Teks `kelas` dari JSON dipakai apa adanya sebagai acuan. Hitung ulang kelas dari skor hanya kalau memang diminta.

## Fitur yang harus ada (wajib)

1. Peta Leaflet dengan 203 grid berwarna sesuai kelas
2. Tombol tanggal H-3 sampai H+7 yang mengganti warna peta
3. Klik grid memunculkan modal: skor, kelas, suhu, kelembapan, hujan, angin, FWI, riwayat titik panas
4. Ringkasan hari ini: jumlah titik per kelas
5. Kotak rekomendasi aksi sesuai kelas TERTINGGI di hari yang dipilih
6. Tabel kabupaten/kota: kelas tertinggi dan rerata skor
7. Penanda "Diperbarui: ..." dari field `diperbarui`
8. Footer: sumber data (Open-Meteo, NASA FIRMS) dan disclaimer

Tambahan (kerjakan setelah yang wajib): filter pencarian di tabel dan layout responsif yang rapi.

## Aturan tampilan

- Bahasa Indonesia yang sederhana. Hindari istilah teknis di halaman utama.
- Tampilkan TEKS kelas risiko di samping warna (untuk pengguna buta warna). Jangan andalkan warna saja.
- Mobile first. Target sentuh tombol cukup besar, tidak ada scroll horizontal di HP.
- Target load kurang dari 3 detik di jaringan seluler.
- Untuk H+4 sampai H+7, tampilkan catatan kecil bahwa akurasi prakiraan menurun.
- Wajib ada disclaimer: skor adalah potensi bahaya dari cuaca dan riwayat lokasi, BUKAN kepastian kebakaran.

## Cara menjalankan lokal

`fetch` ke file JSON tidak jalan kalau halaman dibuka langsung (`file://`). Jalankan server lokal:

```
python -m http.server 8000
```

Lalu buka `http://localhost:8000`.

Untuk melihat contoh tampilan data, buka `http://localhost:8000/pratinjau.html`. Halaman ini hanya acuan: logika membaca JSON, menghitung ringkasan, dan rekap per kabupaten boleh ditiru ke `js/peta.js` dan `js/tabel.js`, tapi tampilan resmi tetap dibuat di `index.html`.

## Alur kerja Git

- Satu repo bersama. Commit kecil dan sering, dengan pesan yang jelas.
- Sebelum mulai kerja: `git pull`. Sebelum push: pastikan tidak menyentuh file milik orang lain.
- Jangan commit file rahasia atau API key (Open-Meteo yang dipakai tidak butuh key).

## Hal yang JANGAN dilakukan

- Jangan menambah login, notifikasi, atau backend server.
- Jangan mengganti stack atau menambah dependency tanpa izin.
- Jangan mengubah skema `risiko.json`.
- Jangan menyentuh `python/` dan `.github/`.
- Jangan mengubah angka-angka riset (9 aturan fuzzy, batas himpunan, AUC 0,877) tanpa hasil uji baru di `riset/`.
- Jangan menulis bahwa sistem ini mengungguli BMKG atau gradient boosting. Klaim yang aman: mendekati pembelajaran mesin, dan menangkap lebih banyak kejadian daripada ambang kelas FWI BMKG pada jumlah alarm yang sama (ambang itu tidak memuat informasi lokasi).
