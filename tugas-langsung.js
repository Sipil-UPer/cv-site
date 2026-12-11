// Tindakan langsung dari Tugas saya (pemilik 2026-12-11: "fokus operasional dan kemudahan"): catatan bimbingan TA/KP yang
// menunggu konfirmasi saya bisa dikonfirmasi atau dikembalikan di ruang kerja, tanpa membuka halaman lain.
// Memakai RPC yang sama dengan Bimbingan TA (ta_bimbingan_konfirmasi, 175) dan Pengajuan mahasiswa (kp_bimbingan_konfirmasi, 226);
// tidak ada patch SQL baru. Catatan yang sudah 14 hari menunggu dianggap sah otomatis (ta_bimbingan_sah), jadi tidak ditampilkan.

export const JENIS_LANGSUNG = new Set(['bimbingan_ta', 'bimbingan_kp']);
const HARI_SAH = 14;

const nimKunci = s => String(s ?? '').trim().toUpperCase();

/**
 * Catatan yang menunggu saya: status 'menunggu', belum sah otomatis, dan milik mahasiswa yang saya bimbing.
 * TA: `kunci` = himpunan NIM (huruf besar) dari ta_bimbingan_menunggu(); KP: `kunci` = Map pengajuan_id -> {nama, nim}.
 */
export function saringMenunggu(rows = [], jenis, kunci, kini = Date.now()){
  const batas = kini - HARI_SAH * 864e5;
  return rows.filter(r => r.status === 'menunggu' && Date.parse(r.diajukan) > batas
      && (jenis === 'bimbingan_ta' ? kunci.has(nimKunci(r.nim)) : kunci.has(Number(r.pengajuan_id))))
    .map(r => jenis === 'bimbingan_ta' ? r : { ...r, nama: kunci.get(Number(r.pengajuan_id))?.nama || '', nim: kunci.get(Number(r.pengajuan_id))?.nim || '' })
    .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)) || a.id - b.id);
}

export async function muatCatatan(sb, jenis){
  if (jenis === 'bimbingan_ta') {
    const m = await sb.rpc('ta_bimbingan_menunggu');
    if (m.error) throw m.error;
    const nim = new Set((m.data || []).map(x => nimKunci(x.nim)));
    if (!nim.size) return [];
    const r = await sb.from('ta_bimbingan').select('id,nim,nama,tanggal,cara,topik,arahan,status,diajukan').eq('status', 'menunggu').limit(500);
    if (r.error) throw r.error;
    return saringMenunggu(r.data || [], jenis, nim);
  }
  const m = await sb.rpc('kp_bimbingan_menunggu');
  if (m.error) throw m.error;
  const pj = new Map((m.data || []).map(x => [Number(x.pengajuan_id), { nama: x.nama, nim: x.nim }]));
  if (!pj.size) return [];
  const r = await sb.from('kp_bimbingan').select('id,pengajuan_id,tanggal,cara,topik,arahan,status,diajukan')
    .in('pengajuan_id', [...pj.keys()]).eq('status', 'menunggu').limit(500);
  if (r.error) throw r.error;
  return saringMenunggu(r.data || [], jenis, pj);
}

/** Konfirmasi (setuju = true) atau kembalikan dengan alasan; hasil = jumlah catatan yang berubah. */
export async function putuskan(sb, jenis, ids, setuju, catatan = null){
  const fn = jenis === 'bimbingan_ta' ? 'ta_bimbingan_konfirmasi' : 'kp_bimbingan_konfirmasi';
  const { data, error } = await sb.rpc(fn, { p_ids: ids, p_setuju: setuju, p_catatan: catatan || null });
  if (error) throw error;
  return Number(data) || 0;
}

/** Kurangi tugas setelah n catatan diputuskan; butir hilang bila habis. */
export function kurangiTugas(xs = [], jenis, n){
  return xs.flatMap(x => {
    if (x.jenis !== jenis) return [x];
    const sisa = (Number(x.n) || 0) - n;
    if (sisa <= 0) return [];
    return [{ ...x, n: sisa, judul: x.judul.replace(/\d+/, String(sisa)) }];
  });
}
