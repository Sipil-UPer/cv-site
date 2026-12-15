// Permintaan dosen ke admin prodi (285-patch-permintaan-dosen.sql, pemilik 2026-12-15): surat tugas dan surat lain, dengan
// undangan sebagai lampiran memo (memonya dibuat di Andin). Logika murni; halaman: permintaan-dosen.html.
import { bungkus, teksAman } from './form-yudisium.js?v=93a1fe35';

// Kode sama dengan CHECK di 285.
export const JENIS_PERMINTAAN = { surat_tugas: 'Surat tugas', surat_keterangan: 'Surat keterangan', surat_pengantar: 'Surat pengantar atau permohonan',
  lainnya: 'Lainnya' };
export const STATUS_PERMINTAAN = { draf: 'Draf', diajukan: 'Menunggu admin', diproses: 'Sedang diproses', dikembalikan: 'Perlu diperbaiki',
  selesai: 'Selesai', ditolak: 'Ditolak', dibatalkan: 'Dibatalkan' };
export const EKSTENSI = ['pdf', 'jpg', 'jpeg', 'png'];   // hanya yang bisa digabung menjadi PDF lampiran; sama dengan PERMINTAAN_EXT di Code.gs
export const PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';   // versi sama dengan insentif-pdf.js

const tgl = iso => new Date(String(iso).slice(0, 10) + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
/** "5 Januari 2027" atau "5 Januari 2027 s.d. 7 Januari 2027"; '' bila kosong. */
export const rentang = r => (!r?.mulai ? '' : !r.selesai || r.selesai === r.mulai ? tgl(r.mulai) : `${tgl(r.mulai)} s.d. ${tgl(r.selesai)}`);

/** Galat berkas ('' bila sah). */
export function periksaBerkas(f, maksMb = 20){
  const ext = (String(f?.name || '').match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  if (!EKSTENSI.includes(ext)) return `${f?.name || 'Berkas'}: hanya PDF, JPG, atau PNG. Berkas Word disimpan dulu sebagai PDF.`;
  if (!f.size) return `${f.name}: berkas kosong.`;
  if (f.size > maksMb * 1024 * 1024) return `${f.name}: paling besar ${maksMb} MB.`;
  return '';
}

/** Galat isian sebelum dikirim ('' bila lengkap); aturan sama dengan permintaan_dosen_kirim (285). n = jumlah lampiran. */
export function periksaIsian(x, n = 0){
  if (!JENIS_PERMINTAAN[x.jenis]) return 'Pilih jenis surat.';
  if (String(x.perihal || '').trim().length < 3) return 'Tulis perihal (paling sedikit 3 huruf).';
  if (x.mulai && x.selesai && x.selesai < x.mulai) return 'Tanggal selesai mendahului tanggal mulai.';
  if (x.jenis === 'surat_tugas') {
    if (!x.mulai) return 'Isi tanggal kegiatan untuk surat tugas.';
    if (!(x.dosen || []).length && !String(x.nama_lain || '').trim()) return 'Pilih siapa yang ditugaskan.';
    if (!n) return 'Unggah undangan atau surat permintaannya (lampiran memo).';
  } else if (!String(x.keterangan || '').trim()) return 'Jelaskan kebutuhan suratnya di Keterangan.';
  return '';
}

/** Tahap untuk dilacak: [{ label, keadaan: 'lewat'|'kini'|'nanti'|'henti' }]. */
export function tahapan(status){
  const T = ['Diajukan', 'Diproses admin', 'Selesai'];
  if (status === 'ditolak' || status === 'dibatalkan') return [{ label: T[0], keadaan: 'lewat' }, { label: STATUS_PERMINTAAN[status], keadaan: 'henti' }];
  if (status === 'dikembalikan') return [{ label: T[0], keadaan: 'lewat' }, { label: STATUS_PERMINTAAN.dikembalikan, keadaan: 'henti' }, { label: T[1], keadaan: 'nanti' }, { label: T[2], keadaan: 'nanti' }];
  const i = { draf: -1, diajukan: 0, diproses: 1, selesai: 2 }[status] ?? -1;
  return T.map((label, n) => ({ label, keadaan: n < i || status === 'selesai' ? 'lewat' : n === i ? 'kini' : 'nanti' }));
}

/** Rincian untuk disalin ke memo di Andin. dosen = [{ nama, nama_gelar, nip, nidn }]. */
export function teksMemo(r, dosen = []){
  const nama = dosen.map(d => `- ${d.nama_gelar || d.nama}${d.nip ? ` (NIP ${d.nip})` : d.nidn ? ` (NIDN ${d.nidn})` : ''}`);
  for (const l of String(r.nama_lain || '').split(/\n+/).map(s => s.trim()).filter(Boolean)) nama.push(`- ${l}`);
  return [`Permintaan: ${JENIS_PERMINTAAN[r.jenis] || r.jenis}`, `Perihal: ${r.perihal}`, r.penyelenggara && `Penyelenggara: ${r.penyelenggara}`,
    rentang(r) && `Tanggal: ${rentang(r)}`, r.tempat && `Tempat: ${r.tempat}`, nama.length && `Nama:\n${nama.join('\n')}`,
    r.keterangan && `Keterangan: ${r.keterangan}`].filter(Boolean).join('\n');
}

/** Urutan daftar: yang menunggu saya dulu, lalu tenggat terdekat, lalu terbaru. */
export function urutPermintaan(xs, pengelola = false){
  const giliran = r => (pengelola ? { diajukan: 0, diproses: 1 }[r.status] : { dikembalikan: 0, draf: 1, diproses: 2, diajukan: 2 }[r.status]) ?? 9;
  return [...xs].sort((a, b) => giliran(a) - giliran(b)
    || (giliran(a) < 9 ? String(a.dibutuhkan || '9999').localeCompare(String(b.dibutuhkan || '9999')) : 0) || b.id - a.id);
}

/** Tugas saya: pengelola -> yang menunggu dan sedang diproses; pengaju -> draf, dikembalikan, dan hasil yang belum dilihat. [{ judul, rinci, href, hari }] */
export function tugasPermintaan(xs, { pengelola = false, saya = null } = {}, kini = new Date()){
  const out = [], hari = iso => (iso ? Math.round((Date.parse(iso) - Date.parse(new Date(+kini + 7 * 3600e3).toISOString().slice(0, 10))) / 864e5) : null);
  for (const r of xs || []) {
    const href = `permintaan-dosen.html#p-${r.id}`, j = JENIS_PERMINTAAN[r.jenis] || 'Surat';
    const perlu = r.dibutuhkan ? `Dibutuhkan paling lambat ${tgl(r.dibutuhkan)}.` : '';
    if (pengelola && r.status === 'diajukan') out.push({ judul: `Permintaan ${j.toLowerCase()}: ${r.perihal}`, rinci: `Menunggu diproses. ${perlu}`.trim(), href, hari: hari(r.dibutuhkan) });
    else if (pengelola && r.status === 'diproses') out.push({ judul: `Selesaikan permintaan: ${r.perihal}`, rinci: `Unggah suratnya bila sudah terbit. ${perlu}`.trim(), href, hari: hari(r.dibutuhkan) });
    if (saya == null || r.diajukan_oleh !== saya) continue;
    if (r.status === 'draf') out.push({ judul: `Permintaan belum dikirim: ${r.perihal}`, rinci: 'Masih draf; lengkapi lalu kirim ke admin.', href, hari: null });
    if (r.status === 'dikembalikan') out.push({ judul: `Perbaiki permintaan: ${r.perihal}`, rinci: r.catatan ? `Catatan admin: ${r.catatan}` : 'Dikembalikan admin.', href, hari: null });
    if (['selesai', 'ditolak'].includes(r.status) && !r.dilihat) out.push({ judul: `${r.status === 'selesai' ? 'Surat sudah jadi' : 'Permintaan ditolak'}: ${r.perihal}`,
      rinci: r.catatan ? `Catatan admin: ${r.catatan}` : 'Buka untuk mengunduh suratnya.', href, hari: null });
  }
  return out;
}

const keBytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
/**
 * Satu PDF lampiran memo: PDF disalin apa adanya, gambar dipasang di halaman A4. berkas = [{ nama, mime, data(base64) }]; L = pdf-lib.
 * Hasil { bytes, gagal: [nama] }; berkas rusak atau terkunci diganti satu halaman keterangan, tidak dihilangkan diam-diam.
 */
export async function gabungLampiran(L, berkas){
  const doc = await L.PDFDocument.create(), f = await doc.embedFont(L.StandardFonts.Helvetica), gagal = [], A4 = [595.28, 841.89], M = 36;
  for (const b of berkas) {
    try {
      if (b.mime === 'application/pdf') {
        const src = await L.PDFDocument.load(keBytes(b.data));   // PDF terkunci = galat, jadi halaman keterangan
        for (const p of await doc.copyPages(src, src.getPageIndices())) doc.addPage(p);
      } else {
        const u = keBytes(b.data), g = u[0] === 0x89 ? await doc.embedPng(u) : await doc.embedJpg(u);
        const [w, h] = g.width > g.height ? [A4[1], A4[0]] : A4, k = Math.min((w - 2 * M) / g.width, (h - 2 * M) / g.height);
        doc.addPage([w, h]).drawImage(g, { x: (w - g.width * k) / 2, y: (h - g.height * k) / 2, width: g.width * k, height: g.height * k });
      }
    } catch (e) {
      gagal.push(b.nama);
      const hal = doc.addPage(A4); let y = A4[1] - 72;
      for (const t of bungkus(`Lampiran "${b.nama}" tidak bisa digabung (rusak atau terkunci kata sandi). Sertakan berkasnya terpisah.`, A4[0] - 144, s => f.widthOfTextAtSize(teksAman(s), 11))) {
        hal.drawText(teksAman(t), { x: 72, y, size: 11, font: f }); y -= 16; }
    }
  }
  return { bytes: await doc.save(), gagal };
}
export const namaLampiran = r => `Lampiran_Memo_${r.id}_${String(r.perihal || '').normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60)}.pdf`;

// ---------- Klaim insentif publikasi di daftar yang sama (pemilik 2026-12-15) ----------
// Hanya pelacakan: klaim dibuat di Karya saya dan diproses di insentif.html (163), supaya tidak ada dua jalur.
const LANGKAH_INS = ['Diklaim', 'Siap diajukan', 'Di fakultas', 'Disetujui', 'Cair'];
const DI_INS = { diklaim: 0, siap: 1, diajukan: 2, disetujui: 3, cair: 5 };   // 5 = semua langkah sudah lewat
export function tahapanInsentif(status){
  if (status === 'dikembalikan') return [{ label: 'Diklaim', keadaan: 'lewat' }, { label: 'Dikembalikan', keadaan: 'henti' },
    ...LANGKAH_INS.slice(1).map(label => ({ label, keadaan: 'nanti' }))];
  if (status === 'ditolak') return [...LANGKAH_INS.slice(0, 3).map(label => ({ label, keadaan: 'lewat' })), { label: 'Ditolak fakultas', keadaan: 'henti' }];
  const n = DI_INS[status] ?? 0;
  return LANGKAH_INS.map((label, i) => ({ label, keadaan: i < n ? 'lewat' : i === n ? 'kini' : 'nanti' }));
}
/** Bagian daftar: 'jalan', 'selesai' (cair), atau 'ditolak' (hanya di Semua). */
export const bagianInsentif = status => (status === 'cair' ? 'selesai' : status === 'ditolak' ? 'ditolak' : 'jalan');
/** Menunggu tindakan pengguna ini? Pengelola: periksa atau ajukan; pengklaim: perbaiki yang dikembalikan. */
export const giliranInsentif = (k, { pengelola = false, saya = null } = {}) =>
  (pengelola && ['diklaim', 'siap'].includes(k.status)) || (k.pengklaim_id === saya && k.status === 'dikembalikan');
export const tautanInsentif = (k, pengelola) => 'insentif.html' + (pengelola ? { diklaim: '#periksa', siap: '#siap' }[k.status] || '' : '');
/** Yang menunggu pengguna ini dulu, lalu klaim terbaru. */
export const urutInsentif = (xs, peran) => [...xs].sort((a, b) => giliranInsentif(b, peran) - giliranInsentif(a, peran)
  || String(b.diklaim_pada).localeCompare(String(a.diklaim_pada)));
