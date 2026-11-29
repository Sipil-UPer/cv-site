// Laporan akhir semester pembelajaran (Word) dari Pantauan semester (pemilik 2026-11-29, "kerjakan nomor 3"): dokumen SPMI tiap
// semester, ditandatangani Kaprodi. Isi: identitas, ringkasan, pelaksanaan per kelas (pantauan-semester.js), evaluasi pembelajaran
// (evaluasi-pembelajaran.js: EDOM, refleksi, tindak lanjut), CPL belum tercapai per MK (ringkasan nilai CPL), dan tindak lanjut.
// Fungsi murni kecuali buatLaporanSemester (JSZip).
import { para, run, teks, tabel, buatDocx } from './docx-dasar.js?v=2026-11-29-0888ff';
import { tglPanjang, PENANDATANGAN } from './surat.js?v=2026-11-29-0888ff';
import { rekapSemester, statusEvaluasi, cplPerMK, angka, RPS, AMBANG_BAWAAN } from './evaluasi-pembelajaran.js?v=2026-11-29-0888ff';
import { ringkasPantauan, LABEL_JURNAL, LABEL_NILAI, teksJurnal } from './pantauan-semester.js?v=2026-11-29-0888ff';

const atas = s => String(s ?? '').trim().toUpperCase();
const dari = (a, b) => `${a} dari ${b}`;
const LABEL_RPS_SESUAI = Object.fromEntries(RPS);
const LABEL_TL = { tidak_perlu: 'tidak perlu', belum: 'belum ada', proses: 'dalam proses', selesai: 'selesai' };

/**
 * Bahan laporan (tanpa XML, untuk uji dan tampilan). o = { ta, sm, pantauan: hasil pantauanSemester, evaluasi: evaluasi_mk semester
 * itu, tindak: evaluasi_tindak, ringkasanCpl: cpl_ringkasan.data terbaru, ambang, namaDosen: id -> nama }.
 */
export function bahanLaporan(o){
  const baris = o.pantauan?.baris || [];
  const ambang = o.ambang ?? AMBANG_BAWAAN;
  const ev = (o.evaluasi || []).filter(e => e.tahun_akademik === o.ta && e.semester === o.sm);
  const tindakPer = new Map();
  for (const t of o.tindak || []) { if (!tindakPer.has(t.evaluasi_id)) tindakPer.set(t.evaluasi_id, []); tindakPer.get(t.evaluasi_id).push(t); }
  const cpl = cplPerMK(o.ringkasanCpl, o.ta, o.sm);
  const rekap = rekapSemester(ev, cpl, ambang, tindakPer);
  const nama = o.namaDosen || (id => id);
  const evaluasi = ev.map(e => ({ e, nama: nama(e.dosen_id), s: statusEvaluasi(e, cpl.get(atas(e.kode_mk)), ambang, tindakPer.get(e.id) || []) }))
    .sort((a, b) => atas(a.e.kode_mk).localeCompare(atas(b.e.kode_mk)) || String(a.nama).localeCompare(String(b.nama), 'id'));
  const cplBelum = [...cpl.entries()].filter(([, x]) => x.belum.length).map(([kode, x]) => ({ kode, belum: x.belum }))
    .sort((a, b) => a.kode.localeCompare(b.kode));
  const tindakLanjut = [
    ...baris.filter(b => b.perhatian.length).map(b => [`${b.kode_mk} ${b.nama_mk} kelas ${b.kelas}`.replace(/\s+/g, ' '), b.perhatian.join('; ')]),
    ...evaluasi.filter(x => x.s.tl === 'belum').map(x => [`${x.e.kode_mk} ${x.e.nama_mk || ''} (${x.nama})`.replace(/\s+/g, ' '),
      `evaluasi perlu tindak lanjut: ${x.s.alasan.join('; ')}`])];
  return { ringkas: ringkasPantauan(baris), rekap, ambang, evaluasi, cplAda: cpl.size > 0, cplBelum, tindakLanjut, baris };
}

/** Isi <w:body>. o = bahan untuk bahanLaporan + { prodi, institusi, tanggal (ISO), kaprodi: {nama, nip, sebutan} }. */
export function isiLaporanSemester(o){
  const b = bahanLaporan(o), r = b.ringkas, k = b.rekap, p = o.pantauan || {};
  const out = [];
  const kop = [o.institusi, o.prodi].filter(Boolean);
  kop.forEach((x, i) => out.push(para(run(x.toUpperCase(), { b: true, sz: i ? 24 : 22 }), { jc: 'center', before: 0, after: i === kop.length - 1 ? 200 : 0 })));
  out.push(para(run('LAPORAN AKHIR SEMESTER PEMBELAJARAN', { b: true, sz: 26 }), { jc: 'center', after: 0 }));
  out.push(para(run(`Semester ${o.sm} ${o.ta}`, { b: true }), { jc: 'center', after: 200 }));
  const sementara = p.akhir && o.tanggal && o.tanggal <= p.akhir;
  out.push(tabel([['Isian', 'Keterangan'], ['Program studi', o.prodi || ''], ['Semester', `${o.sm} ${o.ta}`],
    ['Masa kuliah', p.mulai && p.akhir ? `${tglPanjang(p.mulai)} sampai ${tglPanjang(p.akhir)}` : '—'],
    ['Tanggal laporan', o.tanggal ? tglPanjang(o.tanggal) : '—']], [25, 75]));
  if (sementara) out.push(para(run('Laporan sementara: masa kuliah belum berakhir, sehingga nilai CPL dan refleksi evaluasi belum lengkap.', { i: true }), { jc: 'left' }));

  const h = t => para(run(t, { b: true, sz: 24 }), { jc: 'left', before: 240, after: 100, keep: true });
  out.push(h('1. Ringkasan'));
  out.push(tabel([['Indikator', 'Capaian'],
    ['Kelas dan mata kuliah', `${r.kelas} kelas, ${r.mk} mata kuliah`],
    ['Mata kuliah dengan RPS disahkan', dari(r.rpsSah, r.mk)],
    ['Kelas dengan jurnal lengkap atau BAP diunggah', dari(r.jurnalSelesai, r.kelas) + (r.tertinggal ? `; ${r.tertinggal} kelas jurnal tertinggal` : '')],
    ['Mata kuliah dengan soal ujian tervalidasi layak', dari(r.soalLayak, r.mk)],
    ['Kelas dengan berkas nilai CPL', dari(r.nilai, r.kelas)],
    ['Mata kuliah dengan refleksi evaluasi', dari(r.refleksi, r.mk)],
    ['Rerata EDOM', k.berEdom ? `${angka(k.rerata)} (${k.berEdom} dosen-MK); ${k.bawah} di bawah ambang ${angka(b.ambang)}` : 'belum ada data EDOM'],
    ['Evaluasi yang perlu tindak lanjut', k.jumlah ? `${k.perlu} dari ${k.jumlah}; ${k.tlSelesai} selesai, ${k.perluBelumTL} belum ada rencana` : 'belum ada baris evaluasi']], [45, 55]));

  out.push(h('2. Pelaksanaan perkuliahan per kelas'));
  out.push(b.baris.length ? tabel([['Mata kuliah', 'Kelas', 'Pengajar', 'RPS', 'Jurnal', 'Validasi soal', 'Nilai CPL'],
    ...b.baris.map(x => [`${x.kode_mk} ${x.nama_mk}`.trim(), x.kelas, x.pengajar.map(q => q.nama).join(', ') || '—', x.rps.label,
      `${LABEL_JURNAL[x.jurnal.kode]} (${teksJurnal(x.jurnal)})`, x.soal.label, LABEL_NILAI[x.nilai]])], [20, 7, 20, 12, 17, 12, 12])
    : teks('Belum ada kelas pada semester ini di Penyusunan kelas.'));

  out.push(h('3. Evaluasi pembelajaran'));
  out.push(b.evaluasi.length ? tabel([['Mata kuliah', 'Dosen', 'EDOM', 'Kesesuaian dengan RPS', 'Perlu tindak lanjut', 'Tindak lanjut'],
    ...b.evaluasi.map(({ e, nama, s }) => [`${e.kode_mk} ${e.nama_mk || ''}`.trim(), nama, angka(e.edom),
      LABEL_RPS_SESUAI[e.rps_sesuai] || 'belum diisi', s.alasan.join('; ') || 'tidak', LABEL_TL[s.tl]])], [18, 18, 8, 14, 28, 14])
    : teks('Belum ada baris evaluasi pembelajaran semester ini (Evaluasi pembelajaran › Siapkan dari daftar kelas).'));

  out.push(h('4. Capaian CPL'));
  if (!b.cplAda) out.push(teks('Ringkasan nilai CPL semester ini belum tersedia (ringkasan diunggah dari Berkas nilai CPL setelah nilai diolah).'));
  else if (!b.cplBelum.length) out.push(teks('Semua CPL pada kelas yang tercatat di ringkasan nilai CPL semester ini tercapai.'));
  else out.push(tabel([['Mata kuliah', 'CPL belum tercapai'], ...b.cplBelum.map(x => [x.kode, x.belum.join('; ')])], [20, 80]));

  out.push(h('5. Tindak lanjut'));
  out.push(b.tindakLanjut.length ? tabel([['Mata kuliah / kelas', 'Hal yang perlu ditindaklanjuti'], ...b.tindakLanjut], [35, 65])
    : teks('Tidak ada hal yang perlu ditindaklanjuti.'));

  // Tanda tangan (rata kanan), pola surat.js: tanggal, jabatan, ruang tanda tangan, nama, NIP.
  const kanan = (isi, x = {}) => para(isi, { jc: 'right', before: 0, after: 0, ...x });
  const kp = o.kaprodi || {};
  out.push(kanan(run(o.tanggal ? tglPanjang(o.tanggal) : '……'), { before: 360 }));
  out.push(kanan(run(kp.sebutan || PENANDATANGAN.kaprodi)));
  out.push(kanan(run(''), { after: 720 }));
  out.push(kanan(run(kp.nama || '(……………………………)', { b: true })));
  if (kp.nip) out.push(kanan(run(`NIP ${kp.nip}`)));
  out.push(para(run(`Disusun dari data situs program studi${o.tanggal ? ` pada ${tglPanjang(o.tanggal)}` : ''}: Penyusunan kelas, RPS, jurnal perkuliahan, `
    + 'validasi soal, berkas dan ringkasan nilai CPL, serta evaluasi pembelajaran.', { i: true, sz: 16, warna: '555555' }), { before: 300 }));
  return out.join('');
}

export const buatLaporanSemester = o => buatDocx(isiLaporanSemester(o));
export const namaBerkasLaporan = (ta, sm) => `Laporan_Akhir_Semester_${sm}_${String(ta).replace('/', '-')}.docx`;
