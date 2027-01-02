// Konversi sks magang (307-patch-konversi-sks-magang.sql, pemilik 2027-01-02): rencana (mahasiswa, dosen wali, Kaprodi) lalu
// penetapan setelah magang (Kaprodi). Logika murni: dipakai pengajuan.html, konversi-sks.html, tugas-saya.js;
// diuji tests/js/konversi_sks.test.mjs. Nilai huruf tidak dicatat (tetap di SIUP).

export const LABEL_KONVERSI = { menunggu_wali: 'menunggu dosen wali', menunggu_kaprodi: 'menunggu Kaprodi',
  disetujui: 'rencana disetujui', dikembalikan: 'dikembalikan untuk diperbaiki', ditetapkan: 'sks ditetapkan' };
export const jumlahSks = xs => (xs || []).reduce((a, m) => a + (Number(m.sks) || 0), 0);
/** 'Hidrologi Lanjut (3 sks); Kerja Praktik (2 sks)'. */
export const teksMk = xs => (xs || []).map(m => `${m.nama} (${m.sks} sks)`).join('; ');
/** Mata kuliah di rencana yang tidak diakui saat penetapan. */
export const tidakDiakui = x => x.status !== 'ditetapkan' ? []
  : (x.matkul || []).filter(m => !(x.diakui || []).some(d => d.kode === m.kode));

/** Rekap per semester KRS, terbaru dulu. sks disetujui = rencana yang sudah disetujui Kaprodi (termasuk yang sudah ditetapkan). */
export function rekapKonversi(rows){
  const g = new Map();
  for (const x of rows || []) {
    const k = `${x.tahun_akademik} ${x.semester}`;
    if (!g.has(k)) g.set(k, { periode: k, mahasiswa: 0, disetujui: 0, ditetapkan: 0, diakui: 0 });
    const r = g.get(k);
    r.mahasiswa++; if (['disetujui', 'ditetapkan'].includes(x.status)) r.disetujui += jumlahSks(x.matkul);
    if (x.status === 'ditetapkan') { r.ditetapkan++; r.diakui += jumlahSks(x.diakui); }
  }
  // Dalam satu tahun akademik Genap sesudah Ganjil.
  const urut = r => r.periode.replace('Ganjil', '1').replace('Genap', '2');
  return [...g.values()].sort((a, b) => urut(b).localeCompare(urut(a)));
}

// Nama dan mitra diketik mahasiswa: awalan rumus dinetralkan supaya Excel tidak menjalankannya.
const teksAman = s => /^[=+\-@]/.test(String(s ?? '')) ? `'${s}` : s;
/** Baris CSV: satu baris per mata kuliah (dipakai untuk KRS dan LKPS). */
export function barisKonversi(rows){
  return [['Tahun akademik', 'Semester', 'NIM', 'Nama', 'Mitra', 'Dosen wali', 'Kurikulum', 'Kode MK', 'Mata kuliah', 'SKS', 'Status', 'Diakui', 'Catatan'],
    ...(rows || []).flatMap(x => (x.matkul || []).map(m => [x.tahun_akademik, x.semester, x.nim, teksAman(x.nama), teksAman(x.instansi), x.wali, x.kurikulum, m.kode, m.nama, m.sks,
      LABEL_KONVERSI[x.status] || x.status,
      x.status !== 'ditetapkan' ? 'belum ditetapkan' : (x.diakui || []).some(d => d.kode === m.kode) ? 'ya' : 'tidak', teksAman(x.catatan_tetap || x.catatan || '')]))];
}

/** Tugas Ruang kerja dari kp_konversi_daftar() (null = patch belum ada). Tenggat 7 hari sejak diajukan; penetapan tanpa tenggat. */
export function tugasKonversi(rows, kini = new Date()){
  const nama = xs => xs.slice(0, 3).map(x => x.nama).join(', ') + (xs.length > 3 ? ', …' : '');
  const setuju = (rows || []).filter(x => ['wali', 'kaprodi'].includes(x.tugas)), tetap = (rows || []).filter(x => x.tugas === 'tetapkan'), out = [];
  if (setuju.length) out.push({ jenis: 'konversi_sks', judul: `Periksa ${setuju.length} rencana konversi sks magang`, rinci: nama(setuju), n: setuju.length,
    href: 'konversi-sks.html', hari: 7 - Math.floor((+kini - Math.min(...setuju.map(x => +new Date(x.diajukan)))) / 864e5) });
  if (tetap.length) out.push({ jenis: 'konversi_sks_tetap', judul: `Tetapkan sks magang yang diakui: ${tetap.length} mahasiswa`, rinci: nama(tetap), n: tetap.length,
    href: 'konversi-sks.html', hari: null });
  return out;
}
