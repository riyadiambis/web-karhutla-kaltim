"""Uji mesin FWI dan fuzzy sebelum data harian diperbarui.

Jalankan: python python/uji_konsistensi.py
Keluar dengan kode 1 kalau ada yang tidak cocok.
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

from fuzzy_karhutla import ATURAN, hitung_hari_tanpa_hujan, hitung_skor, kelas_dari_skor
from fwi import gabung_fwi, hitung_dc, hitung_dmc, hitung_ffmc, kondisi_awal, maju_sehari

ROOT = Path(__file__).resolve().parent.parent
URUTAN = ROOT / "riset" / "uji_urutan.csv"


def cek(nama, ok, ket=""):
    print(f"  {nama}: {'LULUS' if ok else 'GAGAL'} {ket}")
    return bool(ok)


def uji_fwi():
    print("Uji 1: persamaan FWI dibanding contoh standar Kanada")
    # contoh hari pertama Van Wagner dan Pickett: suhu 17, lembap 42, angin 25, tanpa hujan, bulan April
    ffmc, air = hitung_ffmc(85, 17, 42, 25, 0)
    dmc = hitung_dmc(6, 17, 42, 0, panjang_hari=12.8)
    dc = hitung_dc(15, 17, 0, faktor_hari=0.9)
    nilai = [float(ffmc), float(dmc), float(dc), float(gabung_fwi(air, dmc, dc, 25))]
    acuan = [87.7, 8.5, 19.0, 10.1]
    return cek("FFMC, DMC, DC, FWI", np.allclose(nilai, acuan, atol=0.1), f"{[round(x, 1) for x in nilai]} acuan {acuan}")


def uji_sambung():
    print("Uji 2: hitungan yang disimpan lalu disambung sama dengan hitungan sekali jalan")
    acak = np.random.default_rng(1)
    cuaca = [(acak.uniform(25, 35, 5), acak.uniform(45, 90, 5), acak.uniform(3, 15, 5), acak.choice([0, 0, 2, 12], 5)) for _ in range(60)]
    utuh = kondisi_awal(5)
    for c in cuaca:
        utuh, fwi_utuh = maju_sehari(utuh, *c)
    potong = kondisi_awal(5)
    for c in cuaca[:40]:
        potong, _ = maju_sehari(potong, *c)
    potong = {k: np.round(v, 4) for k, v in potong.items()}  # ketelitian di berkas JSON
    for c in cuaca[40:]:
        potong, fwi_potong = maju_sehari(potong, *c)
    return cek("selisih FWI", np.allclose(fwi_utuh, fwi_potong, atol=0.01))


def uji_skor():
    print("Uji 3: skor fuzzy 9 aturan")
    lulus = cek("jumlah aturan", len(ATURAN) == 9)
    skor = hitung_skor(8, 0.05)[0]  # contoh perhitungan di naskah riset
    lulus &= cek("contoh naskah (FWI 8, lokasi 0,05)", abs(skor - 60.5) < 0.05, f"skor {skor:.2f}")
    ujung = hitung_skor([0, 50], [0, 0.2])
    lulus &= cek("kombinasi paling aman dan paling bahaya", kelas_dari_skor(ujung) == ["Rendah", "Sangat Tinggi"], str(ujung.round(1)))
    lulus &= cek("batas kelas", kelas_dari_skor([25, 25.1, 50, 50.1, 75, 75.1]) == ["Rendah", "Sedang", "Sedang", "Tinggi", "Tinggi", "Sangat Tinggi"])
    return lulus


def uji_hari_tanpa_hujan():
    print("Uji 4: hitungan hari tanpa hujan dibanding notebook")
    urutan = pd.read_csv(URUTAN)
    beda = (urutan["hari_tanpa_hujan"] != pd.Series(hitung_hari_tanpa_hujan(urutan["hujan"].tolist()))).sum()
    return cek(f"{len(urutan) - beda} dari {len(urutan)} hari sama", beda == 0)


def main():
    if all([uji_fwi(), uji_sambung(), uji_skor(), uji_hari_tanpa_hujan()]):
        print("SEMUA UJI LULUS")
        return 0
    print("ADA UJI YANG GAGAL")
    return 1


if __name__ == "__main__":
    sys.exit(main())
