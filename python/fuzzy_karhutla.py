"""Mesin fuzzy Mamdani 9 aturan untuk risiko karhutla Kaltim.

Isinya sama dengan notebook riset (riset/fuzzy-fwi-karhutla-kaltim.ipynb):
2 masukan (ln(1 + FWI) dan kerawanan lokasi), 3 himpunan, 9 aturan,
inferensi MIN, MAX, dan centroid. Batas himpunan ditulis tetap, bukan dihitung ulang.
Versi lama (45 aturan) ada di riwayat git sebelum pergantian ini.
"""
from itertools import product

import numpy as np

AMBANG_HUJAN = 3  # mm, hujan di bawah ini dihitung hari tanpa hujan (hanya untuk ditampilkan)

# batas bawah, tengah, atas dari persentil masa rancang (Maret 2019 sampai Desember 2022)
BATAS = {
    "log_fwi": (0.2255, 1.1444, 2.7613),  # P50, P90, P99 dari ln(1 + FWI)
    "lokasi": (0.0, 0.0146, 0.0994),      # P10, P50, P99 proporsi hari bertitik panas
}
HIMPUNAN = ["rendah", "sedang", "tinggi"]
SKOR = {"rendah": 0, "sedang": 1, "tinggi": 2}
KELUARAN = {0: "rendah", 1: "rendah", 2: "sedang", 3: "tinggi", 4: "sangat tinggi"}
NAMA_KELAS = ["Rendah", "Sedang", "Tinggi", "Sangat Tinggi"]
BATAS_KELAS = [25, 50, 75]

# aturan: (himpunan FWI, himpunan lokasi, keluaran)
ATURAN = [(f, l, KELUARAN[SKOR[f] + SKOR[l]]) for f, l in product(HIMPUNAN, HIMPUNAN)]
assert len(ATURAN) == 9

U_OUT = np.arange(0, 100.1, 0.5)
TITIK_KELUARAN = {
    "rendah": [0, 0, 12.5, 37.5],
    "sedang": [12.5, 37.5, 62.5],
    "tinggi": [37.5, 62.5, 87.5],
    "sangat tinggi": [62.5, 87.5, 100, 100],
}
MF_KELUARAN = {
    "rendah": np.interp(U_OUT, [12.5, 37.5], [1, 0]),
    "sedang": np.interp(U_OUT, [12.5, 37.5, 62.5], [0, 1, 0]),
    "tinggi": np.interp(U_OUT, [37.5, 62.5, 87.5], [0, 1, 0]),
    "sangat tinggi": np.interp(U_OUT, [62.5, 87.5], [0, 1]),
}


def fuzzifikasi(nilai, batas):
    """Ubah angka jadi derajat rendah, sedang, tinggi. Jumlah ketiganya selalu 1."""
    bawah, tengah, atas = batas
    rendah = np.interp(nilai, [bawah, tengah], [1, 0])
    tinggi = np.interp(nilai, [tengah, atas], [0, 1])
    return {"rendah": rendah, "sedang": 1 - rendah - tinggi, "tinggi": tinggi}


def hitung_skor(fwi, lokasi):
    """Skor risiko 0 sampai 100 dari FWI dan kerawanan lokasi (proporsi 0 sampai 1)."""
    fwi, lokasi = np.atleast_1d(np.asarray(fwi, float)), np.atleast_1d(np.asarray(lokasi, float))
    d_fwi = fuzzifikasi(np.log1p(fwi), BATAS["log_fwi"])
    d_lokasi = fuzzifikasi(lokasi, BATAS["lokasi"])
    gabungan = np.zeros((len(fwi), len(U_OUT)))
    for f, l, keluar in ATURAN:
        kekuatan = np.minimum(d_fwi[f], d_lokasi[l])[:, None]
        gabungan = np.maximum(gabungan, np.minimum(kekuatan, MF_KELUARAN[keluar]))
    return (gabungan * U_OUT).sum(axis=1) / gabungan.sum(axis=1)


def kelas_dari_skor(skor):
    """Rendah sampai 25, Sedang sampai 50, Tinggi sampai 75, sisanya Sangat Tinggi."""
    return [NAMA_KELAS[i] for i in np.digitize(skor, BATAS_KELAS, right=True)]


def hitung_hari_tanpa_hujan(deret_hujan, awal=0):
    """Hitung hari berturut-turut dengan hujan di bawah 3 mm (informasi tambahan di JSON)."""
    hasil = []
    hitung = awal
    for h in deret_hujan:
        hitung = hitung + 1 if h < AMBANG_HUJAN else 0
        hasil.append(hitung)
    return hasil
