/* =====================================================================
   HAPUS BERKAS — admin membuang berkas bukti ke Sampah Drive prodi
   (keputusan pemilik 2026-11-03). Dipakai karya.html (bukti karya),
   input-butir.html (pustaka dokumen), panel-bukti.js (bukti butir), dan
   data-prodi.html (bukti per baris).

   Apps Script (Code.gs, kind 'hapus') memeriksa peran admin dan hanya
   membuang berkas di dalam folder bukti prodi; tautan lain (DOI, halaman
   jurnal, folder) dilewati tanpa galat. Berkas Drive di luar folder prodi
   ditolak Apps Script; di sini penolakan itu diperlakukan sebagai "tidak
   dibuang", jadi catatannya tetap terhapus (pemilik 2026-11-15). Berkas di Sampah masih bisa
   dipulihkan 30 hari dari Google Drive akun prodi.

   Urutan pemakaian: buang berkas DULU, baru hapus catatannya; bila
   pembuangan gagal, catatan dibiarkan supaya bisa dicoba lagi.

   Berkas yang dipakai bersama (31-patch-sidik-berkas.sql: berkas yang sama
   ditautkan, tidak diunggah ulang) TIDAK dibuang selama tautannya masih
   dirujuk lebih dari satu catatan: hanya catatan pemanggil yang dihapus.
   ===================================================================== */
import { jumlahRujukan } from './sidik-berkas.js?v=df37d0b5';

export async function buangBerkas(sb, url){
  const U = String(window.UPLOAD_URL || '').trim();
  if (!U || !url) return { ok: true, dibuang: false };
  // > 1: catatan pemanggil + catatan lain. null: patch 31 belum ada.
  const n = await jumlahRujukan(sb, url);
  if (n !== null && n > 1) return { ok: true, dibuang: false, alasan: 'masih dipakai di tempat lain' };
  const { data: { session } } = await sb.auth.getSession();
  if (!session) throw new Error('Sesi masuk habis. Muat ulang halaman lalu masuk lagi.');
  // text/plain: tanpa preflight CORS (tidak dilayani Apps Script).
  const res = await fetch(U, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ token: session.access_token, kind: 'hapus', url }) });
  const out = await res.json();
  // Berkas Drive di luar folder bukti prodi (mis. Drive pribadi dosen): Apps Script sengaja tidak
  // menyentuhnya. Bukan galat bagi pemanggil: berkas dibiarkan, catatannya tetap boleh dihapus.
  if (!out.ok && /di luar folder bukti/i.test(out.error || ''))
    return { ok: true, dibuang: false, alasan: 'di luar folder bukti prodi' };
  if (!out.ok) {
    if (/tidak dikenal|Pilih tahun/.test(out.error || ''))
      throw new Error('Apps Script di akun prodi belum diperbarui untuk menghapus berkas. ' +
                      'Lihat apps-script/README.md, bagian "Memperbarui kode".');
    throw new Error(out.error || 'Berkas gagal dibuang.');
  }
  return out;
}

// Buang beberapa berkas berurutan; berhenti pada galat pertama.
export async function buangSemua(sb, urls){
  let n = 0;
  for (const u of urls.filter(Boolean)) {
    const out = await buangBerkas(sb, u);
    if (out.dibuang) n++;
  }
  return n;
}

// Bukti profil yang lepas (pemilik 2026-11-13: berkas yang diganti ikut dibuang). Hanya berkas yang
// tidak dirujuk catatan lain (jumlah_rujukan 0; tidak diketahui = tidak dibuang), karena bukti profil
// bisa memakai ulang berkas bukti karya. Admin: kind 'hapus'; pemilik: 'buang_milik'. Kegagalan
// diabaikan: berkas yang tertinggal tetap terlihat di Rapikan berkas.
export async function buangBuktiLepas(sb, urls, { milik = false } = {}){
  const U = String(window.UPLOAD_URL || '').trim();
  const xs = [...new Set((urls || []).map(u => String(u || '').trim()).filter(Boolean))];
  if (!U || !xs.length) return 0;
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return 0;
  let n = 0;
  for (const url of xs) {
    const r = await jumlahRujukan(sb, url);
    if (r === null || r > 0) continue;
    try {
      const res = await fetch(U, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ token: session.access_token, kind: milik ? 'buang_milik' : 'hapus', url }) });
      const out = await res.json();
      if (out.ok && out.dibuang) n++;
    } catch (e) { /* dibiarkan: Rapikan berkas menemukannya nanti */ }
  }
  return n;
}

/**
 * Lepas PDF SK (pemilik 2026-12-17: bukti SK bisa dihapus dan diganti): catatan pustaka jenis sk dengan tautan itu dihapus dan
 * berkasnya dibuang ke Sampah Drive. Tidak disentuh bila masih dipakai surat lain atau bukti lain. surat = [{id, arsip_url,
 * lampiran_url}], id = surat yang melepas. -> { dibuang, alasan }. Galat Drive (mis. jaringan) dilempar: pemanggil berhenti dulu.
 */
export async function lepasBerkasSk(sb, url, surat = [], id = null, buang = buangBerkas){
  if (!url) return { dibuang: false, alasan: '' };
  if (surat.some(s => s.id !== id && (s.arsip_url === url || s.lampiran_url === url))) return { dibuang: false, alasan: 'masih dipakai surat lain' };
  const { data, error } = await sb.from('dokumen').select('id').eq('jenis', 'sk').eq('url', url);
  if (error) throw new Error('Pustaka dokumen gagal dibaca: ' + error.message);
  const ids = (data || []).map(d => d.id), n = await jumlahRujukan(sb, url);
  if (n === null) return { dibuang: false, alasan: 'pemakaian berkas tidak bisa diperiksa' };
  if (n > ids.length) return { dibuang: false, alasan: 'masih dipakai sebagai bukti lain' };
  if (ids.length) {   // bukti butir yang menautkan dokumen ini ikut terhapus bila dokumennya dihapus
    const b = await sb.from('butir_bukti').select('id').in('dokumen_id', ids).limit(1);
    if (b.error || (b.data || []).length) return { dibuang: false, alasan: 'masih dipakai sebagai bukti butir akreditasi' };
  }
  let r;
  try { r = await buang(sb, url); }
  catch (e) {
    if (!/khusus peran admin/i.test(e.message || '')) throw e;
    r = { dibuang: false, alasan: 'hanya admin yang bisa membuang berkas di Drive' };
  }
  if (r.dibuang && ids.length) {
    const h = await sb.from('dokumen').delete().in('id', ids);
    if (h.error) throw new Error('Berkas sudah dibuang, tetapi catatan pustakanya gagal dihapus: ' + h.error.message);
  }
  return { dibuang: !!r.dibuang, alasan: r.alasan || '' };
}

export const PESAN_SAMPAH = 'Berkas dipindah ke Sampah Drive prodi (bisa dipulihkan 30 hari).';

// Foto prestasi yang tampil di situs publik (pemilik 2026-11-21: foto prestasi mahasiswa sempat hilang dari situs karena
// baris buktinya terhapus di Data prodi). Sama dengan syarat halaman_publik.prestasi_publik: prestasi terverifikasi, tidak
// disembunyikan, bukti berjenis 'foto'.
export const fotoPrestasiPublik = (tabel, baris, bukti) => tabel === 'lkps_prestasi_mahasiswa' && bukti?.jenis === 'foto'
  && (baris?.status ?? 'terverifikasi') === 'terverifikasi' && !baris?.sembunyikan_publik;
export const PERINGATAN_FOTO = 'PERHATIAN: foto ini sedang tampil di halaman publik Prestasi. Bila dilanjutkan, foto hilang dari '
  + 'situs pada pembangunan berikutnya (paling lama sejam) dan baru tampil lagi setelah diunggah ulang sebagai "Foto kegiatan".';
