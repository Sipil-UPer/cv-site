// Pilihan mata kuliah di formulir dosen (pemilik 2026-12-17): hanya MK kurikulum yang berlaku.
// ref_mata_kuliah memuat K21 (aktif = false) dan K26 (aktif) berdampingan, dan 32 kode dipakai KEDUANYA untuk MK yang
// berbeda (41416: K21 Proses dan Bangunan Pantai, K26 Rekayasa Pelabuhan). Jadi jangan pernah menyatukan baris menurut
// kode saja tanpa memilih kurikulumnya lebih dulu.
// Kolom yang menyimpan kode TANPA kurikulum (kabar_kegiatan.mata_kuliah, laboratorium.mata_kuliah) berarti kode kurikulum
// yang berlaku; isian K21 lama dipindahkan oleh supabase/288-patch-kode-mk-k26.sql.

const teks = v => String(v ?? '').trim();
const urutKode = (a, b) => teks(a.kode).localeCompare(teks(b.kode), 'id', { numeric: true });
// Satu baris per kode; bila ada beberapa kurikulum, yang terbaru (K26 sebelum K21).
function satuPerKode(rows){
  const M = new Map();
  for (const m of [...rows].sort((a, b) => teks(b.kurikulum).localeCompare(teks(a.kurikulum), 'id', { numeric: true }))) {
    if (teks(m.kode) && !M.has(teks(m.kode))) M.set(teks(m.kode), m);
  }
  return M;
}

/** MK kurikulum yang berlaku (aktif), satu per kode, urut kode. */
export const mkBerlaku = rows => [...satuPerKode((rows || []).filter(m => m.aktif !== false)).values()].sort(urutKode);

/** Pilihan formulir: MK berlaku, ditambah kode tersimpan yang tidak ada di kurikulum berlaku (lama: true) supaya tidak hilang. */
export function pilihanMk(rows, tersimpan = []){
  const xs = mkBerlaku(rows), ada = new Set(xs.map(m => teks(m.kode))), semua = satuPerKode(rows || []);
  const lama = [...new Set((tersimpan || []).map(teks))].filter(k => k && !ada.has(k))
    .map(k => ({ ...(semua.get(k) || { kode: k, nama: '' }), lama: true }));
  return [...xs, ...lama.sort(urutKode)];
}

/** "41416 Rekayasa Pelabuhan"; kode kurikulum lama diberi kurikulumnya; kode tak dikenal apa adanya. */
export function labelMk(rows, kode){
  const m = pilihanMk(rows, [kode]).find(x => teks(x.kode) === teks(kode));
  return m?.nama ? `${teks(m.kode)} ${m.nama}${m.lama && m.kurikulum ? ` (${m.kurikulum})` : ''}` : teks(kode);
}
