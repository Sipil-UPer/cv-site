// Surat dan SK prodi (201-patch-surat-sk-prodi.sql, pemilik 2026-11-28). Fungsi murni: label, nomor dari pola (cermin
// surat_format_nomor untuk pratinjau; nomor sebenarnya diberikan basis data saat disahkan), isi Word umum ber-QR, tugas,
// rekap. Templat Word per jenis menyusul dari pemilik; sampai itu dipakai bentuk umum di isiSurat.
import { para, run, teks, tabel, buatDocx, gambar } from './docx-dasar.js?v=d9254d42';

export const STATUS_SURAT = { draf: 'Draf', diajukan: 'Menunggu tanda tangan', dikembalikan: 'Dikembalikan', disahkan: 'Disahkan',
  dibatalkan: 'Dibatalkan', arsip: 'Arsip (ditandatangani di luar situs)' };
export const PENANDATANGAN = { kaprodi: 'Ketua Program Studi', dekan: 'Dekan' };
export const PENANDA_POLA = ['{urut}', '{kode}', '{bulan_romawi}', '{bulan}', '{tahun}'];
const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** "2026-11-28" -> "28 November 2026". */
export function tglPanjang(iso){
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${+m[3]} ${BULAN[+m[2] - 1]} ${m[1]}` : '';
}
/** Tanggal hari ini di WIB (TTTT-BB-HH), sama dengan basis data (Asia/Jakarta). */
export const hariIniWIB = (kini = new Date()) => new Date(kini.getTime() + 7 * 3600e3).toISOString().slice(0, 10);

/** Nomor dari pola; sama persis dengan public.surat_format_nomor. */
export function formatNomor(pola, urut, lebar, kode, tanggal){
  const t = String(tanggal).slice(0, 10), bln = +t.slice(5, 7);
  return String(pola).replaceAll('{urut}', String(urut).padStart(Math.max(+lebar || 1, String(urut).length), '0'))
    .replaceAll('{kode}', kode ?? '').replaceAll('{bulan_romawi}', ROMAWI[bln - 1]).replaceAll('{bulan}', t.slice(5, 7)).replaceAll('{tahun}', t.slice(0, 4));
}
/** Galat pola (null = sah): wajib memuat {urut}; penanda lain hanya yang dikenal. */
export function galatPola(pola){
  const p = String(pola || '').trim();
  if (!p) return 'Pola nomor kosong.';
  if (!p.includes('{urut}')) return 'Pola nomor wajib memuat {urut}.';
  const asing = (p.match(/\{[^}]*\}/g) || []).filter(x => !PENANDA_POLA.includes(x));
  if (asing.length) return `Penanda tidak dikenal: ${asing.join(', ')}.`;
  if (p.length > 120) return 'Pola nomor paling panjang 120 karakter.';
  return null;
}
/** Pratinjau nomor berikutnya untuk satu jenis: urutTerakhir = surat_nomor_urut.terakhir tahun berjalan (0 bila belum ada). */
export const nomorBerikut = (j, urutTerakhir = 0, tanggal = hariIniWIB()) =>
  formatNomor(j.pola, (+urutTerakhir || 0) + 1, j.lebar_urut, j.kode_nomor || '[kode belum diatur]', tanggal);

/**
 * Baris tabel lampiran SK dari surat.rincian (209): satu baris per dosen per kelas; No, nama, NIDN, dan status hanya di baris
 * pertama tiap dosen. Jumlah sks per dosen sengaja tidak dihitung (team teaching membagi pertemuan, bukan sks).
 */
export function barisLampiran(rincian = []){
  const out = [['No', 'Nama dosen', 'NIDN/NIDK', 'Status', 'Mata kuliah', 'Kelas', 'sks', 'Keterangan']];
  let n = 0, akhir = null;
  for (const r of rincian) {
    const baru = r.dosen_id !== akhir; akhir = r.dosen_id; if (baru) n++;
    out.push([baru ? String(n) : '', baru ? r.nama || '' : '', baru ? r.nidn || '' : '', baru ? r.status || '' : '',
      [r.kode_mk, r.mk].filter(Boolean).join(' '), r.kelas || '', r.sks == null ? '' : String(r.sks), ketLampiran(r)]);
  }
  return out;
}
/** Keterangan baris lampiran: peran dan mahasiswa (lampiran dari Excel, 278) lalu keterangan bebas. */
export const ketLampiran = r => [r.peran, [r.nim, r.mhs].filter(Boolean).join(' '), r.ket].map(x => String(x ?? '').trim()).filter(Boolean).join('; ');
/** Ringkasan lampiran: { dosen, kelas, mhs } (kelas = MK-kelas berbeda; mhs = NIM berbeda, lampiran pembimbing/penguji 278). */
export const ringkasRincian = (rincian = []) => ({ dosen: new Set(rincian.map(r => r.dosen_id)).size,
  kelas: new Set(rincian.filter(r => r.kode_mk || r.kelas).map(r => `${r.kode_mk}|${r.kelas}`)).size,
  mhs: new Set(rincian.filter(r => String(r.nim ?? '').trim()).map(r => String(r.nim).trim())).size });
/** "2 dosen, 3 kelas" / "2 dosen, 5 mahasiswa"; jumlah nol tidak ditulis. */
export const teksRingkas = r => [`${r.dosen} dosen`, r.kelas ? `${r.kelas} kelas` : '', r.mhs ? `${r.mhs} mahasiswa` : ''].filter(Boolean).join(', ');

/**
 * Isi <w:body> surat. S = versi disahkan (surat.sah) atau draf {jenis, jenis_nama, perihal, tujuan, isi, dosen:[{nama,nidn}]}.
 * o = { prodi, institusi, url (alamat verifikasi), qr (true bila gambar rIdQR disertakan), konsep (belum disahkan),
 *       penandatangan: {jabatan, nama, nip, sebutan} untuk konsep,
 *       lampiranSaja (278, pemilik 2026-12-10: SK hanya lampiran untuk memo ke fakultas) = hanya halaman lampiran }.
 */
export function isiSurat(S, o = {}){
  const out = [], sk = S.jenis === 'sk', pt = S.penandatangan || o.penandatangan || {};
  const kop = [o.institusi, o.prodi].filter(Boolean);
  kop.forEach((k, i) => out.push(para(run(k.toUpperCase(), { b: true, sz: i ? 24 : 22 }), { jc: 'center', before: 0, after: i === kop.length - 1 ? 240 : 0 })));
  const nomor = S.nomor || '……/……/……/……';
  if (o.lampiranSaja) return isiLampiranMemo(S, out, nomor);   // nomor diisi fakultas
  if (o.konsep) out.push(para(run('KONSEP — belum ditandatangani; nomor diberikan saat disahkan', { b: true, sz: 18, warna: 'C00000' }), { jc: 'center', after: 200 }));
  if (sk) {
    out.push(para(run('KEPUTUSAN', { b: true, sz: 26 }), { jc: 'center', after: 40 }));
    out.push(para(run(`${(pt.sebutan || PENANDATANGAN.dekan).toUpperCase()}`, { b: true }), { jc: 'center', after: 40 }));
    out.push(para(run(`NOMOR ${nomor}`, { b: true }), { jc: 'center', after: 160 }));
    out.push(para(run('TENTANG', { b: true }), { jc: 'center', after: 40 }));
    out.push(para(run(String(S.perihal || '').toUpperCase(), { b: true }), { jc: 'center', after: 240 }));
  } else {
    out.push(para(run(`Nomor: ${nomor}`), { jc: 'left', before: 0, after: 0 }));
    out.push(para(run(`Perihal: ${S.perihal || ''}`), { jc: 'left', before: 0, after: 200 }));
    if (S.tujuan) {
      out.push(para(run('Kepada'), { jc: 'left', before: 0, after: 0 }));
      String(S.tujuan).split('\n').forEach(b => out.push(para(run(b), { jc: 'left', before: 0, after: 0 })));
      out.push(para('', { after: 120 }));
    }
  }
  String(S.isi || '').split('\n').forEach(b => out.push(teks(b)));
  const dosen = S.dosen || [], rincian = Array.isArray(S.rincian) ? S.rincian : [];
  if (dosen.length && !rincian.length) {
    out.push(para(run(sk ? 'Lampiran: daftar nama' : 'Daftar nama', { b: true }), { jc: 'left', before: 200, after: 80 }));
    out.push(tabel([['No', 'Nama', 'NIDN'], ...dosen.map((d, i) => [String(i + 1), d.nama || '', d.nidn || ''])]));
  }
  // Tanda tangan (rata kanan): tanggal, jabatan, QR, nama, NIP.
  const kanan = (isi, x = {}) => para(isi, { jc: 'right', before: 0, after: 0, ...x });
  out.push(kanan(run(sk ? `Ditetapkan pada tanggal ${S.tanggal ? tglPanjang(S.tanggal) : '……'}` : (S.tanggal ? tglPanjang(S.tanggal) : '……')), { before: 360 }));
  out.push(kanan(run(pt.sebutan || PENANDATANGAN[pt.jabatan] || '')));
  out.push(o.qr ? kanan(gambar('rIdQR', 1080000, 1080000, 1, 'QR'), { before: 80, after: 80 }) : kanan(run(''), { after: 720 }));
  out.push(kanan(run(pt.nama || '(……………………………)', { b: true })));
  if (pt.nip) out.push(kanan(run(`NIP ${pt.nip}`)));
  if (o.url && o.qr) out.push(para(run(`Ditandatangani secara elektronik melalui situs program studi. Periksa keaslian dengan memindai kode QR atau membuka ${o.url}`,
    { i: true, sz: 16, warna: '555555' }), { before: 300 }));
  // 209: lampiran bertabel di halaman baru (SK pengajaran dari Penyusunan kelas); ikut terverifikasi karena bagian dari surat.sah.
  if (rincian.length) {
    const t = (x, o = {}) => para(run(x, { b: true, ...o }), { jc: 'left', before: 0, after: 0 });
    out.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    out.push(t('LAMPIRAN'));
    out.push(t(sk ? `KEPUTUSAN ${(pt.sebutan || PENANDATANGAN.dekan).toUpperCase()}` : 'SURAT'));
    out.push(t(`NOMOR ${nomor}`));
    out.push(t(sk ? `TENTANG ${String(S.perihal || '').toUpperCase()}` : `PERIHAL ${S.perihal || ''}`, {}));
    out.push(para('', { after: 120 }));
    out.push(tabelLampiran(rincian));
    const r = ringkasRincian(rincian);
    out.push(para(run(`Jumlah: ${teksRingkas(r)}.`, { sz: 18 }), { jc: 'left', before: 0, after: 0 }));
    out.push(kanan(run(pt.sebutan || PENANDATANGAN[pt.jabatan] || ''), { before: 360 }));
    out.push(kanan(run(''), { after: 600 }));
    out.push(kanan(run(pt.nama || '(……………………………)', { b: true })));
    if (pt.nip) out.push(kanan(run(`NIP ${pt.nip}`)));
  }
  return out.join('');
}
/** 278: lampiran SK untuk memo ke fakultas (tanpa badan SK, tanpa tanda tangan): tabel rincian, atau daftar nama. */
function isiLampiranMemo(S, out, nomor){
  const t = (x, o = {}) => para(run(x, { b: true, ...o }), { jc: 'left', before: 0, after: 0 });
  const rincian = Array.isArray(S.rincian) ? S.rincian : [], dosen = S.dosen || [];
  out.push(t('LAMPIRAN'));
  out.push(t(`KEPUTUSAN ${PENANDATANGAN.dekan.toUpperCase()}`));
  out.push(t(`NOMOR ${nomor}`));
  out.push(t(`TENTANG ${String(S.perihal || '').toUpperCase()}`));
  out.push(para('', { after: 120 }));
  if (rincian.length) {
    out.push(tabelLampiran(rincian));
    out.push(para(run(`Jumlah: ${teksRingkas(ringkasRincian(rincian))}.`, { sz: 18 }), { jc: 'left', before: 0, after: 0 }));
  } else if (dosen.length) {
    out.push(tabel([['No', 'Nama', 'NIDN'], ...dosen.map((d, i) => [String(i + 1), d.nama || '', d.nidn || ''])]));
  } else out.push(teks('(Belum ada nama dosen.)'));
  return out.join('');
}
/** Word surat (Blob). qrPng = Uint8Array PNG kode QR alamat verifikasi, atau null. */
export const buatSurat = (S, o, qrPng = null) => buatDocx(isiSurat(S, { ...o, qr: !!qrPng }), { gambar: qrPng ? [{ rid: 'rIdQR', png: qrPng }] : [] });
export const namaBerkasSurat = S => `${S.jenis === 'sk' ? 'SK' : 'Surat'}_${String(S.nomor || 'konsep').replace(/[^\w]+/g, '-')}_${String(S.perihal || '')
  .normalize('NFD').replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50)}.docx`;
/** Alamat verifikasi (isi QR) dari alamat halaman ruang kerja saat ini. */
export const urlVerifikasi = (kode, dasar) => new URL(`verifikasi-surat.html?k=${kode}`, dasar).href;

/**
 * Tugas untuk Tugas saya. xs = surat yang terbaca (status diajukan/dikembalikan) dengan surat_jenis.penandatangan;
 * tanda = {kaprodi, dekan} boolean (penandatangan aktif), kelola = admin/Kaprodi.
 */
export function tugasSurat(xs, { tanda = {}, kelola = false } = {}){
  const out = [];
  for (const s of xs || []) {
    const pj = s.penandatangan || s.surat_jenis?.penandatangan;
    if (s.status === 'diajukan' && tanda[pj]) out.push({ judul: `Tanda tangani: ${s.perihal}`, rinci: `${s.surat_jenis?.nama || s.jenis} menunggu pengesahan Anda.`, href: 'surat.html#tanda' });
    if (s.status === 'dikembalikan' && kelola) out.push({ judul: `Perbaiki surat: ${s.perihal}`, rinci: s.catatan ? `Catatan: ${s.catatan}` : 'Dikembalikan penandatangan.', href: 'surat.html#agenda' });
  }
  return out;
}

// SK sebagai berkas dosen (pemilik 2026-11-28, ide 2026-11-26 "SK bundel"): satu SK menyebut banyak dosen (dosen_ids);
// tiap dosen melihat, menyaring, dan menyalin tautannya untuk BKD/SISTER, dan SK masuk CV.
/** Tahun akademik dari tanggal surat (1 September s.d. 31 Agustus): 2026-09-01 -> 2026/2027. */
export const tahunAkademikSurat = t => { const y = +String(t).slice(0, 4), m = +String(t).slice(5, 7); return m >= 9 ? `${y}/${y + 1}` : `${y - 1}/${y}`; };
/** SK/surat yang menyebut dosen: disahkan dan arsip (opsional juga dibatalkan), terbaru dulu. */
export const skDosen = (xs, dosenId, { batal = false } = {}) => (xs || [])
  .filter(s => (s.dosen_ids || []).includes(dosenId) && (['disahkan', 'arsip'].includes(s.status) || (batal && s.status === 'dibatalkan')))
  .sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')) || String(b.nomor || '').localeCompare(String(a.nomor || '')));
/**
 * Tautan untuk BKD/SISTER: berkas akhir bertanda tangan (arsip_url) bila ada; selain itu halaman verifikasi QR (disahkan);
 * null bila tidak ada keduanya (arsip tanpa berkas) atau surat dibatalkan.
 */
export function tautanSister(s, dasar){
  if (!s || s.status === 'dibatalkan') return null;
  if (s.arsip_url) return s.arsip_url;
  return s.status === 'disahkan' && s.kode_verifikasi ? urlVerifikasi(s.kode_verifikasi, dasar) : null;
}
/** Saring daftar SK: ta = tahun akademik ('' semua), jenis ('' semua), cari di nomor/perihal; kategori dan semester (203)
 *  ('' semua; pemilik 2026-11-29: cari SK per tahun, semester, dan jenis SK). */
export const saringSk = (xs, { ta = '', jenis = '', cari = '', kategori = '', semester = '' } = {}) => {
  const q = cari.trim().toLowerCase();
  return (xs || []).filter(s => (!ta || (s.tanggal && tahunAkademikSurat(s.tanggal) === ta)) && (!jenis || s.jenis === jenis)
    && (!kategori || s.kategori === kategori) && (!semester || s.semester === semester)
    && (!q || `${s.nomor || ''} ${s.perihal || ''}`.toLowerCase().includes(q)));
};

// Kategori dan semester SK (203, pemilik 2026-11-28): SK pengajaran -> Mata kuliah saya; pembimbing/penguji TA -> Bimbingan TA.
export const KATEGORI_SK = { pengajaran: 'SK pengajaran', pembimbing_ta: 'SK pembimbing TA', penguji_ta: 'SK penguji TA',
  pembimbing_kp: 'SK pembimbing KP', panitia: 'SK panitia/tim', lainnya: 'Lainnya' };
/** SK dosen pada kategori tertentu; bila ta/semester diberikan, hanya SK semester itu (SK tanpa semester tidak ikut). */
export const skKategori = (xs, dosenId, kategori, { ta = null, semester = null } = {}) => skDosen(xs, dosenId)
  .filter(s => kategori.includes(s.kategori) && (!ta || s.tahun_akademik === ta) && (!semester || s.semester === semester));
/** SK pengajaran per kelas (pemilik 2026-11-29): SK yang lampirannya (rincian, 209) memuat baris dosen ini untuk kode MK dan kelas itu. */
const samaK = (a, b) => String(a ?? '').trim().toUpperCase() === String(b ?? '').trim().toUpperCase();
export const skKelas = (xs, dosenId, kodeMk, kelas) => (xs || []).filter(s => (s.rincian || [])
  .some(r => r.dosen_id === dosenId && samaK(r.kode_mk, kodeMk) && samaK(r.kelas, kelas)));
const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Daftar SK ringkas dengan tombol Salin tautan (data-salin-sk); pasang dengan pasangSalinSk. */
export const htmlDaftarSk = (xs, dasar) => `<ul style="margin:4px 0;padding-left:18px">${xs.map(s => {
  const u = tautanSister(s, dasar);
  return `<li><b>${escH(s.perihal)}</b> <span style="color:var(--muted);font-size:13px">${escH([s.nomor, s.tanggal, s.semester && `${s.semester} ${s.tahun_akademik}`].filter(Boolean).join(' · '))}</span>
    ${u ? ` <button type="button" class="b kecil btn ghost sm" data-salin-sk="${escH(u)}">Salin tautan</button>` : ''}</li>`; }).join('')}</ul>`;
export function pasangSalinSk(akar){
  akar.querySelectorAll('[data-salin-sk]').forEach(b => { b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.salinSk); b.textContent = 'Tersalin'; } catch { prompt('Salin tautan ini:', b.dataset.salinSk); } }; });
}

/** Rekap per tahun x jenis: terbit (disahkan + arsip) dan dibatalkan. */
export function rekapSurat(xs, jenis = []){
  const nama = k => jenis.find(j => j.kode === k)?.nama || k, per = new Map();
  for (const s of xs || []) {
    if (!['disahkan', 'arsip', 'dibatalkan'].includes(s.status) || !s.tanggal) continue;
    const k = `${String(s.tanggal).slice(0, 4)}|${s.jenis}`;
    if (!per.has(k)) per.set(k, { tahun: +String(s.tanggal).slice(0, 4), jenis: s.jenis, nama: nama(s.jenis), terbit: 0, batal: 0 });
    per.get(k)[s.status === 'dibatalkan' ? 'batal' : 'terbit'] += 1;
  }
  return [...per.values()].sort((a, b) => b.tahun - a.tahun || a.nama.localeCompare(b.nama, 'id'));
}

// Cari SK lintas dosen (pemilik 2026-11-29: semua dosen boleh mencari; patch 219 surat_baca_sk_dosen). jenisSk = kode jenis
// berurutan nomor 'sk'; hanya disahkan/arsip. o = { ta, semester, kategori, cari } ('' semua); cari di nomor, perihal, dan nama
// dosen yang disebut (namaDosen: id -> nama).
export function cariSkSemua(xs, jenisSk, o = {}, namaDosen = () => ''){
  const q = String(o.cari || '').trim().toLowerCase();
  return (xs || []).filter(s => jenisSk.has(s.jenis) && ['disahkan', 'arsip'].includes(s.status)
      && (!o.ta || (s.tahun_akademik || (s.tanggal ? tahunAkademikSurat(s.tanggal) : '')) === o.ta)
      && (!o.semester || s.semester === o.semester) && (!o.kategori || s.kategori === o.kategori)
      && (!q || [s.nomor, s.perihal, ...(s.dosen_ids || []).map(namaDosen)].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')) || String(b.nomor || '').localeCompare(String(a.nomor || '')));
}

// ---------- 278 (pemilik 2026-12-10): nama dosen dari PDF SK, lampiran dari Excel, SK per mahasiswa ----------
/** Teks untuk pencocokan nama: huruf kecil tanpa aksen, selain huruf/angka jadi satu spasi. */
export const normalNama = t => ' ' + String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
/**
 * Dosen yang disebut di teks SK: nama lengkap (tanpa gelar, kolom nama) muncul utuh, atau NIDN/NIDK (8-10 angka) muncul.
 * Nama satu kata tidak dicocokkan (terlalu mudah keliru). -> [{ id, nama, lewat: 'nama'|'nidn' }]
 */
export function namaDosenDariTeks(teks, dosen = []){
  const t = normalNama(teks), angka = ' ' + String(teks ?? '').replace(/\D+/g, ' ') + ' ';
  const out = [];
  for (const d of dosen) {
    const n = normalNama(d.nama).trim(), nidn = String(d.nidn ?? '').trim();
    if (n.split(' ').length >= 2 && t.includes(' ' + n + ' ')) out.push({ id: d.id, nama: d.nama_gelar || d.nama, lewat: 'nama' });
    else if (/^\d{8,10}$/.test(nidn) && angka.includes(' ' + nidn + ' ')) out.push({ id: d.id, nama: d.nama_gelar || d.nama, lewat: 'nidn' });
  }
  return out;
}
/** (PDF dari Word memecah tanda hubung menjadi "UP - DKN3"; spasi itu dibuang, kecuali di bagian terakhir.)
 * Nomor SK dari teks PDF ("NOMOR: 12/SK/FT/2026" atau "Nomor 012/UP-FT/SK/XII/2026"); null bila tidak ada. */
export function nomorSkDariTeks(teks){
  const m = String(teks ?? '').match(/\bnomor\s*[:.]?\s*([A-Za-z0-9][A-Za-z0-9.\-]*(?:\s*\/\s*[A-Za-z0-9.]+(?:\s*-\s*[A-Za-z0-9.]+)*(?=\s*\/)|\s*\/\s*[A-Za-z0-9.\-]+)+)/i);
  return m ? m[1].replace(/\s+/g, '').slice(0, 120) : null;
}
const PDFJS_SK = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';   // sama dengan stempel-pdf.js
const PDFJS_SK_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
/** Seluruh teks PDF (maks. 30 halaman) dengan pdf.js; '' bila PDF hasil pindaian tanpa lapisan teks. */
export async function bacaTeksPdf(berkas, maksHalaman = 30){
  const pdfjs = await import(PDFJS_SK);
  pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_SK_WORKER;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await berkas.arrayBuffer()) }).promise;
  const bag = [];
  for (let i = 1; i <= Math.min(doc.numPages, maksHalaman); i++) {
    const isi = await (await doc.getPage(i)).getTextContent();
    bag.push(isi.items.map(x => x.str).join(' '));
  }
  return bag.join('\n');
}

/** Kolom templat lampiran SK (Excel). Baris pengajaran: kode MK + kelas; baris pembimbing/penguji: NIM + nama mahasiswa. */
export const KOLOM_LAMPIRAN = ['NIDN/NIDK', 'Nama dosen', 'Kode MK', 'Mata kuliah', 'Kelas', 'sks', 'Peran', 'NIM', 'Nama mahasiswa', 'Keterangan'];
export const templatLampiran = () => [KOLOM_LAMPIRAN,
  ['0312345678', 'Nama Dosen Contoh', 'SI2101', 'Mekanika Tanah', 'A', '3', '', '', '', 'hapus baris contoh ini'],
  ['0312345678', 'Nama Dosen Contoh', '', '', '', '', 'Pembimbing 1', '105219001', 'Nama Mahasiswa Contoh', 'hapus baris contoh ini']];
const kunciKolom = h => normalNama(h).trim();
/**
 * Baris Excel (SheetJS sheet_to_json header:1) -> { rincian, ids, galat }. Dosen dicocokkan lewat NIDN/NIDK, lalu nama
 * (tanpa gelar, utuh); baris contoh templat dan baris kosong dilewati. status(d) = DTPS/DT/DTT (kelas.js tandaGolongan).
 */
export function bacaLampiranExcel(rows = [], dosen = [], status = () => '') {
  const kepala = (rows[0] || []).map(kunciKolom), i = k => kepala.indexOf(kunciKolom(k));
  const hilang = ['NIDN/NIDK', 'Nama dosen'].filter(k => i(k) < 0);
  if (hilang.length) return { rincian: [], ids: [], galat: [`Kolom tidak ditemukan: ${hilang.join(', ')}. Pakai templat lampiran.`] };
  const sel = (r, k) => (i(k) < 0 ? '' : String(r[i(k)] ?? '').trim());
  const rincian = [], galat = [];
  rows.slice(1).forEach((r, n) => {
    if (!(r || []).some(v => String(v ?? '').trim()) || /hapus baris contoh/i.test(sel(r, 'Keterangan'))) return;
    const nidn = sel(r, 'NIDN/NIDK').replace(/\s+/g, ''), nama = sel(r, 'Nama dosen');
    const d = (nidn && dosen.find(x => String(x.nidn ?? '').trim() === nidn))
      || (nama && dosen.find(x => normalNama(x.nama).trim() === normalNama(nama).trim()))
      || (nama && namaDosenDariTeks(nama, dosen).length === 1 && dosen.find(x => x.id === namaDosenDariTeks(nama, dosen)[0].id));
    if (!d) { galat.push(`Baris ${n + 2}: dosen "${nama || nidn}" tidak ada di daftar dosen.`); return; }
    const sks = sel(r, 'sks');
    rincian.push({ dosen_id: d.id, nama: d.nama_gelar || d.nama, nidn: /^LUAR-/i.test(d.nidn || '') ? '' : (d.nidn || ''),
      status: status(d) || 'DTPS', kode_mk: sel(r, 'Kode MK').toUpperCase(), mk: sel(r, 'Mata kuliah'), kelas: sel(r, 'Kelas'),
      sks: sks === '' || Number.isNaN(+sks) ? null : +sks, peran: sel(r, 'Peran'), nim: sel(r, 'NIM'), mhs: sel(r, 'Nama mahasiswa'),
      ket: sel(r, 'Keterangan') });
  });
  if (!rincian.length && !galat.length) galat.push('Tidak ada baris lampiran (baris contoh templat dilewati).');
  if (rincian.length > 1000) galat.push('Lampiran paling banyak 1000 baris.');
  return { rincian, ids: [...new Set(rincian.map(x => x.dosen_id))], galat };
}
/** SK yang lampirannya memuat mahasiswa NIM ini (dosenId null = dosen mana pun, untuk Koordinator TA). */
export const skMahasiswa = (xs, nim, dosenId = null) => (xs || []).filter(s => (s.rincian || [])
  .some(r => samaK(r.nim, nim) && String(r.nim ?? '').trim() && (!dosenId || r.dosen_id === dosenId)));

// ---------- SK tim/panitia (pemilik 2026-12-17): ketua, sekretaris, anggota per dosen ----------
// Disimpan di surat.rincian (209), satu baris per orang: { dosen_id, nama, nidn, nip, status, peran }; tanpa patch SQL.
/** Peran di SK tim/panitia, urut tampil. Peran lain (dari Excel atau SK lama) tetap dipertahankan. */
export const PERAN_TIM = ['Penanggung jawab', 'Pengarah', 'Ketua', 'Wakil ketua', 'Sekretaris', 'Bendahara', 'Koordinator', 'Anggota'];
const urutPeran = p => { const i = PERAN_TIM.findIndex(x => x.toLowerCase() === String(p || '').toLowerCase()); return i < 0 ? PERAN_TIM.length - 1.5 : i; };
/** Lampiran berupa susunan tim: ada peran, tanpa mata kuliah, kelas, atau mahasiswa. */
export const rincianTimkah = r => Array.isArray(r) && r.some(x => x.peran) && r.every(x => !x.kode_mk && !x.mk && !x.kelas && !x.nim && !x.mhs);
/** Susunan tim terurut (ketua dulu); [] bila lampirannya bukan susunan tim. */
export const susunanTim = s => (rincianTimkah(s?.rincian) ? [...s.rincian].sort((a, b) => urutPeran(a.peran) - urutPeran(b.peran)) : []);
/** Peran satu dosen di SK tim ('' bila tidak ada). */
export const peranSk = (s, dosenId) => [...new Set(susunanTim(s).filter(r => r.dosen_id === dosenId).map(r => r.peran).filter(Boolean))].join(', ');
/** Baris rincian dari dosen yang dicentang; keterangan lama dipertahankan. peran = Map id -> peran (kosong = Anggota). */
export const rincianTim = (ids, peran, dosen = [], lama = []) => ids.map(id => {
  const d = dosen.find(x => x.id === id) || {}, l = (lama || []).find(r => r.dosen_id === id);
  return { dosen_id: id, nama: d.nama_gelar || d.nama || l?.nama || '', nidn: /^LUAR-/i.test(d.nidn || '') ? '' : (d.nidn || ''), nip: d.nip || '',
    peran: peran.get(id) || 'Anggota', ...(l?.ket ? { ket: l.ket } : {}) };
}).sort((a, b) => urutPeran(a.peran) - urutPeran(b.peran));
/**
 * Baris susunan tim dari teks PDF SK: "1. Dr. Nama, M.T. 119001/0312345678 Ketua". Dicari sesudah kepala kolom peran di lampiran,
 * atau sesudah kata Lampiran terakhir. -> [{ id (null = tidak ada di daftar dosen), nama, peran }]
 */
export function barisTimDariTeks(teks, dosen = []){
  let t = String(teks ?? '').replace(/\s+/g, ' ');
  const akhir = re => { let m, i = -1; while ((m = re.exec(t))) i = m.index + m[0].length; return i; };
  let i = akhir(/(?:tanggung jawab|kedudukan|jabatan(?: dalam tim)?|peran|posisi)\s+(?=1\s*\.?\s)/gi);
  if (i < 0) i = akhir(/\blampiran\b/gi);
  if (i < 0) return [];
  t = t.slice(i);
  const re = /(?:^|\s)\d{1,3}\s*\.?\s+(\D.{2,159}?)\s+(penanggung jawab|pengarah|wakil ketua|ketua|sekretaris|bendahara|koordinator|anggota)(?![a-z])/gi;
  const out = [];
  let m;
  while ((m = re.exec(t))) {
    const isi = m[1].trim(), nama = isi.replace(/\s+[\d-][\d\s\/.-]*$/, '').trim();
    const kata = normalNama(nama).trim().split(' ');
    let xs = namaDosenDariTeks(isi, dosen);
    // Nama satu kata (tanpa NIDN yang cocok): hanya di dalam baris tabel, dan hanya bila satu dosen saja.
    if (!xs.length) xs = dosen.filter(d => { const n = normalNama(d.nama).trim(); return n.length >= 4 && !n.includes(' ') && kata.includes(n); });
    out.push({ id: xs.length === 1 ? xs[0].id : null, nama, peran: PERAN_TIM.find(p => p.toLowerCase() === m[2].toLowerCase()) });
  }
  return out;
}
/** Tanggal SK dari teks PDF ("Tanggal : 17 Desember 2026" atau "pada tanggal 17 Desember 2026" sesudah Ditetapkan); null bila tidak ada. */
export function tanggalSkDariTeks(teks){
  const t = String(teks ?? '').replace(/\s+/g, ' '), bln = BULAN.join('|');
  const m = t.match(new RegExp(`\\btanggal\\s*:\\s*(\\d{1,2})\\s+(${bln})\\s+(\\d{4})`, 'i'))
    || t.match(new RegExp(`\\bditetapkan\\b.{0,60}?\\btanggal\\s*:?\\s*(\\d{1,2})\\s+(${bln})\\s+(\\d{4})`, 'i'));
  if (!m || +m[1] < 1 || +m[1] > 31) return null;
  return `${m[3]}-${String(BULAN.findIndex(b => b.toLowerCase() === m[2].toLowerCase()) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}
/**
 * Perihal SK dari judulnya: teks sesudah TENTANG sampai nama fakultas/universitas, "Dengan rahmat", atau Menimbang, ditulis huruf
 * besar di awal kata (singkatan umum tetap). null bila tidak ada; admin memeriksa sebelum menyimpan.
 */
export function perihalSkDariTeks(teks){
  const m = String(teks ?? '').replace(/\s+/g, ' ').match(/\bTENTANG\s+(.{3,300}?)\s+(?:FAKULTAS|UNIVERSITAS|DENGAN RAHMAT|DEKAN|REKTOR|MENIMBANG|Menimbang)\b/);
  if (!m || m[1] !== m[1].toUpperCase()) return null;   // judul SK huruf besar semua; "tentang" di badan surat tidak dipakai
  const tetap = /^(TA|KP|PKM|MK|MKU|S1|S2|MBKM|LAM|LED|LKPS|GKM|SPMI|CPL|RPS|[IVX]+)$/, kecil = /^(DAN|DI|KE|PADA|UNTUK|DARI|DALAM|YANG|ATAU)$/;
  return m[1].split(' ').map((w, i) => (tetap.test(w) ? w : i && kecil.test(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase())).join(' ').replace(/[\s,.;:]+$/, '');
}
/** Ringkasan hasil baca susunan tim untuk pesan di formulir ('' bila tidak ada baris). */
export function pesanTim(baris = []){
  if (!baris.length) return '';
  const asing = baris.filter(b => !b.id);
  return ` Susunan tim terbaca: ${baris.length} baris.${asing.length ? ` Tidak ada di daftar dosen, jadi tidak tercatat: ${asing.map(b => `${b.nama} (${b.peran})`).join(', ')}.` : ''}`;
}
/**
 * Pemilih peran di formulir SK. o = { ids(): dosen dicentang, dosen(): daftar dosen, aktif(): tampil?, awal: rincian lama }.
 * -> { gambar(), setel(baris dari PDF), rincian() }. Panggil gambar() tiap centang atau kategori berubah.
 */
export function pasangPeranTim(wadah, o){
  const peran = new Map((o.awal || []).filter(r => r.peran && !r.nim).map(r => [r.dosen_id, r.peran]));
  const catatan = () => {
    const p = o.ids().map(id => peran.get(id) || 'Anggota'), el = wadah.querySelector('[data-catatan-tim]');
    if (el) el.textContent = !p.includes('Ketua') ? 'Belum ada ketua.' : p.filter(x => x === 'Ketua').length > 1 ? 'Ketua lebih dari satu; periksa lagi.' : '';
  };
  const gambar = () => {
    wadah.hidden = !o.aktif();
    if (wadah.hidden) { wadah.innerHTML = ''; return; }
    const xs = o.ids().map(id => o.dosen().find(d => d.id === id)).filter(Boolean);
    wadah.innerHTML = `<div class="ket">Peran di tim: tampil di Surat dan SK saya, BKD saya, dan CV tiap dosen.</div>${xs.length
      ? `<table class="ds peran-tim" style="width:auto"><tbody>${xs.map(d => { const p = peran.get(d.id) || 'Anggota', ops = PERAN_TIM.includes(p) ? PERAN_TIM : [...PERAN_TIM, p];
        return `<tr><td>${escH(d.nama_gelar || d.nama)}</td><td><select data-peran-tim="${escH(d.id)}" aria-label="Peran ${escH(d.nama)}">${
          ops.map(x => `<option${x === p ? ' selected' : ''}>${escH(x)}</option>`).join('')}<option value="__lain">Tulis sendiri…</option></select></td>${
          o.lepas ? `<td><button type="button" class="b kecil" data-lepas-tim="${escH(d.id)}" aria-label="Keluarkan ${escH(d.nama)} dari tim">Keluarkan</button></td>` : ''}</tr>`; }).join('')}</tbody></table>
        <div class="ket" data-catatan-tim role="status"></div>` : '<div class="ket">Centang dosennya dulu.</div>'}`;
    wadah.querySelectorAll('[data-peran-tim]').forEach(s => { s.onchange = () => {
      const id = s.dataset.peranTim;
      if (s.value !== '__lain') { peran.set(id, s.value); return catatan(); }
      const t = (prompt('Peran di tim (mis. Penyusun Kriteria 1):') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (t) peran.set(id, t);
      gambar();
    }; });
    wadah.querySelectorAll('[data-lepas-tim]').forEach(b => { b.onclick = () => { o.lepas(b.dataset.lepasTim); gambar(); }; });
    catatan();
  };
  return { gambar, setel: baris => { for (const b of baris) if (b.id) peran.set(b.id, b.peran); gambar(); },
    rincian: () => { const r = rincianTim(o.ids(), peran, o.dosen(), o.awal); return r.length ? r : null; } };
}
/** Tabel lampiran Word: susunan tim (No, Nama, NIP/NIDN, Tanggung jawab) atau lampiran per kelas/mahasiswa. */
const tabelLampiran = r => (rincianTimkah(r)
  ? tabel([['No', 'Nama', 'NIP/NIDN', 'Tanggung jawab'], ...susunanTim({ rincian: r }).map((x, i) => [String(i + 1), x.nama || '',
    [x.nip, x.nidn].filter(Boolean).join('/'), [x.peran, x.ket].filter(Boolean).join('; ')])], [6, 44, 26, 24])
  : tabel(barisLampiran(r), [4, 21, 12, 7, 22, 6, 6, 20]));
