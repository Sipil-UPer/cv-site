// Halaman satu mahasiswa bimbingan (pemilik 2026-12-15: "pembimbing bisa langsung klik mahasiswa bimbingannya, dimana bisa
// konfirmasi bimbingan dll"; "website ini memudahkan semua pihak"). Fungsi murni untuk mahasiswa-bimbingan.html dan uji.
// Sumber data sama dengan halaman lain: bimbingan_saya() (222), ta_bimbingan (175), kp_bimbingan, jadwal_ta (94),
// pengajuan_mahasiswa. Hak baca tetap diatur RLS; halaman ini hanya menyatukan tampilannya.
import { statusBimbingan } from './bimbingan-ta.js?v=19b55c55';

const baku = x => String(x ?? '').trim().toUpperCase();

/** NIM dari hash "#nim=104121010" (boleh bersama kunci lain, mis. "#nim=1&bagian=ta"); '' bila tidak ada. */
export function nimDariAlamat(hash){
  const m = /(?:^#|&)nim=(\d{1,15})(?=&|$)/.exec(String(hash || ''));
  return m ? m[1] : '';
}

/** Tautan ke halaman satu mahasiswa; '' bila NIM tidak sah (hanya angka, 1–15 digit). */
export function tautanMahasiswa(nim){
  const n = String(nim ?? '').trim();
  return /^\d{1,15}$/.test(n) ? `mahasiswa-bimbingan.html#nim=${n}` : '';
}

/** Tautan ke Pengajuan mahasiswa yang langsung tersaring ke NIM ini (pengajuan-mahasiswa.html membaca #cari=). */
export function tautanPengajuan(nim){
  const n = String(nim ?? '').trim();
  return /^\d{1,15}$/.test(n) ? `pengajuan-mahasiswa.html#cari=${n}` : 'pengajuan-mahasiswa.html';
}

/** Kata cari dari hash "#cari=..." (untuk Pengajuan mahasiswa); '' bila tidak ada. */
export function cariDariAlamat(hash){
  const m = /(?:^#|&)cari=([^&]*)/.exec(String(hash || ''));
  if (!m) return '';
  try { return decodeURIComponent(m[1]).trim().slice(0, 80); } catch { return ''; }
}

/**
 * Semua data satu mahasiswa dari baris-baris yang sudah dimuat.
 * data = keluaran bimbingan_saya(); catatanTA = baris ta_bimbingan; catatanKP = baris kp_bimbingan; jadwal = baris jadwal_ta;
 * pengajuan = baris pengajuan_mahasiswa; sayaId = id dosen yang masuk.
 * Menghasilkan { nim, nama, ta, kp, jadwal, catatanTA, catatanKP, menungguTA, menungguKP, pengajuan, pengajuanPerlu, saya }.
 * saya = true bila mahasiswa ini bimbingan dosen yang masuk (TA pembimbing 1/2 atau KP).
 */
export function susunMahasiswa({ nim, data = null, catatanTA = [], catatanKP = [], jadwal = [], pengajuan = [], sayaId = null, kini = new Date() } = {}){
  const N = baku(nim);
  const sama = x => baku(x) === N;
  const ta = (data?.ta || []).find(x => sama(x.nim)) || null;
  const kp = (data?.kp || []).filter(x => sama(x.nim));
  const peng = pengajuan.filter(p => sama(p.nim) && !['draf'].includes(p.status))
    .sort((a, b) => String(b.diperbarui || b.dibuat || '').localeCompare(String(a.diperbarui || a.dibuat || '')) || b.id - a.id);
  const jd = jadwal.filter(j => sama(j.nim) && j.status !== 'batal')
    .sort((a, b) => String(a.tanggal || '').localeCompare(String(b.tanggal || '')) || a.id - b.id);
  const urutCatatan = (a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')) || b.id - a.id;
  const ct = catatanTA.filter(c => sama(c.nim)).sort(urutCatatan);
  // Catatan KP terikat ke pengajuan KP (pengajuan_id); pengajuan KP mahasiswa ini dari bimbingan_saya atau daftar pengajuan.
  const idKP = new Set([...kp.map(k => k.id), ...peng.filter(p => p.jenis === 'kp').map(p => p.id)]);
  const ck = catatanKP.filter(c => idKP.has(c.pengajuan_id)).sort(urutCatatan);
  const tunggu = c => statusBimbingan(c, kini).kode === 'menunggu';
  const nama = ta?.nama || kp[0]?.nama || peng[0]?.nama || jd[0]?.nama_mahasiswa || '';
  return {
    nim: N, nama, ta, kp, jadwal: jd, catatanTA: ct, catatanKP: ck,
    menungguTA: ct.filter(tunggu), menungguKP: ck.filter(tunggu),
    pengajuan: peng,
    // Yang menunggu pemeriksaan saya sebagai pembimbing (status 'pembimbing' dan pembimbingnya saya).
    pengajuanPerlu: peng.filter(p => p.status === 'pembimbing' && (!sayaId || p.pembimbing_id === sayaId)),
    saya: !!ta || kp.length > 0,
  };
}

/** Jumlah hal yang menunggu tindakan saya untuk mahasiswa ini (untuk ringkasan di kepala halaman). */
export const jumlahPerlu = m => m.menungguTA.length + m.menungguKP.length + m.pengajuanPerlu.length;
