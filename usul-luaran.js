// Usulan luaran mahasiswa untuk LKPS (butir 47, Tabel 6.e.3) dari karya dosen (pemilik 2026-12-24). Fungsi murni.
// Butir 47 hanya membaca lkps_luaran_mahasiswa, sedangkan luaran dosen bersama mahasiswa tersimpan di karya + karya_mahasiswa.
// Tidak ada penyalinan otomatis: data-prodi.html menampilkan usulan per baris, admin melihat pratinjau lalu menyetujui.
// Publikasi tidak diusulkan: butir 46 sudah membaca karya dengan mahasiswa sebagai penulis pertama (menyalinnya = ganda).
import { judulNorm } from './hibah.js?v=ff6261ad';

export const JENIS_USUL = { paten: 'Paten', paten_sederhana: 'Paten sederhana', hak_cipta: 'Hak cipta', desain_industri: 'Desain industri',
  merek: 'Merek', ttg: 'TTG', produk: 'Produk', buku_isbn: 'Buku ber-ISBN', book_chapter: 'Book chapter' };
const BUKU = ['buku_isbn', 'book_chapter'], TKT = ['ttg', 'produk'];
const teks = v => String(v ?? '').trim();
const kunci = s => judulNorm(s).trim();
const mhsSipil = k => (k.karya_mahasiswa || []).filter(m => m.sipil !== false && teks(m.nama));   // 247: hanya mahasiswa Sipil

/** Baris lkps_luaran_mahasiswa dari satu karya. Nomor buku tidak diisi: di form karya kolom itu berisi nama penerbit, bukan ISBN. */
export function barisUsul(k){
  const m = mhsSipil(k), jenis = k.sub_jenis;
  return { tahun: +k.tahun, bulan: +k.bulan || null, jenis, judul: teks(k.judul), nama_mahasiswa: m.map(x => teks(x.nama)).join('; '),
    nim: m.map(x => teks(x.nim)).join('; '), nomor: (BUKU.includes(jenis) ? '' : TKT.includes(jenis) ? teks(k.nomor_tkt) : teks(k.nama_terbitan)) || null,
    tkt: TKT.includes(jenis) ? +k.tkt || null : null, bukti_url: /^https?:\/\/\S+$/i.test(teks(k.bukti_url)) ? teks(k.bukti_url) : null };
}

/** Baris LKPS yang sudah mewakili usulan ini: judul sama (tanpa beda huruf besar/tanda baca), berkas bukti sama, atau jenis + nomor sama. */
export const sudahAda = (b, lkps) => (lkps || []).find(r => kunci(r.judul) === kunci(b.judul)
  || (b.bukti_url && teks(r.bukti_url) === b.bukti_url)
  || (b.nomor && r.jenis === b.jenis && teks(r.nomor).toLowerCase() === b.nomor.toLowerCase())) || null;

/** Usulan yang belum ada di LKPS, terbaru dulu: [{ id, baris, kurang: [..] }]. Hanya karya terverifikasi dan tidak di luar visi prodi. */
export function usulanLuaran(karya, lkps){
  const out = [];
  (karya || []).filter(k => k.kategori === 'luaran' && k.status === 'terverifikasi' && k.relevan_visi !== false && JENIS_USUL[k.sub_jenis] && mhsSipil(k).length)
    .sort((a, b) => b.tahun - a.tahun || teks(a.judul).localeCompare(teks(b.judul), 'id')).forEach(k => {
      const baris = barisUsul(k);
      if (sudahAda(baris, [...(lkps || []), ...out.map(x => x.baris)])) return;
      out.push({ id: k.id, baris, kurang: [!baris.bulan && 'bulan', !baris.nomor && (BUKU.includes(baris.jenis) ? 'ISBN' : 'nomor'),
        !baris.bukti_url && 'bukti'].filter(Boolean) });
    });
  return out;
}

/** Simpan satu usulan yang disetujui. Tabel dibaca ulang dulu, supaya klik kedua atau admin lain tidak menggandakan. */
export async function simpanUsul(sb, usul, oleh){
  const { data, error } = await sb.from('lkps_luaran_mahasiswa').select('id,judul,jenis,nomor,bukti_url');
  if (error) return { galat: error.message };
  if (sudahAda(usul.baris, data)) return { ganda: true };
  const r = await sb.from('lkps_luaran_mahasiswa').insert({ ...usul.baris, oleh, diperbarui: new Date().toISOString() });
  return r.error ? { galat: r.error.message } : { ok: true };
}
