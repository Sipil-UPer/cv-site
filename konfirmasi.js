// Konfirmasi dosen (293-patch-konfirmasi-dosen.sql, pemilik 2026-12-21): logika murni untuk konfirmasi.html, Tugas saya, dan
// tests/js/konfirmasi.test.mjs. Contoh pertama: rancangan jadwal UAS dari Direktorat Pendidikan (satu lembar per prodi, kolom
// No, Hari, Tanggal, Jam, Kelas, Kode Mata Kuliah, Nama Mata Kuliah, Pengawas, Ruang; kode 6 digit diawali tanda petik, mis.
// '041338, sedangkan kurikulum situs menulis 41338).

export const JENIS_KONFIRMASI = { jadwal_uas: 'Jadwal UAS', jadwal_uts: 'Jadwal UTS', jadwal_kuliah: 'Jadwal kuliah', lainnya: 'Lainnya' };
export const ALASAN = { pengampu: 'pengampu', pengawas: 'pengawas', pilihan: 'dipilih admin' };
export const JAWABAN = { sesuai: 'Sesuai', ubah: 'Perlu perubahan' };

const teks = v => String(v ?? '').replace(/\s+/g, ' ').trim();
/** Kode MK untuk dibandingkan: tanpa petik di depan, tanpa spasi, huruf besar, tanpa nol di depan (041338 = 41338). */
export const normKode = k => teks(k).replace(/^'+/, '').replace(/\s+/g, '').toUpperCase().replace(/^0+(?=.)/, '');
/** Nama untuk dibandingkan: tanpa gelar (bagian setelah koma, dan Dr./Ir./Prof. di depan), tanpa tanda baca, huruf kecil. */
export function normNama(n){
  let s = teks(n).split(',')[0].toLowerCase().replace(/[.'’`]/g, ' ');
  s = s.replace(/^((prof|dr|ir|drs|dra|h|hj)\s+)+/g, '');
  return s.replace(/[^a-z\s-]/g, ' ').replace(/\s+/g, ' ').trim();
}
const kosongPengawas = v => !teks(v) || /ditentukan|belum|^-+$/i.test(teks(v));

/**
 * Satu lembar (larik baris dari XLSX.utils.sheet_to_json(ws, {header:1, raw:false, defval:''})) menjadi tabel.
 * Baris judul = baris pertama yang memuat kolom "kode" dan paling sedikit 3 sel terisi. Kolom "No" dibuang.
 * Hasil { judul: teks di atas baris judul, kolom: [nama], baris: [{ isi:[teks], kode, kelas, pengawas, nama_mk }] } atau null.
 */
export function bacaLembar(rows){
  const xs = (rows || []).map(r => (r || []).map(teks));
  const h = xs.findIndex(r => r.filter(Boolean).length >= 3 && r.some(c => /kode/i.test(c)));
  if (h < 0) return null;
  const kepala = xs[h], akhir = kepala.reduce((m, c, i) => (c ? i : m), -1);
  const pakai = [];
  for (let i = 0; i <= akhir; i++) if (kepala[i] && !/^no\.?$/i.test(kepala[i])) pakai.push(i);
  const cari = re => pakai.find(i => re.test(kepala[i]));
  const iKode = cari(/kode/i), iKelas = cari(/^kelas/i), iPengawas = cari(/pengawas/i);
  const iNama = pakai.find(i => i !== iKode && /nama/i.test(kepala[i])) ?? pakai.find(i => i !== iKode && /mata kuliah/i.test(kepala[i]));
  const baris = [];
  for (const r of xs.slice(h + 1)) {
    const isi = pakai.map(i => (i === iKode ? teks(r[i]).replace(/^'+/, '') : teks(r[i])));
    if (!isi.some(Boolean)) continue;
    baris.push({ isi, kode: iKode == null ? '' : teks(r[iKode]).replace(/^'+/, ''), kelas: iKelas == null ? '' : teks(r[iKelas]),
      pengawas: iPengawas == null ? '' : teks(r[iPengawas]), nama_mk: iNama == null ? '' : teks(r[iNama]) });
  }
  return { judul: xs.slice(0, h).map(r => r.filter(Boolean).join(' ')).filter(Boolean).join('\n'), kolom: pakai.map(i => kepala[i]), baris };
}

/** Periode dan jenis dari judul berkas: "SEMESTER GANJIL TA 2026-2027", "UJIAN AKHIR SEMESTER". */
export function tebakPeriode(judul){
  const t = teks(judul).toUpperCase(), m = t.match(/(GANJIL|GENAP)\s*(?:TA|T\.A\.|TAHUN AKADEMIK)?\s*(\d{4})\s*[-/]\s*(\d{4})/);
  const jenis = /UJIAN AKHIR|\bUAS\b/.test(t) ? 'jadwal_uas' : /UJIAN TENGAH|\bUTS\b/.test(t) ? 'jadwal_uts' : /JADWAL KULIAH|PERKULIAHAN/.test(t) ? 'jadwal_kuliah' : 'lainnya';
  return { ta: m ? `${m[2]}/${m[3]}` : null, sm: m ? (m[1] === 'GANJIL' ? 'Ganjil' : 'Genap') : null, jenis };
}

/** Huruf kelas dari kode kelas direktorat: CV5A -> A, CV7 -> '', A -> A. */
export const hurufKelas = k => teks(k).toUpperCase().replace(/\s+/g, '').replace(/^[A-Z]{2,}\d+/, '');
/** Kelas situs (kelas_kuliah.kelas, mis. "A" atau "5A") sama dengan kelas direktorat (mis. "CV5A")? */
export function samaKelas(situs, dir){
  const K = teks(situs).toUpperCase().replace(/\s+/g, ''), D = teks(dir).toUpperCase().replace(/\s+/g, ''), h = hurufKelas(dir);
  if (!K || !D) return false;
  return K === D || (!!h && K === h) || D.endsWith(K);
}

/**
 * MK prodi (perlu dikonfirmasi) atau informasi saja (pemilik 2026-12-21). mk = ref_mata_kuliah semua kurikulum {kode, unit}.
 * Perlu bila kodenya MK prodi di salah satu kurikulum, atau (tidak ada di kurikulum) awalan 3 digit kodenya sama dengan awalan
 * yang paling sering dipakai MK prodi di berkas ini (Teknik Sipil: 041). Hasil fungsi(baris) -> boolean.
 */
export function penilaiPerlu(baris, mk){
  const unit = new Map();
  for (const m of mk || []) { const k = normKode(m.kode), u = m.unit || m.unit_penyelenggara || 'prodi'; if (!unit.has(k) || u === 'prodi') unit.set(k, u); }
  const awal = k => teks(k).replace(/^'+/, '').padStart(6, '0').slice(0, 3);
  const hitung = new Map();
  for (const b of baris || []) if (unit.get(normKode(b.kode)) === 'prodi') hitung.set(awal(b.kode), (hitung.get(awal(b.kode)) || 0) + 1);
  const awalan = [...hitung].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  return b => { const u = unit.get(normKode(b.kode)); return u ? u === 'prodi' : !!awalan && /^\d+$/.test(teks(b.kode)) && awal(b.kode) === awalan; };
}

/**
 * Lembar milik prodi (bawaan pilihan lembar): proporsi baris berkode MK kurikulum prodi paling tinggi, paling sedikit 3 baris
 * cocok. Lembar gabungan semua prodi (mis. "UPER") memuat baris yang sama tetapi proporsinya kecil. lembar = [{nama, tabel}].
 */
export function lembarTerbaik(lembar, mk){
  const kode = new Set((mk || []).map(m => normKode(m.kode)));
  let terbaik = null, skor = -1;
  for (const l of lembar || []) {
    const b = l.tabel?.baris || [], n = b.filter(x => kode.has(normKode(x.kode))).length, p = n >= 3 ? n / b.length : -1;
    if (p > skor) { terbaik = l; skor = p; }
  }
  return skor >= 0 ? terbaik : (lembar || []).find(l => l.tabel) || null;
}

/**
 * Dosen yang diminta mengonfirmasi satu baris. c = { kelas: kelas_kuliah periode itu [{id, kode_mk, kelas}], kelasDosen: [{kelas_id,
 * dosen_id}], mk: [{kode, pengampu:[nidn]}], dosen: [{id, nama, nama_gelar, nidn, aktif}] }.
 * Pengampu: kelas yang sama (kode + kelas); bila tidak ada, semua kelas MK itu; bila kelas belum disusun, tim pengampu di
 * kurikulum. Pengawas: nama di kolom pengawas yang cocok dengan nama dosen. Hasil [{id, alasan}] tanpa ganda.
 */
export function cocokkan(b, c){
  const aktif = (c.dosen || []).filter(d => d.aktif !== false), out = new Map();
  const tambah = (id, alasan) => { if (id && aktif.some(d => d.id === id) && !out.has(id)) out.set(id, alasan); };
  const k = normKode(b.kode);
  if (k) {
    const semua = (c.kelas || []).filter(x => normKode(x.kode_mk) === k), sama = semua.filter(x => samaKelas(x.kelas, b.kelas));
    const ids = new Set((sama.length ? sama : semua).map(x => x.id));
    for (const kd of c.kelasDosen || []) if (ids.has(kd.kelas_id)) tambah(kd.dosen_id, 'pengampu');
    if (!out.size) {
      const nidn = new Set((c.mk || []).filter(m => normKode(m.kode) === k).flatMap(m => m.pengampu || []).map(x => teks(x)));
      for (const d of aktif) if (d.nidn && nidn.has(teks(d.nidn))) tambah(d.id, 'pengampu');
    }
  }
  if (!kosongPengawas(b.pengawas)) {
    for (const nama of teks(b.pengawas).split(/\s*[;/&]\s*|\s+dan\s+/i)) {
      const n = normNama(nama);
      if (!n) continue;
      const d = aktif.find(x => normNama(x.nama) === n || normNama(x.nama_gelar) === n);
      if (d) tambah(d.id, 'pengawas');
    }
  }
  return [...out].map(([id, alasan]) => ({ id, alasan }));
}

// ---------- Pengawas dari prodi (295, pemilik 2026-12-22): baris "Ditentukan program studi" diisi admin sebelum dikirim balik ----------
const kolomKe = (k, re) => (k?.kolom || []).findIndex(c => re.test(c));
/** Pengawas baris ini harus diisi prodi? Dibaca dari tulisan asli direktorat ("Ditentukan program studi"). */
export const perluPengawas = (k, b) => { const v = teks((b.isi || [])[kolomKe(k, /pengawas/i)]); return /ditentukan/i.test(v) && /program studi|\bprodi\b/i.test(v); };
/** Pengawas baris ini boleh diisi/diganti prodi: semua baris (pemilik 2026-12-22), kecuali "Ditentukan Direktorat ...". */
export const bolehPengawas = (k, b) => { const i = kolomKe(k, /pengawas/i); return i >= 0 && (perluPengawas(k, b) || !/ditentukan/i.test(teks((b.isi || [])[i]))); };
/** Sebutan ujiannya: UAS, UTS, atau ujian. */
export const namaUjian = k => ({ jadwal_uas: 'UAS', jadwal_uts: 'UTS' }[k?.jenis] || 'ujian');
/** 297 (pemilik 2026-12-22): kelas yang dicentang admin tidak ada UAS (take home, lisan, ...): tidak butuh pengawas. */
export const tanpaUjian = b => b?.tanpa_ujian === true;
export const sebutTanpaUjian = (k, b) => `Tidak ada ${namaUjian(k)}${teks(b.bentuk_ujian) ? ` (${teks(b.bentuk_ujian)})` : ''}`;
/** Nama pengawas di rancangan yang diganti prodi: { semula, menjadi }; null bila tidak diganti atau memang harus diisi prodi. */
export function gantiPengawas(k, b){
  const semula = teks((b.isi || [])[kolomKe(k, /pengawas/i)]), menjadi = teks(b.pengawas);
  return !tanpaUjian(b) && menjadi && bolehPengawas(k, b) && !perluPengawas(k, b) && normNama(menjadi) !== normNama(semula) ? { semula: semula || 'kosong', menjadi } : null;
}
/** Isi baris dengan pengawas dari prodi bila sudah diisi, atau "Tidak perlu pengawas" bila tidak ada ujian; isi asli tidak diubah. */
export function isiAkhir(k, b){
  const i = kolomKe(k, /pengawas/i);
  const ganti = i < 0 ? '' : tanpaUjian(b) ? 'Tidak perlu pengawas' : bolehPengawas(k, b) ? teks(b.pengawas) : '';
  return ganti ? (b.isi || []).map((v, n) => (n === i ? ganti : v)) : b.isi || [];
}
/** { perlu, terisi, ganti, tanpa } jumlah baris yang pengawasnya harus dari prodi, yang sudah terisi, yang namanya diganti prodi, dan yang tidak ada ujian. */
export function rekapPengawas(k, butir){
  const xs = (butir || []).filter(b => perluPengawas(k, b) && !tanpaUjian(b));
  return { perlu: xs.length, terisi: xs.filter(b => teks(b.pengawas)).length, ganti: (butir || []).filter(b => gantiPengawas(k, b)).length, tanpa: (butir || []).filter(tanpaUjian).length };
}
const menit = v => { const m = teks(v).match(/(\d{1,2})[:.](\d{2})\s*(?:-|–|s\.?\/?d\.?)\s*(\d{1,2})[:.](\d{2})/); return m ? [m[1] * 60 + +m[2], m[3] * 60 + +m[4]] : null; };
/**
 * Orang yang mengawas di dua ruang pada waktu yang beririsan (hanya bila salah satunya diisi atau diganti prodi). Ruang sama = kelas gabungan,
 * bukan bentrok. Beberapa nama dalam satu sel dipisah titik koma, "/", "&", atau "dan". Hasil Map butir_id -> [butir lain].
 */
export function bentrokPengawas(k, butir){
  const iP = kolomKe(k, /pengawas/i), iT = kolomKe(k, /tanggal/i), iJ = kolomKe(k, /jam|waktu|pukul/i), iR = kolomKe(k, /ruang/i), out = new Map();
  if (iP < 0 || iT < 0 || iJ < 0) return out;
  const xs = (butir || []).filter(b => !tanpaUjian(b)).map(b => { const v = isiAkhir(k, b);
    return { b, prodi: perluPengawas(k, b) || !!gantiPengawas(k, b), tgl: teks(v[iT]), jam: teks(v[iJ]), m: menit(v[iJ]), ruang: iR < 0 ? '' : teks(v[iR]).toUpperCase(),
      orang: kosongPengawas(v[iP]) ? [] : teks(v[iP]).split(/[;/&]|\sdan\s/i).map(normNama).filter(Boolean) }; });
  for (const x of xs) {
    if (!x.prodi || !x.orang.length || !x.tgl) continue;
    const lain = xs.filter(y => y !== x && y.tgl === x.tgl && !(x.ruang && y.ruang === x.ruang) && y.orang.some(o => x.orang.includes(o))
      && (x.m && y.m ? x.m[0] < y.m[1] && y.m[0] < x.m[1] : x.jam === y.jam));
    if (lain.length) out.set(x.b.id, lain.map(y => y.b));
  }
  return out;
}

/** Status satu butir dari jawaban dosen tujuannya: informasi | tanpa (belum ada dosen) | belum | sesuai | ubah. */
export function statusButir(b, tujuan, jawaban){
  if (b.perlu === false) return 'informasi';
  const t = (tujuan || []).filter(x => x.butir_id === b.id);
  if (!t.length) return 'tanpa';
  const j = (jawaban || []).filter(x => x.butir_id === b.id);
  if (j.some(x => x.status === 'ubah')) return 'ubah';
  return t.every(x => j.some(y => y.dosen_id === x.dosen_id && y.status === 'sesuai')) ? 'sesuai' : 'belum';
}

/** Status untuk catatan ke direktorat: dosen yang tidak menjawab berarti setuju (pemilik 2026-12-22). 'tanpa' (belum ada dosennya) tetap; 'tanpa_ujian' = dicentang admin (297). */
export const statusBalasan = (b, tujuan, jawaban) => { if (tanpaUjian(b)) return 'tanpa_ujian'; const s = statusButir(b, tujuan, jawaban); return s === 'belum' ? 'sesuai' : s; };

/** Ringkasan satu permintaan untuk pengelola. Hasil { perlu, informasi, sesuai, ubah, belum, tanpa, belumDosen: [dosen_id] }. */
export function rekapKonfirmasi(butir, tujuan, jawaban){
  const r = { perlu: 0, informasi: 0, sesuai: 0, ubah: 0, belum: 0, tanpa: 0, belumDosen: [] }, belum = new Set();
  for (const b of butir || []) {
    const s = statusButir(b, tujuan, jawaban);
    if (s === 'informasi') { r.informasi++; continue; }
    r.perlu++; r[s]++;
    for (const t of (tujuan || []).filter(x => x.butir_id === b.id)) if (!(jawaban || []).some(j => j.butir_id === b.id && j.dosen_id === t.dosen_id)) belum.add(t.dosen_id);
  }
  r.belumDosen = [...belum];
  return r;
}

const tglPanjang = iso => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
/**
 * Butir Tugas saya untuk dosen: permintaan terbuka yang masih punya baris "perlu" untuk dirinya tanpa jawaban.
 * d = { konfirmasi: [{id, judul, batas, status}], butir: [{id, konfirmasi_id, perlu}], tujuan: milik sendiri [{butir_id}],
 * jawaban: milik sendiri [{butir_id}] }. Hasil [{judul, rinci, href, hari}].
 */
export function tugasKonfirmasi(d, kini = new Date()){
  const dijawab = new Set((d.jawaban || []).map(j => j.butir_id)), punya = new Set((d.tujuan || []).map(t => t.butir_id));
  const hariIni = Date.parse(new Date(+kini + 7 * 3600e3).toISOString().slice(0, 10));
  const out = [];
  for (const k of d.konfirmasi || []) {
    if (k.status !== 'terbuka') continue;
    const n = (d.butir || []).filter(b => b.konfirmasi_id === k.id && b.perlu !== false && punya.has(b.id) && !dijawab.has(b.id)).length;
    if (!n) continue;
    out.push({ judul: /^konfirmasi\b/i.test(k.judul) ? k.judul : `Konfirmasi: ${k.judul}`, rinci: `${n} baris menunggu jawaban Anda${k.batas ? `, paling lambat ${tglPanjang(k.batas)}` : ''}.`,
      href: `konfirmasi.html#k-${k.id}`, hari: k.batas ? Math.round((Date.parse(k.batas) - hariIni) / 864e5) : null });
  }
  return out;
}

const sel = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** Rekap CSV (satu baris per butir x dosen tujuan; butir tanpa dosen tetap satu baris). nama = id -> nama dosen. */
export function csvKonfirmasi(k, butir, tujuan, jawaban, nama){
  const kepala = [...(k.kolom || []), 'Status', 'Dosen', 'Sebagai', 'Jawaban', 'Catatan', 'Waktu jawab'];
  const out = [kepala.map(sel).join(',')];
  for (const b of [...(butir || [])].sort((x, y) => x.urutan - y.urutan)) {
    const st = b.perlu === false ? 'Informasi' : 'Perlu konfirmasi', ts = (tujuan || []).filter(t => t.butir_id === b.id);
    for (const t of ts.length ? ts : [null]) {
      const j = t ? (jawaban || []).find(x => x.butir_id === b.id && x.dosen_id === t.dosen_id) : null;
      out.push([...isiAkhir(k, b), st, t ? nama(t.dosen_id) : '', t ? ALASAN[t.alasan] || t.alasan : '',
        j ? JAWABAN[j.status] : (t && b.perlu !== false ? 'Tidak menjawab (dianggap sesuai)' : ''), j?.catatan || '', j?.dijawab || ''].map(sel).join(','));
    }
  }
  return '\ufeff' + out.join('\r\n') + '\r\n';
}

// ---------- Balasan ke direktorat (pemilik 2026-12-22): tanggapan dosen menjadi catatan yang dikirim balik ----------
const TANGGAPAN_BALASAN = { informasi: '', tanpa: 'Belum ditanggapi', sesuai: 'Sesuai', ubah: 'Perlu perubahan' };
const urut = butir => [...(butir || [])].sort((x, y) => x.urutan - y.urutan);
const usulan = (b, jawaban, nama) => (jawaban || []).filter(j => j.butir_id === b.id && j.status === 'ubah')
  .map(j => `${teks(j.catatan)} (${nama(j.dosen_id)})`);

/** Bagian satu baris jadwal: { nama, kode, kelas, lain: [{ kolom, nilai }] }; sel kosong dilewati. */
export function bagianButir(kolom, isi){
  const ks = kolom || [], v = i => teks((isi || [])[i]);
  const iKode = ks.findIndex(c => /kode/i.test(c)), iKelas = ks.findIndex(c => /^kelas/i.test(c));
  let iNama = ks.findIndex((c, i) => i !== iKode && /nama/i.test(c));
  if (iNama < 0) iNama = ks.findIndex((c, i) => i !== iKode && /mata kuliah/i.test(c));
  return { nama: v(iNama), kode: v(iKode), kelas: v(iKelas),
    lain: ks.map((c, i) => ({ kolom: c, nilai: [iKode, iKelas, iNama].includes(i) ? '' : v(i) })).filter(x => x.nilai) };
}

/** Urutan per mata kuliah lalu kelas (pemilik 2026-12-22), supaya kelas paralel berdampingan; baris asli tidak diubah. */
export function urutMkKelas(kolom, butir){
  const banding = (a, b) => a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' });
  return (butir || []).map(b => ({ b, p: bagianButir(kolom, b.isi) }))
    .sort((x, y) => banding(x.p.nama || x.p.kode, y.p.nama || y.p.kode) || banding(x.p.kode, y.p.kode) || banding(x.p.kelas, y.p.kelas) || x.b.urutan - y.b.urutan).map(x => x.b);
}

/** Satu baris jadwal sebagai kalimat pendek: nama MK (kode), kelas X, lalu kolom lain berurutan; pengawas dan ruang diberi label. */
export function sebutButir(kolom, isi){
  const p = bagianButir(kolom, isi);
  return [[p.nama, p.kode && (p.nama ? `(${p.kode})` : p.kode)].filter(Boolean).join(' '), p.kelas && `kelas ${p.kelas}`,
    ...p.lain.map(x => (/pengawas|ruang/i.test(x.kolom) ? `${x.kolom.toLowerCase()} ${x.nilai}` : x.nilai))].filter(Boolean).join(', ');
}

/** Teks balasan ke direktorat: ringkasan, usulan perubahan bernomor, pengawas, dan baris yang belum ada dosennya. Baris informasi tidak disebut. */
export function catatanBalasan(k, butir, tujuan, jawaban, nama, prodi){
  const bs = urut(butir).filter(b => b.perlu !== false || tanpaUjian(b)).map(b => ({ b, st: statusBalasan(b, tujuan, jawaban) }));
  const ubah = bs.filter(x => x.st === 'ubah'), belum = bs.filter(x => x.st === 'tanpa'), tanpa = bs.filter(x => x.st === 'tanpa_ujian'), sesuai = bs.length - ubah.length - belum.length - tanpa.length;
  const periode = k.semester && k.tahun_akademik && !String(k.judul).includes(k.tahun_akademik) ? ` Semester ${k.semester} ${k.tahun_akademik}` : '';
  const pw = urut(butir).filter(b => perluPengawas(k, b) && !tanpaUjian(b)), isi = pw.filter(b => teks(b.pengawas)), kosong = pw.filter(b => !teks(b.pengawas)), ganti = urut(butir).filter(b => gantiPengawas(k, b));
  const tanpaPengawas = b => (b.isi || []).map((v, i) => (/pengawas/i.test((k.kolom || [])[i]) ? '' : v));
  const out = [`Yth. ${teks(k.sumber) || 'Direktorat Pendidikan'},`, '',
    `Berikut tanggapan ${prodi || 'program studi'} atas ${teks(k.judul)}${periode}. Dari ${bs.length} baris mata kuliah program studi: ${sesuai} sesuai, ${ubah.length} perlu perubahan${tanpa.length ? `, ${tanpa.length} tidak ada ${namaUjian(k)}` : ''}${belum.length ? `, ${belum.length} belum kami tanggapi` : ''}.`, ''];
  if (ubah.length) out.push('Usulan perubahan:', ...ubah.flatMap((x, i) => [`${i + 1}. ${sebutButir(k.kolom, isiAkhir(k, x.b))}`, ...usulan(x.b, jawaban, nama).map(u => `   Usulan: ${u}`)]), '');
  else if (!belum.length && !ganti.length && !tanpa.length) out.push('Tidak ada usulan perubahan.', '');
  if (tanpa.length) out.push(`Tidak ada ${namaUjian(k)}, jadi tidak perlu pengawas:`, ...tanpa.flatMap((x, i) => [`${i + 1}. ${sebutButir(k.kolom, tanpaPengawas(x.b))}${teks(x.b.bentuk_ujian) ? `: ${teks(x.b.bentuk_ujian)}` : ''}`,
    ...usulan(x.b, jawaban, nama).map(u => `   Keterangan dosen: ${u}`)]), '');
  if (ganti.length) out.push('Pengawas yang kami ganti:', ...ganti.map((b, i) => { const g = gantiPengawas(k, b); return `${i + 1}. ${sebutButir(k.kolom, tanpaPengawas(b))}: semula ${g.semula}, menjadi ${g.menjadi}`; }), '');
  if (isi.length) out.push('Pengawas dari program studi:', ...isi.map((b, i) => `${i + 1}. ${sebutButir(k.kolom, tanpaPengawas(b))}: ${teks(b.pengawas)}`), '');
  if (kosong.length) out.push('Pengawas yang belum kami tetapkan:', ...kosong.map((b, i) => `${i + 1}. ${sebutButir(k.kolom, tanpaPengawas(b))}`), '');
  if (belum.length) out.push('Belum kami tanggapi; kami susulkan:', ...belum.map((x, i) => `${i + 1}. ${sebutButir(k.kolom, isiAkhir(k, x.b))}`), '');
  out.push('Terima kasih.', prodi || 'Program Studi');
  return out.join('\n');
}

/** Lembar Excel balasan: kolom asli direktorat (Pengawas sudah diisi prodi) + tanggapan prodi, usulan, dan keterangan pengawas bila ada. Baris informasi (MK luar prodi) tetap ada, tanggapannya kosong. */
export function lembarBalasan(k, butir, tujuan, jawaban, nama){
  const r = rekapPengawas(k, butir), pw = r.perlu + r.ganti + r.tanpa > 0;
  return [[...(k.kolom || []), 'Tanggapan prodi', 'Usulan perubahan', ...(pw ? ['Keterangan pengawas'] : [])],
    ...urut(butir).map(b => { const st = statusBalasan(b, tujuan, jawaban), v = isiAkhir(k, b), g = gantiPengawas(k, b);
      return [...(k.kolom || []).map((_, i) => String(v[i] ?? '')), st === 'tanpa_ujian' ? sebutTanpaUjian(k, b) : TANGGAPAN_BALASAN[st], st === 'ubah' || st === 'tanpa_ujian' ? usulan(b, jawaban, nama).join('; ') : '',
        ...(pw ? [st === 'tanpa_ujian' ? 'Tidak perlu pengawas' : g ? `Diganti prodi, semula ${g.semula}` : !perluPengawas(k, b) ? '' : teks(b.pengawas) ? 'Diisi prodi' : 'Belum diisi prodi'] : [])]; })];
}
