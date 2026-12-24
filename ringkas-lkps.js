// Ringkasan kelengkapan LKPS per tabel (pemilik 2026-12-24), untuk kelengkapan.html. Fungsi murni.
import { TAB_AKTIF } from './kelengkapan.js?v=12276163';
import { PEMILIK_DATA } from './pemilik-data.js?v=1775bfb4';

export const LABEL_PEMILIK = { prodi: 'Prodi', universitas: 'Universitas' };
// Tab Data prodi yang menjadi isi LKPS; jadwal TA, temuan AMI, dan standar SPMI bukan tabel LKPS.
export const TAB_LKPS = TAB_AKTIF.filter(([, tabel]) => /^lkps_|^ref_/.test(tabel));
// Kolom tautan pada barisnya sendiri; selain itu bukti baris ada di lkps_bukti (tabel, baris_id).
const KOLOM_BUKTI = ['bukti_url', 'tautan_bukti', 'rps_url'];

/** isi: { tabel: [baris] | null }; bukti: baris lkps_bukti, atau null bila tidak terbaca (hanya admin membaca semuanya). */
export function ringkasLkps(isi, bukti){
  const punya = bukti && new Set(bukti.map(b => `${b.tabel}|${b.baris_id}`));
  return TAB_LKPS.map(([id, tabel, judul, butir]) => {
    const xs = isi[tabel] ?? null;
    const berbukti = r => KOLOM_BUKTI.some(k => String(r[k] ?? '').trim()) || punya.has(`${tabel}|${r.id}`);
    return { tabel, judul, butir, href: `data-prodi.html?tab=${id}`, pemilik: LABEL_PEMILIK[PEMILIK_DATA[tabel]] || '',
      jumlah: xs && xs.length, terakhir: (xs || []).map(r => r.diperbarui || r.dibuat || '').sort().pop() || '',
      tanpaBukti: xs && punya ? xs.filter(r => !berbukti(r)).length : null };
  });
}
export const tabelKosong = xs => xs.filter(x => x.jumlah === 0);
