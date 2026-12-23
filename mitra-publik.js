// Institusi mitra di halaman publik (pemilik 2026-12-23): satu aturan untuk beranda dan Kinerja, sama dengan
// halaman_publik.py mitra_karya + kerja sama resmi (kerja-sama.html). Institusi sendiri bukan mitra.
const kunci = s => String(s ?? '').trim().toLowerCase();

/** Map nama (huruf kecil) -> tingkat, dari mitra karya (publikasi, kegiatan) dan kerja sama resmi. */
export function mitraPublik(D){
  const sendiri = new Set([D?.institusi, D?.situs?.singkatan].map(kunci).filter(Boolean)), m = new Map();
  const tambah = (nama, tingkat) => { const k = kunci(nama); if (k && !sendiri.has(k) && !m.get(k)) m.set(k, tingkat || ''); };
  [...(D?.publikasi || []), ...(D?.kegiatan || [])].forEach(x => (x.mitra || []).forEach(t => tambah(t?.nama, t?.tingkat)));
  (D?.kerja_sama || []).forEach(x => tambah(x.mitra, x.tingkat === 'wilayah' ? 'wilayah_lokal' : x.tingkat));
  return m;
}
