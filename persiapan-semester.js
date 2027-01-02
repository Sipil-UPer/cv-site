// Persiapan semester (pemilik 2026-12-11: "fokus operasional dan kemudahan"): satu daftar periksa berurutan untuk admin dan
// Kaprodi sebelum semester dimulai. Hanya membaca tabel yang sudah ada (tanpa patch SQL); tiap langkah menautkan ke halamannya.
// Status: 'sudah' | 'sebagian' | 'belum' | null (data tidak terbaca: patch belum dijalankan atau langkah sebelumnya belum ada).

/** Semester berjalan dan berikutnya (WIB). ts = tahun akhir tahun akademik (perwalian, 186). */
export function pilihanSemester(kini = new Date()){
  const d = new Date(+kini + 7 * 3600e3), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
  const buat = (ta, sm) => ({ ta, sm, ts: Number(ta.slice(5)), kunci: `${ta}|${sm}`, label: `${sm} ${ta}` });
  const sekarang = m >= 9 ? buat(`${y}/${y + 1}`, 'Ganjil') : m <= 2 ? buat(`${y - 1}/${y}`, 'Ganjil') : buat(`${y - 1}/${y}`, 'Genap');
  const berikut = sekarang.sm === 'Ganjil' ? buat(sekarang.ta, 'Genap')
    : buat(`${Number(sekarang.ta.slice(5))}/${Number(sekarang.ta.slice(5)) + 1}`, 'Ganjil');
  // Desember-Februari menyiapkan Genap; Juli-Agustus menyiapkan Ganjil: bawaan = semester berikutnya.
  const bawaan = [12, 1, 2, 7, 8].includes(m) ? 1 : 0;
  return { daftar: [sekarang, berikut], bawaan };
}

const kunciMk = x => `${x.kurikulum}|${String(x.kode_mk ?? x.kode ?? '').trim().toUpperCase()}`;
const status = (n, total) => (total == null || n == null ? null : n >= total ? 'sudah' : n > 0 ? 'sebagian' : 'belum');

/**
 * d: { mhs: {jumlah, tanpa_wali} | undefined | null, kelas: [{id, kurikulum, kode_mk, kelas_dosen:[{dosen_id}]}] | null,
 *      konfirmasi: [dosen_id] | null, jadwal: [kelas_id] | null, sah: boolean | null, sk: [{status}] | null, rps: [{kurikulum, kode_mk, status}] | null }
 * null = tidak terbaca; [] / undefined = terbaca tetapi kosong.
 */
export function langkahSemester(d = {}){
  const L = [];
  const tambah = (kunci, judul, href, st, rinci) => L.push({ kunci, judul, href, status: st, rinci });
  const kelas = d.kelas, adaKelas = Array.isArray(kelas) && kelas.length > 0;

  if (d.mhs === null) tambah('mhs', 'Daftar mahasiswa aktif dari SIAKAD diunggah', 'perwalian.html', null, 'Tidak terbaca (patch 186).');
  else tambah('mhs', 'Daftar mahasiswa aktif dari SIAKAD diunggah', 'perwalian.html', d.mhs?.jumlah > 0 ? 'sudah' : 'belum',
    d.mhs?.jumlah > 0 ? `${d.mhs.jumlah} mahasiswa` : 'Belum ada untuk semester ini.');
  if (d.mhs?.jumlah > 0) tambah('wali', 'Dosen wali ditetapkan', 'perwalian.html', status(d.mhs.jumlah - d.mhs.tanpa_wali, d.mhs.jumlah),
    d.mhs.tanpa_wali ? `${d.mhs.tanpa_wali} mahasiswa belum punya wali` : 'Semua mahasiswa punya wali');

  // Peminatan mengajar (308): hanya bila pernah diumumkan untuk semester ini.
  if (d.minat) tambah('minat', 'Minat mengajar dosen terkumpul', 'peminatan-mengajar.html', status(d.minat.isi, d.minat.dosen), `${d.minat.isi} dari ${d.minat.dosen} dosen sudah mengisi`);

  tambah('kelas', 'Kelas disusun', 'kelas.html', kelas == null ? null : adaKelas ? 'sudah' : 'belum',
    kelas == null ? 'Tidak terbaca.' : adaKelas ? `${kelas.length} kelas` : 'Belum ada kelas untuk semester ini.');
  if (adaKelas) {
    const tanpa = kelas.filter(k => !(k.kelas_dosen || []).length).length;
    tambah('pengampu', 'Dosen pengampu tiap kelas', 'kelas.html', status(kelas.length - tanpa, kelas.length),
      tanpa ? `${tanpa} kelas belum ada dosennya` : 'Semua kelas ada dosennya');
    // Penugasan (308): selesai bila semua dikirim dan tidak ada yang menunggu atau menolak; tidak menjawab sampai batas = menerima.
    if (d.penugasan?.total) tambah('penugasan', 'Penugasan mengajar dikirim dan dijawab', 'peminatan-mengajar.html', status(d.penugasan.beres, d.penugasan.total),
      `${d.penugasan.beres} dari ${d.penugasan.total} penugasan beres${d.penugasan.tolak ? `; ${d.penugasan.tolak} ditolak` : ''}`);
    const dosen = [...new Set(kelas.flatMap(k => (k.kelas_dosen || []).map(x => x.dosen_id)).filter(Boolean))];
    if (d.konfirmasi != null && dosen.length) {
      const ok = new Set(d.konfirmasi), n = dosen.filter(x => ok.has(x)).length;
      tambah('berhalangan', 'Dosen pengampu mengonfirmasi jadwal berhalangan', 'jadwal-berhalangan.html', status(n, dosen.length),
        `${n} dari ${dosen.length} dosen pengampu`);
    }
    if (d.jadwal != null) {
      const ada = new Set(d.jadwal), n = kelas.filter(k => ada.has(k.id)).length;
      tambah('jadwal', 'Jadwal kuliah disusun', 'jadwal-kuliah.html', status(n, kelas.length), `${n} dari ${kelas.length} kelas berjadwal`);
    }
    if (d.sah != null) tambah('sah', 'Jadwal kuliah disahkan Kaprodi', 'jadwal-kuliah.html', d.sah ? 'sudah' : 'belum',
      d.sah ? 'Sudah disahkan; tampil untuk semua dosen.' : 'Belum disahkan.');
  }

  if (d.sk != null) {
    const sah = d.sk.filter(s => ['disahkan', 'arsip'].includes(s.status)).length, lain = d.sk.filter(s => ['draf', 'diajukan', 'dikembalikan'].includes(s.status)).length;
    tambah('sk', 'SK pengajaran tercatat (lampiran memo ke fakultas)', 'surat.html', sah ? 'sudah' : lain ? 'sebagian' : 'belum',
      sah ? `${sah} SK tercatat` : lain ? `${lain} masih draf; unggah SK bertanda tangan bila sudah terbit` : 'Belum ada SK pengajaran semester ini.');
  }

  if (adaKelas && d.rps != null) {
    const mk = [...new Set(kelas.map(kunciMk))], sah = new Set(d.rps.filter(r => r.status === 'disahkan').map(kunciMk));
    const n = mk.filter(k => sah.has(k)).length;
    tambah('rps', 'RPS mata kuliah yang dibuka sudah disahkan', 'rps-kurikulum.html', status(n, mk.length), `${n} dari ${mk.length} mata kuliah`);
  }
  return L;
}

export function ringkasLangkah(L = []){
  const dikenal = L.filter(x => x.status);
  return { sudah: dikenal.filter(x => x.status === 'sudah').length, total: dikenal.length,
    berikut: L.find(x => x.status && x.status !== 'sudah') || null };
}
