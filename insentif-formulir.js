// Formulir Pengajuan Insentif Publikasi Dosen (264-patch-insentif-formulir.sql, pemilik 2026-12-04): lampiran memo ke Dekan.
// Memonya dibuat di sistem surat universitas (Andin); situs hanya membuat formulir ini (Word), terisi dari data karya dan
// isian klaim (insentif_publikasi.formulir). Susunan mengikuti formulir contoh pemilik 2026-12-02. Diuji di
// tests/js/insentif-formulir.test.mjs. Tanda tangan pengaju: dibubuhkan dosen sendiri pada Word/cetakan.
import { para, run, LEBAR, buatDocx } from './docx-dasar.js?v=d9254d42';

export const JENIS_FORMULIR = {
  buku: 'Buku Referensi / Monograf',
  bab_buku: 'Book Chapter',
  jurnal_int: 'Jurnal Internasional Terindeks SCOPUS atau Thomson Web of Science',
  prosiding_int: 'Prosiding Internasional Terindeks SCOPUS atau Thomson Web of Science',
  jurnal_nas: 'Jurnal Nasional Terakreditasi DIKTI',
  jurnal_uper: 'Jurnal Nasional Tidak Terakreditasi (Terbitan UPER)',
};
const BERKALA = ['jurnal_int', 'prosiding_int', 'jurnal_nas', 'jurnal_uper'];

/** Tebakan awal dari karya {jenis, indeksasi}: jenis formulir, kuartil (Scopus), pilihan Sinta (indeksasi karya per pasangan). */
export function tebakFormulir(karya = {}){
  const ix = String(karya.indeksasi || ''), j = karya.jenis;
  const intl = /^scopus_q[1-4]$/.test(ix) || ix === 'wos', sinta = ix.match(/^sinta_(\d)_(\d)$/);
  const jenis = j === 'buku' ? 'buku' : j === 'bab_buku' ? 'bab_buku' : j === 'prosiding' && intl ? 'prosiding_int'
    : j === 'jurnal' && intl ? 'jurnal_int' : j === 'jurnal' && sinta ? 'jurnal_nas' : '';
  return { jenis, kuartil: /^scopus_q[1-4]$/.test(ix) ? 'Q' + ix.slice(-1) : '', sintaPilihan: sinta ? [sinta[1], sinta[2]] : ['1', '2', '3', '4', '5', '6'] };
}

/**
 * Isian yang masih kurang (kalimat pendek, urut tampil). f = insentif_publikasi.formulir; mahasiswa = [{nim, nama, sipil}].
 * Kosong = formulir lengkap.
 */
export function kurangFormulir(f = {}, mahasiswa = []){
  const out = [], ada = k => String(f[k] ?? '').trim() !== '';
  if (!JENIS_FORMULIR[f.jenis]) return ['jenis publikasi'];
  if (f.jenis === 'jurnal_int' && !ada('kuartil')) out.push('kuartil (Q1–Q4)');
  if (f.jenis === 'jurnal_nas' && !ada('sinta')) out.push('peringkat Sinta');
  if (f.jenis === 'bab_buku' && !ada('nama_buku')) out.push('nama buku');
  if (['buku', 'bab_buku'].includes(f.jenis)) ['isbn', 'penerbit'].forEach(k => { if (!ada(k)) out.push(k === 'isbn' ? 'ISBN' : 'penerbit'); });
  if (typeof f.hibah !== 'boolean') out.push('luaran hibah penelitian (ya/tidak)');
  else if (f.hibah && !ada('nama_hibah')) out.push('nama hibah penelitian');
  const prodi = f.prodi_mahasiswa || {};
  if (mahasiswa.some(m => !m.sipil && !String(prodi[m.nim] || '').trim())) out.push('program studi penulis mahasiswa');
  return out;
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
/** Tanggal panjang WIB, mis. "4 Desember 2026". */
export const tanggalFormulir = (kini = new Date()) => { const d = new Date(kini.getTime() + 7 * 3600e3);
  return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

const KOTAK = (x, t, o = {}) => run(`${x ? '☒' : '☐'} ${t}`, o);
const p0 = (isi, o = {}) => para(isi, { before: 0, after: 40, jc: 'left', ...o });
const baris = (label, isi) => ({ label, isi: Array.isArray(isi) ? isi : [isi] });
// Tabel dua kolom tanpa kepala (label | isi beberapa paragraf), garis tipis.
function tabelForm(xs){
  const w = [Math.round(LEBAR * 0.27), LEBAR - Math.round(LEBAR * 0.27)];
  const garis = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`).join('');
  const sel = (lebar, ps) => `<w:tc><w:tcPr><w:tcW w:w="${lebar}" w:type="dxa"/></w:tcPr>${ps.join('') || p0('')}</w:tc>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${LEBAR}" w:type="dxa"/><w:tblBorders>${garis}</w:tblBorders><w:tblLayout w:type="fixed"/>` +
    `<w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${w.map(x => `<w:gridCol w:w="${x}"/>`).join('')}</w:tblGrid>` +
    xs.map(r => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${sel(w[0], [p0(run(r.label, { b: true }))])}${sel(w[1], r.isi)}</w:tr>`).join('') + '</w:tbl>';
}
const rinci = (label, nilai) => p0(run(`      ${label}: ${nilai || ''}`));

/**
 * Isi <w:body> formulir. d = { dosen: {nama, nip}, prodi, institusi, kota, tanggal (teks), karya: {judul, nama_terbitan, volume, nomor,
 * halaman, url, doi}, korespondensi: boolean, mahasiswa: [{nim, nama, sipil}], f: insentif_publikasi.formulir }.
 */
export function isiFormulir(d){
  const f = d.f || {}, k = d.karya || {}, inst = d.institusi || 'Universitas', jn = f.jenis;
  const out = [p0(run('FORMULIR PENGAJUAN INSENTIF PUBLIKASI DOSEN', { b: true, sz: 26 }), { jc: 'center', after: 240 })];
  const pilihQ = ['Q1', 'Q2', 'Q3', 'Q4'].map(q => `${f.kuartil === q ? '☒' : '☐'} ${q}`).join('   ');
  const pilihS = ['1', '2', '3', '4', '5', '6'].map(s => `${String(f.sinta) === s ? '☒' : '☐'} Sinta ${s}`).join('   ');
  const buku = jn === 'buku', bab = jn === 'bab_buku', berkala = BERKALA.includes(jn);
  const jenis = [
    p0(KOTAK(buku, JENIS_FORMULIR.buku)), rinci('ISBN', buku ? f.isbn : ''), rinci('Penerbit', buku ? f.penerbit : ''),
    rinci('Jumlah Halaman', buku ? f.jumlah_halaman : ''),
    p0(KOTAK(bab, JENIS_FORMULIR.bab_buku), { before: 80 }), rinci('Nama Buku', bab ? f.nama_buku : ''), rinci('ISBN', bab ? f.isbn : ''),
    rinci('Penerbit', bab ? f.penerbit : ''), rinci('Jumlah Halaman', bab ? f.jumlah_halaman : ''),
    p0(KOTAK(jn === 'jurnal_int', JENIS_FORMULIR.jurnal_int), { before: 80 }), p0(run(`      ${jn === 'jurnal_int' ? pilihQ : '☐ Q1   ☐ Q2   ☐ Q3   ☐ Q4'}`)),
    p0(KOTAK(jn === 'prosiding_int', JENIS_FORMULIR.prosiding_int), { before: 80 }),
    p0(KOTAK(jn === 'jurnal_nas', JENIS_FORMULIR.jurnal_nas), { before: 80 }),
    p0(run(`      ${jn === 'jurnal_nas' ? pilihS : ['1', '2', '3', '4', '5', '6'].map(s => `☐ Sinta ${s}`).join('   ')}`)),
    p0(KOTAK(jn === 'jurnal_uper', JENIS_FORMULIR.jurnal_uper), { before: 80 }),
    p0(run(berkala ? 'Keterangan terbitan:' : 'Keterangan terbitan (jurnal/prosiding):', { b: true }), { before: 120 }),
    rinci('Nama Jurnal', berkala ? k.nama_terbitan : ''), rinci('ISSN', berkala ? f.issn : ''),
    rinci('Volume', berkala ? [k.volume, k.nomor && `No. ${k.nomor}`].filter(Boolean).join(', ') : ''), rinci('Halaman', berkala ? k.halaman : ''),
    rinci('URL', berkala ? (k.url || (k.doi ? `https://doi.org/${String(k.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')}` : '')) : ''),
    rinci('Institusi yang menerbitkan', berkala ? f.institusi_penerbit : ''),
  ];
  const mhs = d.mahasiswa || [], prodiM = f.prodi_mahasiswa || {};
  const ket = [p0(run(`Nama Dosen : ${d.dosen?.nama || ''}`)), p0(run(`NIP : ${d.dosen?.nip || ''}`)),
    p0(KOTAK(mhs.length > 0, `Terdapat mahasiswa ${inst} di antara nama-nama penulis.`), { before: 80 }),
    ...(mhs.length ? mhs.flatMap((m, i) => [p0(run(`      ${i + 1}. Nama Mahasiswa: ${m.nama || ''}`)),
      p0(run(`          Program Studi: ${m.sipil ? (d.prodi || '') : (prodiM[m.nim] || '')}`)), p0(run(`          NIM: ${m.nim || ''}`))])
      : [rinci('Nama Mahasiswa', ''), rinci('Program Studi', ''), rinci('NIM', '')]),
    p0(KOTAK(mhs.length === 0, `Tidak terdapat nama mahasiswa ${inst} di antara nama-nama penulis.`), { before: 80 })];
  const hibah = [p0(KOTAK(f.hibah === true, 'Publikasi merupakan luaran dari kegiatan/hibah penelitian (nama hibah penelitian dicantumkan pada bagian acknowledgment).')),
    rinci('Nama Hibah Penelitian', f.hibah === true ? f.nama_hibah : ''),
    p0(KOTAK(f.hibah === false, 'Publikasi bukan merupakan luaran dari kegiatan penelitian.'), { before: 80 })];
  out.push(tabelForm([
    baris('Nama Dosen', p0(run(d.dosen?.nama || ''))), baris('NIP', p0(run(d.dosen?.nip || ''))),
    baris('Program Studi', p0(run(d.prodi || ''))), baris('Judul Publikasi', p0(run(k.judul || ''))),
    baris('Jenis Publikasi', jenis),
    baris('Peran Authorship Dosen', p0(KOTAK(!!d.korespondensi, `Dosen ${inst} menjadi corresponding author (dibuktikan dengan penyertaan bukti korespondensi).`))),
    baris('Keterlibatan Mahasiswa dalam Publikasi', ket),
    baris('Luaran Kegiatan Penelitian', hibah),
  ]));
  // Tempat dan tanggal, pengaju (tanda tangan dibubuhkan dosen), catatan rujukan daftar jurnal.
  const kanan = (isi, o = {}) => para(isi, { jc: 'right', before: 0, after: 0, ...o });
  out.push(kanan(run(`${d.kota || ''}, ${d.tanggal || ''}`), { before: 360 }));
  out.push(kanan(run('Pengaju')));
  out.push(kanan(run(''), { after: 900 }));
  out.push(kanan(run(`( ${d.dosen?.nama || '……………………………'} )`)));
  out.push(p0(run('Catatan:', { b: true, sz: 18 }), { before: 360 }));
  out.push(p0(run('Daftar jurnal internasional terindeks SCOPUS atau Thomson Web of Science dapat dilihat pada website Scimago Journal & Country Rank '
    + 'melalui tautan www.scimagojr.com dan/atau Scopus melalui tautan https://www.scopus.com/sources', { sz: 18 })));
  out.push(p0(run('Daftar jurnal nasional terindeks DIKTI dapat dilihat melalui tautan http://sinta2ristekdikti.go.id', { sz: 18 })));
  return out.join('');
}

/** Word formulir (Blob). */
export const buatFormulir = d => buatDocx(isiFormulir(d));
/** Nama berkas: Formulir_Insentif_<Nama dosen>_<judul singkat>.docx */
export const namaBerkasFormulir = (dosen, judul) => `Formulir_Insentif_${[dosen, String(judul || '').slice(0, 40)].map(x => String(x || '')
  .normalize('NFD').replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '')).filter(Boolean).join('_')}.docx`;

// ---------- 265: lampiran memo sekaligus (zip per klaim) ----------
const LABEL_LAMPIRAN = { naskah: 'Artikel', indeksasi: 'Bukti_indeksasi', loa: 'LoA_bukti_terbit', pernyataan: 'Surat_pernyataan' };
const LABEL_TEKS = { naskah: 'Artikel', indeksasi: 'Bukti indeksasi', loa: 'LoA / bukti terbit', pernyataan: 'Surat pernyataan' };
const amanNama = s => String(s || 'berkas').normalize('NFD').replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '') || 'berkas';

/** Nama zip: Lampiran_Memo_Insentif_<Nama dosen>_<judul singkat>.zip */
export const namaZipLampiran = (dosen, judul) => namaBerkasFormulir(dosen, judul).replace(/^Formulir_Insentif/, 'Lampiran_Memo_Insentif').replace(/\.docx$/, '.zip');

/**
 * Susunan zip lampiran. berkas = hasil Apps Script insentif_lampiran ([{jenis, judul, url, name?, data?, alasan?}]);
 * kurang = jenis wajib yang belum diunggah (berkasKurang). Hasil { entri: [{nama, data}], catatan } dengan nomor urut
 * mulai 2 (1 = formulir); catatan = isi Catatan_lampiran.txt, '' bila semua berkas ikut.
 */
export function susunLampiran(berkas = [], kurang = []){
  const entri = [], luar = [];
  for (const b of berkas) {
    if (!b.data) { luar.push(`- ${LABEL_TEKS[b.jenis] || b.jenis}${b.judul ? ` (${b.judul})` : ''}: ${b.url}${b.alasan ? ` [${b.alasan}]` : ''}`); continue; }
    entri.push({ nama: `${entri.length + 2}_${LABEL_LAMPIRAN[b.jenis] || amanNama(b.jenis)}_${amanNama(b.name)}`, data: b.data });
  }
  const baris = [];
  if (luar.length) baris.push('Berkas yang tidak ikut dalam zip (buka atau unduh dari tautannya):', ...luar);
  if (kurang.length) baris.push(...(baris.length ? [''] : []), `Belum diunggah di bukti karya: ${kurang.map(j => LABEL_TEKS[j] || j).join(', ')}.`);
  return { entri, catatan: baris.join('\r\n') };
}
