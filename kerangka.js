// Kerangka halaman publik (pemilik 2026-11-16): kepala bergaya situs universitas (deret logo di bilah
// biru, nama prodi, menu turun) dan kaki halaman yang sama di halaman publik. Pemakaian:
//   import { pasangKerangka, isiKerangka } from './kerangka.js?v=e7fbfe4a';
//   pasangKerangka({ aktif: 'profil' });     // segera, sebelum data.json
//   pasangKerangka({ aktif: 'profil', muat: true });   // atau: kerangka memuat data.json sendiri
//   pasangKerangka({ aktif: 'dosen', akar: '../', bahasa: 'en', pasangan: 'dosen/x.html' });   // subfolder, bahasa Inggris
//   isiKerangka(D);                           // setelah data.json: nama prodi, kontak, media sosial
// Logo: window.LOGO_KEPALA di config.js; tanpa itu logo.png. Menu hanya memuat halaman yang ada
// dan modul yang menyala (fitur.js). Tautan relatif (situs akan pindah ke subdomain kampus).
import { halamanAktif, alihkanBilaMati } from './fitur.js?v=f77632b5';
import { catatKunjunganPublik } from './kunjungan-publik.js?v=4da4a3e2';
// Tinggi kotak teks mengikuti isi (pemilik 2026-11-25); bentuk "from" agar dicap stamp_versions.py.
import { pasSemua as pasKotakTeks } from './kotak-teks.js?v=3f5e0029';

// Enam kelompok menu (pemilik 2026-11-19, tahap 2; 2026-11-27 Akademik dipisah dari Profil dan Mahasiswa agar mudah
// dicari; 2026-12-23 disusun ulang): Profil, Akademik, Dosen dan Riset, Kemahasiswaan, Kinerja, Calon Mahasiswa, Kontak.
// Pendaftaran dan Masuk ruang kerja di baris atas. PETA di halaman_publik.py memakai susunan yang sama.
// Kaki halaman disusun dari MENU yang sama. Butir { sub } = subjudul di dalam kelompok (disembunyikan bila tak ada butir
// sesudahnya). Butir ber-`ket` menampilkan keterangan kecil di menu atas.
// Butir ber-`kr` (Kegiatan prodi, Berita, ...) diisi isiKerangka dari data.json dan tersembunyi bila kosong.
export const MENU = [
  { id: 'profil', judul: 'Profil', isi: [
    { judul: 'Profil program studi', href: 'profil-prodi.html' },
    { judul: 'Visi dan misi', href: 'profil-prodi.html#visi' },
    { judul: 'Laboratorium', href: 'laboratorium.html' },
    { judul: 'Kerja sama', href: 'kerja-sama.html' },
    // Kegiatan dan berita dipisah (pemilik 2026-11-23): Kegiatan prodi = kabar.html, diunggah dosen/admin atau mahasiswa
    // lalu diverifikasi (patch 81, 144); Berita = laman berita universitas (config.yaml public_site.news_url).
    { judul: 'Kegiatan prodi', href: 'kabar.html', kr: 'kegiatan' },
    { judul: 'Berita', href: '#', kr: 'berita' },
    // Galeri foto (pemilik 2026-11-22): tampil bila ada foto kabar, prestasi, atau laboratorium.
    { judul: 'Galeri foto', href: 'galeri.html', kr: 'galeri' },
  ] },
  // Akademik (pemilik 2026-11-27): kurikulum dan jadwal yang dicari mahasiswa maupun calon mahasiswa.
  { id: 'akademik', judul: 'Akademik', isi: [
    { judul: 'Kurikulum', href: 'kurikulum.html' },
    // Peminatan dan MK pilihan K26 + syarat TA 2 MK sebidang (pemilik 2026-11-27).
    { judul: 'Peminatan dan mata kuliah pilihan', href: 'peminatan.html' },
    { judul: 'Ekuivalensi kurikulum', href: 'ekuivalensi-kurikulum.html' },
    // Kalender akademik (patch 148), pemilik 2026-11-22.
    { judul: 'Kalender akademik', href: 'layanan-mahasiswa.html#kalender', kr: 'kalender' },
    { judul: 'Jadwal seminar/sidang TA', href: 'layanan-mahasiswa.html#jadwal-ta' },
    // Arsip judul TA (pemilik 2026-11-22): tampil bila ada judul.
    { judul: 'Arsip tugas akhir', href: 'tugas-akhir.html', kr: 'ta' },
  ] },
  { id: 'dosen', judul: 'Dosen dan Riset', isi: [
    { judul: 'Daftar dosen', href: 'daftar.html?jenis=dosen' },
    { judul: 'Kepakaran dosen', href: 'keahlian.html' },
    { judul: 'Publikasi', href: 'daftar.html?jenis=publikasi' },
    { judul: 'Penelitian', href: 'daftar.html?jenis=penelitian' },
    { judul: 'Pengabdian kepada masyarakat', href: 'daftar.html?jenis=pkm' },
    { judul: 'Kontribusi SDGs', href: 'sdgs.html' },
  ] },
  // Mahasiswa dikelompokkan per subjudul (pemilik 2026-11-27).
  { id: 'mahasiswa', judul: 'Kemahasiswaan', isi: [
    { sub: 'Layanan' },
    // Selaras dengan 4 tombol utama Layanan mahasiswa (pemilik 2026-11-19).
    { judul: 'Layanan mahasiswa', href: 'layanan-mahasiswa.html' },
    { judul: 'Pengajuan', ket: 'KP, TA, lomba, luaran, surat', href: 'pengajuan.html' },
    // Yudisium punya halaman sendiri (258, pemilik 2026-12-04).
    { judul: 'Pendaftaran yudisium', ket: 'form, berkas syarat, pemeriksaan admin prodi', href: 'yudisium-mahasiswa.html' },
    { judul: 'Kerja praktik dan magang', href: 'kerja-praktik.html' },
    // Rekrutmen asisten (202, pemilik 2026-11-28).
    { judul: 'Rekrutmen asisten', ket: 'asisten praktikum dan mata kuliah', href: 'asisten.html' },
    // Peminjaman alat lab daring (204, pemilik 2026-11-28).
    { judul: 'Peminjaman alat laboratorium', ket: 'syarat induksi K3, lacak keputusan', href: 'pinjam-alat.html' },
    { judul: 'Calon pembimbing TA', href: 'layanan-mahasiswa.html#pembimbing' },
    { judul: 'Tanya prodi', href: 'layanan-mahasiswa.html#kirim' },
    // Satu kotak lacak untuk kiriman, lamaran asisten, dan pinjam alat (pemilik 2026-11-28).
    { judul: 'Lacak kode', ket: 'pertanyaan, pengaduan, lamaran asisten, pinjam alat', href: 'layanan-mahasiswa.html#lacak' },
    { sub: 'Prestasi dan alumni' },
    { judul: 'Prestasi mahasiswa', href: 'prestasi.html' },
    { judul: 'Alumni dan tracer study', href: 'alumni.html' },
    // Lowongan kerja dan magang (202, pemilik 2026-11-28): dari mitra, alumni, pemangku.
    { sub: 'Karier' },
    { judul: 'Lowongan kerja dan magang', href: 'karier.html', kr: 'lowongan' },
  ] },
  { id: 'kinerja', judul: 'Kinerja', isi: [
    { judul: 'Kinerja program studi', href: 'kinerja.html' },
    { judul: 'Laporan kinerja tahunan', href: 'laporan-tahunan.html' },
    { judul: 'Hasil survei kepuasan', href: 'hasil-survei.html', kr: 'survei' },
  ] },
  // Sebelum Kontak, di ponsel maupun laptop; Profil di depan (pemilik 2026-12-23, menggantikan evaluasi L2).
  { id: 'calon', judul: 'Calon Mahasiswa', isi: [
    // Calon mahasiswa (pemilik 2026-11-20): halaman cerita prodi untuk calon mahasiswa, tanpa promosi berlebihan.
    { judul: 'Untuk calon mahasiswa', href: 'calon-mahasiswa.html' },
    // Biaya dan beasiswa (tautan resmi), pemilik 2026-11-22.
    { judul: 'Biaya dan beasiswa', href: 'biaya-beasiswa.html', kr: 'biaya' },
  ] },
  // Halaman Kontak (pemilik 2026-11-22); tampil bila kontak diisi di config.
  { id: 'kontak', judul: 'Kontak', href: 'kontak.html', isi: [] },
];
// Nilai aktif lama (sebelum 2026-11-19) tetap dikenali, mis. halaman buatan halaman_publik.py versi lama.

// Menu halaman berbahasa Inggris (english.html, course-*.html, dosen/*-en.html), pemilik 2026-12-23. `id: true` = halamannya
// hanya berbahasa Indonesia, diberi tanda "(in Indonesian)".
export const MENU_EN = [
  { id: 'programme', judul: 'Programme', isi: [
    { judul: 'About the programme', href: 'english.html#about' },
    { judul: 'Graduate profiles', href: 'english.html#profiles' },
    { judul: 'Programme learning outcomes', href: 'english.html#outcomes' },
    { judul: 'Curriculum', href: 'english.html#curriculum' },
    { judul: 'Areas of expertise', href: 'english.html#expertise' },
  ] },
  { id: 'dosen', judul: 'Lecturers and research', isi: [
    { judul: 'Lecturers', href: 'english.html#lecturers' },
    { judul: 'Recent international publications', href: 'english.html#publications' },
    { judul: 'All publications', href: 'daftar.html?jenis=publikasi', id: true },
    { judul: 'Research projects', href: 'daftar.html?jenis=penelitian', id: true },
  ] },
  { id: 'admission', judul: 'Admission', isi: [
    { judul: 'Admission information', href: 'english.html#admission' },
    { judul: 'Prospective students', href: 'calon-mahasiswa.html', id: true },
    { judul: 'Tuition and scholarships', href: 'biaya-beasiswa.html', kr: 'biaya', id: true },
  ] },
  { id: 'more', judul: 'More', isi: [
    { judul: 'Home', href: 'index.html', id: true },
    { judul: 'Laboratories', href: 'laboratorium.html', id: true },
    { judul: 'Partnerships', href: 'kerja-sama.html', id: true },
    { judul: 'Programme performance', href: 'kinerja.html', id: true },
    { judul: 'Contact', href: 'kontak.html', kr: 'kontak', id: true },
  ] },
];
const TEKS = {
  id: { lewati: 'Lewati ke isi', beranda: 'Beranda', cari: 'Cari', daftar: 'Pendaftaran', daftarHp: 'Daftar<span class="kr-sr"> mahasiswa baru</span>',
    menuUtama: 'Menu utama', cariSitus: 'Cari di situs', kotak: 'Cari dosen, mata kuliah, bidang, publikasi, halaman…', menu: 'Menu', tutup: 'Tutup',
    kosong: q => `Tidak ada yang cocok dengan "${q}".`, gagal: 'Pencarian belum bisa dimuat. Coba muat ulang halaman.', tautan: 'Tautan',
    ruang: 'Ruang kerja dosen', privasi: 'Kebijakan privasi', peta: 'Peta situs', telepon: 'Telepon', layanan: 'Layanan', ikuti: 'Ikuti kami',
    akreditasi: 'Terakreditasi' },
  en: { lewati: 'Skip to content', beranda: 'Home', cari: 'Search', daftar: 'Apply', daftarHp: 'Apply',
    menuUtama: 'Main menu', cariSitus: 'Search the site', kotak: 'Search lecturers, courses, publications… (results in Indonesian)', menu: 'Menu', tutup: 'Close',
    kosong: q => `Nothing matches "${q}".`, gagal: 'Search could not be loaded. Please reload the page.', tautan: 'Links',
    ruang: 'Staff workspace (in Indonesian)', privasi: 'Privacy policy (in Indonesian)', peta: 'Site map (in Indonesian)', telepon: 'Phone', layanan: 'Hours',
    ikuti: 'Follow us', akreditasi: 'Accredited' },
};
const PERINGKAT_EN = { unggul: 'Excellent', 'baik sekali': 'Very Good', baik: 'Good' };   // sama dengan halaman_publik.PERINGKAT_EN
const HARI_EN = { Senin: 'Monday', Selasa: 'Tuesday', Rabu: 'Wednesday', Kamis: 'Thursday', Jumat: 'Friday', Sabtu: 'Saturday', Minggu: 'Sunday' };
// Diisi pasangKerangka: bahasa halaman, awalan alamat ('../' untuk dosen/<slug>.html), dan halaman kembarannya.
let BHS = 'id', AKAR = '', T = TEKS.id;
/** Alamat relatif diberi awalan AKAR; jangkar, alamat lengkap, dan jalur mutlak tetap. */
export const rute = (h, akar = AKAR) => (/^(#|\/|[a-z][a-z0-9+.-]*:)/i.test(String(h)) ? h : akar + h);

const AKTIF_LAMA = { riset: 'dosen', berita: 'profil' };

const LOGO = () => (Array.isArray(globalThis.LOGO_KEPALA) && globalThis.LOGO_KEPALA.length
  ? globalThis.LOGO_KEPALA : [{ src: 'logo.png', alt: 'Logo institusi', w: 600, h: 300 }]);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Kaki halaman tampil setelah isi halaman tenang (audit kecepatan 2026-11-22). Halaman yang menggambar isinya dari
// data.json sempat menampilkan kaki di bawah isi yang masih kosong, lalu mendorongnya saat data tiba: lompatan tata
// letak (CLS) 0,7-0,8 di kurikulum, daftar, kinerja. Kaki yang muncul belakangan tidak menggeser apa pun.
// Tenang = tidak ada fetch berjalan dan halaman (di luar kepala dan kaki) tidak berubah KAKI_TENANG_MS ms;
// paling lambat KAKI_MAKS_MS ms kaki tetap tampil. fetch dihitung sejak modul ini dimuat (sebelum kode halaman).
const KAKI_TENANG_MS = 400;
const KAKI_MAKS_MS = 5000;
let fetchBerjalan = 0;
let jadwalKaki = () => {};
if (typeof window !== 'undefined' && typeof window.fetch === 'function' && !window.__krHitungFetch) {
  window.__krHitungFetch = true;
  const fetchAsli = window.fetch.bind(window);
  window.fetch = (...arg) => {
    fetchBerjalan++;
    const p = fetchAsli(...arg);
    p.finally(() => { fetchBerjalan--; jadwalKaki(); }).catch(() => {});
    return p;
  };
}

function tampilkanKakiSetelahTenang(kaki, kepala) {
  if (typeof MutationObserver === 'undefined') return;
  kaki.hidden = true;
  let tunggu = 0;
  const tampil = () => {
    if (!kaki.hidden) return;
    kaki.hidden = false;
    amat.disconnect(); clearTimeout(tunggu); clearTimeout(batas);
    jadwalKaki = () => {};
  };
  jadwalKaki = () => {
    clearTimeout(tunggu);
    tunggu = setTimeout(() => { if (fetchBerjalan === 0) tampil(); }, KAKI_TENANG_MS);
  };
  const amat = new MutationObserver(ubah => {
    if (ubah.some(m => !kaki.contains(m.target) && !(kepala && kepala.contains(m.target)))) jadwalKaki();
  });
  amat.observe(document.body, { childList: true, subtree: true, characterData: true });
  const batas = setTimeout(tampil, KAKI_MAKS_MS);
  jadwalKaki();
}

const CSS = `
.kr-lewati{position:absolute;left:-999px;top:0;background:#fff;color:var(--biru);padding:8px 12px;z-index:50}
.kr-lewati:focus{left:8px;top:8px}
.kr-kepala{position:sticky;top:0;z-index:40;background:var(--biru);color:#fff;box-shadow:0 2px 12px rgba(var(--biru-gelap-rgb),.28)}
.kr-kepala-in{display:flex;align-items:stretch;min-height:88px}
.kr-logo{display:flex;flex:none;line-height:0;text-decoration:none}
.kr-logo img{height:88px;width:auto;display:block}
.kr-kanan{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;padding:0 24px 0 18px}
.kr-baris1{display:flex;justify-content:space-between;align-items:center;gap:16px;padding-top:9px;font-size:13px}
.kr-merek{color:#fff;text-decoration:none;font-size:13.5px;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kr-merek b{font-family:var(--judul,var(--sans));font-size:17px;font-weight:700;letter-spacing:.01em;margin-left:4px}
.kr-tautan{display:flex;gap:16px;align-items:center;white-space:nowrap}
.kr-tautan a{color:#fff;text-decoration:none}
.kr-tautan a:hover{color:var(--aksen,#fff)}
.kr-tautan .kr-masuk{border:1px solid rgba(255,255,255,.45);padding:3px 10px;border-radius:2px}
.kr-tautan .kr-daftar{background:var(--aksen);color:var(--biru-gelap);font-weight:600;padding:3px 10px;border-radius:2px}
.kr-tautan .kr-daftar:hover{color:var(--biru-gelap);filter:brightness(1.06)}
.kr-nav{align-self:flex-end}
.kr-nav>ul{list-style:none;margin:0;padding:0;display:flex}
.kr-nav>ul>li{position:relative}
.kr-nav button,.kr-nav>ul>li>a{font:inherit;font-size:16px;font-weight:500;color:#fff;background:none;border:0;white-space:nowrap;
  padding:8px 12px 13px;cursor:pointer;text-decoration:none;display:flex;align-items:center;gap:6px;border-bottom:3px solid transparent}
.kr-nav button:hover,.kr-nav>ul>li>a:hover{color:var(--aksen,#fff)}
.kr-nav .aktif>button,.kr-nav .aktif>a,.kr-nav li.buka>button{border-bottom-color:var(--aksen,var(--merah))}
.kr-nav button::after{content:'';width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg) translateY(-2px);opacity:.7}
.kr-sub{position:absolute;top:100%;right:0;min-width:260px;background:#fff;border:1px solid var(--line);border-top:3px solid var(--aksen,var(--merah));
  box-shadow:0 12px 28px rgba(var(--biru-rgb),.16);padding:8px 0;list-style:none;margin:0;display:none}
.kr-nav>ul>li:nth-child(-n+2)>.kr-sub{right:auto;left:0}
.kr-nav li.buka>.kr-sub{display:block}
.kr-sub a{display:block;padding:8px 18px;font-size:14px;color:var(--ink);text-decoration:none}
.kr-sub a:hover{background:var(--biru-m11);color:var(--biru)}
.kr-sub small{display:block;font-size:12px;color:var(--muted)}
.kr-subjudul{padding:10px 18px 2px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}
.kr-subjudul:first-child{padding-top:4px}
/* Tanpa opacity (pemeriksaan aksesibilitas 2026-11-28): .7 membuat kontras 3,78 < 4,5 di atas biru; warna kaki = 6,02. */
.kr-kaki .kr-subjudul{padding:8px 0 2px;color:inherit;font-size:12px}
.kr-hp{display:none}
.kr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.kr-tautan .kr-cari-buka{background:none;border:0;font:inherit;color:#fff;cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:5px}
.kr-tautan .kr-cari-buka:hover{color:var(--aksen,#fff)}
.kr-cari{background:#fff;color:var(--ink);border-bottom:1px solid var(--line);box-shadow:0 12px 24px rgba(0,0,0,.12)}
.kr-cari-in{max-width:760px;margin:0 auto;padding:14px 16px 16px}
.kr-cari input{width:100%;font:inherit;font-size:16px;padding:10px 12px;border:1px solid var(--line);border-radius:2px}
.kr-cari input:focus{outline:2px solid var(--biru-2,#06c);outline-offset:-1px}
.kr-cari-hasil{max-height:min(60vh,520px);overflow:auto;margin-top:8px}
.kr-cari-hasil h4{margin:12px 0 4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.kr-cari-hasil a{display:block;padding:7px 10px;color:var(--ink);text-decoration:none;border-left:3px solid transparent}
.kr-cari-hasil a:hover,.kr-cari-hasil a.aktif{background:var(--biru-m11,#eef3fb);border-left-color:var(--aksen,var(--merah))}
.kr-cari-hasil b{display:block;font-weight:600;color:var(--biru)}
.kr-cari-hasil span{display:block;font-size:13px;color:var(--muted)}
.kr-cari-hasil p{margin:8px 0;color:var(--muted)}
.kr-burger{display:none;align-self:center;margin:0 16px 0 auto;font:inherit;font-size:14px;background:none;border:1px solid rgba(255,255,255,.55);padding:8px 12px;cursor:pointer;color:#fff;flex:none}
/* Di DOM kedua tombol ini mendahului menu, supaya Tab dari tombol Menu masuk ke menu (2026-12-23); di layar tetap di kanan. */
.kr-daftar-hp,.kr-burger{order:1}
.kr-daftar-hp{display:none}
/* Laptop (2026-12-23): tujuh nama menu butuh 827 px; logo 72 px dan jarak lebih rapat menjaganya tetap satu baris. */
@media (max-width:1420px){
  .kr-kepala-in{min-height:72px}
  .kr-logo img{height:72px}
  .kr-baris1{padding-top:6px}
  .kr-nav button,.kr-nav>ul>li>a{font-size:15px;padding:6px 8px 8px}
}
/* 1240, bukan 1100 (2026-12-23): di bawah ini menu satu baris dan nama prodi tidak muat; logo setinggi ponsel, tombol Menu. */
@media (max-width:1240px){
  .kr-kepala-in{min-height:56px}
  .kr-logo img{height:56px}
  .kr-kanan{justify-content:center}
  .kr-baris1{padding-top:0;gap:10px}
  .kr-tautan{gap:10px}
  .kr-burger{display:block}
  .kr-nav{display:none;position:absolute;left:0;right:0;top:100%;background:#fff;border-bottom:1px solid var(--line);
    box-shadow:0 12px 24px rgba(0,0,0,.12);max-height:calc(100vh - 100px);overflow:auto}
  .kr-kepala.buka .kr-nav{display:block}
  .kr-nav>ul{flex-direction:column;padding:6px 0}
  .kr-nav button,.kr-nav>ul>li>a{width:100%;padding:12px 20px;justify-content:space-between;border-bottom:0;color:var(--ink);font-size:15.5px}
  .kr-sub{position:static;box-shadow:none;border:0;border-left:3px solid var(--aksen,var(--merah));margin:0 20px 8px;padding:0}
  .kr-nav li.kr-hp:not([hidden]){display:block;border-top:1px solid var(--line);margin-top:4px}
  .kr-nav li.kr-hp a{color:var(--biru);font-weight:600}
}
/* 990 (2026-12-23): di bawah lebar ini nama prodi dan tautan baris atas tidak muat bersama deret logo. */
@media (max-width:990px){
  .kr-kanan{flex:0 0 0;padding:0}
  .kr-baris1{display:none}
  /* Pendaftaran selalu terlihat di ponsel (pemilik 2026-12-23); baris atas disembunyikan pada lebar ini. */
  .kr-daftar-hp:not([hidden]){display:inline-flex;align-items:center;align-self:center;flex:none;margin-left:auto;min-height:36px;
    padding:0 11px;background:var(--aksen);color:var(--biru-gelap);font-size:14px;font-weight:600;text-decoration:none;border-radius:2px}
  .kr-burger{margin-left:auto}
  .kr-daftar-hp:not([hidden])+.kr-burger{margin-left:8px}
  /* Lengkung di ujung kanan gambar logo boleh terpotong supaya Daftar dan Menu muat di 360 px. */
  .kr-logo{flex:0 1 auto;min-width:0;overflow:hidden}
  .kr-logo img{max-width:none}
}
@media (max-width:420px){ .kr-kepala-in{min-height:46px} .kr-logo img{height:46px} .kr-burger{margin-right:10px;padding:6px 10px} }
.kr-kaki{background:var(--biru);color:var(--biru-m4);margin-top:70px;font-size:14px}
.kr-kaki-in{max-width:var(--lebar,1120px);margin:0 auto;padding:44px 20px 28px;display:grid;grid-template-columns:260px 1fr;gap:24px 48px}
/* Kelompok menu mengalir dalam kolom, jadi kelompok pendek saling mengisi (pemilik 2026-12-23). */
.kr-kaki-peta{columns:4;column-gap:28px}
.kr-kaki-grup{break-inside:avoid;margin:0 0 24px}
.kr-kaki-umum{margin-top:22px}
.kr-kaki h2{border-bottom:2px solid var(--aksen,transparent);padding-bottom:6px;display:inline-block;font-family:var(--mono);font-size:12px;
  letter-spacing:.12em;text-transform:uppercase;color:#fff;margin:0 0 12px;font-weight:500}
.kr-kaki ul{list-style:none;margin:0;padding:0}
.kr-kaki li{margin:0 0 7px}
.kr-kaki a{color:var(--biru-m4);text-decoration:none}
.kr-kaki a:hover{color:#fff;text-decoration:underline}
.kr-kaki .kr-nama{font-family:var(--serif);font-size:21px;font-weight:700;color:#fff;margin:0 0 4px}
.kr-kaki address{font-style:normal;margin-top:14px;line-height:1.6}
.kr-kaki-bawah{border-top:1px solid rgba(255,255,255,.12)}
.kr-kaki-bawah div{max-width:var(--lebar,1120px);margin:0 auto;padding:14px 20px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:12.5px}
@media (max-width:1000px){.kr-kaki-in{grid-template-columns:1fr}.kr-kaki-peta{columns:3}}
/* Ponsel: kelompok menu tidak diulang di kaki (sudah ada di tombol Menu); identitas, kontak, media sosial, tautan tetap. */
@media (max-width:620px){.kr-kaki-in{grid-template-columns:1fr;gap:18px;padding-top:30px}.kr-kaki-peta{display:none}.kr-kaki li{margin:0 0 5px}.kr-kaki{font-size:13.5px;margin-top:48px}}
`;

const SOSIAL = { instagram: 'Instagram', instagram_himpunan: 'Instagram HMTS (himpunan mahasiswa)', youtube: 'YouTube',
  linkedin: 'LinkedIn', facebook: 'Facebook', tiktok: 'TikTok', x: 'X' };

// Subjudul dibuang bila tak ada butir sesudahnya (sebelum subjudul berikut); kelompok yang hanya berisi subjudul dibuang.
const tanpaSubKosong = xs => xs.filter((x, i) => !x.sub || (xs[i + 1] && !xs[i + 1].sub));
const menuAda = () => (BHS === 'en' ? MENU_EN : MENU).map(m => ({ ...m, isi: tanpaSubKosong(m.isi.filter(x => x.sub || x.kr || halamanAktif(x.href))) }))
  .filter(m => m.isi.some(x => !x.sub) || m.href).map(m => m.isi.some(x => !x.sub) ? m : { ...m, isi: [] });
// Butir ber-kr disembunyikan sampai isiKerangka mengisi alamatnya.
const butir = x => x.sub ? `<li class="kr-subjudul">${esc(x.sub)}</li>`
  : `<li${x.kr ? ` data-kr-menu="${x.kr}" hidden` : ''}><a href="${esc(x.href)}"${x.id ? ' hreflang="id"' : ''}>${esc(x.judul)}${x.id ? ' (in Indonesian)' : ''}${x.ket ? `<small>${esc(x.ket)}</small>` : ''}</a></li>`;

function menuAtas(aktif){
  aktif = AKTIF_LAMA[aktif] || aktif;
  return menuAda().map(m => {
      const kls = m.id === aktif ? ' class="aktif"' : '';
      if (!m.isi.length) return `<li${kls} data-kr-menu="${m.id}"${m.id === 'kontak' ? ' hidden' : ''}><a href="${esc(m.href)}">${esc(m.judul)}</a></li>`;
      return `<li${kls}><button type="button" aria-expanded="false" aria-controls="kr-sub-${m.id}">${esc(m.judul)}</button>
        <ul class="kr-sub" id="kr-sub-${m.id}">${m.isi.map(butir).join('')}</ul></li>`;
    }).join('');
}

// Kaki halaman: kelompok menu yang sama (tanpa keterangan kecil), ditambah tautan umum.
function menuKaki(){
  return menuAda().filter(m => m.isi.length).map(m =>
    `<div class="kr-kaki-grup"><h2>${esc(m.judul)}</h2><ul>${m.isi.map(x => butir({ ...x, ket: '' })).join('')}</ul></div>`).join('');
}

export function pasangKerangka({ aktif = '', muat = false, akar = '', bahasa = 'id', pasangan = '' } = {}){
  BHS = TEKS[bahasa] ? bahasa : 'id'; T = TEKS[BHS]; AKAR = akar;
  const en = BHS === 'en';
  // Situs publik atau modul halaman ini dimatikan (templat akreditasi, pemilik 2026-11-23): alihkan.
  if (alihkanBilaMati()) return;
  // muat: halaman yang tidak memanggil isiKerangka sendiri; nama prodi, kontak, berita dari data.json.
  // kerangka.json (beberapa KB, bangun.py) cukup untuk kepala/kaki; data.json lengkap hanya bila kerangka.json belum ada.
  if (muat) fetch(rute('kerangka.json'), {cache: 'no-cache'}).then(r => r.ok ? r.json() : fetch(rute('data.json'), {cache: 'no-cache'}).then(r => r.ok ? r.json() : null))
    .then(d => { if (d) isiKerangka(d); }).catch(() => {});
  const gaya = document.createElement('style');
  gaya.textContent = CSS;
  document.head.appendChild(gaya);

  // "Lewati ke isi" menuju <main> halaman, apa pun id-nya (beberapa halaman memakai id="isi").
  const utama = document.querySelector('main');
  if (utama && !utama.id) utama.id = 'utama';
  // Tautan ke bahasa lain: halaman kembarannya bila ada. English tersembunyi sampai isiKerangka tahu english.html dibuat.
  const bhsLain = li => {
    if (en) return `<a href="${esc(pasangan || 'index.html')}" lang="id" hreflang="id">Bahasa Indonesia</a>`;
    const a = h => `<a href="${esc(pasangan || 'english.html')}" lang="en" hreflang="en"${h}>English</a>`;
    return li ? `<li class="kr-hp" data-kr="english" hidden>${a('')}</li>` : a(' data-kr="english" hidden');
  };
  const beriAkar = el => { if (AKAR) el.querySelectorAll('a[href],img[src]').forEach(x => {
    const s = x.tagName === 'IMG' ? 'src' : 'href'; x.setAttribute(s, rute(x.getAttribute(s))); }); };
  const kepala = document.createElement('div');
  kepala.innerHTML = `<a class="kr-lewati" href="#${esc(utama?.id || 'utama')}">${T.lewati}</a>
  <header class="kr-kepala" id="krKepala"><div class="kr-kepala-in">
    <a class="kr-logo" href="${en ? 'english.html' : 'index.html'}" aria-label="${T.beranda}">${LOGO().map(l =>
      `<img src="${esc(l.src)}" alt="${esc(l.alt)}"${l.w ? ` width="${l.w}" height="${l.h}"` : ''}>`).join('')}</a>
    <a href="#" data-kr="daftar" class="kr-daftar-hp" hidden>${T.daftarHp}</a>
    <button class="kr-burger" type="button" aria-expanded="false" aria-controls="krNav">${T.menu}</button>
    <div class="kr-kanan">
      <div class="kr-baris1">${en ? '<a class="kr-merek" href="english.html"><b data-kr="prodi" style="margin-left:0"></b> Study Program</a>' : '<a class="kr-merek" href="index.html">Program Studi<b data-kr="prodi"></b></a>'}
        <span class="kr-tautan"><button type="button" class="kr-cari-buka" aria-expanded="false" aria-controls="krCari">${IKON_CARI} ${T.cari}</button><a href="#" data-kr="daftar" class="kr-daftar" hidden>${T.daftar}</a>${bhsLain('')}${en ? '' : '<a href="ruang-kerja.html" class="kr-masuk">Masuk ruang kerja</a>'}</span></div>
      <nav class="kr-nav" id="krNav" aria-label="${T.menuUtama}"><ul>${menuAtas(aktif)}${en ? `<li class="kr-hp">${bhsLain('')}</li>` : bhsLain('li')}<li class="kr-hp"><a href="#cari" class="kr-cari-buka" role="button" aria-controls="krCari">${T.cariSitus}</a></li>${en ? '' : '<li class="kr-hp"><a href="ruang-kerja.html">Masuk ruang kerja &rarr;</a></li>'}</ul></nav>
    </div>
  </div>
  <div class="kr-cari" id="krCari" hidden><div class="kr-cari-in" role="search">
    <input type="search" id="krCariKotak" autocomplete="off" placeholder="${T.kotak}" aria-label="${T.cariSitus}">
    <div class="kr-cari-hasil" id="krCariHasil" aria-live="polite"></div></div></div></header>`;
  beriAkar(kepala);
  document.body.prepend(...kepala.childNodes);

  const kaki = document.createElement('footer');
  kaki.className = 'kr-kaki';
  if (!document.getElementById('kontak')) kaki.id = 'kontak';   // halaman dosen: #kontak = formulir pesan
  const NAMA = en ? '<span data-kr="prodi"></span> Study Program' : 'Program Studi <span data-kr="prodi"></span>';
  kaki.innerHTML = `<div class="kr-kaki-in">
    <div><div class="kr-nama">${NAMA}</div><div data-kr="institusi"></div><div data-kr="akreditasi" hidden style="margin-top:6px;color:#fff;font-weight:600"></div>
      <address data-kr="kontak" hidden></address>
      <div class="kr-kaki-umum"><div data-kr="sosial" hidden></div><h2>${T.tautan}</h2><ul>
      <li><a href="ruang-kerja.html">${T.ruang}</a></li><li><a href="privasi.html">${T.privasi}</a></li><li><a href="peta-situs.html">${T.peta}</a></li></ul></div></div>
    <div class="kr-kaki-peta">${menuKaki()}</div>
  </div>
  <div class="kr-kaki-bawah"><div><span>© ${new Date().getFullYear()} ${NAMA}<span data-kr="koma-institusi"></span></span>
    <span><a href="privasi.html">${T.privasi}</a></span></div></div>`;
  beriAkar(kaki);
  document.body.appendChild(kaki);
  tampilkanKakiSetelahTenang(kaki, document.getElementById('krKepala'));

  // Menu turun: klik membuka satu, klik di luar / Escape menutup. Di ponsel tombol Menu membuka panel.
  const nav = document.getElementById('krNav');
  const tutupSemua = kecuali => nav.querySelectorAll('li.buka').forEach(li => {
    if (li !== kecuali) { li.classList.remove('buka'); li.querySelector('button')?.setAttribute('aria-expanded', 'false'); }
  });
  nav.querySelectorAll(':scope > ul > li > button').forEach(b => b.addEventListener('click', e => {
    const li = b.parentElement, buka = !li.classList.contains('buka');
    tutupSemua(li); li.classList.toggle('buka', buka); b.setAttribute('aria-expanded', String(buka));
    e.stopPropagation();
  }));
  document.addEventListener('click', e => { if (!nav.contains(e.target)) tutupSemua(); });
  const kp = document.getElementById('krKepala'), burger = kp.querySelector('.kr-burger');
  burger.addEventListener('click', () => {
    const buka = !kp.classList.contains('buka');
    kp.classList.toggle('buka', buka); burger.setAttribute('aria-expanded', String(buka));
    burger.textContent = buka ? T.tutup : T.menu;
  });
  const tutupPanel = () => { kp.classList.remove('buka'); burger.setAttribute('aria-expanded', 'false'); burger.textContent = T.menu; };
  // Papan ketik (2026-12-23): Escape menutup kelompok menu yang terbuka lalu panel ponsel, dan fokus kembali ke tombolnya.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const li = nav.querySelector('li.buka'), dalam = kp.contains(document.activeElement);
    if (li) { tutupSemua(); if (li.contains(document.activeElement)) li.querySelector('button').focus(); }
    else if (kp.classList.contains('buka')) { tutupPanel(); if (dalam) burger.focus(); }
  });
  // Fokus pindah: di laptop kelompok menu yang ditinggalkan tertutup; panel ponsel tertutup bila fokus keluar dari kepala.
  kp.addEventListener('focusout', e => {
    const ke = e.relatedTarget;
    if (!ke) return;
    if (!kp.contains(ke)) { tutupSemua(); tutupPanel(); }
    else if (!kp.classList.contains('buka')) tutupSemua(ke.closest('.kr-nav li.buka'));
  });
  // Butir yang menuju bagian di halaman yang sama (mis. english.html#curriculum): tutup menu supaya isinya terlihat.
  nav.addEventListener('click', e => {
    if (!e.target.closest('a[href]')) return;
    tutupSemua(); tutupPanel();
  });
  pasangCariKepala(kp, burger);
  // Statistik kunjungan ramah privasi (142-patch-kunjungan-publik.sql): satu "lihat" per halaman dibuka, dan klik ke
  // laman pendaftaran (PMB). Hanya jumlah; tanpa cookie atau penanda pengunjung.
  catatKunjunganPublik('lihat');
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (a && (a.classList.contains('kr-daftar') || /(^|\.)pmb\./i.test(a.hostname || ''))) catatKunjunganPublik('daftar_klik');
  });
}

export { catatKunjunganPublik };

// Pencarian dari kepala setiap halaman (pemilik 2026-11-22): indeks publik cari.js dari data.json, dimuat saat panel
// pertama kali dibuka. Data diambil dari isiKerangka bila sudah ada; selain itu data.json diambil sendiri.
const IKON_CARI = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">'
  + '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';
let DATA_KERANGKA = null;

function pasangCariKepala(kp, burger){
  const panel = document.getElementById('krCari'), kotak = document.getElementById('krCariKotak'),
        hasil = document.getElementById('krCariHasil'), tombol = [...kp.querySelectorAll('.kr-cari-buka')];
  let siap = null, aktif = -1;
  const muat = () => siap ??= Promise.all([
    import('./cari.js?v=4071a847'),
    DATA_KERANGKA ? Promise.resolve(DATA_KERANGKA) : fetch(rute('data.json'), {cache: 'no-cache'}).then(r => r.json()),
  ]).then(([m, D]) => ({ m, idx: m.indeksPublik(D, k => !(window.FITUR_MATI || []).includes(k)) }));
  const tampil = async () => {
    const q = kotak.value.trim();
    if (!q) { hasil.innerHTML = ''; return; }
    try {
      const { m, idx } = await muat();
      if (kotak.value.trim() !== q) return;
      const g = m.kelompokkan(m.cari(idx, q));
      hasil.innerHTML = g.length ? g.map(x => `<h4>${esc(x.label)}</h4>` + x.entri.map(r =>
        `<a href="${esc(rute(r.href))}"><b>${esc(r.judul)}</b>${r.ket ? `<span>${esc(r.ket)}</span>` : ''}</a>`).join('')).join('')
        : `<p>${esc(T.kosong(q))}</p>`;
      aktif = -1;
    } catch { hasil.innerHTML = `<p>${T.gagal}</p>`; }
  };
  const buka = b => {
    panel.hidden = !b;
    tombol.forEach(t => t.setAttribute('aria-expanded', String(b)));
    if (b) {
      // Di ponsel: tutup panel menu dulu (langsung, bukan burger.click(), yang akan menutup panel cari lagi).
      if (kp.classList.contains('buka')) { kp.classList.remove('buka'); burger.setAttribute('aria-expanded', 'false'); burger.textContent = T.menu; }
      kotak.focus(); muat().catch(() => {}); tampil();
    }
  };
  tombol.forEach(t => t.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); buka(panel.hidden); }));
  kotak.addEventListener('input', tampil);
  kotak.addEventListener('keydown', ev => {
    const xs = [...hasil.querySelectorAll('a')];
    const tandai = i => { aktif = Math.max(-1, Math.min(i, xs.length - 1)); xs.forEach((a, j) => a.classList.toggle('aktif', j === aktif));
      xs[aktif]?.scrollIntoView({ block: 'nearest' }); };
    if (ev.key === 'ArrowDown') { ev.preventDefault(); tandai(aktif + 1); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); tandai(aktif - 1); }
    else if (ev.key === 'Enter') { const a = xs[Math.max(aktif, 0)]; if (a) location.href = a.getAttribute('href'); }
  });
  // Escape dari kotak maupun hasil; fokus ke tombol Cari yang terlihat (di ponsel: tombol Menu).
  panel.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape') return;
    ev.stopPropagation(); buka(false); (tombol.find(t => t.offsetParent) || burger).focus();
  });
  panel.addEventListener('focusout', ev => {
    const ke = ev.relatedTarget;
    if (ke && !panel.contains(ke) && !ke.closest('.kr-cari-buka')) buka(false);
  });
  document.addEventListener('click', e => { if (!panel.hidden && !panel.contains(e.target)) buka(false); });
  // Hasil yang menuju anchor di halaman yang sama: tutup panel supaya isinya terlihat.
  hasil.addEventListener('click', e => { if (e.target.closest('a')) buka(false); });
}

/** Nama prodi/institusi, kontak, dan media sosial dari data.json (config.yaml public_site). */
export function isiKerangka(D){
  // Pencarian kepala memakai data lengkap: kerangka.json (punya 'jumlah') tidak cukup, jadi data.json diambil saat panel dibuka.
  if (!D.jumlah) DATA_KERANGKA = D;
  const J = D.jumlah || {};
  const isi = (k, html) => document.querySelectorAll(`[data-kr="${k}"]`).forEach(el => { el.innerHTML = html; });
  const en = BHS === 'en';
  isi('prodi', esc((en && D.situs?.prodi_en) || D.prodi || ''));
  // Singkatan institusi untuk pencarian, mis. "Universitas Pertamina (UPer)" (config public_site institution_short, 2026-11-30).
  const sk = D.situs?.singkatan && !String(D.institusi || '').toLowerCase().includes(String(D.situs.singkatan).toLowerCase()) ? D.situs.singkatan : '';
  isi('institusi', esc(D.institusi || '') + (D.institusi && sk ? ` (${esc(sk)})` : ''));
  isi('koma-institusi', D.institusi ? ', ' + esc(D.institusi) : '');
  const k = D.situs?.kontak || {};
  const baris = [k.address && esc(k.address),
    k.phone && `${T.telepon} <a href="tel:${esc(k.phone.replace(/[^\d+]/g, ''))}">${esc(k.phone)}</a>`,
    k.email && `<a href="mailto:${esc(k.email)}">${esc(k.email)}</a>`,
    k.hours && `${T.layanan}: ${esc(en ? String(k.hours).replace(/\b(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu)\b/g, h => HARI_EN[h]) : k.hours)}`].filter(Boolean);
  document.querySelectorAll('[data-kr="kontak"]').forEach(el => { el.innerHTML = baris.join('<br>'); el.hidden = !baris.length; });
  // Menu Kontak hanya bila kontak diisi (config.yaml public_site.contact).
  document.querySelectorAll('[data-kr-menu="kontak"]').forEach(el => { el.hidden = !baris.length; });
  // Kegiatan prodi (kabar.html) tampil bila ada yang terbit; Berita = tautan luar ke laman berita universitas
  // (config.yaml public_site.news_url), terpisah sejak 2026-11-23 (pemilik). Pendaftaran: admission_url.
  document.querySelectorAll('[data-kr-menu="kegiatan"]').forEach(el => { el.hidden = !(J.kabar ?? (D.kabar || []).length); });
  const berita = D.situs?.berita, daftar = D.situs?.pendaftaran;
  document.querySelectorAll('[data-kr-menu="berita"]').forEach(el => {
    el.hidden = !berita;
    if (berita) Object.assign(el.querySelector('a'), { href: berita, rel: 'noopener' });
  });
  const nFoto = J.foto ?? [...(D.kabar || []), ...(D.prestasi || []), ...(D.laboratorium || [])].reduce((n, x) => n + (x.foto || []).length, 0);
  document.querySelectorAll('[data-kr-menu="galeri"]').forEach(el => { el.hidden = !nFoto; });
  document.querySelectorAll('[data-kr-menu="biaya"]').forEach(el => { el.hidden = !(D.situs?.biaya || []).length; });
  document.querySelectorAll('[data-kr-menu="ta"]').forEach(el => { el.hidden = !(J.arsip_ta ?? (D.arsip_ta || []).length); });
  // Halaman kosong tidak tampil di menu (pemilik 2026-12-23): hanya disembunyikan bila jumlahnya diketahui 0.
  const nKal = J.kalender ?? (D.kalender ? D.kalender.length || +!!D.situs?.kalender_resmi : null);
  for (const [k, n] of [['kalender', nKal], ['lowongan', J.lowongan ?? D.terbit?.lowongan], ['survei', J.survei ?? D.terbit?.survei]])
    document.querySelectorAll(`[data-kr-menu="${k}"]`).forEach(el => { el.hidden = n === 0; });
  // Subjudul menu ikut tersembunyi bila semua butir di bawahnya tersembunyi.
  document.querySelectorAll('.kr-subjudul').forEach(el => {
    let x = el.nextElementSibling, ada = false;
    for (; x && !x.classList.contains('kr-subjudul'); x = x.nextElementSibling) ada ||= !x.hidden;
    el.hidden = !ada;
  });
  // Status akreditasi di kaki halaman (hanya bila masih berlaku; bangun.py akreditasi_publik).
  const ak = D.akreditasi_prodi || {};
  document.querySelectorAll('[data-kr="akreditasi"]').forEach(el => {
    el.textContent = ak.peringkat ? `${T.akreditasi} ${(en && PERINGKAT_EN[String(ak.peringkat).toLowerCase()]) || ak.peringkat}${ak.lembaga ? ' · ' + ak.lembaga : ''}` : '';
    el.hidden = !ak.peringkat;
  });
  document.querySelectorAll('[data-kr="daftar"]').forEach(el => {
    el.hidden = !daftar;
    if (daftar) Object.assign(el, { href: daftar, rel: 'noopener' });
  });
  // Ringkasan bahasa Inggris (english.html, pemilik 2026-11-21): hanya bila halamannya dibuat (programme_name_en diisi).
  document.querySelectorAll('[data-kr="english"]').forEach(el => { el.hidden = !D.situs?.prodi_en; });
  const s = Object.entries(D.situs?.sosial || {});
  document.querySelectorAll('[data-kr="sosial"]').forEach(el => {
    el.innerHTML = s.length ? `<h2>${T.ikuti}</h2><ul>${s.map(([n, u]) =>
      `<li><a href="${esc(u)}" rel="noopener">${esc((en && n === 'instagram_himpunan' ? 'Instagram HMTS (student association)' : SOSIAL[n]) || n)}</a></li>`).join('')}</ul><br>` : '';
    el.hidden = !s.length;
  });
}
