// Halaman depan ruang kerja (pemilik 2026-12-02, tahap 1 susunan baru): sapaan, empat angka ringkas, tugas menurut urgensi,
// ikon pintasan. Logika murni, dites di Node (tests/js/beranda_kerja.test.mjs). Ikon: SVG garis sebaris (tanpa pustaka luar).

// Jenis tugas (tugas-saya.js) yang meminta keputusan atau pemeriksaan pengguna.
export const PERSETUJUAN = new Set(['pengajuan_mhs', 'bimbingan_ta', 'bimbingan_kp', 'review', 'kp_tetapkan_pembimbing', 'surat']);

/** Sapaan menurut jam WIB (UTC+7). */
export function sapaan(kini = new Date()){
  const j = new Date(kini.getTime() + 7 * 3600e3).getUTCHours();
  return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 19 ? 'Selamat sore' : 'Selamat malam';
}

/** { lewat, dekat, setuju, semua, kelompok: { lewat: [], dekat: [], lain: [] } } dari daftar tugas [{ jenis, tingkat }]. */
export function ringkasTugas(xs = []){
  const kelompok = { lewat: [], dekat: [], lain: [] };
  for (const x of xs) (x.tingkat === 'lewat' ? kelompok.lewat : x.tingkat === 'dekat' ? kelompok.dekat : kelompok.lain).push(x);
  return { lewat: kelompok.lewat.length, dekat: kelompok.dekat.length, setuju: xs.filter(x => PERSETUJUAN.has(x.jenis)).length,
    semua: xs.length, kelompok };
}

/** Saringan dari angka yang diklik: 'lewat' | 'dekat' | 'setuju' | null (semua). */
export function saringTugas(xs = [], f = null){
  if (f === 'lewat' || f === 'dekat') return xs.filter(x => x.tingkat === f);
  if (f === 'setuju') return xs.filter(x => PERSETUJUAN.has(x.jenis));
  return xs;
}

const P = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14.7c2.4.6 4 2.3 4 5.3"/>',
  book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20"/>',
  file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/>',
  award: '<circle cx="12" cy="9" r="5"/><path d="M8.5 13.5 7 21l5-3 5 3-1.5-7.5"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9z"/><path d="M9 12h6M9 16h4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M2 20h20"/>',
  flask: '<path d="M9 3h6M10 3v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
  tool: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5L3 17.7 6.3 21l6.2-6.2a4 4 0 0 0 5-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 13h18"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 20h16"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  message: '<path d="M4 5h16v11H9l-5 4z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
};
// Halaman -> ikon (nama berkas tanpa ?/#). Yang tidak terdaftar: kisi.
const IKON = [
  [/^profil\.html$/, 'user'], [/^karya\.html$/, 'award'], [/^mk-saya\.html$/, 'book'], [/^(rps|silabus|cpmk|rps-kurikulum|tinjauan-rps)\.html$/, 'file'],
  [/^nilai-cpl\.html$/, 'upload'], [/^(pengajuan-mahasiswa|kelola-layanan-mahasiswa)\.html$/, 'clipboard'], [/^(ruang-ta|penilaian-ta|rekap-ta)\.html$/, 'cap'],
  [/^(bimbingan-ta|bimbingan-saya|perwalian|kelola-dosen|koordinator|koordinator-mk|daftar-mahasiswa)\.html$/, 'users'],
  [/^kalender\.html$/, 'calendar'], [/^(jadwal-berhalangan|jadwal-kuliah|kelas)\.html$/, 'clock'], [/^verifikasi\.html$/, 'check'],
  [/^data-prodi\.html$/, 'db'], [/^pengingat\.html$/, 'bell'], [/^(dasbor|monitoring|pantauan-semester|pemakaian|skor|pjp|mutu-data|siklus-ppepp)\.html$/, 'chart'],
  [/^kelola-laboratorium\.html$/, 'flask'], [/^lab-inventaris\.html$/, 'tool'], [/^kelola-karier\.html$/, 'briefcase'], [/^rekap-kp\.html$/, 'list'],
  [/^(ujian|evaluasi-pembelajaran|kelola-survei)\.html$/, 'edit'], [/^(rapat|kabar-kegiatan)\.html$/, 'message'],
];
/** SVG ikon untuk halaman (dekoratif, aria-hidden). */
export function ikonHalaman(href = ''){
  const b = String(href).split(/[?#]/)[0].split('/').pop();
  const n = (IKON.find(([re]) => re.test(b)) || [null, 'grid'])[1];
  return `<svg class="ikon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
}

// ---------- Tahap 2 (pemilik 2026-12-02): Pekan ini dan Terakhir dibuka ----------
const tambahHari = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const hariIniWib = (kini = new Date()) => new Date(kini.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const NAMA_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/**
 * Hari ini sampai Minggu pekan ini (WIB): [{ t, label, libur, acara: [...] }] hanya hari yang punya acara atau libur.
 * acara: hasil kumpulkanAcara (mulai/selesai 'YYYY-MM-DD'); sumber 'libur' menjadi tanda hari, bukan baris acara.
 * Dalam satu hari: sepanjang hari dulu, lalu menurut jam.
 */
export function pekanIni(acara = [], kini = new Date()){
  const t0 = hariIniWib(kini), h0 = new Date(t0 + 'T00:00:00Z').getUTCDay(), sisa = h0 === 0 ? 0 : 7 - h0;
  const out = [];
  for (let i = 0; i <= sisa; i++) {
    const t = tambahHari(t0, i), d = new Date(t + 'T00:00:00Z');
    const xs = acara.filter(a => a.mulai <= t && t <= (a.selesai || a.mulai));
    const libur = xs.find(a => a.sumber === 'libur')?.judul || '';
    const ys = xs.filter(a => a.sumber !== 'libur').sort((a, b) => (a.jamMulai ? 1 : 0) - (b.jamMulai ? 1 : 0)
      || String(a.jamMulai || '').localeCompare(String(b.jamMulai || '')) || String(a.judul).localeCompare(String(b.judul)));
    if (ys.length || libur) out.push({ t, label: i === 0 ? 'Hari ini' : i === 1 ? 'Besok' : `${NAMA_HARI[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`, libur, acara: ys });
  }
  return out;
}

export const KUNCI_TERAKHIR = 'rk-terakhir', MAKS_TERAKHIR = 6;
/** Catatan halaman terakhir dibuka (peramban ini): halaman baru di depan, tanpa ganda, paling banyak MAKS_TERAKHIR. */
export function catatTerakhir(lama = [], href, judul, kini = Date.now()){
  if (!href || !judul) return lama;
  return [{ href, judul, w: kini }, ...(Array.isArray(lama) ? lama : []).filter(x => x && x.href !== href)].slice(0, MAKS_TERAKHIR);
}

// ---------- Tahap 3 (pemilik 2026-12-02): Pintasan saya (242-patch-pintasan-saya.sql) ----------
export const MAKS_PINTASAN = 24;
/** Pintasan tersimpan -> [{ label: 'Pintasan saya', halaman }] hanya halaman yang boleh dibuka (semua = halaman boleh, datar);
 *  [] bila kosong atau tidak ada yang tersisa (maka dipakai pintasan bawaan per peran). */
export function susunPintasanSaya(hrefs = [], semua = []){
  const peta = new Map(semua.map(h => [h.href, h]));
  const hs = [...new Set(hrefs || [])].map(h => peta.get(h)).filter(Boolean);
  return hs.length ? [{ label: 'Pintasan saya', halaman: hs }] : [];
}
/** Awal sunting: susunan tersimpan (yang masih boleh) atau pintasan bawaan per peran, tanpa ganda, maksimal MAKS_PINTASAN. */
export function drafPintasan(simpan = [], bawaan = [], semua = []){
  const boleh = new Set(semua.map(h => h.href));
  const dari = (simpan || []).filter(h => boleh.has(h));
  const xs = dari.length ? dari : bawaan.flatMap(g => g.halaman.map(h => h.href));
  return [...new Set(xs)].slice(0, MAKS_PINTASAN);
}
/** Pindahkan butir i ke atas (-1) atau ke bawah (+1); di luar batas = tetap. */
export function geserPintasan(xs = [], i, arah){
  const j = i + arah;
  if (i < 0 || i >= xs.length || j < 0 || j >= xs.length) return [...xs];
  const ys = [...xs]; [ys[i], ys[j]] = [ys[j], ys[i]]; return ys;
}

// ---------- Kecepatan (pemilik 2026-12-02): simpanan terakhir Tugas saya dan Pekan ini ----------
export const AWALAN_SIMPANAN = 'rk-simpan:', UMUR_SIMPANAN = 12 * 3600e3;
/** Simpanan terakhir milik dosenId bila belum kedaluwarsa; null bila tidak ada/rusak/penyimpanan diblokir. */
export function bacaSimpanan(st, dosenId, kini = Date.now()){
  try {
    const x = JSON.parse(st.getItem(AWALAN_SIMPANAN + dosenId) || 'null');
    return x && x.t && kini - x.t <= UMUR_SIMPANAN && Array.isArray(x.tugas) ? x : null;
  } catch { return null; }
}
export function tulisSimpanan(st, dosenId, isi, kini = Date.now()){
  try { st.setItem(AWALAN_SIMPANAN + dosenId, JSON.stringify({ t: kini, ...isi })); } catch { /* penuh/diblokir: lewati */ }
}
/** Hapus semua simpanan ruang kerja (saat keluar akun, supaya tidak tertinggal di komputer bersama). */
export function hapusSimpanan(st){
  try { for (let i = st.length - 1; i >= 0; i--) { const k = st.key(i); if (k && k.startsWith(AWALAN_SIMPANAN)) st.removeItem(k); } } catch { /* abaikan */ }
}
/** Hari ini sampai Minggu (WIB) untuk muatPekanSaya. */
export function rentangPekan(kini = new Date()){
  const dari = hariIniWib(kini), h = new Date(dari + 'T00:00:00Z').getUTCDay();
  return { dari, sampai: new Date(Date.parse(dari + 'T00:00:00Z') + (h === 0 ? 0 : 7 - h) * 864e5).toISOString().slice(0, 10) };
}
