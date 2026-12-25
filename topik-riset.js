// Topik riset dosen (301-patch-topik-riset.sql, pemilik 2026-12-25). Dipakai profil.html (dosen menulis, sukarela) dan
// verifikasi.html (admin menyetujui). Yang disetujui terbit sebagai topik-<slug>.html (topik_riset.py). RLS tetap penjaga.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// [kunci, label, maksimum karakter, wajib saat dikirim, petunjuk]; batas dan wajib sama dengan patch 301.
export const ISIAN_TOPIK = [
  ['judul', 'Judul topik', 150, true, 'Contoh: Banjir dan peringatan dini banjir di Jabodetabek'],
  ['deskripsi', 'Satu kalimat penjelasan', 200, true, 'Tampil di bawah judul dan di hasil mesin pencari.'],
  ['dipelajari', 'Apa yang dipelajari', 5000, true, 'Masalah yang diteliti, dengan bahasa yang dipahami pembaca umum. Baris kosong memisahkan paragraf.'],
  ['cara', 'Cara penelitian', 5000, true, 'Data, metode, dan lokasi yang dipakai.'],
  ['temuan', 'Temuan', 5000, false, 'Hasil yang sudah terbit, dengan menyebut publikasinya. Boleh dikosongkan bila belum ada.'],
  ['keterbatasan', 'Keterbatasan', 5000, false, 'Yang belum terjawab. Boleh dikosongkan.'],
];
export const DAFTAR_TOPIK = [['karya', 'Publikasi, penelitian, dan pengabdian terkait'], ['dosen', 'Dosen lain yang terlibat'],
  ['bidang', 'Bidang keahlian'], ['laboratorium', 'Laboratorium'], ['kabar', 'Kegiatan prodi terkait']];
export const STATUS_TOPIK = { draf: 'Draf', diajukan: 'Menunggu persetujuan admin', dikembalikan: 'Dikembalikan admin', disahkan: 'Terbit' };

/** Label isian wajib yang masih kosong. */
export const kurangTopik = d => ISIAN_TOPIK.filter(([k, , , wajib]) => wajib && !String(d?.[k] ?? '').trim()).map(x => x[1]);
/** Status satu baris untuk dosen; menyebut bila versi lama masih tampil. */
export const ketStatus = r => (STATUS_TOPIK[r.status] || r.status) + (r.sah && r.status !== 'disahkan' ? ' · versi yang disetujui sebelumnya masih tampil' : '');
/** Isian yang berbeda antara versi tampil (sah) dan yang diajukan: [[label, lama, baru]]. nama(kunci, id) -> teks. */
export function bedaTopik(lama, baru, nama = (k, id) => id){
  const teks = (d, k) => (Array.isArray(d?.[k]) ? d[k].map(x => nama(k, x)).sort().join('; ') : String(d?.[k] ?? ''));
  return [...ISIAN_TOPIK, ...DAFTAR_TOPIK].map(([k, l]) => [l, teks(lama, k), teks(baru, k)]).filter(([, a, b]) => a !== b);
}

/** Pilihan tautan: {kunci: [[id, label]]}. Daftar yang gagal dibaca menjadi kosong. */
async function muatPilihan(sb, dosenId){
  const isi = q => Promise.resolve(q).then(r => r.data || [], () => []);
  const [karya, dosen, lab, kabar, situs] = await Promise.all([
    isi(dosenId ? sb.from('karya').select('id,judul,tahun,kategori,status,karya_penulis!inner(dosen_id)').eq('status', 'terverifikasi')
      .eq('karya_penulis.dosen_id', dosenId).order('tahun', { ascending: false }).limit(500) : sb.from('karya').select('id,judul,tahun,kategori').limit(3000)),
    isi(sb.from('dosen').select('id,nama,dtps').eq('aktif', true).order('nama')),
    isi(sb.from('laboratorium').select('id,nama').order('nama')),
    isi(sb.from('kabar_kegiatan').select('id,judul,tanggal').eq('status', 'terbit').order('tanggal', { ascending: false })),
    fetch('data.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : {})).catch(() => ({}))]);
  return { karya: karya.filter(x => ['publikasi', 'penelitian', 'pkm'].includes(x.kategori)).map(x => [String(x.id), `${x.judul} (${x.tahun || '-'})`]),
    dosen: dosen.filter(x => x.dtps && x.id !== dosenId).map(x => [String(x.id), x.nama]),
    bidang: (situs.situs?.kelompok_keahlian || []).filter(x => x.kode && x.nama).map(x => [String(x.kode), x.nama]),
    laboratorium: lab.map(x => [String(x.id), x.nama]), kabar: kabar.map(x => [String(x.id), `${x.judul} (${String(x.tanggal).slice(0, 10)})`]) };
}

const formulir = (r, P) => {
  const d = r?.data || {};
  return `<div class="grid">${ISIAN_TOPIK.map(([k, l, maks, wajib, ket]) => `<div class="fld penuh"><label for="tr_${k}">${l}${wajib ? ' <span class="wj">*</span>' : ''}</label>
      ${k === 'judul' || k === 'deskripsi' ? `<input id="tr_${k}" maxlength="${maks}" value="${esc(d[k])}">`
        : `<textarea id="tr_${k}" rows="6" maxlength="${maks}">${esc(d[k])}</textarea>`}<small>${ket}</small></div>`).join('')}
    ${DAFTAR_TOPIK.map(([k, l]) => { const dipilih = new Set(d[k] || []);
      // Pilihan tersimpan yang tidak ada lagi di daftar tetap tampil, supaya tidak hilang diam-diam saat disimpan.
      const xs = [...P[k], ...[...dipilih].filter(id => !P[k].some(x => x[0] === id)).map(id => [id, `Pilihan lama (${id})`])];
      return xs.length ? `<div class="fld penuh"><label>${l}</label><details class="pilih-bidang"${dipilih.size ? ' open' : ''}><summary>${dipilih.size
        ? `${dipilih.size} dipilih` : 'Pilih'} dari ${xs.length}</summary>${xs.map(([id, n]) => `<label class="pilih-topik"><input type="checkbox" data-tr="${k}"
        value="${esc(id)}"${dipilih.has(id) ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('')}</details></div>` : ''; }).join('')}</div>
    <p class="ket" style="margin-top:12px">Jangan mencantumkan nama mahasiswa. Nama Anda tampil sebagai penulis halaman.</p>
    <div class="aksi"><button class="btn ghost" type="button" data-ta="simpan">Simpan draf</button>
      <button class="btn" type="button" data-ta="kirim">Simpan dan kirim ke admin</button>
      <button class="btn ghost" type="button" data-ta="tutup">Tutup</button><span class="msg" id="tr_msg"></span></div>`;
};

/** Bagian "Topik riset saya" di profil.html. Tanpa patch 301 kotak tetap kosong. */
export async function pasangTopikSaya(box, { sb, saya }){
  let BARIS = [], P = null, buka = null;   // buka: null | 'baru' | id
  const pesan = (jenis, t) => { const m = box.querySelector('#tr_msg') || box.querySelector('#tr_umum'); if (m) { m.className = 'msg ' + jenis; m.textContent = t; } };
  const gambar = () => {
    const r = BARIS.find(x => x.id === buka);
    box.innerHTML = `<div class="b"><h2>Topik riset saya</h2>
      <p class="ket">Sukarela. Tulisan singkat tentang topik penelitian Anda, tampil sebagai halaman tersendiri di situs publik setelah disetujui
        admin prodi. Boleh disimpan sebagai draf dan dilanjutkan kapan saja.</p>
      ${BARIS.map(x => `<div style="border-top:1px solid var(--line-soft);padding:10px 0"><b>${esc(x.data.judul)}</b>
        <div class="ket" style="margin:2px 0 0">${esc(ketStatus(x))}${x.sah && x.slug ? ` · <a href="topik-${esc(x.slug)}.html">Lihat halaman</a>` : ''}</div>
        ${x.status === 'dikembalikan' && x.catatan ? `<div class="info tolak" style="margin-top:6px"><b>Catatan admin:</b> ${esc(x.catatan)}</div>` : ''}
        ${buka === null ? `<div class="aksi" style="margin-top:8px">${x.status === 'diajukan' ? `<button class="btn ghost" type="button" data-ta="tarik" data-id="${x.id}">Tarik kembali</button>`
          : `<button class="btn ghost" type="button" data-ta="ubah" data-id="${x.id}">Ubah</button>`}
          ${x.sah ? `<button class="btn ghost" type="button" data-ta="turunkan" data-id="${x.id}">Turunkan dari situs</button>`
            : x.status !== 'diajukan' ? `<button class="btn ghost" type="button" data-ta="hapus" data-id="${x.id}">Hapus</button>` : ''}</div>` : ''}</div>`).join('')}
      ${buka === null ? `<div class="aksi"><button class="btn" type="button" data-ta="baru">Tulis topik baru</button><span class="msg" id="tr_umum"></span></div>`
        : `<div style="border-top:1px solid var(--line);padding-top:14px;margin-top:6px">${formulir(r, P)}</div>`}</div>`;
  };
  const muat = async () => {
    const { data, error } = await sb.from('topik_riset').select('id,slug,data,status,catatan,sah,diperbarui').eq('dosen_id', saya.id).order('id');
    if (error) return false;
    BARIS = data || []; return true;
  };
  const baca = () => ({ ...Object.fromEntries(ISIAN_TOPIK.map(([k]) => [k, box.querySelector('#tr_' + k).value])),
    ...Object.fromEntries(DAFTAR_TOPIK.map(([k]) => [k, [...box.querySelectorAll(`[data-tr="${k}"]:checked`)].map(c => c.value)])) });
  const rpc = async (nama, a) => { const { data, error } = await sb.rpc(nama, a); if (error) throw new Error(error.message); return data; };
  if (!await muat()) { box.innerHTML = ''; return; }
  gambar();
  box.onclick = async ev => {
    const b = ev.target.closest('[data-ta]'); if (!b || b.disabled) return;
    const aksi = b.dataset.ta, id = +b.dataset.id;
    b.disabled = true;
    try{
      if (aksi === 'baru' || aksi === 'ubah') { P ||= await muatPilihan(sb, saya.id); buka = aksi === 'baru' ? 'baru' : id; gambar(); box.querySelector('#tr_judul').focus(); return; }
      if (aksi === 'tutup') { if (!confirm('Tutup formulir? Perubahan yang belum disimpan hilang.')) return; buka = null; gambar(); return; }
      let kabar = '';
      if (aksi === 'simpan' || aksi === 'kirim') {
        const d = baca(), kurang = aksi === 'kirim' ? kurangTopik(d) : [];
        if (kurang.length) return pesan('buruk', `Lengkapi dulu: ${kurang.join(', ')}.`);
        const idBaru = await rpc('topik_riset_simpan', { p_id: buka === 'baru' ? null : buka, p: d });
        buka = idBaru;   // bila pengiriman gagal, simpan berikutnya memperbarui topik yang sama
        if (aksi === 'kirim') await rpc('topik_riset_kirim', { p_id: idBaru, p_kirim: true });
        kabar = aksi === 'kirim' ? 'Terkirim. Admin prodi akan memeriksanya.' : 'Draf tersimpan.';
      } else if (aksi === 'tarik') { await rpc('topik_riset_kirim', { p_id: id, p_kirim: false }); kabar = 'Ditarik kembali menjadi draf.'; }
      else if (aksi === 'turunkan') {
        if (!confirm('Turunkan halaman ini dari situs publik? Tulisannya tetap tersimpan sebagai draf.')) return;
        await rpc('topik_riset_turunkan', { p_id: id }); kabar = 'Diturunkan. Halaman hilang pada pembangunan situs berikutnya.';
      } else if (aksi === 'hapus') {
        if (!confirm('Hapus topik ini? Tulisannya tidak bisa dikembalikan.')) return;
        await rpc('topik_riset_hapus', { p_id: id }); kabar = 'Topik dihapus.';
      }
      buka = null; await muat(); gambar(); pesan('ok', kabar);
    }catch(e){ pesan('buruk', e.message); }
    finally{ b.disabled = false; }
  };
}

/** Tab Topik riset di verifikasi.html (admin). */
export async function pasangVerifikasiTopik(box, { sb }){
  const { data, error } = await sb.from('topik_riset').select('id,dosen_id,data,sah,diajukan').eq('status', 'diajukan').order('diajukan');
  if (error) { box.innerHTML = `<p class="kosong">Tabel topik_riset belum bisa dibaca (${esc(error.message)}). Jalankan supabase/301-patch-topik-riset.sql.</p>`; return; }
  if (!data?.length) { box.innerHTML = '<p class="kosong">Tidak ada topik riset yang menunggu.</p>'; return; }
  const P = await muatPilihan(sb, null), { data: ds } = await sb.from('dosen').select('id,nama').in('id', [...new Set(data.map(x => x.dosen_id))]);
  const nama = (k, id) => (P[k] || []).find(x => x[0] === String(id))?.[1] || id, penulis = new Map((ds || []).map(x => [x.id, x.nama]));
  box.innerHTML = data.map(r => `<div class="ajuan-ubah"><div><b>${esc(r.data.judul)}</b></div>
    <div class="hint" style="margin:4px 0 0">${esc(penulis.get(r.dosen_id) || 'dosen')} · dikirim ${esc(String(r.diajukan).slice(0, 10))} · ${r.sah ? 'perubahan halaman yang sudah terbit' : 'topik baru'}</div>
    <table class="beda"><thead><tr><th>Isian</th>${r.sah ? '<th>Sekarang tampil</th>' : ''}<th>Diajukan</th></tr></thead><tbody>${bedaTopik(r.sah, r.data, nama).map(([l, a, b]) =>
      `<tr><td>${esc(l)}</td>${r.sah ? `<td style="white-space:pre-line">${esc(a || '-')}</td>` : ''}<td style="white-space:pre-line">${esc(b || '-')}</td></tr>`).join('')}</tbody></table>
    <div class="aksi" style="margin:10px 0 0"><button class="btn sm" data-pt="setujui" data-id="${r.id}">Setujui dan terbitkan</button>
      <button class="btn danger sm" data-pt="kembalikan" data-id="${r.id}">Kembalikan</button></div></div>`).join('');
  box.onclick = async ev => {
    const b = ev.target.closest('[data-pt]'); if (!b || b.disabled) return;
    const c = b.dataset.pt === 'kembalikan' ? prompt('Catatan untuk dosen (wajib):') : null;
    if (b.dataset.pt === 'kembalikan' ? !c?.trim() : !confirm('Terbitkan topik ini di situs publik?')) return;
    b.disabled = true;
    const { error: e } = await sb.rpc('topik_riset_putuskan', { p_id: +b.dataset.id, p_aksi: b.dataset.pt, p_catatan: c });
    if (e) { alert('Gagal: ' + e.message); b.disabled = false; return; }
    await pasangVerifikasiTopik(box, { sb });
  };
}
