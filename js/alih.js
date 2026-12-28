/* Pengalihan tautan hash lama ke halaman yang sekarang */
(function () {
  "use strict";
  var UJI = "detail-hasil-uji-satelit.html", TINGKAT = "detail-cara-menilai-tingkat.html", DATA = "detail-data-masukan.html";
  var tujuan = {
    "#variabel": DATA + "#variabel", "#istilah": DATA + "#istilah",
    "#keanggotaan": TINGKAT + "#keanggotaan", "#kenapa": TINGKAT + "#kenapa", "#inferensi": TINGKAT + "#inferensi",
    "#aturan": "detail-sembilan-aturan.html#aturan", "#contoh": "detail-contoh-hitungan.html#contoh",
    "#nyata": UJI + "#nyata", "#percaya": UJI, "#evaluasi": UJI
  };
  if (/cara-kerja/.test(location.pathname)) tujuan["#batasan"] = UJI + "#batasan";
  if (tujuan[location.hash]) location.replace(tujuan[location.hash]);
})();
