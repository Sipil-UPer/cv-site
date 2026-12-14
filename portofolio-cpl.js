// Portofolio Ketercapaian CPL per kelas (Peraturan Rektor UPER 17/UPER-R/PER/HK.00/X/2026, Lampiran IV, UP-SPMI/FR101/R00;
// pemilik 2026-12-14: dibuat di peramban dosen dari berkas nilai kelasnya, NIM tidak disimpan di situs).
// Rumus = Lampiran I 7.1, sama dengan cpl/pedoman.py (run_cpl): Sub-CPMK = rata-rata berbobot butir; CPMK = rata-rata berbobot
// Sub-CPMK-nya (bobot Sub-CPMK = jumlah bobot butirnya); CPL di MK = rata-rata berbobot Sub-CPMK yang dipetakan ke CPL itu.
// CPL tiap Sub-CPMK: mk_struktur.sub[].cpl (halaman CPMK); bila kosong, Rumusan kolom C di templat (CPL-2026.12.14);
// bila kosong juga, CPL tunggal CPMK induknya di Bobot_Indikator.
// Tanpa impor dan tanpa DOM (diuji di Node: tests/js/portofolio_cpl.test.mjs).

// Tata letak slot templat CPL-2026.10.09 dan CPL-2026.12.14 (sama dengan cpl/template.py dan templat-cpl.js).
const N = { item: 50, sub: 50, cpmk: 10, ind: 40, cpl: 12, mhs: 120 };
const RUM = { cpl: 6, ind: 21, cpmk: 64, sub: 77 };
const BB = { judul: 4, awal: 5, kol: 3 }, BI = { awal: 5, kol: 2 }, NL = { awal: 5, kol: 3 };

const kolom = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
const teks = v => (v == null ? '' : (typeof v === 'number' && Number.isInteger(v) ? String(v) : String(v)).trim());
const angka = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export const normCpl = k => String(k || '').trim().replace(/^cpl[\s_.-]*/i, '');
const sama = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/** Isi sel input templat dari workbook SheetJS (wb.Sheets[nama][alamat].v). */
export function bacaTemplatCPL(wb){
  const L = n => wb.Sheets?.[n] || {};
  const v = (n, r, c) => L(n)[`${kolom(c)}${r}`]?.v;
  const info = {};
  for (let r = 4; r <= 13; r++) { const k = teks(v('Info', r, 1)); if (k) info[k] = v('Info', r, 2); }
  const blok = (awal, n, kol = 1) => Array.from({ length: n }, (_, i) => teks(v('Rumusan', awal + i, kol)));
  const butir = Array.from({ length: N.item }, (_, j) => teks(v('Bobot_Butir', BB.judul, BB.kol + j)));
  const sub = blok(RUM.sub, N.sub).map((kode, i) => ({ kode, teks: teks(v('Rumusan', RUM.sub + i, 2)),
    cpl: normCpl(v('Rumusan', RUM.sub + i, 3)),   // kosong untuk templat sebelum CPL-2026.12.14
    cpmk: teks(v('Bobot_Butir', BB.awal + i, 2)),
    bobot: Array.from({ length: N.item }, (_, j) => angka(v('Bobot_Butir', BB.awal + i, BB.kol + j)) || 0) }));
  const cpmk = blok(RUM.cpmk, N.cpmk).map((kode, i) => ({ kode, teks: teks(v('Rumusan', RUM.cpmk + i, 2)),
    ind: Array.from({ length: N.ind }, (_, j) => angka(v('Bobot_Indikator', BI.awal + i, BI.kol + j)) || 0) }));
  const ind = blok(RUM.ind, N.ind).map((kode, i) => ({ kode, cpl: normCpl(v('Rumusan', RUM.ind + i, 2)) }));
  const cpl = blok(RUM.cpl, N.cpl).map((kode, i) => ({ kode: normCpl(kode), teks: teks(v('Rumusan', RUM.cpl + i, 2)) }));
  const mhs = [];
  for (let i = 0; i < N.mhs; i++) {
    const r = NL.awal + i, nim = teks(v('Nilai', r, 1));
    const nilai = Array.from({ length: N.item }, (_, j) => angka(v('Nilai', r, NL.kol + j)));
    if (nim && nilai.some(x => x != null)) mhs.push({ nim, nama: teks(v('Nilai', r, 2)), nilai: nilai.map(x => x ?? 0) });
  }
  return { info, butir, sub, cpmk, ind, cpl, mhs };
}

/** CPL tiap Sub-CPMK (kode tanpa awalan) dan daftar Sub-CPMK berbobot tanpa CPL. */
export function cplSub(T, struktur = null){
  const situs = new Map((struktur?.sub || []).filter(s => s.kode).map(s => [String(s.kode).trim().toLowerCase(), normCpl(s.cpl)]));
  const dariCpmk = new Map();
  for (const c of T.cpmk) {
    if (!c.kode) continue;
    const set = new Set(T.ind.filter((x, j) => x.kode && x.cpl && c.ind[j] > 0).map(x => x.cpl));
    if (set.size === 1) dariCpmk.set(c.kode.toLowerCase(), [...set][0]);
  }
  const peta = {}, tanpa = [];
  for (const s of T.sub) {
    if (!s.kode || !(s.bobot.reduce((a, b) => a + b, 0) > 0)) continue;
    const k = situs.get(s.kode.toLowerCase()) || s.cpl || dariCpmk.get(String(s.cpmk).toLowerCase()) || '';
    // Huruf besar/kecil tidak membedakan CPL (sama dengan casefold di cpl/pedoman.py): pakai penulisan daftar CPL templat.
    const c = (k && T.cpl.find(x => sama(x.kode, k))?.kode) || k;
    if (c) peta[s.kode] = c; else tanpa.push(s.kode);
  }
  return { peta, tanpa };
}

const rata = (xs, w) => { const tw = w.reduce((a, b) => a + b, 0); return tw > 0 ? xs.reduce((a, x, i) => a + x * w[i], 0) / tw : null; };

/**
 * Data portofolio satu kelas. o: { struktur (mk_struktur.data), ambang (45), kelasPersen (60), rumusanCpl: Map kode -> teks }.
 * Hasil: { sub, pasangan, cpl, cpmk, mhs, tanpa, peserta } — mhs memuat NIM/nama (hanya untuk Word di peramban).
 */
export function hitungPortofolio(T, o = {}){
  const ambang = o.ambang ?? 45, kelasPersen = o.kelasPersen ?? 60;
  const { peta, tanpa } = cplSub(T, o.struktur);
  const subs = T.sub.filter(s => s.kode && s.bobot.reduce((a, b) => a + b, 0) > 0)
    .map(s => ({ ...s, W: s.bobot.reduce((a, b) => a + b, 0), cpl: peta[s.kode] || '',
                 asesmen: T.butir.filter((b, j) => b && s.bobot[j] > 0) }));
  const situsSub = new Map((o.struktur?.sub || []).map(s => [String(s.kode).toLowerCase(), s]));
  for (const s of subs) { const x = situsSub.get(s.kode.toLowerCase()); if (x?.rumusan) s.teks = String(x.rumusan).trim(); }
  const skorSub = m => subs.map(s => rata(m.nilai, s.bobot) ?? 0);
  // Pasangan (CPMK, CPL), urut CPMK lalu CPL: kolom tabel Penilaian CPL dan CPMK (Lampiran IV bagian 2).
  const kunciP = [...new Set(subs.filter(s => s.cpl).map(s => `${s.cpmk}|${s.cpl}`))];
  const pasangan = kunciP.map(k => { const [cpmk, cpl] = k.split('|'), xs = subs.filter(s => s.cpmk === cpmk && s.cpl === cpl);
    return { cpmk, cpl, sub: xs.map(s => s.kode), maks: xs.reduce((a, s) => a + s.W, 0),
             asesmen: [...new Set(xs.flatMap(s => s.asesmen))] }; });
  const kodeCpl = [...new Set(subs.map(s => s.cpl).filter(Boolean))]
    .sort((a, b) => T.cpl.findIndex(c => sama(c.kode, a)) - T.cpl.findIndex(c => sama(c.kode, b)));
  const kodeCpmk = [...new Set(subs.map(s => s.cpmk).filter(Boolean))];
  const mhs = T.mhs.map(m => {
    const ss = skorSub(m);
    const per = (pilih) => { const i = subs.map((s, j) => (pilih(s) ? j : -1)).filter(j => j >= 0);
      return i.length ? rata(i.map(j => ss[j]), i.map(j => subs[j].W)) : null; };
    return { nim: m.nim, nama: m.nama,
      pasangan: pasangan.map(p => subs.reduce((a, s, j) => a + (s.cpmk === p.cpmk && s.cpl === p.cpl ? s.W * ss[j] / 100 : 0), 0)),
      cpl: Object.fromEntries(kodeCpl.map(c => [c, per(s => s.cpl === c)])),
      cpmk: Object.fromEntries(kodeCpmk.map(c => [c, per(s => s.cpmk === c)])),
      mk: per(() => true) };
  });
  const ringkas = (kode, ambil) => { const xs = mhs.map(ambil).filter(x => x != null);
    const lolos = xs.filter(x => x >= ambang).length, persen = xs.length ? lolos / xs.length : null;
    return { kode, peserta: xs.length, tercapai: lolos, persen, rerata: xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null,
             status: persen != null && persen >= kelasPersen / 100 ? 'TERCAPAI' : 'BELUM' }; };
  const teksCpl = c => o.rumusanCpl?.get?.(c) || T.cpl.find(x => sama(x.kode, c))?.teks || '';
  const cpl = kodeCpl.map(c => ({ ...ringkas(c, m => m.cpl[c]), teks: teksCpl(c),
    asesmen: [...new Set(subs.filter(s => s.cpl === c).flatMap(s => s.asesmen))] }));
  const cpmk = kodeCpmk.map(c => ({ ...ringkas(c, m => m.cpmk[c]), teks: T.cpmk.find(x => x.kode === c)?.teks || '' }));
  return { sub: subs.map(({ bobot, ...s }) => s), pasangan, cpl, cpmk, mhs, tanpa, peserta: mhs.length, ambang, kelasPersen };
}

/** Ringkasan untuk disimpan di situs (cpl_portofolio.ringkasan): TANPA NIM dan nama. Melempar galat bila ada NIM yang lolos. */
export function ringkasanSimpan(P){
  const out = { rumus: 'Peraturan Rektor 17/UPER-R/PER/HK.00/X/2026 Lampiran I 7.1', ambang: P.ambang, kelas_persen: P.kelasPersen,
    peserta: P.peserta, tanpa_cpl: P.tanpa,
    cpl: P.cpl.map(({ kode, teks, asesmen, peserta, tercapai, persen, rerata, status }) => ({ kode, teks, asesmen, peserta, tercapai,
      persen: persen == null ? null : +persen.toFixed(4), rerata: rerata == null ? null : +rerata.toFixed(2), status })),
    cpmk: P.cpmk.map(({ kode, peserta, tercapai, persen, rerata, status }) => ({ kode, peserta, tercapai,
      persen: persen == null ? null : +persen.toFixed(4), rerata: rerata == null ? null : +rerata.toFixed(2), status })) };
  const s = JSON.stringify(out);
  if (P.mhs.some(m => (m.nim && s.includes(m.nim)) || (m.nama && m.nama.length > 3 && s.includes(m.nama))))
    throw new Error('Ringkasan memuat NIM atau nama mahasiswa; tidak disimpan.');
  return out;
}

// ---------- Pantauan tindak lanjut (patch 282, pemilik 2026-12-15) ----------
// Siklus PDCA ditutup: portofolio MK semester ini menandai pelaksanaan tindak lanjut dari portofolio MK yang sama
// pada periode sebelumnya yang terdekat (semua kelas). Urutan semester = config.yaml semester_order.
export const STATUS_TL = [['dilaksanakan', 'Dilaksanakan'], ['sebagian', 'Sebagian'], ['belum', 'Belum']];
const URUT_SEM = { Ganjil: 1, Genap: 2, Pendek: 3 };
/** '2026/2027 Ganjil' -> 20261; tidak dikenal -> 0. */
export const nilaiPeriode = p => { const m = String(p || '').match(/^(\d{4})\/\d{4}\s+(\S+)/); return m && URUT_SEM[m[2]] ? +m[1] * 10 + URUT_SEM[m[2]] : 0; };
const kunciTL = t => `${normCpl(t.cpl).toUpperCase()}|${String(t.tindakan || '').trim().replace(/\s+/g, ' ').toLowerCase()}`;

/**
 * Tindak lanjut periode sebelumnya untuk MK ini. porto = baris cpl_portofolio (semua MK); tersimpan = tindak_lalu
 * portofolio kelas ini (status dan catatan yang sudah diisi dipakai lagi). Hasil: [{dari, kelas, cpl, tindakan, pj, status, catatan}].
 */
export function tindakLalu(porto, kodeMk, periode, tersimpan = []){
  const kini = nilaiPeriode(periode);
  const xs = (porto || []).filter(r => sama(r.kode_mk, kodeMk) && nilaiPeriode(r.periode) && nilaiPeriode(r.periode) < kini
    && (r.tindak || []).some(t => String(t.tindakan || '').trim()));
  if (!xs.length) return [];
  const akhir = Math.max(...xs.map(r => nilaiPeriode(r.periode)));
  const lama = new Map((tersimpan || []).map(t => [kunciTL(t), t]));
  const out = new Map();
  for (const r of xs.filter(r => nilaiPeriode(r.periode) === akhir).sort((a, b) => String(a.kelas).localeCompare(String(b.kelas)))) {
    for (const t of r.tindak || []) {
      if (!String(t.tindakan || '').trim()) continue;
      const k = kunciTL(t), ada = out.get(k);
      if (ada) { if (!ada.kelas.split(', ').includes(r.kelas)) ada.kelas += `, ${r.kelas}`; continue; }
      const s = lama.get(k) || {};
      out.set(k, { dari: r.periode, kelas: String(r.kelas), cpl: normCpl(t.cpl), tindakan: String(t.tindakan).trim(), pj: String(t.pj || '').trim(),
        status: STATUS_TL.some(([v]) => v === s.status) ? s.status : '', catatan: String(s.catatan || '').trim() });
    }
  }
  return [...out.values()];
}

/** Ringkas status tindak lanjut lalu: {dilaksanakan, sebagian, belum, total}. */
export const ringkasTL = xs => (xs || []).reduce((a, t) => { if (a[t.status] != null) a[t.status]++; a.total++; return a; },
  { dilaksanakan: 0, sebagian: 0, belum: 0, total: 0 });

/** Tindak lanjut wajib untuk CPL BELUM (pedoman Lampiran I bagian 8): penyebab, tindakan, PJ. Hasil: daftar pesan kurang. */
export function periksaIsian(P, isian = {}){
  const g = [];
  if (!String(isian.rekomendasi || '').trim()) g.push('Isi Rekomendasi untuk semester berikutnya.');
  for (const c of P.cpl.filter(c => c.status === 'BELUM')) {
    const t = (isian.tindak || []).find(x => x.cpl === c.kode) || {};
    if (!['penyebab', 'tindakan', 'pj'].every(k => String(t[k] || '').trim()))
      g.push(`CPL ${c.kode} belum tercapai: isi dugaan penyebab, tindakan perbaikan, dan penanggung jawab.`);
  }
  if (P.tanpa.length) g.push(`Sub-CPMK tanpa CPL (tidak terhitung): ${P.tanpa.join(', ')}. Pilih CPL-nya di halaman CPMK, lalu buat ulang.`);
  // Patch 282: tiap tindak lanjut periode lalu wajib diberi status pelaksanaan.
  const tanpaStatus = (isian.tindak_lalu || []).filter(t => !STATUS_TL.some(([v]) => v === t.status));
  if (tanpaStatus.length) g.push(`Tandai pelaksanaan tindak lanjut semester lalu: ${tanpaStatus.map(t => `CPL ${t.cpl} (${t.tindakan})`).join('; ')}.`);
  return g;
}

/** Ringkasan Bagian E RPS dari portofolio terakhir MK itu (pedoman Lampiran I 4.6 dan 8). xs: baris cpl_portofolio + kelas. */
export function evaluasiDariPortofolio(xs = []){
  const urut = [...xs].filter(x => x?.ringkasan?.cpl).sort((a, b) => String(b.periode || '').localeCompare(String(a.periode || ''))
    || String(b.diperbarui || '').localeCompare(String(a.diperbarui || '')));
  if (!urut.length) return null;
  const akhir = urut[0].periode, sama = urut.filter(x => x.periode === akhir);
  const peserta = sama.reduce((a, x) => a + (x.ringkasan.peserta || 0), 0);
  const cpl = [...new Set(sama.flatMap(x => x.ringkasan.cpl.map(c => c.kode)))].map(k => {
    const cs = sama.flatMap(x => x.ringkasan.cpl.filter(c => c.kode === k));
    const n = cs.reduce((a, c) => a + c.peserta, 0), t = cs.reduce((a, c) => a + c.tercapai, 0);
    return `CPL ${k}: ${n ? Math.round(100 * t / n) : 0}% mahasiswa ≥ ${sama[0].ringkasan.ambang}`; });
  const rek = sama.map(x => String(x.rekomendasi || '').trim()).filter(Boolean);
  const tindak = sama.flatMap(x => (x.tindak || []).filter(t => t.tindakan).map(t => `CPL ${t.cpl}: ${t.tindakan}${t.pj ? ` (PJ: ${t.pj})` : ''}`));
  return { semester: akhir, jumlah: String(peserta), capaian: cpl.join('; '),
           rekomendasi: [...rek, ...tindak].join('\n'), kelas: sama.length };
}
