/* Tanda sedang memuat (pemilik 2026-12-21: "tampilan dibuat lebih menarik ... jadi ketika menunggu orang tidak menyangka
   datanya tidak bisa"). Skrip klasik, dimuat di semua halaman sesudah config.js/galat.js. Tanpa mengubah halaman satu per satu:
   setiap elemen yang teksnya diawali kata kerja proses (Memuat…, Membuka…, Mengunggah…, Mengirim…, Menyimpan…, dst.) mendapat
   lingkaran berputar; sesudah 6 detik muncul "masih bekerja … detik", sesudah 40 detik saran memeriksa koneksi. "Memuat…" yang
   menjadi satu-satunya isi wadah halaman tampil sebagai blok dengan kerangka isi berkilau. Gerak dimatikan bila pengguna memilih
   kurangi gerak. Logika murni (pemuat.cocok, pemuat.pesanLama) dites di tests/js/pemuat.test.mjs. Tidak pernah melempar galat. */
(function (w) {
  'use strict';
  var KATA = /^(memuat|membuka|mengunggah|mengirim|menyimpan|menerbitkan|membaca|menyiapkan|menghitung|memproses|mengambil|menandatangani|menggabungkan|mencari|menghapus|membuat|menyalin|mengunduh|memeriksa|loading|sending|saving)\b[^\n]{0,160}(…|\.\.\.)/i;
  var LAMA = 6, SANGAT_LAMA = 40;

  function cocok(teks) { return KATA.test(String(teks || '').replace(/\s+/g, ' ').trim()); }
  function pesanLama(detik, en) {
    if (detik < LAMA) return '';
    if (detik < SANGAT_LAMA) return en ? 'Still working, please wait (' + detik + ' s)' : 'Masih bekerja, mohon tunggu (' + detik + ' detik)';
    return en ? 'Taking longer than usual (' + detik + ' s). Check your connection; reload the page if nothing changes within a minute.'
      : 'Lebih lama dari biasanya (' + detik + ' detik). Periksa koneksi; muat ulang halaman bila tidak berubah dalam satu menit.';
  }
  w.pemuat = { cocok: cocok, pesanLama: pesanLama };
  var d = w.document;
  if (!d || !d.createElement || typeof w.MutationObserver !== 'function') return;

  try {
    var gaya = d.createElement('style');
    gaya.textContent = [
      '@keyframes pemuat-putar{to{transform:rotate(360deg)}}',
      '@keyframes pemuat-kilau{0%{background-position:-400px 0}100%{background-position:400px 0}}',
      '.pemuat{position:relative}',
      '.pemuat::before{content:"";display:inline-block;width:.95em;height:.95em;margin:0 .5em -.12em 0;border:2px solid var(--line,#d6dbe3);',
      'border-top-color:var(--biru,#1f4e8c);border-radius:50%;animation:pemuat-putar .8s linear infinite;box-sizing:border-box}',
      '.pemuat[data-lama]::after{content:attr(data-lama);display:block;font-size:12.5px;color:var(--muted,#667085);margin-top:4px;font-style:normal}',
      '.pemuat.besar{display:block;text-align:center;padding:36px 16px 20px;font-size:15px;color:var(--muted,#667085)}',
      '.pemuat.besar::before{display:block;width:30px;height:30px;margin:0 auto 12px;border-width:3px}',
      '.pemuat-kerangka{max-width:720px;margin:6px auto 24px;display:grid;gap:10px}',
      '.pemuat-kerangka i{display:block;height:14px;border-radius:3px;background:linear-gradient(90deg,var(--line-soft,#eef0f4) 0,var(--panel,#fff) 50%,var(--line-soft,#eef0f4) 100%);',
      'background-size:800px 100%;animation:pemuat-kilau 1.4s linear infinite}',
      '.pemuat-kerangka i:nth-child(2){width:86%}.pemuat-kerangka i:nth-child(3){width:64%}',
      '@media (prefers-reduced-motion:reduce){.pemuat::before{animation:none;border-top-color:var(--line,#d6dbe3);opacity:.7}.pemuat-kerangka i{animation:none}}'
    ].join('');
    (d.head || d.documentElement).appendChild(gaya);
  } catch (e) { return; }

  var aktif = [];   // [{el, mulai}]
  var en = /^en/i.test((d.documentElement && d.documentElement.lang) || '');

  function teksSendiri(el) {
    for (var i = 0; i < el.childNodes.length; i++) { var n = el.childNodes[i]; if (n.nodeType === 1 && !/^(B|STRONG|EM|I|SPAN|SMALL)$/.test(n.tagName)) return null; }
    return el.textContent;
  }
  function besar(el) {
    var p = el.parentElement;
    if (!p || !/^(P|DIV)$/.test(el.tagName)) return false;
    var saudara = 0;
    for (var i = 0; i < p.children.length; i++) if (!p.children[i].classList.contains('pemuat-kerangka')) saudara++;
    return saudara === 1 && (p.tagName === 'MAIN' || /^(isi|daftar|hasil|konten)$/i.test(p.id || '') || p.classList.contains('wrap'));
  }
  function periksa(el) {
    if (!el || el.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|BUTTON|HTML|BODY|HEAD|MAIN|TABLE|TBODY|TR|UL|OL)$/.test(el.tagName)) return;
    var t = teksSendiri(el), ya = t !== null && t.length < 200 && cocok(t);
    var ada = el.classList.contains('pemuat');
    if (ya && !ada) {
      el.classList.add('pemuat');
      aktif.push({ el: el, mulai: Date.now() });
      if (besar(el)) {
        el.classList.add('besar');
        var k = d.createElement('div');
        k.className = 'pemuat-kerangka'; k.setAttribute('aria-hidden', 'true'); k.innerHTML = '<i></i><i></i><i></i>';
        el.parentNode.insertBefore(k, el.nextSibling);
        el._kerangka = k;
      }
    } else if (!ya && ada) lepas(el);
  }
  function lepas(el) {
    el.classList.remove('pemuat', 'besar'); el.removeAttribute('data-lama');
    if (el._kerangka && el._kerangka.parentNode) el._kerangka.parentNode.removeChild(el._kerangka);
    el._kerangka = null;
    aktif = aktif.filter(function (x) { return x.el !== el; });
  }
  function telusuri(akar) {
    if (!akar || akar.nodeType !== 1) return;
    periksa(akar);
    var xs = akar.querySelectorAll ? akar.querySelectorAll('p,span,div,td,li,output,small,em,b,strong,h2,h3,label') : [];
    for (var i = 0; i < xs.length && i < 3000; i++) periksa(xs[i]);
  }

  // Antrean per frame: elemen baru ditelusuri (beserta isinya), elemen yang teksnya berubah cukup diperiksa sendiri.
  var baru = new Set(), ubah = new Set(), dijadwal = false;
  function jalankan() {
    dijadwal = false;
    var xs = baru, ys = ubah; baru = new Set(); ubah = new Set();
    try { xs.forEach(telusuri); ys.forEach(periksa); } catch (e) { /* diam */ }
  }
  function jadwal(n, telusur) {
    if (!n || n.nodeType !== 1) return;
    (telusur ? baru : ubah).add(n);
    if (!dijadwal) { dijadwal = true; (w.requestAnimationFrame || setTimeout)(jalankan); }
  }

  function mulai() {
    try {
      telusuri(d.body);
      new w.MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) {
          var m = ms[i];
          if (m.type === 'characterData') { jadwal(m.target.parentElement); continue; }
          jadwal(m.target);
          for (var j = 0; j < m.addedNodes.length; j++) jadwal(m.addedNodes[j], true);
        }
      }).observe(d.body, { childList: true, subtree: true, characterData: true });
      setInterval(function () {
        var kini = Date.now();
        aktif = aktif.filter(function (x) {
          if (!x.el.isConnected) { if (x.el._kerangka && x.el._kerangka.parentNode) x.el._kerangka.parentNode.removeChild(x.el._kerangka); return false; }
          if (x.el.hidden || x.el.offsetParent === null) { x.mulai = kini; x.el.removeAttribute('data-lama'); return true; }
          var p = pesanLama(Math.round((kini - x.mulai) / 1000), en);
          if (p) x.el.setAttribute('data-lama', p); else x.el.removeAttribute('data-lama');
          return true;
        });
      }, 1000);
    } catch (e) { /* diam */ }
  }
  if (d.body) mulai(); else d.addEventListener('DOMContentLoaded', mulai);
})(typeof window !== 'undefined' ? window : this);
