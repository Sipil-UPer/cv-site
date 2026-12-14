// Portofolio Ketercapaian CPL ke Word (.docx), susunan mengikuti formulir UP-SPMI/FR101/R00
// (Peraturan Rektor UPER 17/UPER-R/PER/HK.00/X/2026 Lampiran IV; pemilik 2026-12-14). Dwibahasa, A4 lanskap.
// Dibuat di peramban dosen; memuat NIM dan nama mahasiswa, jadi berkasnya tidak diunggah ke situs.
// Masukan: P = hitungPortofolio (portofolio-cpl.js), id = identitas kelas, isian = {evaluasi, tindak, rekomendasi},
// grafik = [{cpl, png, w, h}] (PNG dari kanvas di peramban; boleh kosong, mis. di uji Node).
import { tabelK, sel, rn, pg, paragraf, tanggalPanjang } from './rps-docx.js?v=9eecce1d';

const BIRU_TUA = '001F5F', BIRU_MUDA = 'E0EBF7', HIJAU = 'E2F0D9', MERAH = 'FBE4E4';
const LEBAR = 13958;   // lebar isi A4 lanskap dengan margin 1440 twip
const persen = x => (x == null ? '—' : `${Math.round(x)}%`);
const angka = x => (x == null ? '—' : (Math.round(x * 10) / 10).toString().replace('.', ','));
const judul = t => sel(t, { fill: BIRU_TUA, warna: 'FFFFFF', b: true, jc: 'center', va: 'center' });
const judulBagian = t => pg(rn(t, { b: true, sz: 24, warna: BIRU_TUA }), { before: 240, after: 120, keep: true });
const ganti = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';

/** Blok identitas MK di awal tiap bagian. */
function identitas(id, kpi = ''){
  const b = [['Mata Kuliah / Subject', id.nama_mk], ['Kode Mata Kuliah / Subject Code', id.kode_mk],
    ['Semester - Tahun Akademik / Semester - Academic Year', `${id.semester} / ${id.semester_en} - ${id.tahun_akademik}`],
    ['Kelas / Class', id.kelas],
    ['Koordinator dan Dosen Pengampu / Coordinator and Lecturer', id.pengampu]];
  if (kpi) b.push(['KPI', kpi]);
  return tabelK([4200, 9758], b.map(([k, v]) => [sel(k, { b: true, fill: BIRU_MUDA }), sel(v || '—')])) + pg('', { after: 120 });
}

export const KPI = (ambang, kelas) => `minimal ${kelas}% mahasiswa mencapai capaian paling rendah ${ambang}% pada setiap CPL / ` +
  `at least ${kelas}% of students achieving at least ${ambang}% marks for any particular SO`;

/** XML isi dokumen (tanpa pembungkus). Diuji di Node. */
export function dokumenPortofolio(P, id, isian = {}, grafik = []){
  const kpi = KPI(P.ambang, P.kelasPersen);
  const out = [];
  // Sampul
  out.push(pg(rn(`FAKULTAS ${String(id.fakultas || '').toUpperCase()} / FACULTY OF ${String(id.fakultas_en || id.fakultas || '').toUpperCase()}`, { b: true, sz: 24 }), { jc: 'center', before: 600 }));
  out.push(pg(rn('PORTOFOLIO KETERCAPAIAN CPL', { b: true, sz: 36, warna: BIRU_TUA }), { jc: 'center', before: 240 }));
  out.push(pg(rn('STUDENT OUTCOME REPORT AND ANALYSIS', { b: true, i: true, sz: 28, warna: BIRU_TUA }), { jc: 'center', after: 360 }));
  out.push(tabelK([4200, 9758], [['MATA KULIAH / SUBJECT', id.nama_mk], ['KODE MATA KULIAH / SUBJECT CODE', id.kode_mk],
    ['KOORDINATOR DAN DOSEN PENGAMPU / COORDINATOR AND LECTURER', id.pengampu]].map(([k, v]) => [sel(k, { b: true }), sel(v || '—')])));
  out.push(pg(rn(`PROGRAM STUDI ${String(id.prodi || '').toUpperCase()} / STUDY PROGRAM ${String(id.prodi_en || id.prodi || '').toUpperCase()}`, { b: true }), { jc: 'center', before: 360 }));
  out.push(pg(rn(`SEMESTER ${id.semester.toUpperCase()} TAHUN AKADEMIK ${id.tahun_akademik}${id.angkatan ? ` (ANGKATAN ${id.angkatan})` : ''}`, { b: true }), { jc: 'center' }));
  out.push(pg(rn(`${id.semester_en.toUpperCase()} SEMESTER ACADEMIC YEAR ${id.tahun_akademik}${id.angkatan ? ` (COHORT ${id.angkatan})` : ''}`, { b: true, i: true }), { jc: 'center', after: 240 }));
  out.push(pg(rn('DAFTAR ISI / TABLE OF CONTENTS', { b: true }), { before: 240, after: 60 }));
  ['Pemetaan CPMK ke CPL / Mapping Course Outcomes to Student Outcomes',
   'Penilaian CPL dan CPMK / Student Outcomes (SO) and Course Outcomes (CO) Assessment',
   'Penilaian CPL / Student Outcomes (SO) Assessment', 'Grafik Ketercapaian CPL / Graph of Student Outcome (SO) Achievement',
   'Laporan Evaluasi / Evaluation Report', 'Rekomendasi / Recommendation'].forEach((t, i) => out.push(pg(rn(`${i + 1}. ${t}`))));

  // 1. Pemetaan
  out.push(ganti, judulBagian('1. PEMETAAN CPMK (CO) KE CPL (SO) / MAPPING COURSE OUTCOMES (CO) TO STUDENT OUTCOMES (SO)'), identitas(id));
  const cpmkTeks = new Map(P.cpmk.map(c => [c.kode, c.teks]));
  out.push(tabelK([1700, 6058, 1500, 4700], [{ kepala: true, sel: [judul('CPMK / CO'), judul('Sub-CPMK'), judul('CPL / SO'), judul('Asesmen / Assessment')] },
    ...P.sub.map(s => [sel(`${s.cpmk}${cpmkTeks.get(s.cpmk) ? `\n${cpmkTeks.get(s.cpmk)}` : ''}`, { sz: 16 }),
      sel(`${s.kode}${s.teks ? `: ${s.teks}` : ''}`), sel(s.cpl ? `CPL-${s.cpl}` : '(belum dipetakan)', { jc: 'center' }), sel(s.asesmen.join(', '))])]));
  if (P.tanpa.length) out.push(pg(rn(`Catatan: Sub-CPMK tanpa CPL tidak dihitung: ${P.tanpa.join(', ')}.`, { i: true }), { before: 60 }));

  // 2. Penilaian CPL dan CPMK: skor per pasangan (CPMK, CPL), skor maksimum = bobot Sub-CPMK-nya
  out.push(ganti, judulBagian('2. PENILAIAN CPL (SO) DAN CPMK (CO) / STUDENT OUTCOMES (SO) AND COURSE OUTCOMES (CO) ASSESSMENT'), identitas(id, kpi));
  const np = P.pasangan.length, lp = Math.max(900, Math.floor((LEBAR - 600 - 1500 - 3200) / Math.max(np, 1)));
  const lebar2 = [600, 1500, 3200, ...P.pasangan.map(() => lp)];
  out.push(tabelK(lebar2, [
    { kepala: true, sel: [sel('SKOR MAKSIMUM / MAX MARKS', { span: 3, fill: BIRU_MUDA, b: true }), ...P.pasangan.map(p => sel(angka(p.maks), { fill: BIRU_MUDA, b: true, jc: 'center' }))] },
    { kepala: true, sel: [sel('ASESMEN / ASSESSMENT', { span: 3, fill: BIRU_MUDA, b: true }), ...P.pasangan.map(p => sel(p.asesmen.join(', '), { fill: BIRU_MUDA, sz: 14, jc: 'center' }))] },
    { kepala: true, sel: [sel('CPMK / CO', { span: 3, fill: BIRU_MUDA, b: true }), ...P.pasangan.map(p => sel(p.cpmk, { fill: BIRU_MUDA, b: true, jc: 'center' }))] },
    { kepala: true, sel: [judul('NO.'), judul('NIM'), judul('NAMA / NAME  ·  CPL / SO'), ...P.pasangan.map(p => judul(`CPL-${p.cpl}`))] },
    ...P.mhs.map((m, i) => [sel(String(i + 1), { jc: 'center' }), sel(m.nim), sel(m.nama), ...m.pasangan.map(x => sel(angka(x), { jc: 'center' }))])]));

  // 3. Penilaian CPL: % per mahasiswa, baris akhir = % mahasiswa mencapai CPL
  out.push(ganti, judulBagian('3. PENILAIAN CPL (SO) / STUDENT OUTCOMES (SO) ASSESSMENT'), identitas(id, kpi));
  const nc = P.cpl.length, lc = Math.max(1100, Math.floor((LEBAR - 600 - 1500 - 3200) / Math.max(nc, 1)));
  const isiNilai = x => (x == null ? sel('—', { jc: 'center' }) : sel(persen(x), { jc: 'center', fill: x >= P.ambang ? undefined : MERAH }));
  out.push(tabelK([600, 1500, 3200, ...P.cpl.map(() => lc)], [
    { kepala: true, sel: [judul('NO.'), judul('NIM'), judul('NAMA / NAME'), ...P.cpl.map(c => judul(`CPL-${c.kode}`))] },
    ...P.mhs.map((m, i) => [sel(String(i + 1), { jc: 'center' }), sel(m.nim), sel(m.nama), ...P.cpl.map(c => isiNilai(m.cpl[c.kode]))]),
    [sel('PERSENTASE MAHASISWA MENCAPAI CPL / PERCENTAGE OF STUDENTS ACHIEVING SO', { span: 3, b: true, fill: BIRU_MUDA }),
      ...P.cpl.map(c => sel(c.persen == null ? '—' : persen(c.persen * 100), { b: true, jc: 'center', fill: c.status === 'TERCAPAI' ? HIJAU : MERAH }))]]));
  out.push(pg(rn(`Capaian CPL tiap mahasiswa = rata-rata berbobot nilai Sub-CPMK yang dipetakan ke CPL itu (Peraturan Rektor 17/UPER-R/PER/HK.00/X/2026, Lampiran I 7.1). Sel merah = di bawah ${P.ambang}%.`, { i: true, sz: 16 }), { before: 60 }));

  // 4. Grafik
  out.push(ganti, judulBagian('4. GRAFIK KETERCAPAIAN CPL (SO) / GRAPH OF STUDENT OUTCOME (SO) ACHIEVEMENT'), identitas(id));
  if (grafik.length) grafik.forEach((g, i) => out.push(pg(gambar(`rIdG${i}`, g.w, g.h, 10 + i, `Grafik CPL-${g.cpl}`), { jc: 'center', after: 120 })));
  else out.push(pg(rn('Grafik tidak tersedia; lihat bagian 3.', { i: true })));

  // 5. Laporan evaluasi
  out.push(ganti, judulBagian('5. LAPORAN EVALUASI / EVALUATION REPORT'), identitas(id, kpi));
  const tindak = new Map((isian.tindak || []).map(t => [t.cpl, t]));
  out.push(tabelK([1300, 1100, 4958, 2600, 4000], [
    { kepala: true, sel: [judul('Kode CPL / SO Code'), judul('%'), judul('Rumusan CPL / SO Statement'), judul('Metode Asesmen / Assessment'), judul('Keterangan / Remarks')] },
    ...P.cpl.map(c => { const t = tindak.get(c.kode) || {};
      const ket = c.status === 'TERCAPAI' ? 'Tercapai / Achieved'
        : ['Belum tercapai / Not achieved', t.penyebab && `Penyebab: ${t.penyebab}`, t.tindakan && `Tindakan: ${t.tindakan}`, t.pj && `PJ: ${t.pj}`].filter(Boolean).join('\n');
      return [sel(`CPL-${c.kode}`, { b: true, jc: 'center' }), sel(c.persen == null ? '—' : persen(c.persen * 100), { jc: 'center', fill: c.status === 'TERCAPAI' ? HIJAU : MERAH }),
        sel(c.teks || '—'), sel(c.asesmen.join(', ')), sel(ket)]; })]));
  if (String(isian.evaluasi || '').trim()) out.push(pg(rn('Analisis / Analysis', { b: true }), { before: 120 }), paragraf(isian.evaluasi));

  // 6. Rekomendasi
  out.push(judulBagian('6. REKOMENDASI / RECOMMENDATION'), identitas(id));
  out.push(tabelK([LEBAR], [[judul('Rekomendasi / Recommendation')], [sel(String(isian.rekomendasi || '—'))]]));
  out.push(pg(rn(`Disusun oleh / Prepared by: ${id.penyusun || id.pengampu || ''}${id.tanggal ? `, ${tanggalPanjang(id.tanggal)}` : ''}`), { before: 360 }));
  out.push(pg(rn('Diperiksa Ketua Program Studi / Reviewed by Head of Study Program: ' + (id.diperiksa || '(belum diperiksa)'))));
  return out.join('');
}

// Gambar sebaris; w/h dalam px (96 dpi), diperkecil agar muat lebar isi dan tinggi ~11 cm.
function gambar(rid, w, h, nid, nama){
  const px = 9525, maksW = LEBAR * 635, maksH = 3960000;
  let cx = w * px, cy = h * px; const k = Math.min(1, maksW / cx, maksH / cy); cx = Math.round(cx * k); cy = Math.round(cy * k);
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/>` +
    `<wp:docPr id="${nid}" name="${nama}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
    `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:nvPicPr><pic:cNvPr id="${nid}" name="${nama}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

function header(adaLogo){
  const logo = adaLogo ? gambar('rIdLogo', 150, 54, 1, 'Logo') : '';
  const isi = tabelK([1818, 9669, 2471], [[sel({ xml: pg(logo, { jc: 'center' }) }, { va: 'center' }),
    sel('PORTOFOLIO KETERCAPAIAN CPL', { b: true, sz: 32, jc: 'center', va: 'center' }), sel('UP-SPMI/FR101/R00', { b: true, jc: 'center', va: 'center' })]]);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">${isi}${pg('')}</w:hdr>`;
}

/** Berkas .docx. opsi: { JSZip, logo (PNG atau null), grafik [{cpl, png, w, h}], type ('blob' | 'nodebuffer') }. */
export async function buatPortofolioDocx(P, id, isian, { JSZip, logo = null, grafik = [], type = 'blob' } = {}){
  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
</Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);
  zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rIdH1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>${
  grafik.map((g, i) => `\n<Relationship Id="rIdG${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/grafik${i}.png"/>`).join('')}
</Relationships>`);
  grafik.forEach((g, i) => zip.file(`word/media/grafik${i}.png`, g.png));
  zip.file('word/header1.xml', header(!!logo));
  if (logo) {
    zip.file('word/media/logo.png', logo);
    zip.file('word/_rels/header1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>
</Relationships>`);
  }
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
<w:body>${dokumenPortofolio(P, id, isian, grafik)}<w:sectPr><w:headerReference w:type="default" r:id="rIdH1"/><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>` +
`<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generateAsync({ type, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
