// Impor data laboratorium dari Excel (pemilik 2026-12-04, tahap 3 halaman lab publik): templat Templat_Laboratorium.xlsx
// (tools/buat_templat_lab.py) diisi kepala lab secara luring, diunggah di Kelola laboratorium › Impor dari Excel, diperiksa
// (pratinjau, galat per baris), lalu disimpan ke laboratorium (82), lab_layanan (243), dan lab_alat (199).
// Aturan sama dengan formulir: ringkasan 20-1500 huruf, periksaLayanan/bacaTarif (lab.js), alat seperti lab-inventaris.html.
// Baris yang sudah ada dicocokkan menurut nama (tanpa beda huruf besar-kecil/spasi): sel kosong TIDAK menghapus isian lama.
// Hak mengikuti RLS: lab baru hanya admin; layanan admin-dosen atau kepala lab itu; alat admin, Kaprodi, atau kepala lab itu.
// Logika murni, diuji di tests/js/impor-lab.test.mjs.
import { KONDISI_ALAT, bacaTarif, periksaLayanan } from './lab.js?v=6cee8ebd';
import { pilihan, tanggalSel } from './impor-kerjasama.js?v=23b34d0a';

export const YA_TIDAK = [['ya', 'Ya'], ['tidak', 'Tidak']];
export const KONDISI = Object.entries(KONDISI_ALAT);   // [['baik','Baik'], ['perlu_perbaikan','Perlu perbaikan'], ['rusak','Rusak']]

// Lembar dan kolom: [kunci, judul kolom di Excel, wajib]. Judul sama dengan tools/buat_templat_lab.py (diuji).
export const LEMBAR = { lab: 'Laboratorium', layanan: 'Layanan', alat: 'Alat' };
export const KOLOM = {
  lab: [
    ['nama', 'Nama laboratorium', true],
    ['ringkasan', 'Ringkasan', true],
    ['kontak_layanan', 'Kontak layanan pengujian', false],
    ['mata_kuliah', 'Kode MK praktikum', false],
    ['urutan', 'Urutan tampil', false],
  ],
  layanan: [
    ['lab', 'Laboratorium', true],
    ['nama', 'Jenis uji', true],
    ['metode', 'Metode / standar', false],
    ['satuan', 'Satuan', false],
    ['tarif', 'Tarif (rupiah)', false],
    ['lama_kerja', 'Lama pengerjaan', false],
    ['syarat_contoh', 'Syarat benda uji', false],
    ['keterangan', 'Keterangan', false],
    ['urutan', 'Urutan', false],
    ['tampil', 'Tampil di situs', false],
  ],
  alat: [
    ['lab', 'Laboratorium', true],
    ['nama', 'Nama alat', true],
    ['merek_tipe', 'Merek / tipe', false],
    ['jumlah', 'Jumlah', false],
    ['kondisi', 'Kondisi', false],
    ['lokasi', 'Lokasi', false],
    ['kalibrasi_perlu', 'Perlu kalibrasi', false],
    ['kalibrasi_terakhir', 'Kalibrasi terakhir', false],
    ['kalibrasi_bulan', 'Interval kalibrasi (bulan)', false],
    ['boleh_dipinjam', 'Boleh dipinjam mahasiswa', false],
    ['catatan', 'Catatan', false],
  ],
};

const rapat = s => String(s ?? '').replace(/\s+/g, ' ').trim();
export const kunciNama = s => rapat(s).toLowerCase();
const normJudul = s => kunciNama(String(s ?? '').replace(/\*/g, '').replace(/\(.*?\)/g, ''));
const kosong = v => v == null || (!(v instanceof Date) && rapat(v) === '');
const bulat = (v, min, max) => {
  const s = rapat(v);
  if (!s) return '';
  const n = Number(s);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

/** Baca satu lembar menurut KOLOM[jenis]; baris judul = baris (dari 10 teratas) yang memuat kolom wajib pertama. */
function bacaLembar(rows, jenis){
  const kolom = KOLOM[jenis];
  const pertama = normJudul(kolom.find(k => k[2])[1]);
  let ij = -1;
  for (let i = 0; i < Math.min(rows.length, 10); i++) if ((rows[i] || []).map(normJudul).includes(pertama)) { ij = i; break; }
  if (ij < 0) return { baris: [], hilang: kolom.filter(k => k[2]).map(k => k[1]), ada: rows.some(r => (r || []).some(v => !kosong(v))) };
  const posisi = new Map();
  (rows[ij] || []).forEach((j, i) => {
    const k = kolom.find(([, l]) => normJudul(j) === normJudul(l));
    if (k && !posisi.has(k[0])) posisi.set(k[0], i);
  });
  const hilang = kolom.filter(([k, , w]) => w && !posisi.has(k)).map(k => k[1]);
  const baris = [];
  rows.slice(ij + 1).forEach((r, n) => {
    const sel = k => (posisi.has(k) ? (r || [])[posisi.get(k)] : null);
    if (kolom.every(([k]) => kosong(sel(k)))) return;
    baris.push({ no: ij + 2 + n, sel });
  });
  return { baris, hilang, ada: true };
}

function teks(d, galat, sel, k, nama, maks){
  const v = rapat(sel(k));
  if (!v) return;
  if (v.length > maks) galat.push(`${nama} paling banyak ${maks} huruf`); else d[k] = v;
}
function yaTidak(d, galat, sel, k, nama){
  const v = pilihan(sel(k), YA_TIDAK);
  if (v == null) galat.push(`${nama} "${rapat(sel(k))}": isi Ya atau Tidak`); else if (v) d[k] = v === 'ya';
}

/**
 * Baca buku kerja (SheetJS: {nama lembar: sheet_to_json header:1, cellDates}) -> { lab, layanan, alat, hilang, kosong }.
 * Tiap baris: { no, data, galat }; data hanya memuat sel yang diisi (kunci kolom tabel), lab = nama lab (layanan/alat).
 * mk = daftar kode MK yang dikenal (kosong = kode tidak diperiksa).
 */
export function bacaBukuLab(buku = {}, { mk = [] } = {}){
  const kodeMk = new Set(mk.map(k => String(k).trim().toUpperCase()));
  const out = { lab: [], layanan: [], alat: [], hilang: [] };
  const ambil = jenis => {
    const nama = Object.keys(buku).find(n => kunciNama(n) === kunciNama(LEMBAR[jenis]));
    const h = bacaLembar(nama ? buku[nama] : [], jenis);
    if (nama && h.ada) for (const k of h.hilang) out.hilang.push(`Lembar ${LEMBAR[jenis]}: kolom "${k}" tidak ada`);
    return h.hilang.length ? [] : h.baris;
  };

  for (const { no, sel } of ambil('lab')) {
    const galat = [], d = {};
    d.nama = rapat(sel('nama'));
    if (d.nama.length < 3 || d.nama.length > 120) galat.push('Nama laboratorium 3-120 huruf');
    const rk = String(sel('ringkasan') ?? '').trim();
    if (rk) { if (rk.length < 20 || rk.length > 1500) galat.push('Ringkasan 20-1500 huruf'); else d.ringkasan = rk; }
    teks(d, galat, sel, 'kontak_layanan', 'Kontak layanan', 200);
    const mkSel = rapat(sel('mata_kuliah'));
    if (mkSel) {
      const xs = [...new Set(mkSel.split(/[,;\n]+/).map(s => s.trim().toUpperCase()).filter(Boolean))];
      const asing = kodeMk.size ? xs.filter(k => !kodeMk.has(k)) : [];
      if (asing.length) galat.push(`Kode MK tidak dikenal: ${asing.join(', ')}`);
      else if (xs.length > 40) galat.push('Paling banyak 40 MK praktikum');
      else d.mata_kuliah = xs;
    }
    const u = bulat(sel('urutan'), -1000, 100000);
    if (u == null) galat.push('Urutan tampil harus bilangan bulat'); else if (u !== '') d.urutan = u;
    out.lab.push({ no, data: d, galat });
  }

  for (const { no, sel } of ambil('layanan')) {
    const galat = [], d = { lab: rapat(sel('lab')), nama: rapat(sel('nama')) };
    if (!d.lab) galat.push('Laboratorium kosong');
    for (const [k, nama, maks] of [['metode', 'Metode/standar', 200], ['satuan', 'Satuan', 60], ['lama_kerja', 'Lama pengerjaan', 60],
                                   ['syarat_contoh', 'Syarat benda uji', 500], ['keterangan', 'Keterangan', 500]]) teks(d, galat, sel, k, nama, maks);
    const tr = bacaTarif(typeof sel('tarif') === 'number' ? String(sel('tarif')) : sel('tarif'));
    if (tr.galat) galat.push(tr.galat.replace(/\.$/, '')); else if (tr.tarif != null) d.tarif = tr.tarif;
    const u = bulat(sel('urutan'), -1000, 100000);
    if (u == null) galat.push('Urutan harus bilangan bulat'); else if (u !== '') d.urutan = u;
    yaTidak(d, galat, sel, 'tampil', 'Tampil di situs');
    if (d.nama.length < 2 || d.nama.length > 200) galat.push('Jenis uji 2-200 huruf');
    const g = galat.length ? '' : periksaLayanan(d);   // pengaman terakhir: batas sama dengan check tabel lab_layanan
    if (g) galat.push(g.replace(/\.$/, ''));
    out.layanan.push({ no, data: d, galat });
  }

  for (const { no, sel } of ambil('alat')) {
    const galat = [], d = { lab: rapat(sel('lab')), nama: rapat(sel('nama')) };
    if (!d.lab) galat.push('Laboratorium kosong');
    if (d.nama.length < 2 || d.nama.length > 200) galat.push('Nama alat 2-200 huruf');
    teks(d, galat, sel, 'merek_tipe', 'Merek/tipe', 200);
    teks(d, galat, sel, 'lokasi', 'Lokasi', 120);
    teks(d, galat, sel, 'catatan', 'Catatan', 1000);
    const j = bulat(sel('jumlah'), 0, 100000);
    if (j == null) galat.push('Jumlah harus bilangan bulat 0-100000'); else if (j !== '') d.jumlah = j;
    const kd = pilihan(sel('kondisi'), KONDISI);
    if (kd == null) galat.push(`Kondisi "${rapat(sel('kondisi'))}": pilih Baik, Perlu perbaikan, atau Rusak`); else if (kd) d.kondisi = kd;
    yaTidak(d, galat, sel, 'kalibrasi_perlu', 'Perlu kalibrasi');
    yaTidak(d, galat, sel, 'boleh_dipinjam', 'Boleh dipinjam mahasiswa');
    const t = tanggalSel(sel('kalibrasi_terakhir'));
    if (t == null) galat.push(`Kalibrasi terakhir "${rapat(sel('kalibrasi_terakhir'))}" bukan tanggal`); else if (t) d.kalibrasi_terakhir = t;
    const b = bulat(sel('kalibrasi_bulan'), 1, 120);
    if (b == null) galat.push('Interval kalibrasi harus bilangan bulat 1-120 (bulan)'); else if (b !== '') d.kalibrasi_bulan = b;
    out.alat.push({ no, data: d, galat });
  }
  out.kosong = !out.lab.length && !out.layanan.length && !out.alat.length;
  return out;
}

const sama = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Kolom yang berubah: isian (hanya sel terisi) dibanding baris tersimpan. */
const ubahan = (isi, lama) => Object.fromEntries(Object.entries(isi).filter(([k, v]) => !sama(v, lama[k])));

/**
 * Rencana impor. hasil = bacaBukuLab(...); ada = { lab, layanan, alat } baris tersimpan (dengan id);
 * hak = { admin, adminDosen, kaprodi, labSaya: [id] }.
 * -> { lab: {baru, ubah}, layanan: {baru, ubah}, alat: {baru, ubah}, lewat: [{lembar, no, nama, alasan}],
 *      galat: [{lembar, no, nama, galat}], sama: n }.
 * baru: data siap insert (layanan/alat membawa `lab` = nama lab; id lab diisi saat menyimpan, karena lab baru belum ber-id).
 * ubah: { id, nama, isi } (hanya kolom yang berubah).
 */
export function rencanaImporLab(hasil, ada = {}, hak = {}){
  const out = { lab: { baru: [], ubah: [] }, layanan: { baru: [], ubah: [] }, alat: { baru: [], ubah: [] }, lewat: [], galat: [], sama: 0 };
  const labAda = new Map((ada.lab || []).map(l => [kunciNama(l.nama), l]));
  const milik = id => (hak.labSaya || []).map(Number).includes(Number(id));
  const bolehLab = id => !!hak.admin || milik(id);
  const bolehLayanan = id => !!hak.adminDosen || milik(id);
  const bolehAlat = id => !!hak.admin || !!hak.kaprodi || milik(id);
  const labBaru = new Set();
  const salah = (lembar, b) => out.galat.push({ lembar, no: b.no, nama: b.data.nama || '', galat: b.galat });
  const lewati = (lembar, b, alasan) => out.lewat.push({ lembar, no: b.no, nama: b.data.nama || '', alasan });

  const dipakaiLab = new Set();
  for (const b of hasil.lab || []) {
    if (b.galat.length) { salah('Laboratorium', b); continue; }
    const k = kunciNama(b.data.nama);
    if (dipakaiLab.has(k)) { lewati('Laboratorium', b, 'kembar dengan baris sebelumnya di berkas'); continue; }
    dipakaiLab.add(k);
    const lama = labAda.get(k);
    if (!lama) {
      if (!hak.admin) { lewati('Laboratorium', b, 'lab baru hanya bisa dibuat admin'); continue; }
      if (!b.data.ringkasan) { out.galat.push({ lembar: 'Laboratorium', no: b.no, nama: b.data.nama, galat: ['Ringkasan wajib untuk lab baru'] }); continue; }
      out.lab.baru.push({ ...b.data });
      labBaru.add(k);
      continue;
    }
    if (!bolehLab(lama.id)) { lewati('Laboratorium', b, 'bukan laboratorium yang Anda kelola'); continue; }
    const { nama, ...isi } = b.data;
    const u = ubahan(isi, lama);
    if (Object.keys(u).length) out.lab.ubah.push({ id: lama.id, nama: lama.nama, isi: u }); else out.sama++;
  }

  for (const [jenis, lembar, boleh] of [['layanan', 'Layanan', bolehLayanan], ['alat', 'Alat', bolehAlat]]) {
    const dipakai = new Set();
    for (const b of hasil[jenis] || []) {
      if (b.galat.length) { salah(lembar, b); continue; }
      const kl = kunciNama(b.data.lab), lab = labAda.get(kl);
      if (!lab && !labBaru.has(kl)) { lewati(lembar, b, `laboratorium "${b.data.lab}" tidak ada di situs atau di lembar Laboratorium`); continue; }
      if (lab ? !boleh(lab.id) : !hak.admin) { lewati(lembar, b, 'bukan laboratorium yang Anda kelola'); continue; }
      const kunci = kl + '|' + kunciNama(b.data.nama);
      if (dipakai.has(kunci)) { lewati(lembar, b, 'kembar dengan baris sebelumnya di berkas'); continue; }
      dipakai.add(kunci);
      const lama = lab && (ada[jenis] || []).find(x => x.laboratorium_id === lab.id && kunciNama(x.nama) === kunciNama(b.data.nama));
      const { lab: _l, nama, ...isi } = b.data;
      if (!lama) {
        if (jenis === 'alat' && isi.kalibrasi_perlu && !isi.kalibrasi_bulan) {
          out.galat.push({ lembar, no: b.no, nama, galat: ['Perlu kalibrasi: isi Interval kalibrasi (bulan)'] }); continue;
        }
        out[jenis].baru.push({ ...b.data });
        continue;
      }
      if (jenis === 'alat' && (isi.kalibrasi_perlu ?? lama.kalibrasi_perlu) && !(isi.kalibrasi_bulan ?? lama.kalibrasi_bulan)) {
        out.galat.push({ lembar, no: b.no, nama, galat: ['Perlu kalibrasi: isi Interval kalibrasi (bulan)'] }); continue;
      }
      const u = ubahan(isi, lama);
      if (Object.keys(u).length) out[jenis].ubah.push({ id: lama.id, nama: lama.nama, lab: lab.nama, isi: u }); else out.sama++;
    }
  }
  return out;
}

/** Jumlah perubahan yang akan disimpan. */
export const jumlahRencana = r => ['lab', 'layanan', 'alat'].reduce((s, k) => s + r[k].baru.length + r[k].ubah.length, 0);
