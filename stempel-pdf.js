// Membubuhkan QR pada PDF pindaian (253, pemilik 2026-12-03): "fitur menampilkan file tersebut lalu dosen mengklik lokasi
// yang menjadi bagian tanda tangannya". PDF ditampilkan dengan pdf.js; klik = pusat kotak QR (ukuran bisa diubah, klik lagi
// untuk memindahkan); QR digambar sebagai kotak-kotak vektor dengan pdf-lib di peramban, lalu PDF hasilnya diserahkan ke
// pemanggil (diunggah lewat Apps Script). Tidak ada berkas yang dikirim ke layanan lain.
//
// 254: bubuhkanGambar (tanda tangan dan paraf bergambar, banyak letak), di bagian bawah berkas.
// 272 (pemilik 2026-12-08, semua tanda tangan = QR): pngTandaTangan (QR + nama + tanggal sebagai gambar untuk bubuhkanGambar,
// paraf: false) dan bubuhkanKaki (paraf = kode verifikasi + nomor halaman di kaki setiap halaman).
//
// bubuhkanQR({ judul, ket, isiQR, ambil, simpan }) -> Promise<boolean> (true = tersimpan, false = dibatalkan)
//   ambil: async () => ({ data: base64 PDF, name })     simpan: async (base64PDF) => void

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
const PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
const QRGEN = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm';
const PT_PER_CM = 72 / 2.54;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dariB64 = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
function keB64(bytes){
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

let pdfjsJanji = null;
async function pdfjs(){
  pdfjsJanji ||= import(PDFJS).then(m => {
    // Worker lintas-asal: dibungkus blob yang mengimpor skrip worker dari CDN.
    const blob = new Blob([`import ${JSON.stringify(PDFJS_WORKER)};`], { type: 'text/javascript' });
    m.GlobalWorkerOptions.workerPort = new Worker(URL.createObjectURL(blob), { type: 'module' });
    return m;
  });
  return pdfjsJanji;
}

/** Matriks QR (benar = gelap) untuk teks; dipakai untuk pratinjau dan untuk menggambar di PDF. */
export async function matriksQR(teks){
  const { default: qrcode } = await import(QRGEN);
  const q = qrcode(0, 'M'); q.addData(teks); q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}

/** Kotak QR dalam satuan PDF: (x, y) = pojok kiri-bawah, sisi = s; tepi putih 1 modul. Baris berurutan digabung. */
export function gambarQR(page, m, x, y, s, rgb){
  const n = m.length, sel = s / (n + 2);
  page.drawRectangle({ x, y, width: s, height: s, color: rgb(1, 1, 1) });
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n;) {
      if (!m[r][c]) { c++; continue; }
      let k = c; while (k < n && m[r][k]) k++;
      page.drawRectangle({ x: x + (c + 1) * sel, y: y + s - (r + 2) * sel, width: (k - c) * sel, height: sel, color: rgb(0, 0, 0) });
      c = k;
    }
  }
}

function svgQR(m){
  const n = m.length, d = [];
  m.forEach((baris, r) => baris.forEach((v, c) => { if (v) d.push(`M${c + 1} ${r + 1}h1v1h-1z`); }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2} ${n + 2}" shape-rendering="crispEdges" width="100%" height="100%">
    <rect width="${n + 2}" height="${n + 2}" fill="#fff"/><path d="${d.join('')}" fill="#000"/></svg>`;
}

/** Catatan kaki di setiap halaman PDF (272: pengganti paraf). L = modul pdf-lib; teks(i, n) -> string. */
export async function bubuhkanKaki(pdf, L, teks){
  const f = await pdf.embedFont(L.StandardFonts.Helvetica), n = pdf.getPageCount(), uk = 7;
  pdf.getPages().forEach((p, i) => {
    const t = teks(i + 1, n), w = f.widthOfTextAtSize(t, uk), b = p.getCropBox();
    const x = b.x + (b.width - w) / 2, y = b.y + 7;
    p.drawRectangle({ x: x - 3, y: y - 2, width: w + 6, height: uk + 3, color: L.rgb(1, 1, 1) });
    p.drawText(t, { x, y, size: uk, font: f, color: L.rgb(0.3, 0.3, 0.3) });
  });
}

/** Gambar PNG tanda tangan QR (peramban): QR di atas, baris teks di bawahnya (baris kedua tebal). Hasil { data: base64, mime }. */
export function pngTandaTangan(m, baris){
  const sel = 10, qr = (m.length + 2) * sel, uk = 26, lh = 34;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const huruf = i => `${i === 1 ? 'bold ' : ''}${uk}px Helvetica, Arial, sans-serif`;
  const lebar = Math.max(qr, ...baris.map((t, i) => { g.font = huruf(i); return g.measureText(t).width + 16; }));
  c.width = Math.ceil(lebar); c.height = qr + baris.length * lh + 10;
  const x0 = Math.round((c.width - qr) / 2);
  g.fillStyle = '#fff'; g.fillRect(x0, 0, qr, qr);
  g.fillStyle = '#000';
  m.forEach((b, r) => b.forEach((v, k) => { if (v) g.fillRect(x0 + (k + 1) * sel, (r + 1) * sel, sel, sel); }));
  g.textAlign = 'center'; g.textBaseline = 'top';
  baris.forEach((t, i) => { g.font = huruf(i); g.fillText(t, c.width / 2, qr + 6 + i * lh); });
  return { data: c.toDataURL('image/png').split(',')[1], mime: 'image/png' };
}

const GAYA = `
  .sq-dlg{width:min(980px,calc(100vw - 16px));max-height:calc(100vh - 16px);padding:0;border:1px solid var(--line,#ccc);background:var(--panel,#fff);color:var(--ink,#111)}
  .sq-dlg::backdrop{background:rgba(0,0,0,.45)}
  .sq-kepala{padding:12px 16px;border-bottom:1px solid var(--line,#ddd)} .sq-kepala h2{margin:0 0 4px;font-size:18px}
  .sq-kepala p{margin:0;font-size:13px;color:var(--muted,#555)}
  .sq-alat{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:8px 16px;border-bottom:1px solid var(--line,#ddd);font-size:13px}
  .sq-alat button{font:inherit;padding:4px 10px;border:1px solid var(--line,#bbb);background:var(--bg,#fff);color:inherit;cursor:pointer}
  .sq-alat input[type=range]{width:120px;vertical-align:middle}
  .sq-gulir{overflow:auto;max-height:calc(100vh - 230px);background:#888;padding:12px;text-align:center}
  .sq-halaman{position:relative;display:inline-block;cursor:crosshair;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.35)}
  .sq-halaman canvas{display:block}
  .sq-qr{position:absolute;outline:2px dashed #d00;outline-offset:1px;pointer-events:none}
  .sq-kaki{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 16px;border-top:1px solid var(--line,#ddd)}
  .sq-kaki button{font:inherit;padding:7px 14px;border:1px solid var(--biru,#1a4);cursor:pointer}
  .sq-kaki .utama{background:var(--biru,#124);color:#fff} .sq-kaki .utama:disabled{opacity:.5;cursor:not-allowed}
  .sq-kaki .biasa{background:var(--bg,#fff);color:var(--biru,#124)}
  .sq-pesan{font-size:13px} .sq-pesan.buruk{color:var(--merah,#b00)}`;

export async function bubuhkanQR({ judul, ket, isiQR, ambil, simpan }){
  if (!document.getElementById('sq-gaya')) document.head.append(Object.assign(document.createElement('style'), { id: 'sq-gaya', textContent: GAYA }));
  const dlg = document.createElement('dialog');
  dlg.className = 'sq-dlg';
  dlg.setAttribute('aria-label', judul);
  dlg.innerHTML = `<div class="sq-kepala"><h2>${esc(judul)}</h2><p>${ket ? esc(ket) + ' ' : ''}Klik tempat tanda tangan Anda pada formulir
      (ruang kosong di atas nama Anda). Klik lagi untuk memindahkan. QR yang dibubuhkan membuka halaman verifikasi formulir ini.</p></div>
    <div class="sq-alat"><span><button type="button" data-sq="sebelum" aria-label="Halaman sebelumnya">◀</button>
      <span data-sq="hal">Halaman –</span> <button type="button" data-sq="sesudah" aria-label="Halaman berikutnya">▶</button></span>
      <label>Ukuran QR <input type="range" data-sq="ukuran" min="1.5" max="4" step="0.1" value="2.2"> <span data-sq="cm">2,2 cm</span></label>
      <label>Perbesar <input type="range" data-sq="zoom" min="0.6" max="2" step="0.1" value="1"></label></div>
    <div class="sq-gulir"><div class="sq-halaman" data-sq="kertas"><canvas></canvas><div class="sq-qr" hidden></div></div></div>
    <div class="sq-kaki"><button type="button" class="utama" data-sq="simpan" disabled>Bubuhkan QR dan setujui</button>
      <button type="button" class="biasa" data-sq="batal">Batal</button>
      <span class="sq-pesan" role="status" data-sq="pesan">Memuat formulir…</span></div>`;
  document.body.append(dlg);
  const q = k => dlg.querySelector(`[data-sq="${k}"]`);
  const kertas = q('kertas'), kanvas = kertas.querySelector('canvas'), kotak = kertas.querySelector('.sq-qr');
  const pesan = (t, buruk) => { q('pesan').textContent = t; q('pesan').className = 'sq-pesan' + (buruk ? ' buruk' : ''); };
  dlg.showModal();

  let selesai;
  const hasil = new Promise(r => { selesai = r; });
  const tutup = ok => { dlg.close(); dlg.remove(); selesai(ok); };
  q('batal').onclick = () => tutup(false);
  dlg.addEventListener('cancel', e => { e.preventDefault(); if (!q('simpan').dataset.sibuk) tutup(false); });

  let bytes, doc, m, hal = 1, vp = null, letak = null, tugas = null;   // letak: {hal, cx, cy} dalam satuan PDF (titik pusat)
  try {
    const [b, lib, mat] = await Promise.all([ambil(), pdfjs(), matriksQR(isiQR)]);
    bytes = dariB64(b.data); m = mat;
    if (String.fromCharCode(...bytes.subarray(0, 4)) !== '%PDF') throw new Error('Berkas formulir bukan PDF.');
    doc = await lib.getDocument({ data: bytes.slice() }).promise;
    kotak.innerHTML = svgQR(m);
  } catch (e) { pesan('Gagal memuat formulir: ' + e.message, true); return hasil; }

  const ukuranPt = () => +q('ukuran').value * PT_PER_CM;
  function letakkanKotak(){
    if (!letak || letak.hal !== hal || !vp) { kotak.hidden = true; return; }
    const [px, py] = vp.convertToViewportPoint(letak.cx, letak.cy), s = ukuranPt() * vp.scale;
    Object.assign(kotak.style, { left: (px - s / 2) + 'px', top: (py - s / 2) + 'px', width: s + 'px', height: s + 'px' });
    kotak.hidden = false;
  }
  async function tampil(){
    const page = await doc.getPage(hal);
    const lebar = Math.min(900, dlg.clientWidth - 60) * +q('zoom').value;
    const dasar = page.getViewport({ scale: 1 });
    vp = page.getViewport({ scale: lebar / dasar.width });
    const dpr = window.devicePixelRatio || 1;
    kanvas.width = Math.floor(vp.width * dpr); kanvas.height = Math.floor(vp.height * dpr);
    kanvas.style.width = vp.width + 'px'; kanvas.style.height = vp.height + 'px';
    tugas?.cancel();
    tugas = page.render({ canvasContext: kanvas.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
    try { await tugas.promise; } catch (e) { if (e?.name !== 'RenderingCancelledException') throw e; }
    q('hal').textContent = `Halaman ${hal} dari ${doc.numPages}`;
    q('sebelum').disabled = hal <= 1; q('sesudah').disabled = hal >= doc.numPages;
    letakkanKotak();
  }
  q('sebelum').onclick = () => { if (hal > 1) { hal--; tampil(); } };
  q('sesudah').onclick = () => { if (hal < doc.numPages) { hal++; tampil(); } };
  q('zoom').oninput = () => tampil();
  q('ukuran').oninput = () => { q('cm').textContent = String(q('ukuran').value).replace('.', ',') + ' cm'; letakkanKotak(); };
  kertas.onclick = e => {
    const r = kanvas.getBoundingClientRect();
    const [cx, cy] = vp.convertToPdfPoint(e.clientX - r.left, e.clientY - r.top);
    letak = { hal, cx, cy };
    letakkanKotak();
    q('simpan').disabled = false;
    pesan(`QR diletakkan di halaman ${hal}. Periksa letaknya, lalu tekan Bubuhkan QR dan setujui.`);
  };
  q('simpan').onclick = async () => {
    if (!letak) return;
    const b = q('simpan'); b.disabled = true; b.dataset.sibuk = '1'; q('batal').disabled = true;
    try {
      pesan('Membubuhkan QR…');
      const { PDFDocument, rgb } = await import(PDFLIB);
      const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const s = ukuranPt();
      gambarQR(pdf.getPage(letak.hal - 1), m, letak.cx - s / 2, letak.cy - s / 2, s, rgb);
      const keluar = await pdf.save();
      pesan('Menyimpan formulir…');
      await simpan(keB64(keluar));
      tutup(true);
    } catch (e) {
      pesan(e.message, true);
      b.disabled = false; delete b.dataset.sibuk; q('batal').disabled = false;
    }
  };
  try { await tampil(); pesan('Klik tempat tanda tangan Anda pada formulir.'); }
  catch (e) { pesan('Gagal menampilkan formulir: ' + e.message, true); }
  return hasil;
}

// ---------- Tanda tangan dan paraf bergambar (254, pemilik 2026-12-03) ----------
// "saya kaprodi bisa menandatangani pakai esign saya ... tanda tangan yang sama atau berbeda yang digunakan untuk paraf di
// beberapa tempat ... dalam satu file lebih dari satu ttd." Spesimen (PNG/JPG) milik penanda tangan dibubuhkan di peramban
// dengan pdf-lib; tanpa QR. Paraf memakai spesimen paraf bila ada, selain itu spesimen tanda tangan yang diperkecil.

export const UKURAN_GAMBAR = { ttd: { min: 2, max: 8, awal: 4 }, paraf: { min: 0.6, max: 3, awal: 1.5 } };   // lebar, cm

/** Kotak gambar dalam satuan PDF dari titik pusat (cx, cy), lebar, dan rasio lebar/tinggi gambar; (x, y) = pojok kiri-bawah. */
export function kotakGambar(cx, cy, lebar, rasio){
  const tinggi = lebar / (rasio > 0 ? rasio : 1);
  return { x: cx - lebar / 2, y: cy - tinggi / 2, width: lebar, height: tinggi };
}

/** Jumlah bubuhan per jenis. */
export const hitungBubuhan = xs => ({ ttd: xs.filter(x => x.jenis === 'ttd').length, paraf: xs.filter(x => x.jenis === 'paraf').length });

/** Salinan `x` di tiap halaman lain (posisi dan ukuran sama); halaman yang sudah punya bubuhan sejenis di dekatnya dilewati. */
export function salinKeSemua(xs, x, nHal, dekat = 20){
  const out = [...xs];
  for (let h = 1; h <= nHal; h++) {
    if (h === x.hal || out.some(y => y.hal === h && y.jenis === x.jenis && Math.hypot(y.cx - x.cx, y.cy - x.cy) < dekat)) continue;
    out.push({ ...x, hal: h });
  }
  return out;
}

const GAYA_GAMBAR = `
  .sg-item{position:absolute;outline:1.5px dashed #1a5fb4;cursor:move;touch-action:none}
  .sg-item.paraf{outline-color:#b5651d} .sg-item.pilih{outline:2px solid #d00}
  .sg-item img{display:block;width:100%;height:100%;pointer-events:none;user-select:none}
  .sg-item button{position:absolute;top:-11px;right:-11px;width:20px;height:20px;padding:0;border-radius:50%;border:1px solid #900;
    background:#fff;color:#900;font:bold 13px/1 sans-serif;cursor:pointer}
  .sq-alat .mode label{margin-right:8px}`;

const muatGambar = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Gambar spesimen gagal dimuat.')); i.src = src; });

/**
 * bubuhkanGambar({ judul, ket, ambil, spesimen, simpan, tombol, paraf, olah }) -> Promise<boolean>
 *   ambil: async () => ({ data: base64 PDF })        spesimen: { ttd: {data, mime}, paraf: {data, mime} | null }
 *   simpan: async (base64PDF, { ttd, paraf }) => void
 *   paraf: false = hanya tanda tangan (272: tanda tangan QR; paraf diganti catatan kaki dari olah)
 *   olah: async (pdfDoc, modulPdfLib) => void, dijalankan sesudah gambar dibubuhkan dan sebelum disimpan (272: bubuhkanKaki)
 */
export async function bubuhkanGambar({ judul, ket, ambil, spesimen, simpan, tombol = 'Simpan dokumen bertanda tangan', paraf: adaParaf = true, olah = null }){
  if (!document.getElementById('sq-gaya')) document.head.append(Object.assign(document.createElement('style'), { id: 'sq-gaya', textContent: GAYA }));
  if (!document.getElementById('sg-gaya')) document.head.append(Object.assign(document.createElement('style'), { id: 'sg-gaya', textContent: GAYA_GAMBAR }));
  const dlg = document.createElement('dialog');
  dlg.className = 'sq-dlg';
  dlg.setAttribute('aria-label', judul);
  dlg.innerHTML = `<div class="sq-kepala"><h2>${esc(judul)}</h2><p>${ket ? esc(ket) + ' ' : ''}${adaParaf ? `Pilih Tanda tangan atau Paraf, lalu klik
      tempatnya pada dokumen; boleh berkali-kali dan di halaman mana pun.` : `Klik tempat tanda tangan pada dokumen; boleh lebih dari satu dan di
      halaman mana pun. Kode verifikasi dan nomor halaman dicetak otomatis di kaki setiap halaman sebagai pengganti paraf.`}
      Geser kotak untuk memindahkan, klik kotak lalu atur lebarnya, × untuk membuang.</p></div>
    <div class="sq-alat"><span><button type="button" data-sq="sebelum" aria-label="Halaman sebelumnya">◀</button>
      <span data-sq="hal">Halaman –</span> <button type="button" data-sq="sesudah" aria-label="Halaman berikutnya">▶</button></span>
      <span class="mode" role="radiogroup" aria-label="Yang dibubuhkan"${adaParaf ? '' : ' hidden'}><label><input type="radio" name="sg-mode" value="ttd" checked> Tanda tangan</label>
        <label><input type="radio" name="sg-mode" value="paraf"> Paraf</label></span>
      <label>Lebar <input type="range" data-sq="ukuran" step="0.1"> <span data-sq="cm"></span></label>
      <button type="button" data-sq="salin" disabled${adaParaf ? '' : ' hidden'} title="Paraf yang dipilih (atau paraf terakhir di halaman ini) disalin ke posisi yang sama di semua halaman">Salin paraf ke semua halaman</button>
      <label>Perbesar <input type="range" data-sq="zoom" min="0.6" max="2" step="0.1" value="1"></label></div>
    <div class="sq-gulir"><div class="sq-halaman" data-sq="kertas"><canvas></canvas></div></div>
    <div class="sq-kaki"><button type="button" class="utama" data-sq="simpan" disabled>${esc(tombol)}</button>
      <button type="button" class="biasa" data-sq="batal">Batal</button>
      <span class="sq-pesan" role="status" data-sq="pesan">Memuat dokumen…</span></div>`;
  document.body.append(dlg);
  const q = k => dlg.querySelector(`[data-sq="${k}"]`);
  const kertas = q('kertas'), kanvas = kertas.querySelector('canvas');
  const pesan = (t, buruk) => { q('pesan').textContent = t; q('pesan').className = 'sq-pesan' + (buruk ? ' buruk' : ''); };
  dlg.showModal();

  let selesai;
  const hasil = new Promise(r => { selesai = r; });
  const tutup = ok => { dlg.close(); dlg.remove(); selesai(ok); };
  q('batal').onclick = () => tutup(false);
  dlg.addEventListener('cancel', e => { e.preventDefault(); if (!q('simpan').dataset.sibuk) tutup(false); });

  const src = s => `data:${s.mime || 'image/png'};base64,${s.data}`;
  const sp = { ttd: spesimen?.ttd, paraf: spesimen?.paraf || spesimen?.ttd };   // paraf tanpa spesimen sendiri = tanda tangan diperkecil
  let bytes, doc, hal = 1, vp = null, tugas = null, xs = [], pilih = null, gb = {};
  try {
    if (!sp.ttd?.data) throw new Error('Spesimen tanda tangan belum diunggah.');
    const [b, lib, gt, gp] = await Promise.all([ambil(), pdfjs(), muatGambar(src(sp.ttd)), muatGambar(src(sp.paraf))]);
    bytes = dariB64(b.data);
    if (String.fromCharCode(...bytes.subarray(0, 4)) !== '%PDF') throw new Error('Berkas bukan PDF.');
    doc = await lib.getDocument({ data: bytes.slice() }).promise;
    gb = { ttd: { el: gt, rasio: gt.naturalWidth / gt.naturalHeight }, paraf: { el: gp, rasio: gp.naturalWidth / gp.naturalHeight } };
  } catch (e) { pesan('Gagal memuat: ' + e.message, true); return hasil; }

  const mode = () => dlg.querySelector('input[name="sg-mode"]:checked').value;
  function aturSlider(jenis, lebarCm){
    const u = UKURAN_GAMBAR[jenis], r = q('ukuran');
    Object.assign(r, { min: u.min, max: u.max }); r.value = lebarCm ?? u.awal;
    q('cm').textContent = String((+r.value).toFixed(1)).replace('.', ',') + ' cm';
  }
  const lebarBaru = { ttd: UKURAN_GAMBAR.ttd.awal, paraf: UKURAN_GAMBAR.paraf.awal };
  aturSlider('ttd');
  function ringkas(){
    const n = hitungBubuhan(xs);
    q('simpan').disabled = !(n.ttd + n.paraf);
    q('salin').disabled = doc.numPages < 2 || !xs.some(x => x.jenis === 'paraf' && x.hal === hal);
    pesan(n.ttd + n.paraf ? `${n.ttd} tanda tangan${adaParaf ? `, ${n.paraf} paraf` : ''}. Periksa letaknya di tiap halaman, lalu simpan.`
      : adaParaf ? 'Klik tempat tanda tangan atau paraf pada dokumen.' : 'Klik tempat tanda tangan pada dokumen.');
  }
  function gambarItem(){
    kertas.querySelectorAll('.sg-item').forEach(e => e.remove());
    if (!vp) return;
    xs.forEach((x, i) => {
      if (x.hal !== hal) return;
      const k = kotakGambar(x.cx, x.cy, x.lebar * PT_PER_CM, gb[x.jenis].rasio);
      const [px, py] = vp.convertToViewportPoint(k.x, k.y + k.height);   // pojok kiri-atas
      const el = document.createElement('div');
      el.className = `sg-item ${x.jenis}${pilih === x ? ' pilih' : ''}`; el.dataset.i = i;
      Object.assign(el.style, { left: px + 'px', top: py + 'px', width: k.width * vp.scale + 'px', height: k.height * vp.scale + 'px' });
      el.innerHTML = `<img alt="${x.jenis === 'ttd' ? 'Tanda tangan' : 'Paraf'}" src="${gb[x.jenis].el.src}"><button type="button" aria-label="Buang">×</button>`;
      kertas.append(el);
    });
  }
  async function tampil(){
    const page = await doc.getPage(hal);
    const lebar = Math.min(900, dlg.clientWidth - 60) * +q('zoom').value;
    const dasar = page.getViewport({ scale: 1 });
    vp = page.getViewport({ scale: lebar / dasar.width });
    const dpr = window.devicePixelRatio || 1;
    kanvas.width = Math.floor(vp.width * dpr); kanvas.height = Math.floor(vp.height * dpr);
    kanvas.style.width = vp.width + 'px'; kanvas.style.height = vp.height + 'px';
    tugas?.cancel();
    tugas = page.render({ canvasContext: kanvas.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
    try { await tugas.promise; } catch (e) { if (e?.name !== 'RenderingCancelledException') throw e; }
    q('hal').textContent = `Halaman ${hal} dari ${doc.numPages}`;
    q('sebelum').disabled = hal <= 1; q('sesudah').disabled = hal >= doc.numPages;
    gambarItem(); ringkas();
  }
  const keHal = h => { hal = h; pilih = null; tampil(); };
  q('sebelum').onclick = () => { if (hal > 1) keHal(hal - 1); };
  q('sesudah').onclick = () => { if (hal < doc.numPages) keHal(hal + 1); };
  q('zoom').oninput = () => tampil();
  dlg.querySelectorAll('input[name="sg-mode"]').forEach(r => { r.onchange = () => { pilih = null; aturSlider(mode(), lebarBaru[mode()]); gambarItem(); }; });
  q('ukuran').oninput = () => {
    const v = +q('ukuran').value;
    q('cm').textContent = v.toFixed(1).replace('.', ',') + ' cm';
    if (pilih) pilih.lebar = v; else lebarBaru[mode()] = v;
    gambarItem();
  };
  q('salin').onclick = () => {
    const x = pilih?.jenis === 'paraf' && pilih.hal === hal ? pilih : xs.filter(y => y.jenis === 'paraf' && y.hal === hal).at(-1);
    if (!x) return;
    const n = xs.length; xs = salinKeSemua(xs, x, doc.numPages);
    gambarItem(); ringkas();
    pesan(`Paraf disalin ke ${xs.length - n} halaman lain. ` + q('pesan').textContent);
  };
  const titik = e => { const r = kanvas.getBoundingClientRect(); return vp.convertToPdfPoint(e.clientX - r.left, e.clientY - r.top); };
  let seret = null;   // { x, dx, dy, pindah }
  kertas.addEventListener('pointerdown', e => {
    const el = e.target.closest('.sg-item');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    const x = xs[+el.dataset.i];
    if (e.target.closest('button')) { xs = xs.filter(y => y !== x); if (pilih === x) pilih = null; gambarItem(); ringkas(); return; }
    const [px, py] = titik(e);
    seret = { x, dx: x.cx - px, dy: x.cy - py, pindah: false };
    el.setPointerCapture(e.pointerId);
  });
  kertas.addEventListener('pointermove', e => {
    if (!seret) return;
    const [px, py] = titik(e);
    seret.x.cx = px + seret.dx; seret.x.cy = py + seret.dy; seret.pindah = true;
    const el = kertas.querySelector(`.sg-item[data-i="${xs.indexOf(seret.x)}"]`), x = seret.x;
    const k = kotakGambar(x.cx, x.cy, x.lebar * PT_PER_CM, gb[x.jenis].rasio), [lx, ty] = vp.convertToViewportPoint(k.x, k.y + k.height);
    if (el) Object.assign(el.style, { left: lx + 'px', top: ty + 'px' });
  });
  kertas.addEventListener('pointerup', () => {
    if (!seret) return;
    const { x, pindah } = seret; seret = null;
    if (!pindah) {   // klik kotak = pilih; slider dan mode mengikuti kotak itu
      pilih = pilih === x ? null : x;
      if (pilih) { dlg.querySelector(`input[name="sg-mode"][value="${x.jenis}"]`).checked = true; aturSlider(x.jenis, x.lebar); }
    }
    gambarItem(); ringkas();
  });
  kertas.addEventListener('click', e => {
    if (e.target.closest('.sg-item') || !vp) return;
    const [cx, cy] = titik(e), jenis = mode();
    const x = { hal, jenis, cx, cy, lebar: lebarBaru[jenis] };
    xs.push(x); pilih = null; aturSlider(jenis, lebarBaru[jenis]);
    gambarItem(); ringkas();
  });
  q('simpan').onclick = async () => {
    if (!xs.length) return;
    const b = q('simpan'); b.disabled = true; b.dataset.sibuk = '1'; q('batal').disabled = true;
    try {
      pesan('Membubuhkan tanda tangan…');
      const L = await import(PDFLIB);
      const pdf = await L.PDFDocument.load(bytes, { ignoreEncryption: true });
      const benam = async s => /jpe?g/i.test(s.mime || '') ? pdf.embedJpg(dariB64(s.data)) : pdf.embedPng(dariB64(s.data));
      const img = { ttd: await benam(sp.ttd) };
      img.paraf = sp.paraf === sp.ttd ? img.ttd : await benam(sp.paraf);
      for (const x of xs) {
        const k = kotakGambar(x.cx, x.cy, x.lebar * PT_PER_CM, gb[x.jenis].rasio);
        pdf.getPage(x.hal - 1).drawImage(img[x.jenis], k);
      }
      if (olah) await olah(pdf, L);
      const keluar = await pdf.save();
      pesan('Menyimpan dokumen…');
      await simpan(keB64(keluar), hitungBubuhan(xs));
      tutup(true);
    } catch (e) {
      pesan(e.message, true);
      b.disabled = false; delete b.dataset.sibuk; q('batal').disabled = false;
    }
  };
  try { await tampil(); }
  catch (e) { pesan('Gagal menampilkan dokumen: ' + e.message, true); }
  return hasil;
}
