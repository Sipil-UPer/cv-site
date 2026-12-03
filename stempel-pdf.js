// Membubuhkan QR pada PDF pindaian (253, pemilik 2026-12-03): "fitur menampilkan file tersebut lalu dosen mengklik lokasi
// yang menjadi bagian tanda tangannya". PDF ditampilkan dengan pdf.js; klik = pusat kotak QR (ukuran bisa diubah, klik lagi
// untuk memindahkan); QR digambar sebagai kotak-kotak vektor dengan pdf-lib di peramban, lalu PDF hasilnya diserahkan ke
// pemanggil (diunggah lewat Apps Script). Tidak ada berkas yang dikirim ke layanan lain.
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
