"""Fire Weather Index (FWI) dengan persamaan standar Kanada (Van Wagner, 1987).

Isinya sama dengan notebook riset (riset/fuzzy-fwi-karhutla-kaltim.ipynb).
Tiap fungsi menerima array numpy, satu nilai per titik grid.
FFMC, DMC, dan DC hari ini bergantung pada nilai kemarin, jadi harus dihitung berurutan.
"""
import numpy as np

NILAI_AWAL = {"ffmc": 85.0, "dmc": 6.0, "dc": 15.0}
PANJANG_HARI_DMC = 9.0  # penyesuaian khatulistiwa
FAKTOR_HARI_DC = 1.39


def hitung_ffmc(ffmc_kemarin, suhu, lembap, angin, hujan):
    """Kekeringan daun dan ranting di permukaan. Kembalikan (ffmc, kadar air)."""
    kadar_air = 147.2 * (101 - ffmc_kemarin) / (59.5 + ffmc_kemarin)

    hujan_efektif = np.maximum(hujan - 0.5, 1e-9)
    tambahan = 42.5 * hujan_efektif * np.exp(-100 / (251 - kadar_air)) * (1 - np.exp(-6.93 / hujan_efektif))
    tambahan_basah = 0.0015 * (kadar_air - 150) ** 2 * np.sqrt(hujan_efektif)
    tambahan = np.where(kadar_air > 150, tambahan + tambahan_basah, tambahan)
    kadar_air = np.where(hujan > 0.5, np.minimum(kadar_air + tambahan, 250), kadar_air)

    efek_suhu = 0.18 * (21.1 - suhu) * (1 - np.exp(-0.115 * lembap))
    batas_kering = 0.942 * lembap ** 0.679 + 11 * np.exp((lembap - 100) / 10) + efek_suhu
    batas_basah = 0.618 * lembap ** 0.753 + 10 * np.exp((lembap - 100) / 10) + efek_suhu

    rasio = lembap / 100
    faktor_suhu = 0.581 * np.exp(0.0365 * suhu)
    laju_kering = (0.424 * (1 - rasio ** 1.7) + 0.0694 * np.sqrt(angin) * (1 - rasio ** 8)) * faktor_suhu
    laju_basah = (0.424 * (1 - (1 - rasio) ** 1.7) + 0.0694 * np.sqrt(angin) * (1 - (1 - rasio) ** 8)) * faktor_suhu

    mengering = batas_kering + (kadar_air - batas_kering) * 10 ** (-laju_kering)
    membasah = batas_basah - (batas_basah - kadar_air) * 10 ** (-laju_basah)
    baru = np.where(kadar_air > batas_kering, mengering, kadar_air)
    baru = np.where(kadar_air < batas_basah, membasah, baru)

    ffmc = 59.5 * (250 - baru) / (147.2 + baru)
    return np.clip(ffmc, 0, 101), baru


def hitung_dmc(dmc_kemarin, suhu, lembap, hujan, panjang_hari=PANJANG_HARI_DMC):
    """Kekeringan lapisan tengah."""
    hujan_efektif = 0.92 * hujan - 1.27
    kadar_air = 20 + np.exp(5.6348 - dmc_kemarin / 43.43)

    log_dmc = np.log(np.maximum(dmc_kemarin, 1))
    kemiringan = np.where(dmc_kemarin <= 33, 100 / (0.5 + 0.3 * dmc_kemarin), 14 - 1.3 * log_dmc)
    kemiringan = np.where(dmc_kemarin > 65, 6.2 * log_dmc - 17.2, kemiringan)

    # pembagi dijaga supaya tidak nol pada hari tanpa hujan (hasilnya memang tidak dipakai)
    setelah = kadar_air + 1000 * hujan_efektif / np.maximum(48.77 + kemiringan * hujan_efektif, 1e-9)
    dmc_hujan = np.maximum(244.72 - 43.43 * np.log(np.maximum(setelah - 20, 1e-9)), 0)
    dmc = np.where(hujan > 1.5, dmc_hujan, dmc_kemarin)

    return dmc + 1.894 * (np.maximum(suhu, -1.1) + 1.1) * (100 - lembap) * panjang_hari * 0.0001


def hitung_dc(dc_kemarin, suhu, hujan, faktor_hari=FAKTOR_HARI_DC):
    """Kekeringan lapisan dalam."""
    hujan_efektif = 0.83 * hujan - 1.27
    simpanan_air = 800 * np.exp(-dc_kemarin / 400) + 3.937 * hujan_efektif
    dc_hujan = np.maximum(400 * np.log(800 / np.maximum(simpanan_air, 1e-9)), 0)
    dc = np.where(hujan > 2.8, dc_hujan, dc_kemarin)
    return dc + np.maximum(0.36 * (np.maximum(suhu, -2.8) + 2.8) + faktor_hari, 0) / 2


def gabung_fwi(kadar_air, dmc, dc, angin):
    """Gabungkan kadar air FFMC, DMC, DC, dan angin jadi satu nilai FWI."""
    efek_kering = 91.9 * np.exp(-0.1386 * kadar_air) * (1 + kadar_air ** 5.31 / 49300000)
    kecepatan_api = 0.208 * np.exp(0.05039 * angin) * efek_kering

    pembagi = np.maximum(dmc + 0.4 * dc, 1e-9)
    bahan_a = 0.8 * dmc * dc / pembagi
    bahan_b = dmc - (1 - 0.8 * dc / pembagi) * (0.92 + (0.0114 * dmc) ** 1.7)
    bahan_bakar = np.maximum(np.where(dmc <= 0.4 * dc, bahan_a, bahan_b), 0)

    faktor_a = 0.626 * bahan_bakar ** 0.809 + 2
    faktor_b = 1000 / (25 + 108.64 * np.exp(-0.023 * bahan_bakar))
    nilai = 0.1 * kecepatan_api * np.where(bahan_bakar <= 80, faktor_a, faktor_b)
    besar = np.exp(2.72 * (0.434 * np.log(np.maximum(nilai, 1.0001))) ** 0.647)
    return np.where(nilai > 1, besar, nilai)


def kondisi_awal(jumlah_titik):
    return {k: np.full(jumlah_titik, v) for k, v in NILAI_AWAL.items()}


def maju_sehari(kondisi, suhu, lembap, angin, hujan):
    """Hitung kondisi hari ini dari kondisi kemarin. Kembalikan (kondisi baru, FWI)."""
    lembap = np.clip(lembap, 1, 100)
    ffmc, kadar_air = hitung_ffmc(kondisi["ffmc"], suhu, lembap, angin, hujan)
    dmc = hitung_dmc(kondisi["dmc"], suhu, lembap, hujan)
    dc = hitung_dc(kondisi["dc"], suhu, hujan)
    return {"ffmc": ffmc, "dmc": dmc, "dc": dc}, gabung_fwi(kadar_air, dmc, dc, angin)
