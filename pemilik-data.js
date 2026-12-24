// SETELAN: siapa yang memegang data tiap tabel LKPS, untuk ringkasan LKPS di Kelengkapan LED (pemilik 2026-12-24).
// Semua 'prodi' (keputusan pemilik 2026-12-24): sistem universitas belum tersambung;
// data yang belum terisi diminta prodi lewat memo ke fakultas maupun universitas. Satu-satunya daftar. Nilai yang sah:
//   'prodi'        prodi yang mengumpulkan dan mengisi
//   'universitas'  datanya diminta ke universitas (biro, direktorat, UPPS)
//   null           belum ditetapkan (tampil "belum ditetapkan")
export const PEMILIK_DATA = {
  lkps_prodi_upps: 'prodi',            // Prodi di UPPS
  lkps_vmts: 'prodi',                  // VMTS
  lkps_kerjasama: 'prodi',             // Kerja sama
  lkps_penggunaan_dana: 'prodi',       // Penggunaan dana
  ref_mata_kuliah: 'prodi',            // Mata kuliah
  ref_tema_peta_jalan: 'prodi',        // Tema peta jalan
  lkps_peta_jalan: 'prodi',            // Dokumen peta jalan
  lkps_tendik: 'prodi',                // Tenaga kependidikan
  lkps_bkd: 'prodi',                   // Beban kerja dosen
  lkps_prasarana: 'prodi',             // Prasarana dan alat
  lkps_dokumen_k3l: 'prodi',           // Dokumen K3L
  lkps_fasilitas_k3l: 'prodi',         // Fasilitas K3L
  lkps_mahasiswa_ta: 'prodi',          // Mahasiswa per TS
  lkps_prestasi_mahasiswa: 'prodi',    // Prestasi mahasiswa
  lkps_kohort_lulusan: 'prodi',        // Kohort lulusan
  lkps_publikasi_mahasiswa: 'prodi',   // Publikasi mahasiswa
  lkps_luaran_mahasiswa: 'prodi',      // Luaran mahasiswa
  lkps_tracer_lulusan: 'prodi',        // Tracer study
  lkps_kepuasan_pengguna: 'prodi',     // Kepuasan pengguna
  lkps_spmi_ppepp: 'prodi',            // SPMI (PPEPP)
  lkps_target_kinerja: 'prodi',        // Target IKU/IKT
  // Hanya instrumen LAMDEPILAR:
  lkps_keuangan: 'prodi',              // Keuangan A.5
  lkps_bimbingan_utama: 'prodi',       // Pembimbing utama TA
  lkps_sarana_standar: 'prodi',        // Sarana menurut standar
  lkps_mahasiswa_angkatan: 'prodi',    // Mahasiswa per angkatan
};
