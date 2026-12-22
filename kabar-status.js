// Keadaan kabar kegiatan (pemilik 2026-12-22): kabar yang siap diterbitkan memunculkan angka merah di ruang kerja admin;
// "Tidak diterbitkan" menutupnya tanpa menolak. Tanpa kolom baru: status 'terbit' (sudah diputuskan, 81) dengan
// tampil_publik false (88) = tidak tampil di situs, tetap tercatat sebagai bukti kegiatan. Logika murni, dites di Node.

/** 'diajukan' | 'terbit' | 'tidak_terbit' | 'ditolak' */
export const keadaanKabar = r => (r.status === 'terbit' && r.tampil_publik === false ? 'tidak_terbit' : r.status);
export const LABEL_KABAR = { diajukan: 'Menunggu terbit', terbit: 'Terbit', tidak_terbit: 'Tidak diterbitkan', ditolak: 'Ditolak' };

/** Tombol admin untuk satu kabar -> [[aksi, label]]; ada88 = kolom tampil_publik ada. */
export function aksiKabar(r, ada88 = true){
  const k = keadaanKabar(r);
  if (k === 'terbit') return [['tarik', 'Tarik dari situs']];
  if (k === 'tidak_terbit') return [['terbit', 'Terbitkan']];
  const xs = [];
  // Pengaju meminta tidak tampil di situs: jangan tawarkan Terbitkan, cukup dicatat.
  if (!(k === 'diajukan' && r.tampil_publik === false)) xs.push(['terbit', 'Terbitkan']);
  if (k === 'diajukan') { if (ada88) xs.push(['lewat', 'Tidak diterbitkan']); xs.push(['tolak', 'Tolak']); }
  return xs;
}
/** Isi pembaruan untuk satu aksi. Tarik = tidak diterbitkan, supaya kabar tidak kembali ke antrean dan angka merah tidak muncul lagi. */
export function ubahanKabar(aksi, ada88 = true, catatan = null){
  if (aksi === 'tolak') return { status: 'ditolak', catatan };
  if (!ada88) return { status: aksi === 'terbit' ? 'terbit' : 'diajukan', catatan: null };
  return { status: 'terbit', tampil_publik: aksi === 'terbit', catatan: null };
}
