// Daftar kerja butir penilaian mandiri (pemilik 2026-12-24), untuk kelengkapan.html. Fungsi murni.
// Nilai butir tidak diketik: sejak 2026-11-10 dihitung dari bukti per unsur, dan butir 18, 30, 52 dari data. Karena itu
// status di sini juga dari bukti dan data itu (keputusan pemilik 2026-12-24), bukan dari tabel pengaturan.
//   belum     belum ada satu pun unsur berbukti (atau datanya belum diisi): skor belum dinilai
//   sebagian  ada unsur yang belum berbukti
//   lengkap   semua unsur berbukti (atau datanya ada)
import { BUTIR_MANUAL } from './butir-manual.js?v=d3f77753';
import { UNSUR, UNSUR_BUTIR, hitungUnsur, pihakButir, unsurAda } from './unsur-butir.js?v=f4b9c436';

export const SARINGAN = { belum: 'Belum dinilai', sebagian: 'Sebagian', tanpa_bukti: 'Tanpa bukti', semua: 'Semua' };

// Tempat mengisi: Data prodi untuk butir yang dihitung dari barisnya, selain itu kartu butir.
const TAB = { 18: 'mk', 20: 'mk', 22: 'peta_dok', 24: 'peta_dok', 30: 'bkd', 52: 'kepuasan' };

// Butir 15 unsur 1 dan 4 dari Data prodi › Mata kuliah (45-patch-rps-lengkap.sql, pemilik 2026-11-10): semua MK aktif
// ber-RPS dan bercentang 9 komponen -> unsur 1; ada RPS tetapi belum semua/lengkap -> unsur 4. mk = MK aktif.
export function rpsDariMK(mk){
  if (!mk) return null;
  const ada = m => !!(m.rps_ada || m.rps_url), penuh = m => ada(m) && m.rps_9_komponen === true;
  return { n: mk.length, ada: mk.filter(ada).length, lengkap: mk.filter(penuh).length, belum: mk.filter(m => !penuh(m)) };
}

// Bukti per unsur yang dipakai untuk skor (skor.html) dan daftar kerja butir (kelengkapan.html): unsur_bukti() + turunan
// data butir 15. Unggahan unsur 1/4 butir 15 diabaikan. tinjau = nomor unsur dari unsurDariTinjauan(). null = belum terbaca.
export function buktiUntukSkor(bukti, { mk, tinjau = [] } = {}){
  if (!bukti) return null;
  const r = rpsDariMK(mk), rps = !r || !r.n ? [] : r.lengkap === r.n ? [1] : r.ada ? [4] : [];
  return [...bukti.filter(b => !(b.tabel === 'butir' && +b.baris_id === 15 && [1, 4].includes(+b.unsur))),
          ...[...rps, ...tinjau].map(n => ({ tabel: 'butir', baris_id: 15, unsur: n }))];
}

/** S: { bukti, mk, peta, ts, rbk, tk, kelompok, tugas, nama(email), berkas(no) }; bukti = buktiUntukSkor(). */
export function daftarButir(S){
  const ta = `${S.ts - 1}/${S.ts}`, nama = S.nama || (e => e);
  const adaData = { 18: !!S.mk?.length, 30: (S.rbk || []).some(r => r.tahun_akademik === ta && r.rbk != null), 52: S.tk != null };
  return BUTIR_MANUAL.map(b => {
    const no = String(b.no);
    let ada, n = 0;
    if (b.hitung) ada = adaData[no] ? 1 : 0;
    else if (['20', '22', '24'].includes(no)) {
      n = (no === '20' ? UNSUR.capstone : UNSUR.peta_jalan).length;
      ada = hitungUnsur(no, S)?.terbaik?.ada.size || 0;
    } else { n = Object.keys(UNSUR_BUTIR[no]?.unsur || {}).length; ada = unsurAda(no, S.bukti).size; }
    const status = !ada ? 'belum' : ada < n ? 'sebagian' : 'lengkap';
    // Penanggung jawab narasi: led_penugasan per bagian LED yang memuat butir ini (butir 58 ada di dua bagian).
    const narasi = [...new Set((S.kelompok || []).filter(g => g.bagian.some(x => x.lingkup === `b${no}`))
      .map(g => (S.tugas || {})[g.id]).filter(Boolean).map(nama))].join(', ');
    return { no, judul: b.judul, kriteria: b.ket || '', status, ada, n, pihak: pihakButir(no), narasi, berkas: ada > 0 && !b.hitung || !!S.berkas?.(no),
      label: b.hitung && !ada ? 'Data kosong' : { belum: 'Belum dinilai', sebagian: 'Sebagian', lengkap: b.hitung ? 'Dari data' : 'Lengkap' }[status],
      href: TAB[no] ? `data-prodi.html?tab=${TAB[no]}` : `input-butir.html#b-${no}` };
  });
}

export const saringButir = (xs, k) => k === 'semua' ? xs : xs.filter(b => k === 'tanpa_bukti' ? !b.berkas : b.status === k);
export const ringkasButir = xs => Object.fromEntries([...Object.keys(SARINGAN), 'lengkap'].map(k => [k, saringButir(xs, k).length]));
