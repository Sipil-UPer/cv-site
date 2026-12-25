// Penyaring halaman daftar statis (dosen.html, publikasi.html, penelitian.html, pengabdian.html; pemilik 2026-12-25).
// Isinya sudah tercetak di HTML oleh halaman_publik.py halaman_daftar(); di sini baris hanya disembunyikan atau ditampilkan.

/** Baris lolos bila semua pilihan cocok. b: {cari, tahun, mutu, tingkat, dana}; f: {q, tahun, mutu, dana} ('' = semua). */
export const cocok = (b, f) => (!f.tahun || b.tahun === f.tahun) && (!f.dana || b.dana === f.dana)
  && (!f.mutu || (f.mutu === 'internasional' ? b.tingkat === 'internasional' : (b.mutu || '').startsWith(f.mutu)))
  && (!f.q || b.cari.includes(f.q));

export function pasangSaring(doc = document, query = location.search){
  const alat = [...doc.querySelectorAll('[data-saring]')], jml = doc.getElementById('jml'), kosong = doc.getElementById('kosong');
  const baris = [...doc.querySelectorAll('[data-baris]')].map(el => ({ el, ...el.dataset,
    cari: (el.dataset.cari || [...el.querySelectorAll('[data-s]')].map(x => x.textContent).join('\n')).toLowerCase() }));
  // Kelompok = judul tahun atau bidang (h2) beserta kotak barisnya.
  const kelompok = [...doc.querySelectorAll('h2.tahun')].map(h => ({ h, kotak: h.nextElementSibling, n: h.querySelector('span') }));
  const saring = () => {
    const f = Object.fromEntries(alat.map(a => [a.dataset.saring, a.value.trim()]));
    f.q = (f.q || '').toLowerCase();
    let n = 0;
    for (const b of baris) { const ya = cocok(b, f); b.el.hidden = !ya; n += ya; }
    for (const k of kelompok) {
      const m = k.kotak.querySelectorAll('[data-baris]:not([hidden])').length;
      k.h.hidden = k.kotak.hidden = !m;
      k.n.textContent = [m, k.n.dataset.satuan].filter(Boolean).join(' ');
    }
    jml.textContent = `${n} ${jml.dataset.satuan}`;
    kosong.hidden = n > 0;
  };
  alat.forEach(a => a.addEventListener(a.tagName === 'SELECT' ? 'change' : 'input', saring));
  // ?q= dari pencarian menyeluruh (cari.js).
  const q = new URLSearchParams(query).get('q'), kotak = alat.find(a => a.dataset.saring === 'q');
  if (q && kotak) kotak.value = q;
  if (alat.some(a => a.value)) saring();   // juga pilihan yang dipulihkan peramban saat tombol Kembali
}
