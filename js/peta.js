/* Bagian peta: ambil data, peta Leaflet, tombol tanggal, panel detail, dan mode peta saja. Pemilik: Pengembang A */
(function () {
  // Warna diambil dari css/gaya.css supaya peta, legenda, dan penjelasan selalu sama.
  var gayaAkar = getComputedStyle(document.documentElement);
  function warnaCss(nama, cadangan) { return gayaAkar.getPropertyValue(nama).trim() || cadangan; }
  var WARNA = {
    "Rendah": warnaCss("--rendah", "#3A9D5D"),
    "Sedang": warnaCss("--sedang", "#F2C94C"),
    "Tinggi": warnaCss("--tinggi", "#E46A2E"),
    "Sangat Tinggi": warnaCss("--sangat", "#9B1C1C")
  };
  var SETENGAH = 0.12, BATAS_SETENGAH = 0.125;
  var KUNCI_PETA_SAJA = "karhutla_mode_peta_saja";
  var data, peta, lapisan, batas, idx = 3, kotakAktif = null;
  var modePetaSaja = false;
  try { modePetaSaja = localStorage.getItem(KUNCI_PETA_SAJA) === "true"; } catch (e) {}

  // Halaman Peta Risiko ditandai adanya class .hal-peta pada body.
  var modePetaRisiko = document.body.classList.contains("hal-peta");
  var modePanel = !!document.getElementById("detail");
  // Di Beranda, mode peta saja tidak digunakan (selalu tampilkan grid)
  if (!modePetaRisiko) modePetaSaja = false;
  var KODE = { "Rendah": "rendah", "Sedang": "sedang", "Tinggi": "tinggi", "Sangat Tinggi": "sangat" };
  var SARAN = Tabel.SARAN;
  // Pengaturan tile peta dasar (OpenStreetMap, tanpa API key).
  var TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  var TILE_ATRIBUSI = "&copy; OpenStreetMap contributors";
  var dipilihId = null, titikId = {};
  // Wilayah pilihan warga di Beranda, diingat di perangkat ini.
  var KUNCI_WILAYAH = "karhutla_wilayah", wilayah = "";
  var tampil = { "Rendah": true, "Sedang": true, "Tinggi": true, "Sangat Tinggi": true };

  function $(id) { return document.getElementById(id); }

  function galat(pesan) {
    $("galat").textContent = pesan;
    $("galat").hidden = false;
    if ($("diperbarui")) $("diperbarui").textContent = "Diperbarui: belum tersedia";
    if ($("hero")) { $("hero").style.display = "none"; $("pilih-wilayah").parentNode.hidden = true; }
  }

  function ikonPetaSaja(aktif) {
    if (aktif) {
      return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
        '<rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect>' +
        '<rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>' +
        '<span class="sr">Tampilkan grid</span>';
    }
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
      '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"></polygon>' +
      '<line x1="8" y1="2" x2="8" y2="18"></line><line x1="16" y1="6" x2="16" y2="22"></line></svg>' +
      '<span class="sr">Peta saja</span>';
  }

  function terapkanModePetaSaja() {
    var btn = $("btn-peta-saja");
    if (btn) {
      btn.setAttribute("aria-pressed", modePetaSaja ? "true" : "false");
      btn.setAttribute("title", modePetaSaja ? "Tampilkan grid risiko" : "Mode peta saja (sembunyikan grid)");
      btn.innerHTML = ikonPetaSaja(modePetaSaja);
    }
    if (lapisan && peta) {
      if (modePetaSaja) {
        if (peta.hasLayer(lapisan)) peta.removeLayer(lapisan);
      } else {
        if (!peta.hasLayer(lapisan)) peta.addLayer(lapisan);
      }
    }
  }

  // Format angka gaya Indonesia (koma desimal). Dipakai bersama oleh semua tampilan.
  function fmt(n, d) {
    d = d === undefined ? 1 : d;
    return Number(n).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  // Logika data detail satu titik pada satu tanggal.
  function ambilDetail(t, i) {
    var p = t.prakiraan[i];
    return { titik: t, p: p, kelas: p.kelas, kode: KODE[p.kelas], saran: SARAN[p.kelas] };
  }

  function namaWilayah(kab) {
    if (!kab) return "";
    var kota = ["Balikpapan", "Samarinda", "Bontang"];
    return (kota.indexOf(kab) !== -1 ? "Kota " : "Kabupaten ") + kab;
  }

  function linkWA(d) {
    var url = location.href.split(/[?#]/)[0];
    var teks = "Risiko karhutla " + Tabel.tanggalPanjang(d.p.tanggal) + " di " + namaWilayah(d.titik.kabupaten) + ": " + d.kelas +
      ", skor " + fmt(d.p.skor) + " dari 100. Anjuran: " + d.saran.replace(/\.$/, "") + ". Cek peta: " + url;
    return "https://wa.me/?text=" + encodeURIComponent(teks);
  }

  var IKON = {
    suhu: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 14.76V3.5a2.5 2.5 0 00-5 0v11.26a4.5 4.5 0 105 0z"/></svg>',
    lembap: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z"/></svg>',
    hujan: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 16.58A5 5 0 0018 7h-1.26A8 8 0 104 15.25M8 19v2M8 13v2M12 21v2M12 15v2M16 19v2M16 13v2"/></svg>',
    angin: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.59 4.59A2 2 0 1111 8H2m10.59 11.41A2 2 0 1014 16H2m15.73-8.27A2.5 2.5 0 1119.5 12H2"/></svg>',
    matahari: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/></svg>',
    lokasi: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.200 7-11.400A7 7 0 0 0 5 9.600C5 14.800 12 21 12 21Z"/><circle cx="12" cy="9.600" r="2.500"/></svg>',
    awas: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/></svg>',
    wa: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.456 5.711 1.457h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.411z"/></svg>'
  };

  // Tampilan panel detail (desktop: panel melayang/kanan, HP: kartu/sheet).
  function panelHtml(d) {
    var p = d.p, skor = fmt(p.skor);
    function ubin(ikon, label, nilai, satuan) {
      var spasi = (satuan === "%" || !satuan) ? "" : " ";
      return '<div class="ubin-cuaca"><span class="ub-label">' + ikon + "<span>" + label + '</span></span><span class="ub-nilai"><b>' + nilai + "</b>" +
        (satuan ? '<small class="satuan">' + spasi + satuan + "</small>" : "") + "</span></div>";
    }
    return '<div class="detail-kepala"><span class="dk-muka">' + Tabel.muka(d.kelas) + "</span>" +
        '<div class="dk-teks"><span class="label-kecil">Detail titik terpilih</span><h2 id="detail-kab" class="dk-nama">' + namaWilayah(d.titik.kabupaten) + "</h2></div>" +
        '<div class="dk-kanan"><span class="lencana-kelas">' + IKON.awas + d.kelas + "</span>" +
        '<span class="skor-mini"><b>' + skor + "</b><small> / 100</small></span></div>" +
      "</div>" +
      '<p class="petunjuk-panel">Ketuk kotak di peta untuk melihat detail.</p>' +
      '<div class="detail-badan">' +
        '<div class="kotak-skor"><div class="ks-baris"><span>Skor indeks bahaya</span><b class="ks-angka">' + skor + "<small> / 100</small></b></div>" +
        '<div class="bar-skor" role="img" aria-label="Skor ' + skor + ' dari 100"><i style="width:' + Math.min(100, p.skor) + '%"></i></div></div>' +
        '<p class="label-kecil label-param">Parameter cuaca permukaan</p>' +
        '<div class="grid-cuaca">' +
          ubin(IKON.suhu, "Suhu Maks", fmt(p.suhu), "&deg;C") +
          ubin(IKON.lembap, "Kelembapan Min", fmt(p.kelembapan, 0), "%") +
          ubin(IKON.hujan, "Curah Hujan", fmt(p.hujan), "mm") +
          ubin(IKON.angin, "Angin Maks", fmt(p.angin), "km/jam") +
        "</div>" +
        '<div class="baris-kering"><span class="bk-label">' + IKON.matahari + "<span>Fire Weather Index</span></span><b>" + fmt(p.fwi) + "</b></div>" +
        '<div class="baris-kering"><span class="bk-label">' + IKON.lokasi + "<span>Riwayat titik panas</span></span><b>" + fmt(d.titik.kerawanan) + "% hari</b></div>" +
        '<div class="kotak-anjuran">' + IKON.awas + "<p>" + d.saran + "</p></div>" +
        '<a id="btn-wa" class="btn-wa" href="' + linkWA(d) + '" target="_blank" rel="noopener noreferrer">' + IKON.wa + "<span>Bagikan ke WhatsApp</span></a>" +
      "</div>";
  }

  var waktuKlikKotak = 0;

  function hitungTinggiRingkas() {
    var d = $("detail");
    if (!d) return 62;
    var kepala = d.querySelector(".detail-kepala");
    if (!kepala) return 62;
    var dRect = d.getBoundingClientRect();
    var kRect = kepala.getBoundingClientRect();
    var h = Math.ceil(kRect.bottom - dRect.top);
    return h > 36 ? h : 62;
  }

  function perbaruiUkuranSheet() {
    if (!modePetaRisiko) return;
    var layar = document.querySelector(".layar-peta");
    if (!layar) return;
    var tr = hitungTinggiRingkas();
    layar.style.setProperty("--tinggi-ringkas", tr + "px");
    var kal = document.querySelector(".kartu-tanggal");
    if (kal) layar.style.setProperty("--tinggi-kalender", kal.offsetHeight + "px");
    var pk = document.querySelector(".panel-kiri");
    var d = $("detail");
    var buka = d && d.getAttribute("data-ringkas") === "tidak";
    if (pk) {
      var kt = document.querySelector(".kartu-tanggal");
      var tpk = (buka && kt)
        ? Math.ceil(pk.offsetTop + kt.offsetTop + kt.offsetHeight)
        : Math.ceil(pk.offsetTop + pk.offsetHeight);
      if (tpk > 20) layar.style.setProperty("--tinggi-panel-kiri", tpk + "px");
    }
  }

  function aturSheet(buka) {
    var d = $("detail");
    if (!d) return;
    d.classList.remove("sedang-geser");
    d.style.transform = "";
    d.setAttribute("data-ringkas", buka ? "tidak" : "ya");
    var layar = document.querySelector(".layar-peta");
    if (layar) layar.classList.toggle("sheet-detail", !!buka);
    var st = $("sheet-toggle");
    if (st) {
      st.setAttribute("aria-expanded", buka ? "true" : "false");
      st.setAttribute("aria-label", buka
        ? "Sembunyikan detail titik terpilih, ketuk atau geser ke bawah"
        : "Tampilkan detail titik terpilih, ketuk atau geser ke atas");
    }
    perbaruiUkuranSheet();
  }

  function geserKeTitik(t) {
    if (!peta || !modePetaRisiko || !window.matchMedia("(max-width: 767px)").matches) return;
    var elPeta = $("peta"), elDetail = $("detail"), kt = document.querySelector(".kartu-tanggal");
    if (!elPeta || !elDetail) return;
    var mapH = elPeta.clientHeight;
    var sheetH = Math.min(elDetail.offsetHeight || Math.round(mapH * 0.55), Math.round(mapH * 0.6));
    var topH = kt ? (kt.offsetHeight + 12) : 54;
    var offsetY = Math.round((sheetH - topH) / 2);
    var zoom = peta.getZoom();
    var pt = peta.project([t.lat, t.lon], zoom);
    var target = peta.unproject(pt.add([0, offsetY]), zoom);
    peta.panTo(target, { animate: true, duration: 0.35 });
  }

  function tampilkanPanel(t, i, bukaSheet) {
    var d = ambilDetail(t, i);
    if (!modePetaRisiko) {
      $("detail-isi").innerHTML = detailRingkas(d);
      $("detail").setAttribute("data-kelas", d.kode);
      $("detail").hidden = false;
      $("ringkas").hidden = true;
      $("tutup-detail").addEventListener("click", function () { pilihWilayah(""); });
      // Di HP detail ada di bawah peta, jadi digeser ke sana setelah kotak diketuk.
      if (bukaSheet) $("detail").scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    var elDetail = $("detail");
    if (elDetail) elDetail.setAttribute("data-kelas", d.kode);
    var elIsi = $("detail-isi");
    if (elIsi) elIsi.innerHTML = panelHtml(d);
    if (bukaSheet && $("sheet-toggle")) {
      aturSheet(true);
    } else {
      perbaruiUkuranSheet();
    }
  }

  // Tombol tanggal (desktop: teks hari + angka, HP: satu baris ringkas)
  function tombolPanel(tgl, delta) {
    var o = new Date(tgl + "T00:00:00");
    var hari = o.toLocaleDateString("id-ID", { weekday: "short" });
    var tglAngka = o.getDate();
    var ini = delta === 0;
    var teks = (delta === 0) ? "Hari ini" : (delta === 1) ? "Besok" : (delta === -1) ? "Kemarin" : (delta < 0) ? "H" + delta : "+" + delta;
    var kelas = [];
    if (ini) kelas.push("ini");
    if (delta < 0) kelas.push("lewat");
    var attr = kelas.length ? ' class="' + kelas.join(" ") + '"' : "";
    return '<button type="button" aria-pressed="false"' + attr + ">" +
      '<span class="t-a">' + teks + '</span><span class="t-b">' + hari + " " + tglAngka + "</span>" +
      '<span class="t-k">' + tglAngka + "</span>" + '<span class="t-m">' + (ini ? "Hari ini, " : "") + hari + " " + tglAngka + "</span>" + "</button>";
  }

  // Beranda: tiap hari berupa wajah, sesuai kelas tertinggi di wilayah yang dipilih.
  function isiHari() {
    var ini = cariIndeksHariIni();
    $("tanggal").innerHTML = data.tanggal.map(function (tgl, i) {
      var o = new Date(tgl + "T00:00:00"), kelas = Tabel.titikTertinggi(data, i, wilayah).prakiraan[i].kelas;
      // Bilah kecil: porsi kotak tiap kelas pada hari itu
      var n = {};
      data.titik.forEach(function (t) { if (!wilayah || t.kabupaten === wilayah) n[t.prakiraan[i].kelas] = (n[t.prakiraan[i].kelas] || 0) + 1; });
      var porsi = Object.keys(KODE).filter(function (k) { return n[k]; }).map(function (k) { return '<i class="k-' + KODE[k] + '" style="flex:' + n[k] + '"></i>'; }).join("");
      return '<button type="button" aria-pressed="false"' + (i < ini ? ' class="lewat"' : "") + ' aria-label="' +
        o.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" }) + ", " + kelas + '">' + Tabel.muka(kelas) +
        '<span class="porsi" aria-hidden="true">' + porsi + "</span><span>" + (i === ini ? "Hari ini" : o.toLocaleDateString("id-ID", { weekday: "short" })) + "</span><b>" + o.getDate() + "</b></button>";
    }).join("");
  }

  function pilihWilayah(nama) {
    wilayah = nama;
    try { localStorage.setItem(KUNCI_WILAYAH, nama); } catch (e) {}
    $("pilih-wilayah").value = nama;
    if (!nama) { tutupDetail(); }
    isiHari();
    gambar(idx);
  }

  // Beranda: detail ringkas menggantikan daftar wilayah.
  function detailRingkas(d) {
    var p = d.p;
    function baris(nama, nilai) { return "<div><dt>" + nama + "</dt><dd>" + nilai + "</dd></div>"; }
    return '<div class="r-atas">' + Tabel.muka(d.kelas) + "<div><h2>" + namaWilayah(d.titik.kabupaten) + "</h2>" +
      "<p><b>" + d.kelas + "</b>, skor " + fmt(p.skor) + '</p></div><button type="button" class="kembali" id="tutup-detail" aria-label="Kembali ke semua wilayah">' +
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><dl>' +
      baris("Suhu tertinggi", fmt(p.suhu) + " &deg;C") + baris("Kelembapan", fmt(p.kelembapan, 0) + "%") +
      baris("Hujan", fmt(p.hujan) + " mm") + baris("Angin", fmt(p.angin) + " km/jam") +
      baris("Indeks cuaca (FWI)", fmt(p.fwi)) + baris("Riwayat titik panas", fmt(d.titik.kerawanan) + "% hari") + "</dl>";
  }

  function tutupDetail() {
    dipilihId = null;
    $("detail").hidden = true;
    $("ringkas").hidden = false;
    if (kotakAktif) { kotakAktif.setStyle(kotakAktif._dasar); kotakAktif = null; }
  }

  function cariIndeksHariIni() {
    var tglIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Makassar" });
    var pos = data.tanggal.indexOf(tglIni);
    return pos !== -1 ? pos : (data.tanggal.length >= 11 ? 3 : 0);
  }

  function tengahkanTombolTanggal(tombol) {
    var w = $("tanggal");
    if (!w || !tombol) return;
    var bRect = tombol.getBoundingClientRect();
    var wRect = w.getBoundingClientRect();
    var offsetRelatif = bRect.left - wRect.left + w.scrollLeft;
    var target = offsetRelatif - (w.clientWidth - bRect.width) / 2;
    if (w.scrollTo) {
      w.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
    } else {
      w.scrollLeft = Math.max(0, target);
    }
  }

  function gambar(i) {
    idx = i;
    var idxHariIni = cariIndeksHariIni();
    var tombolAktif = null;
    document.querySelectorAll("#tanggal button").forEach(function (b, n) {
      var aktif = n === i;
      b.setAttribute("aria-pressed", aktif ? "true" : "false");
      if (aktif) tombolAktif = b;
    });
    if (tombolAktif) {
      tengahkanTombolTanggal(tombolAktif);
      setTimeout(function () { tengahkanTombolTanggal(tombolAktif); }, 80);
    }

    // Label perkiraan kasar untuk H+4 sampai H+7
    var bedaHari = i - idxHariIni;
    if ($("catatan")) {
      if (bedaHari >= 4) {
        $("catatan").textContent = "perkiraan kasar, bisa berubah";
        $("catatan").hidden = false;
      } else {
        $("catatan").hidden = true;
      }
    }

    if (lapisan) lapisan.remove();
    lapisan = L.layerGroup();
    kotakAktif = null;

    var rectById = {};

    data.titik.slice().sort(function (a, b) { return a.prakiraan[i].skor - b.prakiraan[i].skor; }).forEach(function (t) {
      var p = t.prakiraan[i];
      if (modePetaRisiko && !tampil[p.kelas]) return;
      var kotak = [[t.lat - SETENGAH, t.lon - SETENGAH], [t.lat + SETENGAH, t.lon + SETENGAH]];
      var dasar = { stroke: true, color: "#ffffff", weight: 1, opacity: 0.9, fillColor: WARNA[p.kelas], fillOpacity: 0.75 };
      var aktif = { stroke: true, color: "#0B2A42", weight: 3, opacity: 1, fillOpacity: 0.95 };

      var rect = L.rectangle(kotak, dasar)
        .bindTooltip(namaWilayah(t.kabupaten) + ": skor " + p.skor + " (" + p.kelas + ")", { sticky: true })
        .on("click", function (e) {
          waktuKlikKotak = Date.now();
          if (e && e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
          if (kotakAktif && kotakAktif !== this) { kotakAktif.setStyle(kotakAktif._dasar); }
          kotakAktif = this;
          this.setStyle(aktif);
          this.bringToFront();
          dipilihId = t.id;
          tampilkanPanel(t, i, true);
          geserKeTitik(t);
        })
        .on("mouseover", function () {
          if (kotakAktif !== this) {
            this.setStyle({ stroke: true, color: "#ffffff", weight: 1.6, opacity: 0.95, fillOpacity: 0.85 });
            this.bringToFront();
          }
        })
        .on("mouseout", function () {
          if (kotakAktif !== this) this.setStyle(dasar);
        });
      rect._dasar = dasar;
      rect._aktif = aktif;
      rectById[t.id] = rect;
      rect.addTo(lapisan);
    });

    if (modePanel) {
      if (wilayah) dipilihId = Tabel.titikTertinggi(data, i, wilayah).id;
      // Otomatis pilih titik skor tertinggi; setelah itu titik yang sama dipertahankan saat tanggal diganti.
      if (dipilihId === null && modePetaRisiko) dipilihId = Tabel.titikTertinggi(data, i).id;
      var rp = dipilihId === null ? null : rectById[dipilihId];
      if (rp) { kotakAktif = rp; rp.setStyle(rp._aktif); rp.bringToFront(); }
      if (dipilihId !== null) tampilkanPanel(titikId[dipilihId], i, false);
    }

    if (!modePetaSaja) lapisan.addTo(peta);
    if ($("hero")) {
      Tabel.render(data, i, wilayah);
      $("hero-bagikan").href = linkWA(ambilDetail(Tabel.titikTertinggi(data, i, wilayah), i));
    }
    perbaruiUkuranSheet();
  }

  function perbaruiInteraksiBeranda() {
    if (!peta || modePetaRisiko) return;
    if (L.Browser.touch || window.innerWidth < 768) {
      peta.dragging.disable();
    } else {
      peta.dragging.enable();
    }
  }

  function mulai() {
    data.titik.forEach(function (t) { titikId[t.id] = t; });
    var opsiPeta = {
      zoomControl: false,
      attributionControl: !modePetaRisiko,
      maxZoom: 13,
      maxBoundsViscosity: 1.0,
      zoomSnap: 0.25
    };
    if (!modePetaRisiko) {
      opsiPeta.scrollWheelZoom = window.innerWidth >= 1000;
      opsiPeta.dragging = !L.Browser.touch && window.innerWidth >= 768;
    }
    peta = L.map("peta", opsiPeta);
    L.control.zoom({ position: modePetaRisiko ? "bottomright" : ("topright") }).addTo(peta);
    if (modePetaRisiko) L.control.attribution({ position: "bottomleft" }).addTo(peta);

    // Tombol kontrol mode Peta Saja di pojok kanan bawah peta di bawah zoom (khusus peta-risiko)
    var kontrolPeta = L.control({ position: "bottomright" });
    kontrolPeta.onAdd = function () {
      var wadah = L.DomUtil.create("div", "kontrol-peta-saja");
      wadah.innerHTML = '<button type="button" id="btn-peta-saja" class="btn-peta-saja" aria-pressed="' +
        (modePetaSaja ? "true" : "false") + '" title="' +
        (modePetaSaja ? "Tampilkan grid risiko" : "Mode peta saja (sembunyikan grid)") + '">' +
        ikonPetaSaja(modePetaSaja) + '</button>';
      L.DomEvent.disableClickPropagation(wadah);
      L.DomEvent.disableScrollPropagation(wadah);
      return wadah;
    };
    if (modePetaRisiko) kontrolPeta.addTo(peta);

    // Ketuk area peta yang kosong (bukan kotak) di HP menurunkan bottom sheet ke keadaan Ringkas
    if (modePetaRisiko) {
      peta.on("click", function () {
        if (Date.now() - waktuKlikKotak < 120) return;
        if (window.matchMedia("(max-width: 767px)").matches) {
          aturSheet(false);
        }
      });
    }

    setTimeout(function () {
      var btn = $("btn-peta-saja");
      if (btn) {
        btn.addEventListener("click", function () {
          modePetaSaja = !modePetaSaja;
          try { localStorage.setItem(KUNCI_PETA_SAJA, modePetaSaja ? "true" : "false"); } catch (e) {}
          terapkanModePetaSaja();
        });
      }
    }, 0);

    if (window.ResizeObserver) new ResizeObserver(function () { sesuaikan(); }).observe($("peta"));
    L.tileLayer(TILE_URL, { maxZoom: 13, attribution: TILE_ATRIBUSI }).addTo(peta);
    batas = L.latLngBounds([]);
    data.titik.forEach(function (t) {
      batas.extend([t.lat - BATAS_SETENGAH, t.lon - BATAS_SETENGAH]);
      batas.extend([t.lat + BATAS_SETENGAH, t.lon + BATAS_SETENGAH]);
    });

    // Batasi geser peta dengan maxBounds; di HP peta-risiko diberi ruang vertikal cukup untuk offset sheet
    var marginV = (modePetaRisiko && window.innerWidth < 768) ? 8.0 : 1.0;
    var marginH = (modePetaRisiko && window.innerWidth < 768) ? 3.0 : 1.0;
    var batasGeser = L.latLngBounds(
      [batas.getSouth() - marginV, batas.getWest() - marginH],
      [batas.getNorth() + marginV, batas.getEast() + marginH]
    );
    peta.setMaxBounds(batasGeser);

    pasKan();

    Tabel.setPembaruan(data.diperbarui);

    var idxHariIni = cariIndeksHariIni();
    if (modePetaRisiko) {
      $("tanggal").innerHTML = data.tanggal.map(function (tgl, i) { return tombolPanel(tgl, i - idxHariIni); }).join("");
      // Kalender laptop: tanggal pertama diletakkan di kolom harinya (Senin = 1)
      $("tanggal").firstElementChild.style.gridColumnStart = (new Date(data.tanggal[0] + "T00:00:00").getDay() + 6) % 7 + 1;
      $("bulan").textContent = new Date(data.tanggal[idxHariIni] + "T00:00:00").toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    } else {
      siapkanBeranda();
    }

    $("tanggal").addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b) gambar(Array.prototype.indexOf.call(this.children, b));
    });

    // Otomatis memilih Hari ini saat dibuka
    gambar(idxHariIni);
  }

  function siapkanBeranda() {
    var nama = [];
    data.titik.forEach(function (t) { if (nama.indexOf(t.kabupaten) === -1) nama.push(t.kabupaten); });
    nama.sort().forEach(function (n) { $("pilih-wilayah").add(new Option(n, n)); });
    try { wilayah = localStorage.getItem(KUNCI_WILAYAH) || ""; } catch (e) {}
    if (nama.indexOf(wilayah) === -1) wilayah = "";
    $("pilih-wilayah").value = wilayah;
    isiHari();
    $("pilih-wilayah").addEventListener("change", function () { pilihWilayah(this.value); });
    $("isi-tabel").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-kab]");
      if (b) pilihWilayah(b.getAttribute("data-kab"));
    });
    // HP: berpindah antara daftar wilayah dan peta
    document.querySelectorAll(".saklar button").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelector(".samping").setAttribute("data-tampil", b.getAttribute("data-tampil"));
        document.querySelectorAll(".saklar button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      });
    });
  }

  // Sisihkan ruang untuk kartu yang melayang di atas peta
  function ruangPeta() {
    if (!modePetaRisiko) return { padding: [10, 10] };
    return { paddingTopLeft: [16, 100], paddingBottomRight: [16, 40] };
  }

  function pasKan() {
    if (!peta || !batas || !$("peta").clientWidth) return;
    peta.invalidateSize();
    peta.setMinZoom(0);
    if (modePetaRisiko && window.innerWidth < 768) {
      var minZMob = peta.getBoundsZoom(batas, false, [10, 96]);
      peta.setMinZoom(minZMob);
      peta.fitBounds(batas, { paddingTopLeft: [10, 114], paddingBottomRight: [10, 96] });
    } else {
      peta.fitBounds(batas, ruangPeta());
      peta.setMinZoom(peta.getZoom());
    }
    perbaruiUkuranSheet();
  }

  function sesuaikan() {
    if (!peta || !batas || !$("peta").clientWidth) return;
    peta.invalidateSize();
    peta.setMinZoom(0);
    if (!modePetaRisiko || window.innerWidth >= 768) { pasKan(); perbaruiInteraksiBeranda(); return; }
    var pad = (modePetaRisiko && window.innerWidth < 768) ? [10, 96] : [14, 14];
    var minZ = peta.getBoundsZoom(batas, false, pad);
    peta.setMinZoom(minZ);
    if (peta.getZoom() < minZ) {
      peta.setZoom(minZ);
    }
    perbaruiInteraksiBeranda();
    perbaruiUkuranSheet();
  }

  window.addEventListener("load", pasKan);
  window.addEventListener("resize", sesuaikan);
  window.addEventListener("orientationchange", function () { setTimeout(pasKan, 250); });

  // Filter kelas (Peta Risiko): berlaku juga saat tanggal diganti karena gambar() membaca status "tampil".
  document.querySelectorAll("#filter-kelas input[data-kelas]").forEach(function (cb) {
    cb.addEventListener("change", function () {
      Object.keys(KODE).forEach(function (nama) {
        if (KODE[nama] === cb.getAttribute("data-kelas")) tampil[nama] = cb.checked;
      });
      if (data) gambar(idx);
    });
  });

  // Bottom sheet (HP di peta-risiko): ketuk atau geser handle / bagian atas sheet untuk berpindah keadaan
  if ($("sheet-toggle") && $("detail")) {
    var elSheet = $("detail");
    var abaikanKlikSheet = 0;
    var sesiGeser = null;

    function mulaiGeser(clientY, dariBadan) {
      if (!window.matchMedia("(max-width: 767px)").matches) return;
      var tr = hitungTinggiRingkas();
      var maxOffset = Math.max(0, elSheet.offsetHeight - tr);
      var sedangRingkas = elSheet.getAttribute("data-ringkas") === "ya";
      sesiGeser = {
        startY: clientY,
        lastY: clientY,
        lastTime: Date.now(),
        velY: 0,
        maxOffset: maxOffset,
        sedangRingkas: sedangRingkas,
        startOffset: sedangRingkas ? maxOffset : 0,
        currentOffset: sedangRingkas ? maxOffset : 0,
        dariBadan: !!dariBadan,
        aktif: false
      };
    }

    function gerakGeser(clientY, ev) {
      if (!sesiGeser) return;
      var dy = clientY - sesiGeser.startY;
      if (!sesiGeser.aktif) {
        if (sesiGeser.dariBadan) {
          var badan = elSheet.querySelector(".detail-badan");
          if (sesiGeser.sedangRingkas || (badan && badan.scrollTop > 0) || dy < 8) {
            if (dy < -8) sesiGeser = null;
            return;
          }
        }
        if (Math.abs(dy) < 5) return;
        sesiGeser.aktif = true;
        elSheet.classList.add("sedang-geser");
      }
      if (ev && ev.cancelable) ev.preventDefault();
      var now = Date.now();
      var dt = now - sesiGeser.lastTime;
      if (dt > 0) {
        sesiGeser.velY = (clientY - sesiGeser.lastY) / dt;
        sesiGeser.lastY = clientY;
        sesiGeser.lastTime = now;
      }
      sesiGeser.currentOffset = Math.min(sesiGeser.maxOffset, Math.max(0, sesiGeser.startOffset + dy));
      elSheet.style.transform = "translateY(" + sesiGeser.currentOffset + "px)";
    }

    function akhirGeser() {
      if (!sesiGeser) return;
      var s = sesiGeser;
      sesiGeser = null;
      if (!s.aktif) return;
      abaikanKlikSheet = Date.now();
      var buka;
      var ambang = Math.min(36, s.maxOffset * 0.25);
      if (s.velY < -0.3) {
        buka = true;
      } else if (s.velY > 0.3) {
        buka = false;
      } else if (s.sedangRingkas) {
        buka = (s.startOffset - s.currentOffset) > ambang;
      } else {
        buka = s.currentOffset <= ambang;
      }
      aturSheet(buka);
    }

    elSheet.addEventListener("pointerdown", function (e) {
      if (e.button && e.button !== 0) return;
      if (e.target.closest("a, button:not(#sheet-toggle)")) return;
      var diAtas = !!e.target.closest("#sheet-toggle, .detail-kepala");
      var diBadan = !!e.target.closest(".detail-badan");
      if (!diAtas && !diBadan) return;
      mulaiGeser(e.clientY, !diAtas && diBadan);
    });

    window.addEventListener("pointermove", function (e) {
      if (!sesiGeser) return;
      gerakGeser(e.clientY, e);
    });

    window.addEventListener("pointerup", akhirGeser);
    window.addEventListener("pointercancel", akhirGeser);

    // Cadangan touch events non-passive untuk mencegah efek pegas halaman di Safari iOS
    elSheet.addEventListener("touchstart", function (e) {
      if (sesiGeser || !e.touches || !e.touches.length) return;
      if (e.target.closest("a, button:not(#sheet-toggle)")) return;
      var diAtas = !!e.target.closest("#sheet-toggle, .detail-kepala");
      var diBadan = !!e.target.closest(".detail-badan");
      if (!diAtas && !diBadan) return;
      mulaiGeser(e.touches[0].clientY, !diAtas && diBadan);
    }, { passive: true });

    elSheet.addEventListener("touchmove", function (e) {
      if (!sesiGeser || !e.touches || !e.touches.length) return;
      gerakGeser(e.touches[0].clientY, e);
    }, { passive: false });

    elSheet.addEventListener("touchend", akhirGeser);
    elSheet.addEventListener("touchcancel", akhirGeser);

    $("sheet-toggle").addEventListener("click", function () {
      if (Date.now() - abaikanKlikSheet < 280) return;
      aturSheet(elSheet.getAttribute("data-ringkas") === "ya");
    });

    $("detail-isi").addEventListener("click", function (e) {
      if (Date.now() - abaikanKlikSheet < 280) return;
      if (e.target.closest(".detail-kepala") && window.matchMedia("(max-width: 767px)").matches) {
        aturSheet(elSheet.getAttribute("data-ringkas") === "ya");
      }
    });
  }

  if (location.protocol === "file:") {
    galat("Halaman harus dibuka lewat server lokal. Jalankan 'python -m http.server 8000', lalu buka http://localhost:8000");
  } else {
    fetch("data/risiko.json?t=" + Date.now())
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { data = d; mulai(); })
      .catch(function (e) { console.error(e); galat("Data belum bisa dimuat, coba lagi nanti."); });
  }
})();