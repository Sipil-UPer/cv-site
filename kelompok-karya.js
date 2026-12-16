// Karya saya per kelompok (pemilik 2026-12-16: "karya dosen dipisah per kategori agar mudah dicek dosen apa yang sudah
// diunggah atau tidak"). Murni, tanpa DOM; diuji tests/js/kelompok_karya.test.mjs. Dipakai karya.html.

// [kode, label, tab formulir untuk menambah]; urutan = urutan tampil.
export const KELOMPOK = [
  ['jurnal', 'Artikel jurnal', 'publikasi'], ['prosiding', 'Prosiding', 'publikasi'],
  ['presentasi', 'Presentasi (oral/poster)', 'presentasi'], ['buku', 'Buku dan bab buku', 'publikasi'],
  ['publikasi_lain', 'Publikasi lainnya', 'publikasi'], ['penelitian', 'Penelitian', 'kegiatan'],
  ['pkm', 'Pengabdian (PkM)', 'kegiatan'], ['luaran', 'Luaran dan HKI', 'luaran'],
  ['rekognisi', 'Rekognisi', 'rekognisi'], ['integrasi', 'Integrasi MK', 'integrasi'],
];

/** Kode kelompok satu baris karya. HKI yang dicatat sebagai publikasi ikut kelompok Luaran dan HKI. */
export function kelompokKarya(k){
  if (k.kategori !== 'publikasi') return k.kategori;
  return { jurnal: 'jurnal', prosiding: 'prosiding', buku: 'buku', bab_buku: 'buku', haki_paten: 'luaran' }[k.jenis] || 'publikasi_lain';
}

/**
 * Semua kelompok (yang kosong ikut, supaya terlihat apa yang belum diisi), isi terbaru dulu.
 * jumlahBukti(k) = banyaknya bukti karya itu; DOI/tautan publikasi bukan bukti terunggah.
 */
export function susunKelompok(data, jumlahBukti){
  const per = new Map(KELOMPOK.map(([kode]) => [kode, []]));
  for (const k of data || []) { const g = kelompokKarya(k); if (per.has(g)) per.get(g).push(k); }
  return KELOMPOK.map(([kode, label, form]) => {
    const isi = per.get(kode).sort((a, b) => (+b.tahun || 0) - (+a.tahun || 0) || (+b.bulan || 0) - (+a.bulan || 0)
      || String(a.judul).localeCompare(String(b.judul), 'id'));
    return { kode, label, form, isi, tanpaBukti: isi.filter(k => !jumlahBukti(k)).length,
             menunggu: isi.filter(k => k.status === 'diajukan').length, draf: isi.filter(k => k.status === 'draf').length };
  });
}

/** publikasi_id -> presentasi yang menautkannya (287). */
export const presentasiPer = data => {
  const m = new Map();
  for (const k of data || []) if (k.kategori === 'presentasi' && k.publikasi_id) m.set(k.publikasi_id, [...(m.get(k.publikasi_id) || []), k]);
  return m;
};
