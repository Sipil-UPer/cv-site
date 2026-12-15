// Daftar periksa per kelas untuk dosen (penelusuran 2026-12-15, pemilik: "lanjutkan nomor 1"): status tiap langkah semester
// kelas saya di Mata kuliah saya. Aturannya sama dengan Pantauan semester (pantauan-semester.js pantauanSemester); bedanya hanya
// data yang dimuat: kelas milik dosen itu saja. Tabel yang belum terbaca = langkah itu tidak ditampilkan (null), bukan "belum".
import { pantauanSemester, teksJurnal, LABEL_JURNAL } from './pantauan-semester.js?v=601f2570';
import { rencanaRps } from './jurnal.js?v=a51cc0c7';

const hariIniWib = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/** Baris pantauan untuk kelas tertentu. kelas = baris kelas_kuliah milik saya; mk = ref_mata_kuliah; rps = mk_rps (dengan data, sah). */
export async function muatPeriksaKelas(sb, { ta, sm, kelas = [], mk = [], rps = [] }){
  const ini = kelas.filter(k => k.tahun_akademik === ta && k.semester === sm);
  if (!ini.length) return new Map();
  const baca = q => q.then(r => (r.error ? [] : r.data || []), () => []);
  const ids = ini.map(k => k.id), dari = q => q.in('kelas_id', ids);
  const kode = [...new Set(ini.map(k => k.kode_mk))];
  const [jadwal, sah, kalender, libur, jurnal, soal, ujian, ringkas, bap, batal] = await Promise.all([
    baca(dari(sb.from('jadwal_kuliah').select('kelas_id,hari,mulai,selesai,ruang'))),
    baca(sb.from('jadwal_kuliah_sah').select('tahun_akademik,semester').eq('tahun_akademik', ta).eq('semester', sm)),
    baca(sb.from('kalender_akademik').select('semester,kategori,mulai,selesai')),
    baca(sb.from('hari_libur').select('tanggal')),
    baca(dari(sb.from('kelas_pertemuan').select('kelas_id,pertemuan_ke,tanggal'))),
    baca(sb.from('soal_validasi').select('tahun_akademik,semester,kurikulum,kode_mk,asesmen,status').eq('tahun_akademik', ta).eq('semester', sm).in('kode_mk', kode)),
    baca(dari(sb.from('ujian_jadwal').select('kelas_id,jenis,tanggal'))),
    sb.rpc('portofolio_ringkas').then(r => r.data || {}, () => ({})),
    baca(sb.from('portofolio_berkas').select('tahun_akademik,semester,kode_mk,kelas').eq('tahun_akademik', ta).eq('semester', sm).eq('komponen', 'bap')),
    baca(dari(sb.from('kelas_batal').select('kelas_id,tanggal,pengganti')))]);
  const renc = new Map(rps.map(r => [`${r.kurikulum}|${r.kode_mk}`, rencanaRps(r.sah?.rps || r.data).length]));
  const { baris } = pantauanSemester({ ta, sm, hariIni: hariIniWib(), kelas: ini, mk, rps, rencana: (kur, k) => renc.get(`${kur}|${k}`) || 0,
    jadwal, sah, kalender, libur, jurnal, soal, ujian, cpl: ringkas.kelas || [], evaluasi: ringkas.evaluasi || [], bap, batal });
  return new Map(baris.map(b => [b.id, b]));
}

/**
 * Langkah semester satu kelas -> [{ kunci, label, ok: true|false, teks, href }]. b = baris pantauanSemester (atau tidak ada);
 * k = kelas mk-saya (id, kurikulum, kode_mk, kelas, cpl: langkahKelas), ta/sm = semester.
 */
export function langkahPeriksa(b, k, ta, sm){
  const kur = encodeURIComponent(k.kurikulum || ''), kode = encodeURIComponent(k.kode_mk), tae = encodeURIComponent(ta), sme = encodeURIComponent(sm);
  const out = [];
  if (b) {
    out.push({ kunci: 'rps', label: 'RPS', ok: b.rps.ok, teks: b.rps.label, href: `rps.html?kur=${kur}&kode=${kode}` });
    out.push({ kunci: 'jurnal', label: 'Jurnal', ok: b.jurnal.kode !== 'tertinggal',
      teks: b.jurnal.kode === 'belum_mulai' ? LABEL_JURNAL.belum_mulai : `${LABEL_JURNAL[b.jurnal.kode]}: ${teksJurnal(b.jurnal)} pertemuan`,
      href: `jurnal-kuliah.html?kelas=${k.id}` });
    out.push({ kunci: 'soal', label: 'Soal ujian', ok: b.soal.kode === 'layak', teks: b.soal.label, href: 'ujian.html#saya' });
  }
  if (k.cpl) {
    out.push({ kunci: 'nilai', label: 'Nilai CPL', ok: !!k.cpl.nilai, teks: k.cpl.nilai ? 'terunggah' : 'belum', href: `nilai-cpl.html#kelas-${k.cpl.id}` });
    out.push({ kunci: 'porto', label: 'Portofolio CPL', ok: k.cpl.porto !== 'belum',
      teks: { diperiksa: 'diperiksa Kaprodi', diajukan: 'diajukan', belum: 'belum' }[k.cpl.porto] || '—', href: `nilai-cpl.html#kelas-${k.cpl.id}` });
  }
  if (b) out.push({ kunci: 'refleksi', label: 'Refleksi evaluasi', ok: b.refleksi, teks: b.refleksi ? 'terisi' : 'belum',
    href: `evaluasi-pembelajaran.html?ta=${tae}&sm=${sme}&cari=${kode}` });
  return out;
}

/** Ringkasan untuk satu baris: "4 dari 6 langkah beres" + yang perlu perhatian (dari pantauan). */
export function ringkasPeriksa(langkah = [], b = null){
  const beres = langkah.filter(l => l.ok).length;
  return { beres, total: langkah.length, perhatian: b?.perhatian || [] };
}
