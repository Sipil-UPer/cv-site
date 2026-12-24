// Arsip judul TA: ubah tanda "Sembunyikan" banyak baris jadwal_ta sekaligus (pemilik 2026-12-24). Fungsi murni + satu penyimpan.
// Syarat baris sama dengan arsip_ta_publik di halaman_publik.py: sidang akhir selesai, bukan mengulang, berjudul dan bertanggal.
// Yang diubah hanya sembunyikan_publik. Arsip publik tidak memuat nama dan NIM; layar pratinjau juga hanya judul dan tahun.
const teks = v => String(v ?? '').trim();
export const tahunSidang = r => +teks(r.tanggal).slice(0, 4) || null;
export const masukArsip = r => r.tahap === 'sidang_akhir' && r.status === 'selesai' && r.hasil !== 'mengulang'
  && !!teks(r.judul) && teks(r.tanggal).length >= 10;

/** Jumlah per tahun sidang, terbaru dulu: [{ tahun, tampil, sembunyi }]. */
export function rekapArsip(baris){
  const m = new Map();
  for (const r of (baris || []).filter(masukArsip)) {
    const t = tahunSidang(r), x = m.get(t) || { tahun: t, tampil: 0, sembunyi: 0 };
    x[r.sembunyikan_publik === true ? 'sembunyi' : 'tampil']++;
    m.set(t, x);
  }
  return [...m.values()].sort((a, b) => b.tahun - a.tahun);
}

/** Baris yang akan berubah: dalam rentang tahun dan tandanya belum sesuai tujuan. sembunyi = true menyembunyikan. */
export const sasaranArsip = (baris, { dari, sampai, sembunyi }) => (baris || []).filter(r => masukArsip(r)
  && tahunSidang(r) >= +dari && tahunSidang(r) <= +sampai && (r.sembunyikan_publik === true) !== sembunyi)
  .sort((a, b) => teks(b.tanggal).localeCompare(teks(a.tanggal)) || teks(a.judul).localeCompare(teks(b.judul), 'id'));

/** Simpan per 50 baris. Hanya id yang dipratinjau, dan hanya bila barisnya masih memenuhi syarat saat disimpan.
 *  Hasil { berubah, galat }: bila satu bagian gagal, berhenti dan sebutkan jumlah yang sudah berubah. */
export async function simpanArsip(sb, ids, sembunyi){
  let berubah = 0;
  for (let i = 0; i < ids.length; i += 50) {
    const { data, error } = await sb.from('jadwal_ta').update({ sembunyikan_publik: sembunyi, diperbarui: new Date().toISOString() })
      .in('id', ids.slice(i, i + 50)).eq('tahap', 'sidang_akhir').eq('status', 'selesai').eq('sembunyikan_publik', !sembunyi).select('id');
    if (error) return { berubah, galat: error.message };
    berubah += (data || []).length;
  }
  return { berubah, galat: null };
}
