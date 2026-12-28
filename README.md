# Web Peringatan Dini Risiko Karhutla Kalimantan Timur

Web statis yang menyajikan sistem peringatan dini **risiko** kebakaran hutan dan lahan (karhutla) harian di Kalimantan Timur. Sistem ini mengevaluasi tingkat kerentanan lingkungan berdasarkan cuaca harian dan riwayat titik panas di tiap lokasi, **bukan** meramalkan atau memastikan kejadian kebakaran secara deterministik.

---

## Fitur Utama

- **Peta Interaktif 203 Kotak Grid:** Resolusi spasial 0,25 derajat (~28 km) sesuai kisi atmosferik ERA5, mencakup seluruh daratan utama Kalimantan Timur dengan visualisasi warna transparan (35% opasitas) agar peta dasar tetap terbaca jelas.
- **Rentang Waktu 11 Hari (H-3 sampai H+7):**
  - **H-3 s.d. H-1:** Evaluasi kondisi riwayat yang telah terjadi (ditandai dengan tombol abu-abu redup bertuliskan "Lewat").
  - **Hari Ini:** Kondisi berjalan saat ini (otomatis terpilih saat halaman pertama kali dibuka berdasarkan zona waktu WITA).
  - **H+1 s.d. H+7:** Prakiraan potensi risiko ke depan, dilengkapi label pengingat *"Perkiraan kasar, bisa berubah"* untuk rentang H+4 sampai H+7.
- **Mode "Peta Saja":** Tombol kontrol di pojok peta untuk menyembunyikan atau menampilkan lapisan grid kapan saja. Pilihan pengguna disimpan otomatis di peramban via `localStorage`.
- **Detail Cuaca Tiap Grid:** Klik atau sentuh kotak grid untuk menyorot area dan membuka modal berisi skor risiko (0–100), kelas risiko, suhu maksimum, kelembapan minimum, curah hujan, kecepatan angin, Fire Weather Index, dan riwayat titik panas.
- **Ringkasan Wilayah & Tabel Kabupaten/Kota:** Menampilkan distribusi titik per kelas risiko, rekomendasi tindakan preventif sesuai kelas risiko tertinggi se-provinsi, serta tabel rekapitulasi rerata skor dan kelas puncak untuk setiap kabupaten/kota dengan fitur pencarian interaktif.
- **Halaman Peta Risiko (`peta-risiko.html`):** Peta layar penuh dengan kontrol pilih tanggal, filter kelas bahaya (Rendah, Sedang, Tinggi, Sangat Tinggi), mode peta saja, dan panel detail cuaca tiap titik beserta tombol bagikan ke WhatsApp.
- **Halaman Cara Kerja (`cara-kerja.html`) & 4 Halaman Rincian:** Ringkasan alur 4 langkah, skala indeks bahaya 0 sampai 100, perbandingan batas kaku vs fuzzy bertahap, serta tautan ke 4 halaman rincian (`detail-data-masukan.html`, `detail-cara-menilai-tingkat.html`, `detail-sembilan-aturan.html`, `detail-contoh-hitungan.html`).
- **Halaman Hasil Uji (`hasil-uji.html`):** Angka utama dan grafik uji terhadap titik panas satelit NASA FIRMS (2023 sampai 2026), dengan rincian metode dan keterbatasan yang bisa dibuka.
- **Halaman Tentang (`tentang.html`):** Batasan sistem, tim pengembang, dan tautan repositori.

---

## Cara Kerja Singkat

1. **Pengambilan Data Cuaca:** Skrip Python mengambil data cuaca harian dari API Open-Meteo untuk 203 koordinat grid Kaltim (suhu maksimum, kelembapan minimum, curah hujan harian, dan kecepatan angin maksimum).
2. **Fire Weather Index (FWI):** Keempat data cuaca digabung menjadi FWI. Kondisi FFMC, DMC, dan DC hari ini bergantung pada hari sebelumnya, jadi nilai terakhir disimpan di `data/kondisi_fwi.json` dan disambung pada pembaruan berikutnya. Jeda pembaruan sampai sekitar 88 hari masih bisa disambung dari riwayat Open-Meteo.
3. **Fuzzy Mamdani 9 Aturan:** ln(1 + FWI) dan kerawanan lokasi masing-masing dinilai rendah, sedang, atau tinggi, lalu digabung dengan 9 aturan (MIN, MAX, centroid) menjadi skor 0 sampai 100. Penjelasan lengkap ada di `cara-kerja.html`.
4. **Penyimpanan Data Ringkas:** Hasil kalkulasi disimpan ke file statis `data/risiko.json` tanpa indentasi (format ringkas ~299 KB) untuk menjamin pemuatan cepat di peramban.
5. **Penyajian di Peta:** Antarmuka web statis (Leaflet.js + Vanilla JS) membaca `data/risiko.json` secara asinkron dan merender grid risiko di peramban tanpa memerlukan server backend dinamis.

---

## Hasil Validasi

Batas dan kerawanan lokasi disusun dari data 2019 sampai 2022, lalu diuji terhadap titik panas VIIRS periode 1 Januari 2023 sampai 20 September 2026:

- **AUC 0,877**, dibanding FWI 0,818, versi lama 45 aturan 0,802, dan gradient boosting 0,886.
- **Kelas Tinggi dan Sangat Tinggi** mencakup 8,5% pengamatan dan memuat sekitar 52% kejadian titik panas, dengan presisi sekitar 26%.
- **Batasan:** data uji pernah dilihat saat pengembangan, dan pengujian memakai cuaca ERA5, bukan prakiraan Open-Meteo yang dipakai harian. Skor adalah potensi bahaya, bukan kepastian kebakaran.

---

## Struktur Folder

```text
web-karhutla-kaltim/
├── index.html                        # Beranda (peta utama, status tertinggi, ringkasan, tren 7 hari, anjuran)
├── peta-risiko.html                  # Peta risiko layar penuh dengan filter kelas bahaya dan panel detail
├── cara-kerja.html                   # Ringkasan alur kerja metode fuzzy dan navigasi ke 4 halaman rincian
├── tentang.html                      # Batasan sistem dan tim pengembang
├── detail-data-masukan.html          # Detail teknis 1: cuaca harian, FWI, dan kerawanan lokasi
├── detail-cara-menilai-tingkat.html  # Detail teknis 2: fungsi keanggotaan, batas persentil, inferensi Mamdani
├── detail-sembilan-aturan.html       # Detail teknis 3: tabel 9 aturan JIKA-MAKA
├── detail-lima-data-cuaca.html, detail-45-aturan.html, detail-hasil-uji-satelit.html  # Pengalihan dari alamat lama
├── detail-contoh-hitungan.html       # Detail teknis 4: dua contoh hitungan langkah demi langkah
├── hasil-uji.html                    # Halaman menu Hasil Uji: grafik dan metrik lengkap uji titik panas NASA FIRMS
├── pratinjau.html                    # Halaman acuan data lokal untuk verifikasi cepat
├── css/
│   ├── tema.css                      # Tema bersama semua halaman (putih, navy, mint, jingga)
│   ├── beranda.css                   # Beranda: kartu utama, wajah tiap hari, anjuran, peringkat wilayah, peta
│   ├── gaya.css                      # Desain antarmuka utama, peta, beranda, dan responsivitas
│   └── artikel.css                   # Gaya khusus halaman Cara Kerja, Tentang, dan 4 halaman rincian
├── js/
│   ├── peta.js                       # Logika peta Leaflet, interaksi grid, tombol tanggal, filter, dan panel detail
│   ├── tabel.js                      # Status utama, distribusi kelas, grafik tren 7 hari, rekap wilayah, dan anjuran
│   └── grafik.js                     # Grafik SVG riset, tabel aturan/contoh, dan animasi
├── data/
│   ├── grid_kaltim.csv               # 203 titik koordinat (0,25°) dan kerawanan lokasi (proporsi hari bertitik panas, Maret 2019-2022)
│   ├── risiko.json                   # Output data risiko 11 hari (H-3 s.d. H+7) untuk visualisasi
│   ├── kondisi_fwi.json              # FFMC, DMC, DC terakhir tiap titik, disambung pada pembaruan berikutnya
│   ├── validasi.json                 # Angka hasil uji, dibaca dari notebook
│   ├── cara_kerja.json               # Batas himpunan dan 9 aturan dari mesin fuzzy
│   └── contoh_hitung.json            # Dua contoh hitungan dari mesin yang sama
├── pustaka/leaflet/                  # Leaflet 1.9.4, disimpan sendiri supaya tidak bergantung CDN
├── huruf/                           # Poppins (SIL OFL 1.1)
├── img/pesut/                        # Pesut Mahakam, diolah dari ilustrasi SERA-KALTIM
├── img/ilustrasi/                    # Gambar kartu anjuran dan Cara Kerja (SVG)
├── python/
│   ├── fwi.py                        # Persamaan Fire Weather Index (Van Wagner, 1987)
│   ├── fuzzy_karhutla.py             # Mesin fuzzy Mamdani 9 aturan
│   ├── ambil_prakiraan.py            # Pipeline pengambilan API Open-Meteo & penulisan risiko.json
│   ├── buat_data_halaman.py          # Susun data halaman penjelasan dari mesin dan notebook
│   └── uji_konsistensi.py            # Uji persamaan FWI, sambungan harian, dan skor fuzzy
├── riset/
│   ├── fuzzy-fwi-karhutla-kaltim.ipynb  # Notebook riset model 9 aturan
│   ├── ringkasan_uji_kebenaran.txt   # Hasil uji label ketat, ambang BMKG, dan area terbakar
│   ├── fuzzy-mamdani-karhutla-kaltim.ipynb  # Arsip: notebook versi 45 aturan
│   ├── uji_referensi.csv             # Arsip: acuan versi 45 aturan
│   └── uji_urutan.csv                # Data acuan uji urutan hari tanpa hujan
├── docs/
│   ├── PRD.md                        # Spesifikasi produk lengkap (Product Requirements Document)
│   ├── AUDIT-REDESIGN.md             # Dokumen audit teknis dan pemetaan redesign antarmuka
│   └── desain/                       # Gambar acuan rancangan antarmuka Google Stitch (screen.png)
└── .github/workflows/
    └── perbarui.yml                  # Workflow otomasi pembaruan data harian GitHub Actions
```

---

## Cara Menjalankan di Komputer Sendiri

Aplikasi ini membutuhkan **Python 3.10+** untuk pipeline data, serta peramban web modern untuk frontend.

### 1. Pasang Dependensi Python

```bash
pip install -r requirements.txt
```

### 2. Jalankan Uji Konsistensi Numerik

Pastikan persamaan FWI, sambungan harian, dan skor fuzzy masih benar:

```bash
python python/uji_konsistensi.py
```
*(Harus menampilkan: `SEMUA UJI LULUS`)*

### 3. Perbarui Data Prakiraan Cuaca

Jalankan pengambil data untuk memperbarui `data/risiko.json` dan `data/kondisi_fwi.json`:

```bash
# Uji coba tanpa menulis file (opsional)
python python/ambil_prakiraan.py --dry-run

# Eksekusi pembaruan data asli
python python/ambil_prakiraan.py
```

### 4. Jalankan Server Web Lokal

Karena peramban membatasi permintaan `fetch()` pada protokol `file://`, jalankan server statis lokal:

```bash
python -m http.server 8000
```

Buka peramban di [http://localhost:8000](http://localhost:8000) untuk membuka antarmuka utama `index.html`.

---

## Pembaruan Otomatis lewat GitHub Actions

Data risiko diperbarui setiap hari secara otomatis tanpa memerlukan server komputasi mandiri:

- **Jadwal Otomatis:** Workflow [.github/workflows/ambil_data.yml](.github/workflows/ambil_data.yml) berjalan setiap hari pukul **05.30 WITA** (21.30 UTC).
- **Proses:** Menjalankan `python/ambil_prakiraan.py`, memvalidasi struktur data 203 titik $\times$ 11 hari, dan melakukan commit otomatis ke branch utama bila data valid.
- **Pemicu Manual:** Alur kerja dapat dijalankan manual sewaktu-waktu melalui menu **Actions** > **Ambil data prakiraan cuaca** > **Run workflow** di repositori GitHub.

---

## Keterbatasan Sistem

1. **Fokus pada Faktor Meteorologis:** Sistem saat ini murni memodelkan bahaya cuaca (kekeringan mikro, kelembapan, suhu, dan angin). Belum memperhitungkan faktor pemicu antropogenik (aktivitas manusia membakar lahan), kedalaman muka air tanah gambut, maupun peta tutupan bahan bakar (*fuel bed*).
2. **Ketidakpastian Prakiraan Jangka Panjang (H+4 ke Atas):** Akurasi prakiraan cuaca numerik secara alami menurun seiring bertambahnya horizon waktu. Informasi H+4 hingga H+7 sebaiknya dipandang sebagai indikasi perkiraan kasar yang dapat berubah.
3. **Cakupan Wilayah Spesifik:** Karena resolusi grid 0,25 derajat (~28 km) terfokus pada daratan utama Kaltim, wilayah administratif **Kota Bontang** dan sebagian pedalaman **Kabupaten Mahakam Ulu** belum memiliki titik grid koordinat mandiri yang jatuh persis di dalam batas wilayahnya.

---

## Sumber Data dan Atribusi

- **Data Cuaca & Prakiraan:** [Open-Meteo Weather API](https://open-meteo.com/) (menggunakan model ECMWF IFS / GFS).
- **Data Reanalisis Atmosfer:** ERA5 dari European Centre for Medium-Range Weather Forecasts (ECMWF).
- **Titik Panas Satelit & Validasi:** NASA Fire Information for Resource Management System ([FIRMS](https://firms.modaps.eosdis.nasa.gov/)).
- **Peta Dasar:** [OpenStreetMap](https://www.openstreetmap.org/) kontributor.
- **Pustaka Peta Web:** [Leaflet.js](https://leafletjs.com/).

---

## Tim Pengembang

- **Rahmat Riyadi:** Arsitektur data, perancangan model fuzzy Mamdani, pipeline otomasi, dan riset validasi.
- **Fahri:** Antarmuka peta interaktif (`js/peta.js` dan integrasi peta di `index.html`).
- **Richo / Husein:** Desain antarmuka informasi, tabel kabupaten, dan halaman penjelasan (`css/gaya.css`, `js/tabel.js`, `tentang.html`).
