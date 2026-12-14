// Grafik laporan kinerja tahunan (pemilik 2026-12-15: "laporannya dibuat menarik dengan gambar"). Fungsi murni: data -> SVG
// (string). Dipakai halaman laporan (SVG sebaris) dan Word (SVG -> PNG lewat kanvas di peramban, laporan-tahunan.js).
// Warna: palet kategori tervalidasi (skill dataviz, slot 1-3, cek CVD lulus; jingga dan toska < 3:1 terhadap putih, jadi
// setiap batang diberi label angka dan setiap grafik didampingi tabel datanya di laporan). Tanpa DOM; diuji di Node.

export const WARNA = ['#257de0', '#f47230', '#00b894'];
const TINTA = '#191919', TINTA2 = '#666666', GARIS = '#e3e3e3';
const HURUF = "font-family='Segoe UI, Arial, Helvetica, sans-serif'";
const xe = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = v => (Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toString().replace('.', ','));

/** Langkah sumbu yang rapi (1, 2, 5 × 10^n) dan batas atas. */
export function skalaAtas(maks, garis = 4){
  if (!(maks > 0)) return { atas: 1, langkah: 1 };
  const kasar = maks / garis, p = 10 ** Math.floor(Math.log10(kasar));
  const langkah = [1, 2, 5, 10].map(k => k * p).find(k => k >= kasar);
  return { atas: Math.ceil(maks / langkah) * langkah, langkah };
}

/** Batang dengan ujung data membulat 4 px dan pangkal rata di garis dasar. */
function batang(x, y, w, h, warna, arah = 'atas'){
  if (h <= 0 || w <= 0) return '';
  const r = Math.min(4, arah === 'atas' ? w / 2 : h / 2, arah === 'atas' ? h : w);
  const d = arah === 'atas'
    ? `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
    : `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
  return `<path d="${d}" fill="${warna}"/>`;
}

function legenda(seri, x, y){
  let cx = x;
  return seri.map((s, i) => { const t = `<rect x="${cx}" y="${y - 9}" width="11" height="11" rx="2" fill="${WARNA[i]}"/>` +
    `<text x="${cx + 16}" y="${y}" font-size="12" fill="${TINTA}" ${HURUF}>${xe(s.nama)}</text>`; cx += 26 + s.nama.length * 6.6; return t; }).join('');
}

/**
 * g = { judul, jenis: 'kolom' | 'batang', kategori: [label], seri: [{ nama, nilai: [angka] }] (maks. 3), satuan? }.
 * Hasil: { svg, lebar, tinggi } atau null bila tidak ada angka > 0.
 */
export function svgGrafik(g, lebar = 640){
  const seri = (g.seri || []).slice(0, 3), kat = g.kategori || [];
  const maks = Math.max(0, ...seri.flatMap(s => s.nilai.map(v => +v || 0)));
  if (!kat.length || !(maks > 0)) return null;
  const { atas, langkah } = skalaAtas(maks);
  const judulTinggi = 30, legTinggi = seri.length > 1 ? 22 : 0, o = [];
  o.push(`<text x="0" y="18" font-size="15" font-weight="600" fill="${TINTA}" ${HURUF}>${xe(g.judul)}</text>`);
  if (legTinggi) o.push(legenda(seri, 0, judulTinggi + 14));
  let tinggi;
  if (g.jenis === 'batang') {
    // Batang mendatar: label kategori di kiri, angka di ujung batang.
    const kiri = Math.min(260, 16 + Math.max(...kat.map(k => String(k).length)) * 6.6), kanan = 44;
    const baris = 22 * seri.length + 10, y0 = judulTinggi + legTinggi + 8;
    tinggi = y0 + kat.length * baris + 8;
    const lebarPlot = lebar - kiri - kanan, sx = v => (v / atas) * lebarPlot;
    kat.forEach((k, i) => {
      const yb = y0 + i * baris;
      o.push(`<text x="${kiri - 8}" y="${yb + baris / 2 + 4}" text-anchor="end" font-size="12" fill="${TINTA}" ${HURUF}>${xe(k)}</text>`);
      seri.forEach((s, j) => { const v = +s.nilai[i] || 0, y = yb + 5 + j * 22, w = sx(v);
        o.push(batang(kiri, y, w, 18, WARNA[j], 'kanan'));
        o.push(`<text x="${kiri + w + 5}" y="${y + 13}" font-size="12" fill="${TINTA}" ${HURUF}>${fmt(v)}</text>`); });
    });
    o.push(`<line x1="${kiri}" y1="${y0}" x2="${kiri}" y2="${tinggi - 8}" stroke="${TINTA2}" stroke-width="1"/>`);
  } else {
    // Kolom berkelompok: kategori (mis. tahun) di sumbu datar, garis bantu tipis, angka di atas kolom.
    const kiri = 40, bawah = 30, y0 = judulTinggi + legTinggi + 14;
    tinggi = y0 + 200 + bawah;
    const tPlot = 200, sy = v => (v / atas) * tPlot, dasar = y0 + tPlot;
    for (let v = 0; v <= atas; v += langkah) {
      const y = dasar - sy(v);
      o.push(`<line x1="${kiri}" y1="${y}" x2="${lebar}" y2="${y}" stroke="${v ? GARIS : TINTA2}" stroke-width="1"/>`);
      o.push(`<text x="${kiri - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="${TINTA2}" ${HURUF}>${fmt(v)}</text>`);
    }
    const lk = (lebar - kiri) / kat.length, celah = 2, wk = Math.min(46, (lk * 0.7 - celah * (seri.length - 1)) / seri.length);
    kat.forEach((k, i) => {
      const x0 = kiri + i * lk + (lk - (wk * seri.length + celah * (seri.length - 1))) / 2;
      seri.forEach((s, j) => { const v = +s.nilai[i] || 0, h = sy(v), x = x0 + j * (wk + celah);
        o.push(batang(x, dasar - h, wk, h, WARNA[j]));
        if (v) o.push(`<text x="${x + wk / 2}" y="${dasar - h - 5}" text-anchor="middle" font-size="11" fill="${TINTA}" ${HURUF}>${fmt(v)}</text>`); });
      o.push(`<text x="${kiri + i * lk + lk / 2}" y="${dasar + 18}" text-anchor="middle" font-size="12" fill="${TINTA}" ${HURUF}>${xe(k)}</text>`);
    });
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lebar}" height="${tinggi}" viewBox="0 0 ${lebar} ${tinggi}" role="img" ` +
    `aria-label="${xe(g.judul)}"><rect width="100%" height="100%" fill="#ffffff"/>${o.join('')}</svg>`;
  return { svg, lebar, tinggi };
}
