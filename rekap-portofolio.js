// Rekap Portofolio Ketercapaian CPL satu periode untuk laporan Kaprodi ke Dekan (Peraturan Rektor 17/UPER-R/PER/HK.00/X/2026,
// Lampiran I bagian 8; pemilik 2026-12-14). Sumber: ringkasan tanpa NIM di cpl_portofolio (patch 281) dan daftar kelas cpl_kelas.
// Tidak merata-ratakan antar-MK: cpl_kelas tidak memuat sks; capaian CPL prodi berbobot sks ada di Monitoring › Capaian CPL.
// Tanpa DOM (diuji di Node: tests/js/rekap_portofolio.test.mjs).
import { tabelK, sel, rn, pg, tanggalPanjang } from './rps-docx.js?v=9eecce1d';

const kunci = (kode, kelas) => `${String(kode || '').trim().toUpperCase()}|${String(kelas || '').trim().toUpperCase()}`;
const urutCpl = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });

/**
 * porto: baris cpl_portofolio; kelas: baris cpl_kelas (boleh kosong bagi Kaprodi yang bukan admin); ta, sem: periode.
 * Hasil: { periode, baris, belum, perCpl, jumlah }.
 */
export function rekapPortofolio(porto, kelas, ta, sem){
  const periode = `${ta} ${sem}`;
  const kls = (kelas || []).filter(k => k.tahun_akademik === ta && k.semester === sem);
  const nama = new Map(kls.map(k => [kunci(k.kode_mk, k.kelas), k.nama_mk || '']));
  const baris = (porto || []).filter(r => r.periode === periode && r.ringkasan)
    .map(r => ({ kode_mk: r.kode_mk, nama_mk: nama.get(kunci(r.kode_mk, r.kelas)) || '', kelas: r.kelas, status: r.status,
      peserta: r.ringkasan.peserta ?? null, cpl: (r.ringkasan.cpl || []).map(c => ({ kode: c.kode, teks: c.teks || '', persen: c.persen, status: c.status })),
      tanpa_cpl: r.ringkasan.tanpa_cpl || [], tindak: r.tindak || [], tindak_lalu: r.tindak_lalu || [],
      rekomendasi: r.rekomendasi || '', catatan: r.catatan_kaprodi || '',
      diperiksa: r.diperiksa || null }))
    .sort((a, b) => String(a.kode_mk).localeCompare(String(b.kode_mk)) || String(a.kelas).localeCompare(String(b.kelas)));
  const ada = new Set(baris.map(b => kunci(b.kode_mk, b.kelas)));
  const belum = kls.filter(k => !ada.has(kunci(k.kode_mk, k.kelas))).map(k => ({ kode_mk: k.kode_mk, nama_mk: k.nama_mk || '', kelas: k.kelas }))
    .sort((a, b) => String(a.kode_mk).localeCompare(String(b.kode_mk)) || String(a.kelas).localeCompare(String(b.kelas)));
  const per = new Map();
  for (const b of baris) for (const c of b.cpl) {
    const k = String(c.kode).toUpperCase();
    const x = per.get(k) || { kode: c.kode, teks: c.teks, kelas: 0, tercapai: 0, belum: [], min: null, maks: null };
    if (!x.teks && c.teks) x.teks = c.teks;
    if (c.persen != null) {
      x.kelas++;
      if (c.status === 'TERCAPAI') x.tercapai++; else x.belum.push(`${b.kode_mk} ${b.kelas}`);
      x.min = x.min == null ? c.persen : Math.min(x.min, c.persen); x.maks = x.maks == null ? c.persen : Math.max(x.maks, c.persen);
    }
    per.set(k, x);
  }
  const perCpl = [...per.values()].sort((a, b) => urutCpl(a.kode, b.kode));
  // Patch 282: pelaksanaan tindak lanjut periode sebelumnya, dilaporkan di portofolio periode ini.
  const tl = baris.flatMap(b => b.tindak_lalu.map(t => ({ ...t, mk: `${b.kode_mk} ${b.kelas}` })));
  const tlJumlah = { dilaksanakan: 0, sebagian: 0, belum: 0 };
  tl.forEach(t => { if (tlJumlah[t.status] != null) tlJumlah[t.status]++; });
  return { periode, ta, sem, baris, belum, perCpl, tl, tlJumlah,
    jumlah: { kelas: baris.length + belum.length, disusun: baris.length, diperiksa: baris.filter(b => b.status === 'diperiksa').length } };
}

const BIRU_TUA = '001F5F', BIRU_MUDA = 'E0EBF7', HIJAU = 'E2F0D9', MERAH = 'FBE4E4';
const persen = x => (x == null ? '—' : `${Math.round(x * 100)}%`);
const judul = t => sel(t, { fill: BIRU_TUA, warna: 'FFFFFF', b: true, jc: 'center', va: 'center' });
const judulBagian = t => pg(rn(t, { b: true, sz: 24, warna: BIRU_TUA }), { before: 240, after: 120, keep: true });

/** XML isi dokumen rekap. id = { prodi, fakultas, kaprodi, tanggal (YYYY-MM-DD), ambang, kelas_persen }. Diuji di Node. */
export function dokumenRekap(R, id = {}){
  const o = [];
  o.push(pg(rn('REKAP PORTOFOLIO KETERCAPAIAN CPL', { b: true, sz: 32, warna: BIRU_TUA }), { jc: 'center', before: 120 }));
  o.push(pg(rn(`Program Studi ${id.prodi || ''}${id.fakultas ? ` · Fakultas ${id.fakultas}` : ''}`, { b: true }), { jc: 'center' }));
  o.push(pg(rn(`Semester ${R.sem} Tahun Akademik ${R.ta}`, { b: true }), { jc: 'center', after: 240 }));
  o.push(pg(rn(`Dasar: Peraturan Rektor 17/UPER-R/PER/HK.00/X/2026, Lampiran I bagian 7-8. Capaian CPL tiap kelas = persentase mahasiswa ` +
    `dengan nilai CPL paling rendah ${id.ambang ?? 45}; CPL tercapai bila paling sedikit ${id.kelas_persen ?? 60}% mahasiswa mencapainya. ` +
    `Rekap ini tanpa data per mahasiswa.`, { sz: 18 }), { after: 120 }));
  o.push(tabelK([5000, 2000], [
    [sel('Kelas ber-CPL periode ini', { b: true, fill: BIRU_MUDA }), sel(String(R.jumlah.kelas), { jc: 'center' })],
    [sel('Portofolio disusun', { b: true, fill: BIRU_MUDA }), sel(String(R.jumlah.disusun), { jc: 'center' })],
    [sel('Portofolio diperiksa Kaprodi', { b: true, fill: BIRU_MUDA }), sel(String(R.jumlah.diperiksa), { jc: 'center' })]]));

  o.push(judulBagian('1. Ringkasan per CPL'));
  o.push(R.perCpl.length ? tabelK([1300, 6058, 1600, 1600, 1700, 1700], [
    [judul('CPL'), judul('Rumusan'), judul('Kelas terukur'), judul('Kelas tercapai'), judul('Rentang capaian'), judul('Belum tercapai di')],
    ...R.perCpl.map(c => [sel(`CPL-${c.kode}`, { b: true }), sel(c.teks || '—'), sel(String(c.kelas), { jc: 'center' }),
      sel(String(c.tercapai), { jc: 'center', fill: c.kelas && c.tercapai === c.kelas ? HIJAU : MERAH }),
      sel(c.min == null ? '—' : c.min === c.maks ? persen(c.min) : `${persen(c.min)} – ${persen(c.maks)}`, { jc: 'center' }),
      sel(c.belum.join(', ') || '—')])]) : pg(rn('Belum ada portofolio yang disimpan untuk periode ini.', { i: true })));

  o.push(judulBagian('2. Capaian CPL per mata kuliah'));
  o.push(R.baris.length ? tabelK([1500, 3558, 800, 3400, 2200, 2500], [
    [judul('Kode MK'), judul('Mata kuliah'), judul('Kelas'), judul('Capaian CPL (% mahasiswa)'), judul('Status portofolio'), judul('Catatan Kaprodi')],
    ...R.baris.map(b => [sel(b.kode_mk, { b: true }), sel(b.nama_mk || '—'), sel(b.kelas, { jc: 'center' }),
      sel(b.cpl.map(c => `CPL-${c.kode}: ${persen(c.persen)} ${c.status === 'TERCAPAI' ? '(tercapai)' : '(belum)'}`).join('; ') || '—'),
      sel(b.status === 'diperiksa' ? `diperiksa${b.diperiksa ? ` ${String(b.diperiksa).slice(0, 10)}` : ''}` : 'diajukan', { fill: b.status === 'diperiksa' ? HIJAU : undefined }),
      sel(b.catatan || '—')])]) : '');

  const tl = R.baris.flatMap(b => b.tindak.map(t => ({ ...t, mk: `${b.kode_mk} ${b.kelas}` })));
  o.push(judulBagian('3. Tindak lanjut CPL yang belum tercapai'));
  o.push(tl.length ? tabelK([1800, 1200, 3800, 4558, 2600], [
    [judul('MK / kelas'), judul('CPL'), judul('Dugaan penyebab'), judul('Tindakan perbaikan'), judul('Penanggung jawab')],
    ...tl.map(t => [sel(t.mk), sel(`CPL-${t.cpl}`, { jc: 'center' }), sel(t.penyebab || '—'), sel(t.tindakan || '—'), sel(t.pj || '—')])])
    : pg(rn('Tidak ada CPL yang belum tercapai pada portofolio yang disimpan.', { i: true })));

  // 4. Pelaksanaan tindak lanjut periode sebelumnya (patch 282): menutup siklus evaluasi.
  const LABEL_TL = { dilaksanakan: 'Dilaksanakan', sebagian: 'Sebagian', belum: 'Belum' };
  o.push(judulBagian('4. Pelaksanaan tindak lanjut semester sebelumnya'));
  o.push(R.tl.length ? pg(rn(`${R.tl.length} tindak lanjut dilaporkan: ${R.tlJumlah.dilaksanakan} dilaksanakan, ` +
      `${R.tlJumlah.sebagian} sebagian, ${R.tlJumlah.belum} belum.`, { b: true }), { after: 120 }) +
    tabelK([1800, 1100, 1700, 4000, 1700, 3658], [
      [judul('MK / kelas'), judul('CPL'), judul('Asal'), judul('Tindakan'), judul('Pelaksanaan'), judul('Keterangan')],
      ...R.tl.map(t => [sel(t.mk), sel(`CPL-${t.cpl}`, { jc: 'center' }), sel(`${t.dari} (${t.kelas})`), sel(t.tindakan || '—'),
        sel(LABEL_TL[t.status] || '—', { jc: 'center', fill: t.status === 'dilaksanakan' ? HIJAU : t.status === 'belum' ? MERAH : undefined }),
        sel(t.catatan || '—')])])
    : pg(rn('Belum ada tindak lanjut periode sebelumnya yang dilaporkan.', { i: true })));

  const rk = R.baris.filter(b => b.rekomendasi.trim());
  o.push(judulBagian('5. Rekomendasi untuk semester berikutnya'));
  o.push(rk.length ? tabelK([2600, 11358], rk.map(b => [sel(`${b.kode_mk} ${b.kelas}`, { b: true }), sel(b.rekomendasi)]))
    : pg(rn('Belum ada rekomendasi.', { i: true })));

  const tanpa = R.baris.filter(b => b.tanpa_cpl.length);
  if (R.belum.length || tanpa.length) {
    o.push(judulBagian('6. Kelengkapan'));
    if (R.belum.length) o.push(pg(rn(`Portofolio belum disusun (${R.belum.length} kelas): `, { b: true }),
      { after: 60 }) + pg(rn(R.belum.map(k => `${k.kode_mk} ${k.nama_mk} kelas ${k.kelas}`.replace(/\s+/g, ' ')).join('; '))));
    if (tanpa.length) o.push(pg(rn('Sub-CPMK tanpa CPL (tidak masuk capaian CPL): ', { b: true }), { before: 120, after: 60 }) +
      pg(rn(tanpa.map(b => `${b.kode_mk} ${b.kelas}: ${b.tanpa_cpl.join(', ')}`).join('; '))));
  }

  // Tanda tangan Kaprodi, rata kanan (tabelK selalu bergaris, jadi tidak dipakai di sini).
  o.push(pg(rn(`Disusun ${id.tanggal ? tanggalPanjang(id.tanggal) : ''}`), { jc: 'right', before: 480 }));
  o.push(pg(rn('Ketua Program Studi'), { jc: 'right' }));
  o.push(pg(rn(id.kaprodi || '........................................', { b: true }), { jc: 'right', before: 960 }));
  return o.join('');
}

/** Berkas .docx A4 lanskap. opsi: { JSZip, type ('blob' | 'nodebuffer') }. */
export async function buatRekapDocx(R, id, { JSZip, type = 'blob' } = {}){
  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<w:body>${dokumenRekap(R, id)}<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>` +
`<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generateAsync({ type, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
