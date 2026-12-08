// Tanda tangan dokumen (254-patch-tanda-tangan-dokumen.sql, pemilik 2026-12-03): aturan murni untuk tanda-tangan-dokumen.html
// dan Tugas saya. Admin prodi mengajukan PDF; Kaprodi aktif membubuhkan tanda tangan (stempel-pdf.js bubuhkanGambar);
// admin mengunduh hasilnya untuk langkah di luar sistem; berkas dihapus otomatis setelah lama simpan.
// 272 (pemilik 2026-12-08): "seluruh tanda tangan berupa QR" berisi penanda tangan dan tanggal: QR = alamat verifikasi-ttd.html
// dengan kode acak (ttd_qr); paraf = catatan kaki di setiap halaman "Kode verifikasi XXXXXXXX · hal. n/N". Dipakai juga lampiran insentif.

const BULAN_TTD = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
/** Alamat verifikasi yang dimuat QR. */
export const urlVerifikasiTtd = (kode, dasar) => new URL(`verifikasi-ttd.html?k=${encodeURIComponent(kode)}`, dasar).href;
/** Kode pendek untuk dicetak (8 huruf pertama, kapital); kode lengkap ada di QR. */
export const kodePendek = kode => String(kode || '').replace(/-/g, '').slice(0, 8).toUpperCase();
/** Tanggal tanda tangan WIB, mis. '8 Desember 2026'. */
export function tanggalTtd(iso){
  const t = Date.parse(iso || ''); if (Number.isNaN(t)) return '';
  const d = new Date(t + 7 * 3600e3);
  return `${d.getUTCDate()} ${BULAN_TTD[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
/** Teks di bawah QR: tiga baris. */
export const barisQR = (nama, iso) => ['Ditandatangani secara elektronik', nama || '', tanggalTtd(iso)];
/** Catatan kaki pengganti paraf di halaman i dari n; tanpa kode = belum ditandatangani. */
export const teksKaki = (kode, i, n, awalan = '') =>
  `${awalan ? awalan + ' · ' : ''}${kode ? 'Kode verifikasi ' + kodePendek(kode) : 'Belum ditandatangani'} · hal. ${i}/${n}`;

export const STATUS_TTD = { menunggu: 'Menunggu tanda tangan', ditandatangani: 'Sudah ditandatangani', dikembalikan: 'Dikembalikan',
  dibatalkan: 'Dibatalkan' };
export const SIMPAN_HARI_AWAL = 30;     // sama dengan isi awal pengaturan ttd_dokumen_simpan_hari (254)
export const HARI_TTD_KEMBALI = 7;      // ajuan dikembalikan tampil di Tugas saya admin selama 7 hari
export const PDF_MAKS = 25 * 1024 * 1024, GAMBAR_MAKS = 2 * 1024 * 1024;   // sama dengan TTD_PDF_MAKS/TTD_GAMBAR_MAKS di Code.gs

/** Tanggal (ISO, tanggal saja) berkas dihapus otomatis; null bila masih menunggu, sudah dihapus, atau belum diputuskan. */
export function tanggalHapus(r, hari = SIMPAN_HARI_AWAL){
  if (!r?.diputuskan || r.status === 'menunggu' || !r.url) return null;
  return new Date(Date.parse(r.diputuskan) + hari * 864e5 + 7 * 3600e3).toISOString().slice(0, 10);
}

/** Galat isian ajuan ('' bila sah). */
export function periksaAjuan({ judul, berkas }){
  if (String(judul || '').trim().length < 3) return 'Tulis judul dokumen (paling sedikit 3 huruf).';
  if (!berkas) return 'Pilih berkas PDF.';
  if (!/\.pdf$/i.test(berkas.name || '') && berkas.type !== 'application/pdf') return 'Berkas harus PDF.';
  if (berkas.size > PDF_MAKS) return 'PDF paling besar 25 MB.';
  return '';
}

/** Galat spesimen ('' bila sah): PNG (disarankan, latar transparan) atau JPG, maks. 2 MB. */
export function periksaSpesimen(berkas){
  if (!berkas) return 'Pilih gambar.';
  if (!/^image\/(png|jpeg)$/.test(berkas.type || '') && !/\.(png|jpe?g)$/i.test(berkas.name || '')) return 'Spesimen harus gambar PNG atau JPG.';
  if (berkas.size > GAMBAR_MAKS) return 'Gambar spesimen paling besar 2 MB.';
  return '';
}

/**
 * Tugas saya: penanda tangan aktif -> ajuan menunggu; pengaju (dosen/admin, 268) -> hasil yang belum diunduh dan ajuan yang dikembalikan
 * (HARI_TTD_KEMBALI hari terakhir). Hasil [{ judul, rinci, href }].
 */
// pengaju = id yang membuka Ruang kerja: tugas unduh/dikembalikan hanya untuk yang mengajukan (pemilik 2026-12-03, 255; dosen juga, 268).
export function tugasTtd(xs, { penanda = false, pengaju = null } = {}, kini = new Date()){
  const out = [];
  for (const r of xs || []) {
    const milik = pengaju != null && r.diajukan_oleh === pengaju;
    const d = r.mendesak ? 'MENDESAK: ' : '';   // 262
    if (penanda && r.status === 'menunggu')
      out.push({ judul: `${d}Tanda tangani dokumen: ${r.judul}`, rinci: 'Bubuhkan tanda tangan QR Anda.', href: 'tanda-tangan-dokumen.html#menunggu' });
    if (milik && r.status === 'ditandatangani' && r.url && !r.diunduh)
      out.push({ judul: `${d}Unduh dokumen bertanda tangan: ${r.judul}`, rinci: 'Sudah ditandatangani; unduh untuk langkah berikutnya.', href: 'tanda-tangan-dokumen.html#ditandatangani' });
    if (milik && r.status === 'dikembalikan' && Date.parse(r.diputuskan || '') >= kini - HARI_TTD_KEMBALI * 864e5)
      out.push({ judul: `${d}Dokumen dikembalikan: ${r.judul}`, rinci: r.catatan_penanda ? `Catatan: ${r.catatan_penanda}` : 'Dikembalikan penanda tangan.', href: 'tanda-tangan-dokumen.html#dikembalikan' });
  }
  return out;
}
