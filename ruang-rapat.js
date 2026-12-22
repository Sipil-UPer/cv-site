// Ruang Rapat Dosen 8204 (296-patch-ruang-rapat.sql, pemilik 2026-12-22): logika murni, dites di Node.
// Baris = hasil rpc ruang_pakai: { sumber, id, tanggal, mulai, selesai, judul, oleh, milik }; jam WIB, null = belum diisi.
export const RUANG = '8204';
export const SUMBER = { pinjam: 'Peminjaman', rapat: 'Rapat', kegiatan: 'Kegiatan prodi', sidang_ta: 'Seminar/sidang TA', seminar_kp: 'Seminar KP', ujian: 'Ujian' };
export const HALAMAN_SUMBER = { rapat: 'rapat.html', kegiatan: 'kalender.html', sidang_ta: 'ruang-ta.html', ujian: 'ujian.html' };
export const JAM_KISI = { dari: 7, sampai: 18 };   // garis waktu yang digambar; di luar itu dipotong ke tepi

export const menit = j => { const m = String(j ?? '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
export const jamTitik = j => String(j ?? '').slice(0, 5).replace(':', '.');
export const rentangJam = r => (menit(r.mulai) == null ? 'jam belum diisi' : `${jamTitik(r.mulai)}–${jamTitik(r.selesai)}`);
/** Tanggal dan menit WIB dari Date. */
export function kiniWib(d = new Date()){
  const w = new Date(d.getTime() + 7 * 3600e3);
  return { tanggal: w.toISOString().slice(0, 10), menit: w.getUTCHours() * 60 + w.getUTCMinutes() };
}
export const geserHari = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
/** Senin pada pekan tanggal itu. */
export const seninPekan = t => geserHari(t, -((new Date(t + 'T00:00:00Z').getUTCDay() + 6) % 7));

/** Pemakaian yang berpotongan dengan tanggal + jam (menit) itu. */
export const bentrokRuang = (rows, tanggal, mulai, selesai) => (mulai == null || selesai == null ? [] : rows.filter(r =>
  r.tanggal === tanggal && menit(r.mulai) != null && menit(r.mulai) < selesai && mulai < menit(r.selesai)));
/** Baris yang bertabrakan dengan baris lain (mis. sidang dijadwalkan sesudah ruang dipinjam) -> Set baris. */
export const barisBentrok = rows => new Set(rows.filter(r => bentrokRuang(rows, r.tanggal, menit(r.mulai), menit(r.selesai)).length > 1));

/** Keadaan sekarang -> { dipakai: baris|null, sampai: menit|null, berikut: baris|null (hari ini) }; sampai = akhir pemakaian bersambung. */
export function keadaanRuang(rows, kini = kiniWib()){
  const xs = rows.filter(r => r.tanggal === kini.tanggal && menit(r.mulai) != null).sort((a, b) => menit(a.mulai) - menit(b.mulai));
  const dipakai = xs.find(r => menit(r.mulai) <= kini.menit && kini.menit < menit(r.selesai)) || null;
  let sampai = dipakai ? menit(dipakai.selesai) : null;
  if (dipakai) for (const r of xs) if (menit(r.mulai) <= sampai && menit(r.selesai) > sampai) sampai = menit(r.selesai);
  return { dipakai, sampai, berikut: xs.find(r => menit(r.mulai) >= (sampai ?? kini.menit)) || null };
}
/** Letak balok pada garis waktu (persen) atau null bila tanpa jam / seluruhnya di luar kisi. */
export function letakBalok(r, k = JAM_KISI){
  const a = k.dari * 60, b = k.sampai * 60, m = menit(r.mulai), s = menit(r.selesai);
  if (m == null || s <= a || m >= b) return null;
  const x = Math.max(m, a), y = Math.min(s, b);
  return { kiri: (x - a) / (b - a) * 100, lebar: (y - x) / (b - a) * 100 };
}
