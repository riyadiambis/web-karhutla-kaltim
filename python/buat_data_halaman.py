"""Susun data halaman penjelasan dari mesin fuzzy dan notebook riset.

Jalankan: python python/buat_data_halaman.py
Tidak dipakai pembaruan harian. Hasil:
- data/cara_kerja.json    batas himpunan dan 9 aturan, langsung dari fuzzy_karhutla.py
- data/contoh_hitung.json dua contoh hitungan, dihitung dengan mesin yang sama
- data/validasi.json      angka hasil uji, dibaca dari output notebook dan ringkasan uji di riset/
"""
import json
import re
from pathlib import Path

import numpy as np

from fuzzy_karhutla import ATURAN, BATAS, HIMPUNAN, TITIK_KELUARAN, fuzzifikasi, hitung_skor, kelas_dari_skor

ROOT = Path(__file__).resolve().parent.parent
NOTEBOOK = ROOT / "riset" / "fuzzy-fwi-karhutla-kaltim.ipynb"
KELAS = ["Rendah", "Sedang", "Tinggi", "Sangat Tinggi"]


def tulis(nama, isi):
    with open(ROOT / "data" / nama, "w", encoding="utf-8") as f:
        json.dump(isi, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("ditulis:", nama)


def keluaran(nb, penanda):
    """Output teks sel kode yang komentar pertamanya diawali penanda."""
    for sel in nb["cells"]:
        if sel["cell_type"] == "code" and "".join(sel["source"]).lstrip().startswith(penanda):
            return "\n".join("".join(o.get("text", [])) or "".join(o.get("data", {}).get("text/plain", [])) for o in sel["outputs"])
    raise ValueError(f"sel {penanda!r} tidak ditemukan")


def angka(teks, baris):
    """Angka pada baris tabel yang diawali nama tertentu (tabel terpotong digabung)."""
    hasil = []
    for b in teks.splitlines():
        m = re.match(re.escape(baris) + r"\s+(-?[\d.][-\d.\s]*)$", b.strip())
        if m:
            hasil += [float(x) for x in m.group(1).split()]
    if not hasil:
        raise ValueError(f"baris {baris!r} tidak ditemukan")
    return hasil


def cara_kerja():
    f = [round(float(np.expm1(x)), 2) for x in BATAS["log_fwi"]]
    return {
        "dibuat_oleh": "python/buat_data_halaman.py",
        "batas": {"fwi": f, "log_fwi": list(BATAS["log_fwi"]), "lokasi": [round(x * 100, 2) for x in BATAS["lokasi"]]},
        "himpunan": HIMPUNAN,
        "aturan": [list(a) for a in ATURAN],
        "keluaran": TITIK_KELUARAN,
    }


def contoh(judul, fwi, lokasi):
    df, dl = fuzzifikasi(np.log1p(fwi), BATAS["log_fwi"]), fuzzifikasi(lokasi, BATAS["lokasi"])
    aktif = []
    for f, l, keluar in ATURAN:
        k = min(float(df[f]), float(dl[l]))
        if k > 0.0005:
            aktif.append({"fwi": f, "lokasi": l, "derajat": [round(float(df[f]), 3), round(float(dl[l]), 3)], "maka": keluar, "kekuatan": round(k, 3)})
    skor = float(hitung_skor(fwi, lokasi)[0])
    return {
        "judul": judul, "fwi": fwi, "log_fwi": round(float(np.log1p(fwi)), 3), "lokasi": round(lokasi * 100, 1),
        "derajat": {"fwi": {k: round(float(v), 3) for k, v in df.items()}, "lokasi": {k: round(float(v), 3) for k, v in dl.items()}},
        "aturan": aktif, "skor": round(skor, 1), "kelas": kelas_dari_skor([skor])[0],
    }


def contoh_hitung():
    batas = 6.5  # batas kelas FWI BMKG antara Sedang dan Tinggi
    return {
        "dibuat_oleh": "python/buat_data_halaman.py",
        "contoh": [
            contoh("Contoh di naskah riset", 8.0, 0.05),
            contoh("Kutai Timur, 28 Desember 2026", 4.1, 0.07775),
        ],
        "batas_kaku": {"batas": batas, "nilai": [
            {"fwi": x, "tinggi": round(float(fuzzifikasi(np.log1p(x), BATAS["log_fwi"])["tinggi"]), 3), "kaku": int(x > batas)} for x in (6.4, 6.6)]},
    }


def validasi():
    nb = json.loads(NOTEBOOK.read_text(encoding="utf-8"))
    uji = keluaran(nb, "# simpan hasil perbaikan model ke satu file").split("[uji]")[1].split("\n[")[0]
    akhir = keluaran(nb, "# bandingkan fuzzy 9 aturan dengan model yang sudah dilatih pakai lokasi")
    tahun = keluaran(nb, "# cek hasil tiap tahun")
    kelas = keluaran(nb, "# lihat isi tiap kelas risiko")
    kebenaran = (ROOT / "riset" / "ringkasan_uji_kebenaran.txt").read_text(encoding="utf-8")
    blok = kebenaran.split("FWI BMKG  ambang BMKG", 1)[1].split("[luas")[0]
    bmkg = [("Ambang kelas FWI BMKG", [float(x) for x in blok.splitlines()[0].split()])]
    bmkg += [(n, angka(blok, k)) for n, k in (("Fuzzy versi lama", "Fuzzy lama"), ("Fuzzy 9 aturan", "Fuzzy 9 aturan"), ("Gradient boosting", "Boosting (cuaca dan lokasi)"))]

    def deret(nama):
        return angka(tahun, nama)

    metode = [
        ("Gradient boosting", angka(akhir, "Boosting (cuaca dan lokasi)")),
        ("Fuzzy 9 aturan", angka(akhir, "Fuzzy 9 aturan")),
        ("FWI", angka(uji, "FWI")),
    ]
    porsi = []
    for k in KELAS:
        a = angka(kelas, k)  # 45 aturan % hari, 45 aturan % api, 9 aturan % hari, 9 aturan % api
        porsi.append({"kelas": k, "persen_hari": a[2], "persen_ada_api": a[3]})
    total = sum(p["persen_hari"] * p["persen_ada_api"] for p in porsi)
    for p in porsi:
        p["persen_kejadian"] = round(p["persen_hari"] * p["persen_ada_api"] / total * 100, 1)
    alarm = [p for p in porsi if p["kelas"] in ("Tinggi", "Sangat Tinggi")]
    hari = sum(p["persen_hari"] for p in alarm)
    ke = {"Fuzzy 9 aturan": "fuzzy_9", "FWI": "fwi", "Fuzzy versi lama": "fuzzy_lama", "Gradient boosting": "boosting_lengkap"}
    return {
        "sumber": "riset/fuzzy-fwi-karhutla-kaltim.ipynb", "dibuat_oleh": "python/buat_data_halaman.py",
        "masa_uji": "2023-01-01 sampai 2026-09-20",
        "metode": [{"metode": n, "auc": a[0], "pr_auc": a[2]} for n, a in metode],
        "kelas": porsi,
        "alarm": {"persen_hari": round(hari, 1), "persen_kejadian": round(sum(p["persen_kejadian"] for p in alarm), 1),
                  "presisi": round(sum(p["persen_hari"] * p["persen_ada_api"] for p in alarm) / hari, 1)},
        "tahun": {"label": [2023, 2024, 2025, 2026], "seri": {n: deret(k)[:4] for n, k in ke.items()}},
        "jeda": {"label": [1, 2, 3], "seri": {n: deret(k)[4:7] for n, k in ke.items()}},
        "bmkg": {"persen_hari": bmkg[0][1][0], "metode": [{"metode": n, "persen_kejadian": a[1]} for n, a in bmkg]},
    }


if __name__ == "__main__":
    tulis("cara_kerja.json", cara_kerja())
    tulis("contoh_hitung.json", contoh_hitung())
    tulis("validasi.json", validasi())
