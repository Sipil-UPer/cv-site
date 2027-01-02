// Peminatan dan penugasan mengajar (308, pemilik 2027-01-02): hitungan halaman peminatan-mengajar.html, Penyusunan kelas,
// Persiapan semester, dan tugas Ruang kerja. Sumber: mengajar_daftar(). Tanpa DOM.
import { pilihanSemester } from './persiapan-semester.js?v=4be43867';
import { rekapBeban } from './kelas.js?v=213aa5a3';

export const kunciMk = m => `${m.kurikulum}|${m.kode ?? m.kode_mk}`;
export const LABEL_TUGAS = { langsung: 'dikonfirmasi langsung', belum_dikirim: 'belum dikirim', berubah: 'berubah, perlu dikirim ulang', menunggu: 'menunggu jawaban',
  diam: 'dianggap menerima', terima: 'menerima', tolak: 'menolak' };
export const samaPeriode = (x, ta, sm) => x.tahun_akademik === ta && x.semester === sm;

/** Nama yang bersedia untuk satu MK: [{nama, sks}] (hanya pengelola yang menerima isian). */
export const bersediaMk = (p, kunci) => (p?.isian || []).filter(i => i.pilihan?.[kunci] === 'bersedia').map(i => ({ dosen_id: i.dosen_id, nama: i.nama, sks: i.sks }));

/** Rekap per MK: tanda 'kosong' (tanpa peminat), 'banyak' (lebih dari dua), atau ''. */
export const rekapMk = p => (p?.mk || []).map(m => { const b = bersediaMk(p, kunciMk(m));
  return { ...m, bersedia: b, tanda: !b.length ? 'kosong' : b.length > 2 ? 'banyak' : '' }; });

/** Rekap per dosen: sks disanggupi dibanding sks yang ditugaskan di Penyusunan kelas periode itu (porsi = rekapBeban). */
export function rekapDosen(p, penugasan = []){
  const g = penugasan.filter(x => samaPeriode(x, p.tahun_akademik, p.semester));
  const kelas = [...new Map(g.map(x => [x.kelas_id, { id: x.kelas_id, kurikulum: x.kurikulum, kode_mk: x.kode_mk }])).values()];
  const mk = g.map(x => ({ kurikulum: x.kurikulum, kode: x.kode_mk, sks: x.sks }));
  const beban = new Map(rekapBeban({ kelas, kd: g, mk, dosen: g.map(x => ({ id: x.dosen_id, nama: x.dosen })) }).baris.map(b => [b.dosen_id, b.sks]));
  const buka = new Set((p.mk || []).map(kunciMk));
  return (p.isian || []).map(i => { const sks = Math.round((beban.get(i.dosen_id) || 0) * 10) / 10;
    return { dosen_id: i.dosen_id, nama: i.nama, diisi: i.diisi, sanggup: i.sks, catatan: i.catatan, ditugaskan: sks, lebih: i.sks != null && sks > +i.sks,
      bersedia: Object.entries(i.pilihan || {}).filter(([k, v]) => v === 'bersedia' && buka.has(k)).length }; });
}

/** Jumlah penugasan per status untuk satu periode. */
export function hitungTugas(penugasan = [], ta, sm){
  const h = Object.fromEntries(Object.keys(LABEL_TUGAS).map(k => [k, 0]));
  for (const x of penugasan) if (samaPeriode(x, ta, sm)) h[x.status]++;
  return h;
}

/** Masukan langkahSemester(): { minat: {isi, dosen} | null, penugasan: {beres, total, tolak} | null }. Yang dikonfirmasi langsung tidak dihitung. */
export function ringkasMengajar(d, ta, sm){
  const p = (d?.peminatan || []).find(x => samaPeriode(x, ta, sm) && x.isian), h = hitungTugas(d?.penugasan || [], ta, sm);
  const total = Object.entries(h).reduce((a, [k, n]) => a + (k === 'langsung' ? 0 : n), 0);
  return { minat: p ? { isi: p.isian.filter(i => i.diisi).length, dosen: p.isian.length } : null,
    penugasan: d?.kelola && total > h.belum_dikirim ? { beres: h.terima + h.diam, total, tolak: h.tolak } : null };
}

const sisaHari = (batas, kini) => Math.round((Date.parse(batas) - Date.parse(new Date(+kini + 7 * 3600e3).toISOString().slice(0, 10))) / 864e5);
const daftar = xs => xs.slice(0, 3).join(', ') + (xs.length > 3 ? ', …' : '');
/** MK yang belum ada di daftar saat dosen terakhir mengisi (yang dibiarkan 'belum' tersimpan di pilihan, jadi tidak ikut). */
export const mkBaru = p => p.saya ? p.mk.filter(m => !p.saya.pilihan?.[kunciMk(m)]) : [];
/** Tugas Ruang kerja (d = mengajar_daftar(), null = patch belum ada). */
export function tugasMengajar(d, kini = new Date()){
  const out = [], href = 'peminatan-mengajar.html';
  for (const p of d?.peminatan || []) { const baru = mkBaru(p);
    if (d.diundang && p.buka && (!p.saya || baru.length)) out.push({ jenis: 'minat_mengajar', judul: p.saya ? `Ada mata kuliah baru di peminatan ${p.semester} ${p.tahun_akademik}` : `Nyatakan minat mengajar ${p.semester} ${p.tahun_akademik}`,
      rinci: p.saya ? daftar(baru.map(m => m.nama)) : `${p.mk.length} mata kuliah dibuka`, href, hari: sisaHari(p.batas, kini), n: null }); }
  const g = (d?.penugasan || []).filter(x => x.milik_saya && x.status === 'menunggu');
  if (g.length) out.push({ jenis: 'tugas_mengajar', judul: `Jawab ${g.length} penugasan mengajar`, rinci: daftar(g.map(x => `${x.nama_mk} ${x.kelas}`)), href,
    hari: Math.min(...g.map(x => sisaHari(x.batas, kini))), n: g.length });
  // Hanya semester berjalan dan berikutnya, sama dengan yang tampil di halamannya.
  const sem = pilihanSemester(kini).daftar, t = d?.kelola ? d.penugasan.filter(x => x.status === 'tolak' && sem.some(s => samaPeriode(x, s.ta, s.sm))) : [];
  if (t.length) out.push({ jenis: 'tolak_mengajar', judul: `Cari pengganti: ${t.length} penugasan mengajar ditolak`, rinci: daftar(t.map(x => `${x.nama_mk} ${x.kelas}`)), href, hari: null, n: t.length });
  return out;
}

const aman = s => /^[=+\-@]/.test(String(s ?? '')) ? `'${s}` : s ?? '';
/** Baris CSV peminatan: satu baris per dosen per MK yang dijawab; dosen yang belum mengisi tetap satu baris. */
export function barisMinat(p){
  const M = new Map((p.mk || []).map(m => [kunciMk(m), m]));
  return [['Tahun akademik', 'Semester', 'Dosen', 'sks disanggupi', 'Kurikulum', 'Kode MK', 'Mata kuliah', 'sks', 'Pernyataan', 'Catatan'], ...(p.isian || []).flatMap(i => {
    const kepala = [p.tahun_akademik, p.semester, aman(i.nama), i.sks ?? ''], js = Object.entries(i.pilihan || {}).filter(([k, v]) => M.has(k) && v !== 'belum');
    if (!js.length) return [[...kepala, '', '', '', '', 'belum menyatakan', '']];
    return js.map(([k, v]) => { const m = M.get(k); return [...kepala, m.kurikulum, m.kode, m.nama, m.sks, v, aman(i.catatan)]; }); })];
}
