// Tanggapan prodi untuk direktorat sebagai PDF (pemilik 2026-12-22: "catatan pdf yang bisa gampang untuk dipahami oleh dirdik").
// Urutan isi: kesimpulan dan jumlah, Mohon diubah (jadwal di rancangan bersebelahan dengan perubahan yang diminta), Pengawas diganti,
// Pengawas dari program studi (295), Belum ada tanggapan (baris tanpa dosen), Sudah sesuai. Tidak ada UAS (297) sesudah Mohon diubah. Dosen yang tidak menjawab = sesuai.
// Versi akhir (pemilik 2026-12-22: "seperti kelas, dan keterangan kalau tidak kelas"): satu tabel seluruh kelas, pengawas yang sudah diisi, dan keterangan.
// modelBalasan dan modelAkhir murni, diuji di tests/js/konfirmasi.test.mjs; PDF dirangkai di peramban dengan pdf-lib.
import { bagianButir, statusBalasan, isiAkhir, perluPengawas, gantiPengawas, tanpaUjian, namaUjian, sebutTanpaUjian, urutMkKelas } from './konfirmasi.js?v=f1885121';
import { PDFLIB, aman, bungkus } from './tarif-lab-pdf.js?v=d4951097';
export { PDFLIB };

const rapi = v => String(v ?? '').replace(/\s+/g, ' ').trim();
/** '2027-01-11' -> '11 Januari 2027'; teks lain dibiarkan. */
export const tanggalIndo = v => (/^\d{4}-\d{2}-\d{2}$/.test(rapi(v))
  ? new Date(rapi(v) + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : rapi(v));

/** Isi PDF. nama = id -> nama dosen; kini = tanggal catatan. Baris informasi (MK luar prodi) hanya dihitung. */
export function modelBalasan(k, butir, tujuan, jawaban, nama, prodi, kini = new Date()){
  const ubah = [], belum = [], sesuai = [], pengawas = [], ganti = [], tanpa = [], ujian = namaUjian(k);
  let informasi = 0;
  for (const b of [...(butir || [])].sort((x, y) => x.urutan - y.urutan)) {
    const st = statusBalasan(b, tujuan, jawaban), g = gantiPengawas(k, b);
    const p = bagianButir(k.kolom, isiAkhir(k, b)), tempat = c => /pengawas|ruang/i.test(c);
    const r = { mk: p.nama || p.kode || rapi(k.judul), rinci: [p.nama && p.kode, p.kelas && `kelas ${p.kelas}`].filter(Boolean).join(', '),
      waktu: p.lain.filter(x => !tempat(x.kolom)).map(x => tanggalIndo(x.nilai)).join(', '),
      tempat: p.lain.filter(x => tempat(x.kolom)).map(x => `${x.kolom}: ${x.nilai}${g && /pengawas/i.test(x.kolom) ? ` (semula ${g.semula})` : ''}`).join('; ') };
    const ruang = p.lain.filter(x => /ruang/i.test(x.kolom)).map(x => `${x.kolom}: ${x.nilai}`).join('; ');
    if (g) ganti.push({ ...r, tempat: ruang, ...g });
    const catatan = () => jawaban.filter(j => j.butir_id === b.id && j.status === 'ubah').map(j => ({ teks: rapi(j.catatan), oleh: nama(j.dosen_id) }));
    if (st === 'tanpa_ujian') { tanpa.push({ ...r, tempat: ruang, bentuk: rapi(b.bentuk_ujian), usulan: catatan() }); continue; }
    if (perluPengawas(k, b)) pengawas.push({ ...r, tempat: ruang, nama: rapi(b.pengawas) });
    if (st === 'informasi') { informasi++; continue; }
    if (st === 'ubah') ubah.push({ ...r, usulan: catatan() });
    else if (st === 'sesuai') sesuai.push(r);
    else belum.push(r);
  }
  const terisi = pengawas.filter(x => x.nama).length;
  const n = ubah.length + belum.length + sesuai.length + tanpa.length;
  const kesimpulan = [ubah.length ? `Kami mohon perubahan pada ${ubah.length} dari ${n} jadwal mata kuliah program studi.` : belum.length || ganti.length || tanpa.length ? '' : 'Tidak ada perubahan yang kami minta.',
    sesuai.length ? `${sesuai.length} jadwal sudah sesuai.` : '',
    belum.length ? `${belum.length} jadwal belum kami tanggapi; tanggapannya kami susulkan.` : '',
    tanpa.length ? `${tanpa.length} jadwal tidak ada ${ujian}, jadi tidak perlu pengawas.` : '',
    ganti.length ? `Pengawas pada ${ganti.length} jadwal kami ganti.` : '',
    !pengawas.length ? '' : terisi === pengawas.length ? `Pengawas untuk ${terisi} jadwal sudah kami isi.` : !terisi ? `Pengawas untuk ${pengawas.length} jadwal belum kami tetapkan; kami susulkan.` : `Pengawas sudah kami isi untuk ${terisi} dari ${pengawas.length} jadwal; sisanya kami susulkan.`].filter(Boolean).join(' ');
  return { judul: rapi(k.judul), untuk: rapi(k.sumber) || 'Direktorat Pendidikan', prodi: rapi(prodi) || 'Program Studi',
    periode: k.semester && k.tahun_akademik ? `Semester ${k.semester} ${k.tahun_akademik}` : '',
    tanggal: kini.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }),
    kesimpulan, ujian, ubah, tanpa, ganti, pengawas, belum, sesuai, informasi };
}

/** Versi akhir untuk direktorat: seluruh baris jadwal (sama dengan tabel Pengawas di halaman, termasuk yang ditentukan direktorat), urut mata kuliah lalu kelas. merah = masih perlu tindakan (pengawas kosong, mohon diubah). */
export function modelAkhir(k, butir, tujuan, jawaban, nama, prodi, kini = new Date()){
  const m = modelBalasan(k, butir, tujuan, jawaban, nama, prodi, kini), adaUjian = /^(UAS|UTS)$/.test(m.ujian);
  const akhir = urutMkKelas(k.kolom, butir).map(b => {
    const p = bagianButir(k.kolom, b.isi), g = gantiPengawas(k, b), tu = tanpaUjian(b), kosong = !tu && perluPengawas(k, b) && !rapi(b.pengawas);
    const cat = jawaban.filter(j => b.perlu !== false && j.butir_id === b.id && j.status === 'ubah').map(j => rapi(j.catatan)).filter(Boolean);
    const asli = bagianButir(k.kolom, isiAkhir(k, b)).lain.find(x => /pengawas/i.test(x.kolom))?.nilai;
    return { mk: p.nama || p.kode || m.judul, rinci: [p.nama && p.kode, p.kelas && `kelas ${p.kelas}`].filter(Boolean).join(', '),
      waktu: p.lain.filter(x => !/pengawas|ruang/i.test(x.kolom)).map(x => tanggalIndo(x.nilai)).join(', '),
      tempat: p.lain.filter(x => /ruang/i.test(x.kolom)).map(x => `${x.kolom}: ${x.nilai}`).join('; '),
      pengawas: tu ? '-' : kosong ? 'Belum ditetapkan' : asli || '-', kosong,
      ket: [tu ? { t: !rapi(b.bentuk_ujian) && cat.length ? `Tidak ada ${m.ujian}: ${cat.join('; ')}` : sebutTanpaUjian(k, b) } : null,
        g ? { t: `Pengawas semula: ${g.semula}` } : null, ...(tu ? [] : cat.map(c => ({ t: `Mohon diubah: ${c}`, merah: true })))].filter(Boolean) }; });
  const tanpa = m.tanpa.length, kosong = akhir.filter(r => r.kosong).length;
  return { ...m, akhir, acuan: m.judul, judul: adaUjian ? `Jadwal dan pengawas ${m.ujian}` : m.judul,
    kesimpulan: [`${akhir.length} kelas${tanpa ? `: ${akhir.length - tanpa} dengan ${m.ujian} terjadwal, ${tanpa} tidak ada ${m.ujian} (lihat keterangan)` : ''}.`,
      m.ubah.length ? `${m.ubah.length} kelas mohon diubah jadwalnya (lihat keterangan).` : '', kosong ? `Pengawas ${kosong} kelas belum ditetapkan.` : ''].filter(Boolean).join(' ') };
}

export const namaPdfBalasan = m => `${m.akhir ? 'Versi_akhir' : 'Tanggapan'}_${m.judul.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'Prodi'}.pdf`;

/** PDF A4 (Uint8Array). L = modul pdf-lib; m = modelBalasan(...). */
export async function buatPdfBalasan(L, m){
  const { PDFDocument, StandardFonts, rgb } = L, doc = await PDFDocument.create();
  doc.setTitle(aman(m.akhir ? m.judul : `Tanggapan atas ${m.judul}`)); doc.setAuthor(aman(m.prodi));
  const f = await doc.embedFont(StandardFonts.Helvetica), fb = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 44, LEBAR = W - 2 * M, PAD = 6, BAWAH = M + 14;
  const BIRU = rgb(0, 0.157, 0.333), ABU = rgb(0.38, 0.41, 0.46), GARIS = rgb(0.83, 0.85, 0.88), HITAM = rgb(0.1, 0.1, 0.12);
  const MERAH = rgb(0.7, 0.11, 0.11), HIJAU = rgb(0.09, 0.42, 0.24), KUNING = rgb(0.55, 0.37, 0);
  let hal, y;
  const baru = () => { hal = doc.addPage([W, H]); y = H - M; };
  const tulis = (t, { x = M, w = LEBAR, n = 10, font = f, color = HITAM, jarak = n * 1.35 } = {}) => {
    for (const b of bungkus(t, font, n, w)) { y -= jarak; hal.drawText(b, { x, y, size: n, font, color }); } };

  baru();
  tulis(m.akhir ? `Versi akhir dari ${m.prodi}` : `Tanggapan ${m.prodi}`, { n: 10, font: fb, color: ABU });
  tulis(m.judul, { n: 17, font: fb, color: BIRU });
  y -= 3;
  tulis([`Untuk: ${m.untuk}`, m.periode, m.akhir && m.acuan !== m.judul && `Acuan: ${m.acuan}`, m.tanggal].filter(Boolean).join('   |   '), { n: 9.5, color: ABU });
  y -= 6;
  tulis(m.kesimpulan, { n: 11.5, font: fb });
  if (!m.akhir) y -= 12;
  // Angka ringkasan (tidak pada versi akhir).
  const kotak = [['Mohon diubah', m.ubah.length, MERAH], ...(m.belum.length ? [['Belum ditanggapi', m.belum.length, KUNING]] : []), ['Sudah sesuai', m.sesuai.length, HIJAU],
    ...(m.tanpa.length ? [[`Tidak ada ${m.ujian}`, m.tanpa.length, KUNING]] : []),
    ...(m.ganti.length ? [['Pengawas diganti', m.ganti.length, BIRU]] : []),
    ...(m.pengawas.length ? [['Pengawas diisi', `${m.pengawas.filter(x => x.nama).length}/${m.pengawas.length}`, BIRU]] : [])];
  if (m.akhir) kotak.length = 0;
  const kw = (LEBAR - 10 * (kotak.length - 1)) / kotak.length;
  kotak.forEach(([t, n, c], i) => { const x = M + i * (kw + 10);
    hal.drawRectangle({ x, y: y - 46, width: kw, height: 46, borderColor: GARIS, borderWidth: 0.8 });
    hal.drawText(String(n), { x: x + 10, y: y - 24, size: 19, font: fb, color: n ? c : ABU });
    hal.drawText(t, { x: x + (kotak.length > 5 ? 7 : 10), y: y - 38, size: kotak.length > 5 ? 7.4 : 8.6, font: f, color: HITAM }); });
  if (kotak.length) y -= 46;

  // sel = daftar potongan { t, n, font, color }; satu baris tabel tidak dipecah antarhalaman.
  const susun = (sel, w) => sel.filter(p => p.t).flatMap(p => bungkus(p.t, p.font || f, p.n || 9.5, w - 2 * PAD).map(t => ({ ...p, t, n: p.n || 9.5 })));
  const tinggiSel = bs => bs.reduce((a, b) => a + b.n * 1.32, 0);
  function tabel(judul, warna, kolom, baris){
    if (!baris.length) return;
    const rows = baris.map(r => { const c = r.map((s, i) => susun(s, kolom[i].w)); return { c, h: Math.max(...c.map(tinggiSel)) + 2 * PAD }; });
    const kepala = () => { let x = M; hal.drawRectangle({ x: M, y: y - 18, width: LEBAR, height: 18, color: warna });
      for (const k of kolom) { hal.drawText(aman(k.t), { x: x + PAD, y: y - 12.5, size: 8.8, font: fb, color: rgb(1, 1, 1) }); x += k.w; } y -= 18; };
    if (y - 22 - 24 - 18 - rows[0].h < BAWAH) baru(); else y -= 22;
    tulis(`${judul} (${baris.length})`, { n: 12.5, font: fb, color: warna }); y -= 7;
    kepala();
    for (const r of rows) {
      if (y - r.h < BAWAH) { baru(); kepala(); }
      let x = M;
      r.c.forEach((bs, i) => { let ty = y - PAD + 1;
        for (const b of bs) { ty -= b.n * 1.32; hal.drawText(b.t, { x: x + PAD, y: ty + b.n * 0.25, size: b.n, font: b.font || f, color: b.color || HITAM }); }
        x += kolom[i].w; });
      y -= r.h;
      hal.drawLine({ start: { x: M, y }, end: { x: M + LEBAR, y }, thickness: 0.6, color: GARIS });
    }
  }
  const mk = r => [{ t: r.mk, font: fb }, { t: r.rinci, n: 8.6, color: ABU }];
  const jadwal = r => [{ t: r.waktu }, { t: r.tempat, n: 8.6, color: ABU }];
  const no = i => [{ t: String(i + 1) }];
  const sisa = LEBAR - 26;
  const tiga = t => [{ t: 'No', w: 26 }, { t: 'Mata kuliah', w: sisa * 0.32 }, { t: 'Jadwal di rancangan', w: sisa * 0.32 }, { t, w: sisa * 0.36 }];
  if (m.akhir) {
    tabel('Seluruh kelas', BIRU, [{ t: 'No', w: 26 }, { t: 'Mata kuliah dan kelas', w: sisa * 0.29 }, { t: 'Jadwal', w: sisa * 0.24 }, { t: 'Pengawas', w: sisa * 0.23 }, { t: 'Keterangan', w: sisa * 0.24 }],
      m.akhir.map((r, i) => [no(i), mk(r), jadwal(r), [{ t: r.pengawas, font: r.kosong ? f : fb, color: r.kosong ? MERAH : HITAM }],
        r.ket.map(x => ({ t: x.t, n: 9, color: x.merah ? MERAH : HITAM }))]));
    return tutup();
  }
  tabel('Mohon diubah', MERAH, tiga('Perubahan yang diminta'), m.ubah.map((r, i) => [no(i), mk(r), jadwal(r),
    r.usulan.flatMap(u => [{ t: u.teks, font: fb, color: MERAH }, { t: `Disampaikan oleh ${u.oleh}`, n: 8.6, color: ABU }])]));
  tabel(`Tidak ada ${m.ujian}, tidak perlu pengawas`, KUNING, tiga('Bentuk pengganti'), m.tanpa.map((r, i) => [no(i), mk(r), jadwal(r),
    [{ t: r.bentuk || `Tidak ada ${m.ujian} terjadwal`, font: fb }, ...r.usulan.map(u => ({ t: `Keterangan ${u.oleh}: ${u.teks}`, n: 8.6, color: ABU }))]]));
  tabel('Pengawas diganti', BIRU, tiga('Pengawas pengganti'), m.ganti.map((r, i) => [no(i), mk(r), jadwal(r), [{ t: r.menjadi, font: fb }, { t: `Semula: ${r.semula}`, n: 8.6, color: ABU }]]));
  tabel('Pengawas dari program studi', BIRU, tiga('Pengawas'), m.pengawas.map((r, i) => [no(i), mk(r), jadwal(r), [r.nama ? { t: r.nama, font: fb } : { t: 'Belum ditetapkan', color: MERAH }]]));
  tabel('Belum ada tanggapan', KUNING, tiga('Keterangan'), m.belum.map((r, i) => [no(i), mk(r), jadwal(r), [{ t: 'Dosen belum ditentukan; kami susulkan' }]]));
  tabel('Sudah sesuai, tidak perlu diubah', HIJAU, [{ t: 'No', w: 26 }, { t: 'Mata kuliah', w: sisa * 0.45 }, { t: 'Jadwal di rancangan', w: sisa * 0.55 }],
    m.sesuai.map((r, i) => [no(i), mk(r), jadwal(r)]));
  if (m.informasi) { if (y - 40 < BAWAH) baru(); y -= 10;
    tulis(`${m.informasi} jadwal mata kuliah di luar program studi tidak kami tanggapi.`, { n: 9, color: ABU }); }

  return tutup();

  function tutup(){
  const semua = doc.getPages();
  semua.forEach((p, i) => { const t = `Halaman ${i + 1} dari ${semua.length}`;
    p.drawText(bungkus(`${m.prodi} - ${m.akhir ? 'versi akhir' : 'tanggapan'} ${m.tanggal}`, f, 8, LEBAR - 90)[0], { x: M, y: 26, size: 8, font: f, color: ABU });
    p.drawText(t, { x: W - M - f.widthOfTextAtSize(t, 8), y: 26, size: 8, font: f, color: ABU }); });
  return doc.save();
  }
}
