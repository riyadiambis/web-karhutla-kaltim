/* Bagian info: kartu utama, wajah kelas, anjuran, peringkat wilayah, legenda, penanda pembaruan. Pemilik: Pengembang B */
(function () {
  var URUT = ["Rendah", "Sedang", "Tinggi", "Sangat Tinggi"];
  var KODE = { "Rendah": "rendah", "Sedang": "sedang", "Tinggi": "tinggi", "Sangat Tinggi": "sangat" };
  var SARAN = {
    "Rendah": "Kondisi relatif aman. Tetap jangan membakar lahan atau sampah.",
    "Sedang": "Hindari pembakaran lahan. Pastikan sisa api padam sepenuhnya.",
    "Tinggi": "Dilarang membakar lahan. Siapkan pasokan air dan sarana pemadam.",
    "Sangat Tinggi": "Dilarang total membakar. Laporkan kemunculan asap/api ke petugas."
  };
  // Dua kartu anjuran per kelas: [gambar, tulisan]. Isinya sama dengan SARAN.
  var AKSI = {
    "Rendah": [["aman", "Kondisi relatif aman"], ["jangan-bakar", "Tetap jangan membakar lahan atau sampah"]],
    "Sedang": [["jangan-bakar", "Hindari pembakaran lahan"], ["padamkan", "Pastikan sisa api padam sepenuhnya"]],
    "Tinggi": [["jangan-bakar", "Dilarang membakar lahan"], ["siapkan-air", "Siapkan pasokan air dan sarana pemadam"]],
    "Sangat Tinggi": [["jangan-bakar", "Dilarang total membakar"], ["laporkan", "Laporkan kemunculan asap atau api ke petugas"]]
  };
  var WAJAH = {
    rendah: '<path class="m-garis" d="M14 20q2.5-3 5 0M29 20q2.5-3 5 0M16 28q8 8 16 0"/>',
    sedang: '<circle class="m-titik" cx="17" cy="20" r="2.4"/><circle class="m-titik" cx="31" cy="20" r="2.4"/><path class="m-garis" d="M17 30h14"/>',
    tinggi: '<circle class="m-titik" cx="17" cy="21" r="2.4"/><circle class="m-titik" cx="31" cy="21" r="2.4"/><path class="m-garis" d="M17 33q7-7 14 0"/>',
    sangat: '<path class="m-garis" d="M13 15l6 3M35 15l-6 3"/><circle class="m-titik" cx="17" cy="22" r="2.4"/><circle class="m-titik" cx="31" cy="22" r="2.4"/><ellipse class="m-titik" cx="24" cy="33" rx="5" ry="4.5"/>'
  };
  var rekap = [];

  function muka(kelas) {
    var k = KODE[kelas];
    return '<svg class="muka ' + k + '" viewBox="0 0 48 48" aria-hidden="true"><path class="m-badan" d="M24 2C39 2 46 9 46 24S39 46 24 46 2 39 2 24 9 2 24 2Z"/>' + WAJAH[k] + "</svg>";
  }

  function $(id) { return document.getElementById(id); }


  function fmt(n, d) {
    d = d === undefined ? 1 : d;
    return Number(n).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function namaWilayah(kab) {
    if (!kab) return "";
    var kota = ["Balikpapan", "Samarinda", "Bontang"];
    return (kota.indexOf(kab) !== -1 ? "Kota " : "Kabupaten ") + kab;
  }

  function tanggalPanjang(iso, denganJam) {
    var o = { day: "numeric", month: "short", year: "numeric" };
    if (denganJam) { o.hour = "2-digit"; o.minute = "2-digit"; o.timeZone = "Asia/Makassar"; }
    var s = new Date(iso).toLocaleString("id-ID", o);
    return denganJam ? s + " WITA" : s;
  }

  function kelasDariSkor(s) {
    if (s > 75) return "Sangat Tinggi";
    if (s > 50) return "Tinggi";
    if (s > 25) return "Sedang";
    return "Rendah";
  }

  function hitung(data, idx) {
    var jumlah = {}, kab = {}, tertinggi = 0;
    URUT.forEach(function (k) { jumlah[k] = 0; });
    data.titik.forEach(function (t) {
      var p = t.prakiraan[idx], n = URUT.indexOf(p.kelas);
      jumlah[p.kelas]++;
      if (n > tertinggi) tertinggi = n;
      var k = kab[t.kabupaten] || (kab[t.kabupaten] = { n: 0, total: 0, top: 0 });
      k.n++; k.total += p.skor;
      if (n > k.top) k.top = n;
    });
    rekap = Object.keys(kab).sort().map(function (nama) {
      var k = kab[nama];
      var rerata = k.total / k.n;
      return {
        nama: nama,
        n: k.n,
        rerata: rerata,
        kelas: kelasDariSkor(rerata),
        kelasTerparah: URUT[k.top]
      };
    });
    return { jumlah: jumlah, tertinggi: URUT[tertinggi] };
  }

  function isiTabel() {
    var wadah = $("isi-tabel");
    if (!wadah) return;
    var baris = rekap.slice().sort(function (a, b) { return b.rerata - a.rerata; });
    wadah.innerHTML = baris.map(function (k, i) {
      return '<li><button type="button" data-kab="' + k.nama + '" aria-label="' + namaWilayah(k.nama) + ", rata-rata " + fmt(k.rerata) + ", " + k.kelas + '">' +
        "<span>" + (i + 1) + "</span>" + muka(k.kelas) + "<span>" + k.nama + "</span><b>" + fmt(k.rerata, 0) + "</b></button></li>";
    }).join("");
  }

  function isiLegenda(jumlah) {
    var wadah = $("legenda");
    if (!wadah) return;
    wadah.innerHTML = URUT.map(function (k) {
      return '<li><i class="k-' + KODE[k] + '"></i>' + k + " <b>" + jumlah[k] + "</b></li>";
    }).join("");
  }

  // Titik dengan skor tertinggi, di satu wilayah atau di seluruh Kaltim.
  function titikTertinggi(data, idx, wilayah) {
    var top = null;
    data.titik.forEach(function (t) {
      if (wilayah && t.kabupaten !== wilayah) return;
      if (!top || t.prakiraan[idx].skor > top.prakiraan[idx].skor) top = t;
    });
    return top;
  }

  function render(data, idx, wilayah) {
    var h = hitung(data, idx);
    var top = titikTertinggi(data, idx, wilayah), p = top.prakiraan[idx], kode = KODE[p.kelas];
    var titik = data.titik.filter(function (t) { return !wilayah || t.kabupaten === wilayah; });
    var rawan = titik.filter(function (t) { var k = t.prakiraan[idx].kelas; return k === "Tinggi" || k === "Sangat Tinggi"; }).length;

    var hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Makassar" });
    var posToday = data.tanggal.indexOf(hariIni);
    if (posToday === -1) posToday = data.tanggal.length >= 11 ? 3 : 0;
    var awalan = { "0": "Hari ini, ", "1": "Besok, ", "-1": "Kemarin, " }[idx - posToday];
    $("hero-tgl").textContent = (awalan || "") + new Date(data.tanggal[idx] + "T00:00:00").toLocaleDateString("id-ID", { weekday: awalan ? undefined : "long", day: "numeric", month: "long" }).replace(",", "");

    $("hero").setAttribute("data-kelas", kode);
    $("rek-kelas").textContent = p.kelas;
    $("hero-kab").textContent = wilayah ? "di " + namaWilayah(wilayah) : "Tertinggi di " + top.kabupaten;
    $("hero-batang").style.width = Math.min(100, p.skor) + "%";
    $("hero-skor").innerHTML = "<b>Skor " + fmt(p.skor) + "</b> dari 100<br>" + rawan + " dari " + titik.length + " kotak rawan";
    $("aksi").innerHTML = AKSI[p.kelas].map(function (a) {
      return "<div><span>" + a[1] + '</span><img src="img/ilustrasi/' + a[0] + '.svg" width="120" height="116" alt=""></div>';
    }).join("");
    // Pesut cemas saat risiko Tinggi ke atas
    var gambar = "img/pesut/pesut-" + (kode === "tinggi" || kode === "sangat" ? "waspada" : "tenang") + ".webp";
    if ($("hero-maskot").getAttribute("src") !== gambar) $("hero-maskot").setAttribute("src", gambar);

    isiTabel();
    isiLegenda(h.jumlah);
  }

  function setPembaruan(iso) {
    var el = $("diperbarui");
    if (!el) return;
    var tgl = tanggalPanjang(iso, true);
    var telat = false;
    try {
      var ms = Date.now() - new Date(iso).getTime();
      if (ms > 36 * 3600 * 1000) telat = true;
    } catch (e) {}
    el.innerHTML = '<span class="teks-update">Diperbarui: ' + tgl + '</span>' +
      (telat ? ' <span class="tag-telat">Data belum diperbarui hari ini</span>' : '');
  }

  window.Tabel = {
    render: render,
    setPembaruan: setPembaruan,
    tanggalPanjang: tanggalPanjang,
    namaWilayah: namaWilayah,
    fmt: fmt,
    muka: muka,
    titikTertinggi: titikTertinggi,
    SARAN: SARAN
  };
})();