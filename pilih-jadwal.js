// Pemilih jam 24 jam dan tombol ruang (pemilik 2026-12-17: "waktunya dalam sistem 0-24 jam", "dengan click tidak perlu ketik",
// "ruangan sudah dipakai bisa dipilih"). <input type="time"> mengikuti bahasa peramban (AM/PM), jadi diganti dua pilihan (jam 00-23,
// menit per 5) di depan <input type="hidden"> ber-id sama yang nilainya tetap "HH:MM"; kode penyimpan tidak berubah.
import { bacaJam } from './jadwal-sidang.js?v=9df2969a';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dua = n => String(n).padStart(2, '0');
/** "9:05", "09.05", "09:05:00" -> "09:05"; selain itu ''. */
export function jamBaku(t){
  const m = String(t ?? '').trim().match(/^(\d{1,2})[:.](\d{2})/);
  return m && +m[1] < 24 && +m[2] < 60 ? `${dua(+m[1])}:${m[2]}` : '';
}
const opsiMenit = menit => {
  const xs = Array.from({ length: 12 }, (_, i) => dua(i * 5));
  if (menit && !xs.includes(menit)) { xs.push(menit); xs.sort(); }   // jam lama di luar kelipatan 5 tetap terbaca
  return xs.map(x => `<option${x === menit ? ' selected' : ''}>${x}</option>`).join('');
};

/** HTML pemilih jam. id = id isian tersembunyi; atribut = atribut tambahan isian itu (mis. 'data-sl="0"'). */
export function jam24({ id = '', nilai = '', label = 'Jam', mati = false, atribut = '' } = {}){
  const v = jamBaku(nilai), [j, m] = v ? v.split(':') : ['', ''], d = mati ? ' disabled' : '';
  return `<span class="jam24"><select data-jam24="j" aria-label="${esc(label)}: jam (00–23)"${d}><option value="">--</option>${
    Array.from({ length: 24 }, (_, i) => `<option${dua(i) === j ? ' selected' : ''}>${dua(i)}</option>`).join('')}</select><b>.</b><select data-jam24="m" aria-label="${
    esc(label)}: menit"${d}>${opsiMenit(m)}</select><input type="hidden"${id ? ` id="${esc(id)}"` : ''} value="${v}"${atribut ? ' ' + atribut : ''}${d}></span>`;
}
/** Isi pemilih dari kode (mis. tombol Pakai): el = isian tersembunyi. Tidak memicu change. */
export function aturJam(el, nilai){
  if (!el) return;
  const v = jamBaku(nilai), k = el.closest?.('.jam24');
  el.value = v;
  if (!k) return;
  const [j, m] = v ? v.split(':') : ['', '00'], sm = k.querySelector('[data-jam24="m"]');
  k.querySelector('[data-jam24="j"]').value = j;
  sm.innerHTML = opsiMenit(m); sm.value = m;
}

// ---------- Ruang ----------
const kunciRuang = r => String(r || '').trim().replace(/\s+/g, ' ').toLowerCase();
const aktif = x => !['batal', 'ditunda'].includes(x.status);
/** Ruang yang pernah dipakai, terbanyak dulu lalu terbaru. rows = [{ ruang, tanggal }] -> [nama] (ejaan terbaru). */
export function ruangPernah(rows = [], maks = 10){
  const m = new Map();
  for (const x of rows) {
    const k = kunciRuang(x.ruang), t = String(x.tanggal || '');
    if (!k) continue;
    const y = m.get(k) || { nama: '', n: 0, t: '' };
    y.n++;
    if (!y.nama || t >= y.t) { y.nama = String(x.ruang).trim().replace(/\s+/g, ' '); y.t = t; }
    m.set(k, y);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || b.t.localeCompare(a.t) || a.nama.localeCompare(b.nama)).slice(0, maks).map(x => x.nama);
}
/** Pemakaian ruang lain pada tanggal + jam itu. mulai/selesai menit. -> [{ jam, apa }] */
export function ruangBentrok({ rows = [], ruang, tanggal, mulai, selesai, kecuali = null }){
  const k = kunciRuang(ruang);
  if (!k || !tanggal || mulai == null || selesai == null) return [];
  return rows.filter(x => kunciRuang(x.ruang) === k && String(x.tanggal || '').slice(0, 10) === tanggal && aktif(x)
    && (kecuali == null || +x.pengajuan_id !== +kecuali)).map(x => ({ w: bacaJam(x.jam), x }))
    .filter(({ w }) => w && w.mulai < selesai && mulai < w.selesai).map(({ x }) => ({ jam: x.jam, apa: x.apa || 'seminar/sidang lain' }));
}
const APA = { seminar_proposal: 'seminar proposal', seminar_kemajuan: 'seminar kemajuan', sidang_akhir: 'sidang akhir' };
/** Gabungan jadwal_ta dan kp_seminar menjadi baris ruang yang sama bentuknya. */
export const barisRuang = (ta = [], kp = []) => [
  ...ta.map(j => ({ pengajuan_id: j.pengajuan_id, ruang: j.ruang, tanggal: j.tanggal, jam: j.jam, status: j.status, apa: (APA[j.tahap] || 'seminar/sidang') + ' TA' })),
  ...kp.filter(s => s.tanggal).map(s => ({ pengajuan_id: s.pengajuan_id, ruang: s.ruang, tanggal: s.tanggal,
    jam: `${String(s.jam_mulai || '').slice(0, 5)}-${String(s.jam_selesai || '').slice(0, 5)}`, status: 'terjadwal', apa: 'seminar KP' }))];

/** Wadah tombol ruang; isian ruang, tanggal, dan jam dikenali dari id-nya. Tombolnya digambar pasangRuang(). */
export const htmlRuang = ({ ruang, tanggal, mulai, selesai, kecuali }) => `<div class="pilih-ruang" data-ruang="${esc(ruang)}" data-tanggal="${esc(tanggal)}"
  data-mulai="${esc(mulai)}" data-selesai="${esc(selesai)}" data-kecuali="${esc(kecuali)}"></div>`;
const menit = t => { const v = jamBaku(t); return v ? +v.slice(0, 2) * 60 + +v.slice(3) : null; };
/** Gambar dan pasang tombol ruang di dalam root; rows() -> barisRuang terbaru. Tanda "dipakai" ikut tanggal dan jam yang dipilih. */
export function pasangRuang(root, rows){
  for (const w of root.querySelectorAll('.pilih-ruang')) {
    const $ = k => document.getElementById(w.dataset[k]);
    const gambar = () => {
      const xs = rows(), isi = $('ruang')?.value;
      w.innerHTML = ruangPernah(xs).map(r => {
        const b = ruangBentrok({ rows: xs, ruang: r, tanggal: $('tanggal')?.value, mulai: menit($('mulai')?.value), selesai: menit($('selesai')?.value), kecuali: w.dataset.kecuali });
        return `<button type="button" data-isi="${esc(r)}" aria-pressed="${kunciRuang(r) === kunciRuang(isi)}"${b.length
          ? ` class="dipakai" title="Dipakai ${esc(b.map(x => `${x.apa} ${x.jam}`).join('; '))}"` : ''}>${esc(r)}${b.length ? ` <small>dipakai ${esc(b[0].jam)}</small>` : ''}</button>`;
      }).join('');
      w.querySelectorAll('button').forEach(b => { b.onclick = () => { $('ruang').value = b.dataset.isi; gambar(); }; });
    };
    ['tanggal', 'mulai', 'selesai'].forEach(k => $(k)?.addEventListener('change', () => setTimeout(gambar)));   // sesudah jam selesai ikut terisi
    $('ruang')?.addEventListener('input', gambar);
    gambar();
  }
}

// Satu pendengar untuk seluruh halaman: pilihan -> isian tersembunyi, lalu change dikirim dari isian itu.
if (typeof document !== 'undefined') {
  document.addEventListener('change', e => {
    const s = e.target;
    if (!s.dataset?.jam24) return;
    const k = s.closest('.jam24'), j = k.querySelector('[data-jam24="j"]').value, m = k.querySelector('[data-jam24="m"]').value, el = k.querySelector('input');
    el.value = j ? `${j}:${m || '00'}` : '';
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const g = document.createElement('style');
  g.textContent = `.jam24{display:inline-flex;align-items:center;gap:2px;white-space:nowrap}
.jam24 select{width:auto!important;min-width:0;font:inherit;padding:4px 4px;font-variant-numeric:tabular-nums}
.pilih-ruang{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.pilih-ruang:empty{display:none}
.pilih-ruang button,.jam-cepat button{font:inherit;font-size:13px;padding:5px 10px;border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--ink);cursor:pointer}
.pilih-ruang button[aria-pressed="true"],.jam-cepat button[aria-pressed="true"]{background:var(--accent,#0B4A99);border-color:var(--accent,#0B4A99);color:#fff}
.pilih-ruang button.dipakai:not([aria-pressed="true"]){border-color:#C98A00;background:#FFF3D6;color:#6A4A00}
.jam-cepat{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px}`;
  document.head.append(g);
}
