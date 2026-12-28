/* Grafik halaman Cara Kerja, detail teknis, dan Hasil Uji: SVG buatan sendiri tanpa library, animasi sekali saat masuk layar.
   Angka dibaca dari data/validasi.json, data/cara_kerja.json, dan data/contoh_hitung.json (dibuat python/buat_data_halaman.py). */
(function () {
  "use strict";
  var KELAS = { "Rendah": "#3A9D5D", "Sedang": "#F2C94C", "Tinggi": "#E46A2E", "Sangat Tinggi": "#9B1C1C" };
  var BAHAYA = ["#3A9D5D", "#C79A1B", "#E46A2E"]; // warna himpunan rendah, sedang, tinggi
  var METODE = {
    "Fuzzy 9 aturan": { warna: "#16325C", garis: "", tebal: 3.4 },
    "Gradient boosting": { warna: "#D97706", garis: "7 5", tebal: 2.2 },
    "FWI": { warna: "#2B8C85", garis: "10 4 2 4", tebal: 2.2 },
    "Fuzzy versi lama": { warna: "#73777E", garis: "2 4", tebal: 2.2 },
    "Ambang kelas FWI BMKG": { warna: "#2B8C85", garis: "", tebal: 2.2 }
  };
  var NAMA = { fwi: "Fire Weather Index", lokasi: "Kerawanan lokasi" };
  var SATUAN = { fwi: "nilai FWI", lokasi: "% hari bertitik panas" };
  // rentang sumbu datar grafik fungsi keanggotaan (hanya tampilan)
  var RENTANG = { fwi: [0, 20], lokasi: [0, 12] };
  var GERAK = !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var data = {}, nomorUnik = 0, pengamat = null;

  function $(id) { return document.getElementById(id); }
  function fmt(n, d) {
    var s = Number(n).toFixed(d || 0).split(".");
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return s.join(",");
  }
  function fmtPas(n) { return Number.isInteger(Number(n)) ? fmt(n) : fmt(n, 1); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function skala(d0, d1, r0, r1) { return function (v) { return r0 + (v - d0) / (d1 - d0) * (r1 - r0); }; }
  function bulat(n) { return Math.round(n * 10) / 10; }
  function svg(w, h, isi, label) {
    return '<svg viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="' + esc(label) + '">' + isi + "</svg>";
  }
  function teks(x, y, s, atr) { return '<text x="' + bulat(x) + '" y="' + bulat(y) + '"' + (atr || "") + ">" + s + "</text>"; }
  function garis(x1, y1, x2, y2, kls) {
    return '<line class="' + kls + '" x1="' + bulat(x1) + '" y1="' + bulat(y1) + '" x2="' + bulat(x2) + '" y2="' + bulat(y2) + '"/>';
  }
  function jalur(titik) {
    return titik.map(function (p, i) { return (i ? "L" : "M") + bulat(p[0]) + " " + bulat(p[1]); }).join("");
  }
  // label dua baris kalau ruangnya sempit, misalnya "Sangat Tinggi"
  function labelLipat(x, y, s, ruang, atr) {
    var kata = String(s).split(" ");
    if (ruang >= 96 || kata.length < 2) return teks(x, y, esc(s), atr);
    return '<text x="' + bulat(x) + '" y="' + bulat(y) + '"' + (atr || "") + ">" +
      '<tspan x="' + bulat(x) + '">' + esc(kata[0]) + '</tspan><tspan x="' + bulat(x) + '" dy="14">' + esc(kata.slice(1).join(" ")) + "</tspan></text>";
  }
  // tirai: clipPath yang melebar untuk animasi garis tergambar dari kiri ke kanan
  function tirai(x, y, w, h, tampil) {
    var id = "tirai" + (++nomorUnik);
    return {
      id: id,
      def: '<clipPath id="' + id + '"><rect data-tirai="' + bulat(w) + '" x="' + bulat(x) + '" y="' + bulat(y) + '" width="' + (tampil ? bulat(w) : 0) + '" height="' + bulat(h) + '"/></clipPath>'
    };
  }
  function contohGaris(warna, pola, tebal) {
    return '<svg width="26" height="10" aria-hidden="true"><line x1="1" y1="5" x2="25" y2="5" stroke="' + warna + '" stroke-width="' + (tebal || 2.5) + '"' +
      (pola ? ' stroke-dasharray="' + pola + '"' : "") + "/></svg>";
  }
  function contohKotak(warna) {
    return '<svg width="14" height="14" aria-hidden="true"><rect width="14" height="14" rx="3" fill="' + warna + '"/></svg>';
  }
  function legenda(isi) {
    return '<ul class="legenda-grafik">' + isi.map(function (x) { return "<li>" + x[0] + esc(x[1]) + "</li>"; }).join("") + "</ul>";
  }
  function badge(kelas) {
    var k = String(kelas).toLowerCase(), kode = k === "sangat tinggi" ? "sangat" : k;
    return '<span class="badge b-' + kode + '">' + esc(kelas) + "</span>";
  }

  /* ---------- Grafik halaman Hasil Uji ---------- */

  // persentase pengamatan yang ada titik panasnya di tiap kelas
  function grafikKelas(w) {
    var d = data.validasi.kelas, h = 290, m = { l: 44, r: 8, t: 26, b: 50 };
    var y = skala(0, 70, h - m.b, m.t), lebar = (w - m.l - m.r) / d.length, isi = "";
    [0, 20, 40, 60].forEach(function (v) {
      isi += garis(m.l, y(v), w - m.r, y(v), v ? "kisi" : "sumbu") + teks(m.l - 8, y(v) + 4, fmt(v) + "%", ' text-anchor="end"');
    });
    d.forEach(function (k, i) {
      var bw = Math.min(lebar * 0.62, 96), x = m.l + i * lebar + (lebar - bw) / 2, yv = y(k.persen_ada_api);
      isi += '<rect class="batang" style="transition-delay:' + i * 140 + 'ms" x="' + bulat(x) + '" y="' + bulat(yv) + '" width="' + bulat(bw) +
        '" height="' + bulat(y(0) - yv) + '" rx="4" fill="' + KELAS[k.kelas] + '"/>';
      isi += teks(x + bw / 2, yv - 8, fmt(k.persen_ada_api, 1) + "%", ' class="nilai muncul" text-anchor="middle"');
      isi += labelLipat(x + bw / 2, h - m.b + 20, k.kelas, lebar, ' class="label" text-anchor="middle"');
    });
    return svg(w, h, isi, "Persentase pengamatan dengan titik panas: " + d.map(function (k) { return k.kelas + " " + fmt(k.persen_ada_api, 2) + "%"; }).join(", "));
  }

  // batang datar satu nilai per metode
  function batangDatar(w, o) {
    var m = { l: 4, r: 58, t: 6, b: o.catatan ? 46 : 28 }, baris = 62, h = m.t + o.baris.length * baris + m.b;
    var x = skala(o.min, o.maks, m.l, w - m.r), isi = "";
    o.tick.forEach(function (v) {
      isi += garis(x(v), m.t, x(v), h - m.b + 4, v === o.min ? "sumbu" : "kisi") + teks(x(v), h - m.b + 20, o.fmt(v, true), ' text-anchor="' + (v === o.min ? "start" : "middle") + '"');
    });
    if (o.catatan) isi += teks(m.l, h - 6, esc(o.catatan));
    o.baris.forEach(function (b, i) {
      var y0 = m.t + i * baris, gaya = METODE[b[0]] || { warna: "#5F6E7B" };
      isi += teks(m.l, y0 + 16, esc(b[0]), ' class="label"');
      isi += '<rect class="batang h" style="transition-delay:' + i * 140 + 'ms" x="' + bulat(x(o.min)) + '" y="' + (y0 + 26) + '" width="' + bulat(x(b[1]) - x(o.min)) + '" height="22" rx="4" fill="' + gaya.warna + '"/>';
      isi += teks(x(b[1]) + 6, y0 + 42, o.fmt(b[1]), ' class="nilai muncul"');
    });
    return svg(w, h, isi, o.label + ": " + o.baris.map(function (b) { return b[0] + " " + o.fmt(b[1]); }).join(", "));
  }

  function grafikAuc(w) {
    return batangDatar(w, {
      min: 0.5, maks: 1, tick: [0.5, 0.6, 0.7, 0.8, 0.9, 1], label: "AUC", catatan: "0,5 = setara tebakan acak, 1 = sempurna",
      fmt: function (v, sumbu) { return fmt(v, sumbu ? 1 : 3); },
      baris: data.validasi.metode.map(function (k) { return [k.metode, k.auc]; })
    });
  }

  function grafikBmkg(w) {
    return batangDatar(w, {
      min: 0, maks: 60, tick: [0, 20, 40, 60], label: "Persen kejadian yang tertangkap",
      fmt: function (v, sumbu) { return fmt(v, sumbu ? 0 : 1) + "%"; },
      baris: data.validasi.bmkg.metode.map(function (k) { return [k.metode, k.persen_kejadian]; })
    });
  }

  // porsi seluruh pengamatan dan porsi kejadian titik panas di tiap kelas
  function grafikPorsi(w) {
    var d = data.validasi.kelas, m = { l: 4, r: 58, t: 4, b: 30 }, baris = 70, h = m.t + d.length * baris + m.b;
    var x = skala(0, 60, m.l, w - m.r), isi = "", ABU = "#73777E";
    [0, 20, 40, 60].forEach(function (v) {
      isi += garis(x(v), m.t, x(v), h - m.b + 4, v ? "kisi" : "sumbu") + teks(x(v), h - m.b + 20, fmt(v) + "%", ' text-anchor="' + (v ? "middle" : "start") + '"');
    });
    d.forEach(function (k, i) {
      var y0 = m.t + i * baris;
      isi += teks(m.l, y0 + 15, esc(k.kelas), ' class="label"');
      [[k.persen_hari, ABU, 24], [k.persen_kejadian, KELAS[k.kelas], 44]].forEach(function (b, j) {
        isi += '<rect class="batang h" style="transition-delay:' + (i * 140 + j * 80) + 'ms" x="' + bulat(x(0)) + '" y="' + (y0 + b[2]) + '" width="' + bulat(x(b[0]) - x(0)) + '" height="16" rx="3" fill="' + b[1] + '"/>';
        isi += teks(x(b[0]) + 6, y0 + b[2] + 13, fmt(b[0], 1) + "%", ' class="nilai muncul"' + (j ? "" : ' style="font-weight:400;fill:#5F6E7B"'));
      });
    });
    return legenda([[contohKotak(ABU), "Porsi seluruh pengamatan"], [contohKotak("#E46A2E"), "Porsi kejadian titik panas (warna kelas)"]]) +
      svg(w, h, isi, "Porsi pengamatan dan kejadian per kelas: " + d.map(function (k) { return k.kelas + " " + fmt(k.persen_hari, 1) + "% dan " + fmt(k.persen_kejadian, 1) + "%"; }).join("; "));
  }

  // grafik garis umum (H4, H5)
  function grafikGaris(w, tampil, o) {
    var h = w < 520 ? 260 : 300, m = { l: 46, r: 16, t: o.tanda ? 26 : 12, b: 34 };
    var x0 = o.x[0], x1 = o.x[o.x.length - 1];
    var x = skala(x0, x1, m.l, w - m.r), y = skala(o.yMin, o.yMax, h - m.b, m.t);
    var t = tirai(m.l - 8, 0, w - m.l - m.r + 16, h, tampil), isi = "<defs>" + t.def + "</defs>";
    o.yTick.forEach(function (v) {
      isi += garis(m.l, y(v), w - m.r, y(v), v === o.yMin ? "sumbu" : "kisi") + teks(m.l - 8, y(v) + 4, o.fmtY(v), ' text-anchor="end"');
    });
    var langkah = (w - m.l - m.r) / (o.x.length - 1) < 34 ? 2 : 1;
    o.x.forEach(function (v, i) {
      if (i % langkah === 0 || i === o.x.length - 1) isi += teks(x(v), h - m.b + 20, o.fmtX ? o.fmtX(v) : String(v), ' text-anchor="middle"');
    });
    if (o.tanda) {
      isi += garis(x(o.tanda.x), m.t, x(o.tanda.x), h - m.b, "tanda") + teks(x(o.tanda.x), m.t - 10, esc(o.tanda.teks), ' class="label" text-anchor="middle"');
    }
    isi += '<g clip-path="url(#' + t.id + ')">';
    o.seri.forEach(function (s) {
      var titik = s.nilai.map(function (v, i) { return [x(o.x[i]), y(v)]; });
      isi += '<path d="' + jalur(titik) + '" fill="none" stroke="' + s.warna + '" stroke-width="' + (s.tebal || 2.4) + '" stroke-linejoin="round" stroke-linecap="round"' +
        (s.garis ? ' stroke-dasharray="' + s.garis + '"' : "") + "/>";
      titik.forEach(function (p, i) {
        isi += '<circle cx="' + bulat(p[0]) + '" cy="' + bulat(p[1]) + '" r="3.2" fill="' + s.warna + '"><title>' + esc(s.nama) + ", " + o.x[i] + ": " + o.fmtNilai(s.nilai[i]) + "</title></circle>";
      });
    });
    isi += "</g>";
    return legenda(o.seri.map(function (s) { return [contohGaris(s.warna, s.garis, s.tebal), s.nama]; })) + svg(w, h, isi, o.label);
  }

  function garisMetode(w, tampil, d, fmtX, label) {
    return grafikGaris(w, tampil, {
      x: d.label, yMin: 0.65, yMax: 0.95, yTick: [0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95], fmtX: fmtX,
      fmtY: function (v) { return fmt(v, 2); }, fmtNilai: function (v) { return fmt(v, 3); },
      seri: Object.keys(d.seri).map(function (n) { return { nama: n, warna: METODE[n].warna, garis: METODE[n].garis, tebal: METODE[n].tebal, nilai: d.seri[n] }; }),
      label: label
    });
  }
  function grafikTahun(w, t) { return garisMetode(w, t, data.validasi.tahun, null, "AUC per tahun 2023 sampai 2026"); }
  function grafikJeda(w, t) { return garisMetode(w, t, data.validasi.jeda, function (v) { return "H+" + v; }, "AUC untuk titik panas satu sampai tiga hari berikutnya"); }

  /* ---------- Grafik halaman Cara Kerja ---------- */

  function derajat(v, n, himpunan) {
    var b = v === "fwi" ? data.cara.batas.log_fwi : data.cara.batas.lokasi, x = v === "fwi" ? Math.log(1 + n) : n;
    var r = Math.min(1, Math.max(0, (b[1] - x) / (b[1] - b[0]))), t = Math.min(1, Math.max(0, (x - b[1]) / (b[2] - b[1])));
    return himpunan === "rendah" ? r : himpunan === "tinggi" ? t : 1 - r - t;
  }

  // fungsi keanggotaan satu masukan, sumbu datar dalam satuan aslinya
  function grafikMF(w, tampil, v) {
    var b = data.cara.batas[v], r = RENTANG[v], h = 224, m = { l: 30, r: 14, t: 14, b: 40 };
    var x = skala(r[0], r[1], m.l, w - m.r), y = skala(0, 1, h - m.b, m.t);
    var t = tirai(m.l - 4, 0, w - m.l - m.r + 8, h, tampil), isi = "<defs>" + t.def + "</defs>";
    isi += garis(m.l, y(0), w - m.r, y(0), "sumbu") + garis(m.l, y(1), w - m.r, y(1), "kisi");
    isi += teks(m.l - 8, y(0) + 4, "0", ' text-anchor="end"') + teks(m.l - 8, y(1) + 4, "1", ' text-anchor="end"');
    b.forEach(function (n) { isi += garis(x(n), y(0), x(n), y(1), "kisi"); });
    (v === "fwi" ? [0, 5, 10, 15, 20] : [0, 4, 8, 12]).forEach(function (n) { isi += teks(x(n), h - m.b + 18, fmt(n), ' text-anchor="middle"'); });
    isi += teks(w - m.r, h - 4, SATUAN[v], ' text-anchor="end"');
    isi += '<g clip-path="url(#' + t.id + ')">';
    var titik = b.slice();
    for (var i = 0; i <= 160; i++) titik.push(r[0] + (r[1] - r[0]) * i / 160);
    titik.sort(function (p, q) { return p - q; });
    data.cara.himpunan.forEach(function (n, i) {
      var p = titik.map(function (q) { return [x(q), y(derajat(v, q, n))]; });
      isi += '<path d="' + jalur(p) + "L" + bulat(x(r[1])) + " " + bulat(y(0)) + "L" + bulat(x(r[0])) + " " + bulat(y(0)) + 'Z" fill="' + BAHAYA[i] + '" fill-opacity=".12"/>';
      isi += '<path d="' + jalur(p) + '" fill="none" stroke="' + BAHAYA[i] + '" stroke-width="2.6" stroke-linejoin="round"/>';
    });
    isi += "</g>";
    return legenda(data.cara.himpunan.map(function (n, i) { return [contohKotak(BAHAYA[i]), n]; })) +
      svg(w, h, isi, NAMA[v] + ": himpunan rendah, sedang, tinggi dengan batas " + b.map(function (n) { return fmt(n, 2); }).join(", "));
  }

  // empat himpunan keluaran dan kelas akhirnya
  function grafikOutput(w, tampil) {
    var set = data.cara.keluaran, nama = Object.keys(set), empat = nama.length === 4;
    var warna = empat ? [KELAS.Rendah, KELAS.Sedang, KELAS.Tinggi, KELAS["Sangat Tinggi"]] : BAHAYA;
    var ruang = empat ? (w - 44) / 4 : 200, lipat = ruang < 96;
    var h = (empat ? 250 : 200) + (lipat ? 14 : 0), m = { l: 30, r: 14, t: lipat ? 44 : 30, b: empat ? 90 : 40 };
    var x = skala(0, 100, m.l, w - m.r), y = skala(0, 1, h - m.b, m.t);
    var t = tirai(m.l - 4, 0, w - m.l - m.r + 8, h, tampil), isi = "<defs>" + t.def + "</defs>";
    isi += garis(m.l, y(0), w - m.r, y(0), "sumbu") + garis(m.l, y(1), w - m.r, y(1), "kisi");
    isi += teks(m.l - 8, y(0) + 4, "0", ' text-anchor="end"') + teks(m.l - 8, y(1) + 4, "1", ' text-anchor="end"');
    (empat ? [0, 25, 50, 75, 100] : [0, 20, 50, 80, 100]).forEach(function (n) { isi += teks(x(n), y(0) + 18, String(n), ' text-anchor="middle"'); });
    isi += '<g clip-path="url(#' + t.id + ')">';
    nama.forEach(function (n, i) {
      var p = set[n], titik = p.length === 4 ? [[p[0], 0], [p[1], 1], [p[2], 1], [p[3], 0]] : [[p[0], 0], [p[1], 1], [p[2], 0]];
      var q = titik.map(function (z) { return [x(z[0]), y(z[1])]; });
      isi += '<path d="' + jalur(q) + 'Z" fill="' + warna[i] + '" fill-opacity=".14"/><path d="' + jalur(q) + '" fill="none" stroke="' + warna[i] + '" stroke-width="2.5" stroke-linejoin="round"/>';
    });
    isi += "</g>";
    nama.forEach(function (n, i) {
      var p = set[n], pusat = p.length === 4 ? (p[1] + p[2]) / 2 : p[1];
      // label di tepi digeser ke dalam supaya tidak terpotong
      var xl = Math.min(Math.max(x(pusat), m.l + 28), w - m.r - 44);
      isi += labelLipat(xl, m.t - (lipat && n.indexOf(" ") > 0 ? 26 : 12), n, ruang, ' class="nilai" text-anchor="middle" style="fill:' + warna[i] + '"');
    });
    if (empat) {
      var yk = h - 40;
      isi += teks(m.l, yk - 8, "Kelas akhir dari skor:");
      ["Rendah", "Sedang", "Tinggi", "Sangat Tinggi"].forEach(function (k, i) {
        var xa = x(i * 25), xb = x((i + 1) * 25);
        isi += '<rect x="' + bulat(xa + 1) + '" y="' + yk + '" width="' + bulat(xb - xa - 2) + '" height="34" rx="5" fill="' + KELAS[k] + '"/>';
        isi += labelLipat((xa + xb) / 2, yk + (xb - xa < 96 && k === "Sangat Tinggi" ? 14 : 21), k, xb - xa, ' class="label" text-anchor="middle" style="fill:' + (k === "Sedang" ? "#231b00" : "#fff") + ';font-size:12px"');
      });
    }
    return svg(w, h, isi, "Himpunan output " + nama.join(", "));
  }

  // derajat bahaya "tinggi" menurut FWI: batas kaku vs bertahap
  function grafikKaku(w, tampil) {
    var b = data.cara.batas.fwi, batas = data.contoh.batas_kaku.batas, r = [0, 20], h = 200, m = { l: 30, r: 14, t: 30, b: 40 };
    var x = skala(r[0], r[1], m.l, w - m.r), y = skala(0, 1, h - m.b, m.t);
    var t = tirai(m.l - 4, 0, w - m.l - m.r + 8, h, tampil), isi = "<defs>" + t.def + "</defs>", lengkung = [];
    isi += garis(m.l, y(0), w - m.r, y(0), "sumbu") + garis(m.l, y(1), w - m.r, y(1), "kisi");
    isi += teks(m.l - 8, y(0) + 4, "0", ' text-anchor="end"') + teks(m.l - 8, y(1) + 4, "1", ' text-anchor="end"');
    [0, 5, 10, 15, 20].forEach(function (n) { isi += teks(x(n), h - m.b + 18, fmt(n), ' class="label" text-anchor="middle"'); });
    isi += teks(w - m.r, h - 4, "nilai FWI", ' text-anchor="end"');
    isi += garis(x(batas), m.t - 4, x(batas), y(0), "tanda") + teks(x(batas) + 6, m.t - 10, "Batas " + fmtPas(batas), ' class="label" style="fill:#BA1A1A"');
    for (var i = 0; i <= 120; i++) { var n = 20 * i / 120; lengkung.push([x(n), y(derajat("fwi", n, "tinggi"))]); }
    isi += '<g clip-path="url(#' + t.id + ')">';
    isi += '<path d="' + jalur([[x(0), y(0)], [x(batas), y(0)], [x(batas), y(1)], [x(20), y(1)]]) + '" fill="none" stroke="#73777E" stroke-width="2.5" stroke-dasharray="5 5"/>';
    isi += '<path d="' + jalur(lengkung) + '" fill="none" stroke="#2E6192" stroke-width="3" stroke-linejoin="round"/></g>';
    return legenda([[contohGaris("#73777E", "5 5"), "Batas kaku"], [contohGaris("#2E6192", "", 3), "Bertahap (kami)"]]) +
      svg(w, h, isi, "Derajat tinggi menurut FWI: batas kaku di " + fmtPas(batas) + ", bertahap dari " + fmt(b[1], 1) + " sampai " + fmt(b[2], 1));
  }

  var GRAFIK = {
    kelas: grafikKelas, auc: grafikAuc, porsi: grafikPorsi, bmkg: grafikBmkg, tahun: grafikTahun, jeda: grafikJeda,
    kaku: grafikKaku, keluaran: grafikOutput,
    "mf-fwi": function (w, t) { return grafikMF(w, t, "fwi"); },
    "mf-lokasi": function (w, t) { return grafikMF(w, t, "lokasi"); }
  };

  /* ---------- Isi halaman Cara Kerja (tabel dan contoh) ---------- */

  function tabel(kolom, baris, kelasKolom) {
    return '<div class="tabel-gulir"><table class="tabel"><thead><tr>' + kolom.map(function (k, i) {
      return '<th class="' + ((kelasKolom || [])[i] || "") + '">' + esc(k) + "</th>";
    }).join("") + "</tr></thead><tbody>" + baris.map(function (b) {
      return "<tr>" + b.map(function (s, i) { return '<td class="' + ((kelasKolom || [])[i] || "") + '">' + s + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
  }

  function isiBatas() {
    var b = data.cara.batas;
    return tabel(["Masukan", "Bawah", "Tengah", "Atas"], [
      ['FWI<br><span class="redam">P50, P90, P99</span>', fmt(b.fwi[0], 2), fmt(b.fwi[1], 2), fmt(b.fwi[2], 2)],
      ['Lokasi, % hari<br><span class="redam">P10, P50, P99</span>', fmt(b.lokasi[0], 2), fmt(b.lokasi[1], 2), fmt(b.lokasi[2], 2)]
    ], ["", "angka", "angka", "angka"]);
  }

  var URUT = ["tinggi", "sedang", "rendah"], KODE = { "rendah": "rendah", "sedang": "sedang", "tinggi": "tinggi", "sangat tinggi": "sangat" };

  // 9 aturan sebagai kotak 3 x 3. aktif: aturan yang menyala pada satu contoh, dengan kekuatannya
  function matriks(aktif) {
    var hasil = {}, kuat = {};
    data.cara.aturan.forEach(function (a) { hasil[a[0] + "|" + a[1]] = a[2]; });
    (aktif || []).forEach(function (a) { kuat[a.fwi + "|" + a.lokasi] = a.kekuatan; });
    return '<div class="matriks-bungkus"><table class="matriks' + (aktif ? " ada-aktif" : "") + '"><caption class="sr">Hasil aturan menurut bahaya cuaca dan kerawanan lokasi</caption><tbody>' +
      URUT.map(function (f) {
        return '<tr><th scope="row"><small>Cuaca</small>' + f + "</th>" + data.cara.himpunan.map(function (l) {
          var k = f + "|" + l, n = kuat[k];
          return '<td class="m-' + KODE[hasil[k]] + (n ? " nyala" : "") + '">' + esc(hasil[k]) + (n ? "<b>" + fmt(n, 2) + "</b>" : "") + "</td>";
        }).join("") + "</tr>";
      }).join("") + "<tr><td></td>" + data.cara.himpunan.map(function (l) { return '<th scope="col"><small>Lokasi</small>' + l + "</th>"; }).join("") + "</tr></tbody></table></div>";
  }
  function isiMatriks() { return matriks(); }

  function isiContoh(i) {
    var c = data.contoh.contoh[i], per = {}, urut = [];
    c.aturan.forEach(function (a) { if (!per[a.maka]) { per[a.maka] = []; urut.push(a.maka); } per[a.maka].push(a.kekuatan); });
    function masukan(nama, nilai, d) {
      return '<div class="masuk"><b>' + nama + "</b><strong>" + nilai + "</strong>" + data.cara.himpunan.map(function (h, k) {
        return '<div class="der"><span>' + h + '</span><i><u style="width:' + Math.round(d[h] * 100) + "%;background:" + BAHAYA[k] + '"></u></i><em>' + fmt(d[h], 2) + "</em></div>";
      }).join("") + "</div>";
    }
    return "<h3>" + esc(c.judul) + "</h3>" +
      '<div class="langkah3"><section><h4>1. Ubah ke derajat</h4>' +
      masukan("Bahaya cuaca (FWI)", fmt(c.fwi, 1), c.derajat.fwi) + masukan("Kerawanan lokasi", fmt(c.lokasi, 1) + "% hari", c.derajat.lokasi) +
      "</section><section><h4>2. Aturan yang menyala</h4>" + matriks(c.aturan) + "</section>" +
      '<section><h4>3. Jadi satu skor</h4><div class="skor-besar"><strong>' + fmt(c.skor, 1) + "</strong>" + badge(c.kelas) +
      '<div class="pita" aria-hidden="true"><i></i><i></i><i></i><i></i><u style="left:' + c.skor + '%"></u></div><div class="pita-ket" aria-hidden="true"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div></div></section></div>' +
      '<details class="lanjut"><summary>Lihat hitungannya</summary><div><p class="rumus">ln(1 + FWI) = ' + fmt(c.log_fwi, 3) + "</p><ul>" + c.aturan.map(function (a) {
        return '<li class="rumus">cuaca ' + esc(a.fwi) + ", lokasi " + esc(a.lokasi) + ": MIN(" + fmt(a.derajat[0], 2) + "; " + fmt(a.derajat[1], 2) + ") = " + fmt(a.kekuatan, 2) + ", " + esc(a.maka) + "</li>";
      }).join("") + '</ul><p class="rumus">MAX: ' + urut.map(function (k) { return esc(k) + " = " + fmt(Math.max.apply(null, per[k]), 2); }).join(", ") + "</p></div></details>";
  }

  var ISI = {
    batas: isiBatas, matriks: isiMatriks,
    "contoh-1": function () { return isiContoh(0); },
    "contoh-2": function () { return isiContoh(1); }
  };

  /* ---------- Animasi ---------- */

  function animasi(el) {
    // belum digambar (misalnya di dalam details yang baru dibuka): tunda sampai gambarSemua selesai
    if (!el.querySelector("svg")) { el._tunda = true; return; }
    el.classList.add("tampil");
    var rect = el.querySelectorAll("rect[data-tirai]");
    if (!rect.length) return;
    var mulai = null;
    function langkah(t) {
      if (mulai === null) mulai = t;
      var p = Math.min((t - mulai) / 1400, 1), e = 1 - Math.pow(1 - p, 3);
      rect.forEach(function (r) { r.setAttribute("width", r.getAttribute("data-tirai") * e); });
      if (p < 1) requestAnimationFrame(langkah);
    }
    requestAnimationFrame(langkah);
  }

  function gambarSemua() {
    document.querySelectorAll("[data-grafik]").forEach(function (el) {
      var fn = GRAFIK[el.getAttribute("data-grafik")], w = Math.max(240, Math.floor(el.clientWidth));
      // grafik di dalam details yang tertutup belum punya lebar, digambar saat dibuka
      if (!fn || !el.clientWidth || el._lebar === w) return;
      el._lebar = w;
      try {
        el.innerHTML = fn(w, el.classList.contains("tampil"));
        if (el._tunda) {
          el._tunda = false;
          requestAnimationFrame(function () { requestAnimationFrame(function () { animasi(el); }); });
        }
      } catch (err) {
        console.error(err);
        el.innerHTML = '<p class="kecil">Grafik belum bisa ditampilkan.</p>';
      }
    });
  }

  function isiSemua() {
    document.querySelectorAll("[data-isi]").forEach(function (el) {
      var fn = ISI[el.getAttribute("data-isi")];
      if (!fn) return;
      try { el.innerHTML = fn(); } catch (err) { console.error(err); el.innerHTML = '<p class="kecil">Bagian ini belum bisa ditampilkan.</p>'; }
    });
  }

  function mulaiAnimasi() {
    var semua = document.querySelectorAll("[data-grafik]");
    if (!GERAK || !("IntersectionObserver" in window)) {
      // tanpa animasi: tirai langsung dibuka penuh supaya garis grafik tetap terlihat
      semua.forEach(function (el) {
        el.classList.add("tampil");
        el.querySelectorAll("rect[data-tirai]").forEach(function (r) { r.setAttribute("width", r.getAttribute("data-tirai")); });
      });
      return;
    }
    pengamat = new IntersectionObserver(function (entri) {
      entri.forEach(function (e) {
        if (e.isIntersecting) { pengamat.unobserve(e.target); animasi(e.target); }
      });
    }, { threshold: 0.25 });
    semua.forEach(function (el) { pengamat.observe(el); });
  }

  function galat(pesan) {
    document.querySelectorAll("[data-grafik],[data-isi]").forEach(function (el) {
      el.innerHTML = '<p class="kecil">' + esc(pesan) + "</p>";
    });
  }

  function ambilJson(nama) {
    return fetch("data/" + nama + ".json").then(function (r) { if (!r.ok) throw new Error(nama + " " + r.status); return r.json(); });
  }

  // body data-data="validasi cara_kerja contoh_hitung" menentukan berkas yang dibutuhkan halaman
  var perlu = (document.body.getAttribute("data-data") || "").split(/\s+/).filter(Boolean);
  var KUNCI = { validasi: "validasi", cara_kerja: "cara", contoh_hitung: "contoh" };
  if (location.protocol === "file:") {
    galat("Grafik butuh server lokal. Jalankan 'python -m http.server 8000', lalu buka http://localhost:8000");
  } else {
    Promise.all(perlu.map(ambilJson)).then(function (hasil) {
      hasil.forEach(function (d, i) { data[KUNCI[perlu[i]]] = d; });
      isiSemua();
      gambarSemua();
      mulaiAnimasi();
      document.querySelectorAll("details").forEach(function (d) { d.addEventListener("toggle", gambarSemua); });
      var jeda;
      window.addEventListener("resize", function () { clearTimeout(jeda); jeda = setTimeout(gambarSemua, 150); });
    }).catch(function (e) {
      console.error(e);
      galat("Data belum bisa dimuat, coba lagi nanti.");
    });
  }
})();
