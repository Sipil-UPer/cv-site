// Berkas yudisium per periode (257-patch-yudisium-periksa-berkas.sql, pemilik 2026-12-03): rekap kelengkapan per mahasiswa,
// CSV/Excel untuk fakultas, dan id folder Google Drive fakultas. Fungsi murni (diuji tests/js/yudisium.test.mjs).
import { kelengkapanYudisium, BERKAS_YUDISIUM_BAWAAN } from './pengajuan-mhs.js?v=abae59f6';

/** id folder dari tautan Google Drive (sama dengan yudisium_folder_id di SQL); '' bila bukan tautan folder. */
export function folderIdDrive(url){
  const s = String(url || '').trim();
  if (!/^https:\/\/drive\.google\.com\/drive\/(u\/[0-9]+\/)?folders\/[A-Za-z0-9_-]{10,}([/?#]\S*)?$/.test(s)) return '';
  return s.match(/folders\/([A-Za-z0-9_-]{10,})/)[1];
}

/** Periode yang dipilih pengajuan (data.periode_id disimpan sebagai angka atau teks). */
export const periodePengajuan = p => (p?.data?.periode_id == null || p.data.periode_id === '' ? null : Number(p.data.periode_id));

/** Satu baris rekap per pengajuan yudisium: status per butir dan ringkasannya. */
export function rekapYudisium(xs = [], daftar = BERKAS_YUDISIUM_BAWAAN){
  return xs.map(p => {
    const berkas = (p.pengajuan_berkas || p.berkas || []).filter(b => b.url !== null);
    const k = kelengkapanYudisium(daftar, berkas);
    return { id: p.id, nim: p.nim, nama: p.nama, email: p.email, status: p.status, periode_id: periodePengajuan(p),
      butir: k.butir, wajib: k.wajib, benar: k.benar, menunggu: k.menunggu, ditolak: k.ditolak,
      lengkap: k.wajib > 0 && k.benar === k.wajib,
      belum: k.butir.filter(b => b.wajib && b.status !== 'benar').map(b => b.label) };
  }).sort((a, b) => String(a.nim).localeCompare(String(b.nim)));
}

/** Saringan tampilan admin. */
export const SARING_YUD = [['', 'Semua'], ['menunggu', 'Ada berkas menunggu diperiksa'], ['ditolak', 'Ada berkas ditolak'],
  ['belum', 'Belum lengkap'], ['lengkap', 'Lengkap']];
export function saringYudisium(rows, k){
  if (k === 'menunggu') return rows.filter(r => r.menunggu > 0);
  if (k === 'ditolak') return rows.filter(r => r.ditolak.length);
  if (k === 'belum') return rows.filter(r => !r.lengkap);
  if (k === 'lengkap') return rows.filter(r => r.lengkap);
  return rows;
}

const TEKS_STATUS = { benar: 'benar', menunggu: 'menunggu diperiksa', ditolak: 'ditolak', belum: 'belum ada' };

/** Lembar kelengkapan (Excel/CSV): satu baris per mahasiswa, satu kolom per butir wajib. */
export function lembarKelengkapan(rows, daftar = BERKAS_YUDISIUM_BAWAAN){
  const wajib = daftar.filter(d => d.wajib);
  const kepala = ['No', 'NIM', 'Nama', 'Kelengkapan', 'Berkas wajib benar', 'Belum benar', ...wajib.map(d => d.label)];
  return [kepala, ...rows.map((r, i) => [i + 1, r.nim, r.nama, r.lengkap ? 'Lengkap' : 'Belum lengkap', `${r.benar}/${r.wajib}`,
    r.belum.join('; '), ...wajib.map(d => TEKS_STATUS[r.butir.find(b => b.kode === d.kode)?.status] || 'belum ada')])];
}

/** CSV (pemisah koma, UTF-8 dengan BOM agar Excel membaca huruf dengan benar). */
export function csvDari(baris){
  const sel = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '﻿' + baris.map(b => b.map(sel).join(',')).join('\r\n') + '\r\n';
}

/** Nama berkas di folder fakultas (sama dengan Apps Script yudSalin_): <urut dua angka>_<label>[_n].<ext>. */
export function namaSalinan(urut, label, ext = '', nomor = 0){
  const aman = String(label || 'berkas').replace(/[\\/:*?"<>|\r\n\t]+/g, '_').replace(/\s+/g, ' ').trim();
  return `${String(urut ?? 99).padStart(2, '0')}_${aman}${nomor ? '_' + nomor : ''}${ext ? '.' + ext : ''}`;
}
