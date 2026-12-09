/**
 * Info dan sejarah gedung kampus ITB Ganesha, dikumpulkan dari sumber terbuka (terutama itb.ac.id).
 * Hanya yang ada sumbernya yang ditulis; tahun yang berbeda antarsumber disebut begitu. Gedung tanpa entri
 * di sini mendapat keterangan umum dari nama dan jenisnya (lihat `describe` di bawah).
 */
import type { Building } from "../campus.ts"

export interface Source {
  readonly title: string
  readonly url: string
}
export interface BuildingInfo {
  /** Nama resmi atau nama lain gedung. */
  readonly official?: string
  /** Ringkas: kapan dibangun/diresmikan. */
  readonly built?: string
  readonly architect?: string
  /** Fungsi sekarang. */
  readonly use: string
  /** Sejarah, satu paragraf tiap butir. */
  readonly history: ReadonlyArray<string>
  /** Fakta menarik dan cerita kampus. */
  readonly facts?: ReadonlyArray<string>
  readonly sources: ReadonlyArray<Source>
}

const S = {
  aulaHeritage: { title: "ITB: Aula Barat dan Aula Timur diusulkan jadi Cagar Budaya Nasional", url: "https://itb.ac.id/news/itbs-west-hall-and-east-hall-proposed-as-national-cultural-heritage-sites/62869" },
  aulaTwin: { title: "ITB: West Hall and East Hall, the Timeless Twin Building", url: "https://itb.ac.id/news/west-hall-and-east-hall-of-itb-the-timeless-twin-building/4049" },
  aulaAward: { title: "ITB: Bandung Cultural Heritage Award 2024 untuk Aula Barat dan Timur", url: "https://itb.ac.id/news/preserving-aula-barat-and-aula-timur-itb-receives-bandung-cultural-heritage-award-2024/61802" },
  gnfi: { title: "GNFI: ITB adalah Sejarah, Aula Barat dan Timur Diusulkan Jadi Cagar Budaya", url: "https://www.goodnewsfromindonesia.id/2025/09/28/itb-adalah-sejarah-aula-barat-dan-timur-diusulkan-jadi-cagar-budaya" },
  campus: { title: "ITB: Ganesha Campus", url: "https://itb.ac.id/about/campus" },
  development: { title: "ITB: Development of the Ganesha Campus", url: "https://itb.ac.id/about/campus/development" },
  past: { title: "ITB: ITB Development, Past, Now, and Later", url: "https://itb.ac.id/news/itb-development-past-now-and-later/4135" },
  heart: { title: "ITB: Dynamics at the Heart of ITB Campus", url: "https://itb.ac.id/news/dynamics-at-the-heart-of-itb-campus/3039" },
  labtekKembar: { title: "kumparan: Cerita Labtek Kembar, Bangunan Ikonik di ITB", url: "https://kumparan.com/laurenbae543/cerita-labtek-kembar-bangunan-ikonik-di-itb-1zgcIs5By4w" },
  noeman: { title: "ITB: Obituary Prof. Ahmad Noe'man", url: "https://itb.ac.id/news/obituary-prof-ahmad-noeman/5116" },
  salmanHistory: { title: "Pojoksatu: Masjid Salman ITB, jejak sejarah dakwah kampus hingga restu Presiden Soekarno", url: "https://pojoksatu.id/edugov/masjid-salman-itb-jejak-sejarah-perjuangan-dakwah-kampus-hingga-restu-presiden-soekarno" },
  salmanJournal: { title: "JVAD ITB: Pengaruh Modernisme terhadap Ragam Hias Masjid Salman-ITB", url: "https://journals.itb.ac.id/index.php/jvad/article/view/706" },
  museum: { title: "ITB: Menteri Kebudayaan meresmikan Museum ITB", url: "https://itb.ac.id/news/minister-of-culture-fadli-zon-inaugurates-itb-museum-a-new-learning-space-for-history-science-technology-and-innovation/63588" },
  sabugaScience: { title: "ITB: Sabuga Science Center", url: "https://itb.ac.id/sabuga-science-center" },
  names2019: { title: "ITB: Peresmian nama baru 5 gedung di Kampus Ganesa (2019)", url: "https://itb.ac.id/news/read/57266/home/campus-life" },
  ccDecree: { title: "SK Rektor ITB No. 077/SK/K01/KP/2004: Tim Koordinasi Campus Center", url: "https://itb.ac.id/files/focus_file/SK%20Tim%20Koordinasi%20campus%20center.pdf" },
  ccPaper: { title: "Arteks: The contextual form of the campus center design in ITB", url: "https://journal.unwira.ac.id/index.php/ARTEKS/article/view/611" },
  library: { title: "ITB: Central Library", url: "https://itb.ac.id/library" },
  newBuildings: { title: "The Jakarta Post: ITB launches new buildings to boost research, innovation (2016)", url: "https://www.thejakartapost.com/youth/2016/08/30/itb-launches-new-buildings-to-boost-research-innovation.html" },
  liputan: { title: "Liputan6: Keren, 4 gedung baru ITB dilengkapi fasilitas canggih", url: "https://www.liputan6.com/regional/read/2589261/keren-4-gedung-baru-itb-dilengkapi-fasilitas-canggih" },
  labtek15: { title: "ITB: ITB, Pertamina, dan Paragon meresmikan Gedung Labtek XV", url: "https://itb.ac.id/news/itb-pertamina-and-paragon-inaugurate-labtek-xv-building-an-integrated-facility-for-molecular-and-functional-materials/62709" },
  labtek1: { title: "ITB: Peresmian Labtek 1 dan wajah baru sisi utara Kampus Ganesa", url: "https://itb.ac.id/news/itb-officially-opens-labtek-1-building-and-a-new-look-to-the-north-of-ganesa-campus/56529" },
  soemardja: { title: "ITB: Galeri Soemardja", url: "https://itb.ac.id/galeri-soemardja" },
  sbm: { title: "SBM ITB: Labtek XIV (Freeport Indonesia Business Research Center)", url: "https://sbm.itb.ac.id/?p=29022" },
  plawid: { title: "Mojok: 11 istilah tempat yang cuma diketahui mahasiswa ITB", url: "https://mojok.co/terminal/11-istilah-tempat-yang-cuma-diketahui-mahasiswa-itb/" }
} satisfies Record<string, Source>

const labtekKembar = (no: string, donor: string, extra: string): BuildingInfo => ({
  official: `Labtek ${no} · Gedung ${donor}`,
  built: "± 1993 (Rencana Induk Pengembangan 1992–2001)",
  architect: "Eko Purwono (menurut tulisan kumparan; belum dikonfirmasi sumber resmi ITB)",
  use: `Laboratorium teknik, ruang kuliah dan kantor program studi. ${extra}`,
  history: [
    "Satu dari empat \"Labtek Kembar\" (Labtek V, VI, VII, VIII) yang mengelilingi Plaza Widya Nusantara dan Kolam Indonesia Tenggelam di jantung kampus. Labtek V di barat daya, lalu searah jarum jam Labtek VI, VII dan VIII.",
    "Keempatnya dibangun dalam Rencana Induk Pengembangan ITB 1992–2001; tim proyek yang dipimpin Mame Sutoko membangun sejumlah labtek di kampus Ganesha.",
    `Atap sirap bertingkatnya meniru atap Aula Barat dan Aula Timur karya Maclaine Pont. Setelah Dies Natalis ITB 2008, gedung ini dinamai dengan nama alumni penyumbangnya: ${donor}.`
  ],
  facts: ["Di dalam keempat Labtek Kembar ada antara lain Teknik Informatika, Teknik Elektro, Teknik Fisika dan Teknik Kelautan."],
  sources: [S.heart, S.development, S.labtekKembar]
})

/** Entri per gedung, dicari dari nama OSM-nya. */
export const buildingInfo: ReadonlyArray<readonly [RegExp, BuildingInfo]> = [
  [/^Aula Barat/i, {
    official: "Aula Barat ITB (dahulu Barakgebouw)",
    built: "Dirancang 1918 (sebagian sumber: 1919), selesai ± 1920; Technische Hoogeschool te Bandoeng dibuka 3 Juli 1920",
    architect: "Henri Maclaine Pont",
    use: "Aula pertemuan: wisuda, sidang terbuka, seminar, pameran dan acara besar kampus.",
    history: [
      "Bersama Aula Timur, Aula Barat adalah bangunan pertama kampus Technische Hoogeschool te Bandoeng (THB), cikal bakal ITB. Henri Maclaine Pont merancangnya mulai 1918 dan pembangunannya selesai dalam sekitar setahun.",
      "Maclaine Pont memadukan teknik konstruksi Barat dengan bahan dan nilai bangunan Nusantara. Atapnya yang bertingkat dan bubungannya yang melengkung naik di ujung sering disamakan dengan atap julang ngapak Sunda, seperti sayap burung yang terkembang.",
      "Kedua aula diletakkan simetris di kiri-kanan gerbang utama, pada sumbu utara–selatan kampus yang mengarah ke Gunung Tangkuban Parahu; sumbu ini dipertahankan dalam semua rencana kampus sesudahnya.",
      "Aula Barat dan Aula Timur sudah ditetapkan sebagai Cagar Budaya Kota Bandung dan Provinsi Jawa Barat, mendapat Bandung Cultural Heritage Award 2024, dan pada 2025 diusulkan menjadi Cagar Budaya Nasional."
    ],
    facts: ["Tiang dan rangka atapnya kayu; dinding bawahnya batu kali.", "Bentuknya kembar dengan Aula Timur di seberang Boulevard."],
    sources: [S.aulaHeritage, S.aulaTwin, S.aulaAward, S.gnfi, S.campus]
  }],
  [/^Aula Timur/i, {
    official: "Aula Timur ITB (dahulu Barakgebouw)",
    built: "Dirancang 1918, diresmikan bersama pembukaan Technische Hoogeschool, 3 Juli 1920",
    architect: "Henri Maclaine Pont",
    use: "Aula pertemuan dan pameran; tempat acara kampus seperti Pasar Seni dan pameran mahasiswa.",
    history: [
      "Kembaran Aula Barat di sisi timur Boulevard, dibangun pada masa yang sama sebagai bangunan pertama Technische Hoogeschool te Bandoeng.",
      "Dari 1961 sampai 1987 Aula Timur dipakai sebagai Perpustakaan Pusat ITB, sebelum perpustakaan pindah ke gedungnya sendiri.",
      "Atap bertingkat bergaya julang ngapak, tiang kayu dan dinding batu kali menjadikannya contoh awal arsitektur \"Indo-Eropa\" yang menyesuaikan diri dengan iklim tropis.",
      "Ditetapkan sebagai Cagar Budaya Kota Bandung dan Jawa Barat; diusulkan menjadi Cagar Budaya Nasional pada 2025."
    ],
    sources: [S.aulaHeritage, S.aulaTwin, S.gnfi, S.aulaAward]
  }],
  [/Masjid Salman/i, {
    official: "Masjid Salman ITB",
    built: "Dirancang ± 1964; Salat Jumat pertama 5 Mei 1972",
    architect: "Achmad Noe'man (dosen Arsitektur ITB)",
    use: "Masjid kampus dan pusat kegiatan Yayasan Pembina Masjid Salman ITB: salat, kajian, kegiatan mahasiswa dan sosial.",
    history: [
      "Achmad Noe'man, dosen arsitektur ITB, menjadi penggagas sekaligus perancang masjid ini. Desainnya selesai sekitar 1964 dan pembangunannya rampung pada awal 1970-an; Salat Jumat pertama diadakan 5 Mei 1972.",
      "Nama \"Salman\", dari sahabat Nabi Salman al-Farisi, disebut diberikan oleh Presiden Soekarno pada 1964, yang juga merestui pembangunan masjid di lingkungan kampus.",
      "Masjid ini tidak berkubah: atapnya pelat datar yang melengkung naik di tepinya, ditopang dinding bersirip dan menara ramping. Pada masanya bentuk ini sangat berbeda dari masjid Indonesia lain dan dianggap perintis arsitektur masjid modern di Indonesia."
    ],
    facts: ["Sumber berbeda soal tahun mulai pembangunan (1963–1964)."],
    sources: [S.noeman, S.salmanHistory, S.salmanJournal]
  }],
  [/Sasana Budaya Ganesha/i, {
    official: "Sasana Budaya Ganesha (Sabuga)",
    built: "Dibangun dalam Rencana Induk Pengembangan ITB 1992–2001 di Lembah Siliwangi",
    use: "Gedung serba guna untuk wisuda, konser, pameran dan acara besar; di lantai 4 ada Pusat Iptek/Sabuga Science Center dan Museum ITB.",
    history: [
      "Kompleks Sabuga dibangun di Lembah Siliwangi, utara kampus, oleh tim proyek Rencana Induk Pengembangan 1992–2001 yang dipimpin Mame Sutoko.",
      "Sabuga menjadi tempat wisuda dan acara besar ITB maupun kota Bandung. Lantai 4-nya menampung Pusat Iptek (Sabuga Science Center) dengan teater kubah.",
      "Museum ITB diresmikan di lantai 4 Sabuga pada 3 Juli 2026, tepat pada hari jadi kampus."
    ],
    facts: ["Pada Oktober 2025 Sabuga menjadi tuan rumah Pasar Seni ITB yang kembali digelar setelah sebelas tahun vakum."],
    sources: [S.development, S.sabugaScience, S.museum]
  }],
  [/^Labtek V$/i, labtekKembar("V", "Benny Subianto", "")],
  [/^Labtek VI$/i, labtekKembar("VI", "T.P. Rachmat", "")],
  [/^Labtek VII$|^School of Pharmacy/i, labtekKembar("VII", "Yusuf Panigoro", "Di OpenStreetMap gedung ini bernama School of Pharmacy: Sekolah Farmasi ITB menempati Labtek VII.")],
  [/^Labtek VIII$/i, labtekKembar("VIII", "Ahmad Bakrie", "")],
  [/^Labtek I\b/i, {
    official: "Labtek I",
    use: "Ruang kuliah dengan kelas berkapasitas 40–120 mahasiswa.",
    history: [
      "Dahulu laboratorium milik Fakultas Teknik Sipil dan Lingkungan (Mekanika Tanah). Setelah Gedung CIBE selesai, Labtek I direnovasi menjadi gedung kuliah.",
      "Diresmikan bersama penataan gerbang utara kampus, yang dibuka kembali untuk pejalan kaki setelah ditutup sejak 2013."
    ],
    sources: [S.labtek1]
  }],
  [/Rekayasa Molekular|Labtek XV/i, {
    official: "Labtek XV · Gedung Rekayasa Molekular dan Material Fungsional",
    built: "Mulai dibangun November 2023 di bekas Gedung Kimia Lama; diresmikan 7 Agustus 2025",
    use: "Fasilitas riset terpadu rekayasa molekular dan material fungsional.",
    history: [
      "Hasil kerja sama ITB, PT Pertamina (Persero) dan PT Paragon Technology and Innovation, sebagai bagian dari program TJSL Pertamina.",
      "Berdiri di lahan bekas Gedung Kimia Lama; dikerjakan oleh WIKA Gedung, yang sebelumnya juga membangun CRCS, CADL, CAS, CIBE dan Innovation Park."
    ],
    sources: [S.labtek15]
  }],
  [/^(CAS|Center for Advanced Sciences)/i, {
    official: "Center for Advanced Sciences (CAS)",
    built: "Diresmikan Agustus 2016",
    use: "Pusat riset ilmu dasar lanjut, termasuk nanoteknologi; dilengkapi mikroskop elektron (SEM, TEM) dan laboratorium akustik.",
    history: [
      "Satu dari empat gedung baru (CAS, CADL, CIBE, CRCS) yang dibangun dengan pinjaman JICA dari Jepang dan diresmikan oleh Menristekdikti Mohammad Nasir dan Gubernur Jawa Barat Ahmad Heryawan pada 2016."
    ],
    sources: [S.newBuildings, S.liputan]
  }],
  [/^CRCS/i, {
    official: "Center for Research and Community Services (CRCS)",
    built: "Diresmikan Agustus 2016",
    use: "Pusat kerja sama penelitian dan pengabdian masyarakat ITB; ruang seminar dan kantor.",
    history: [
      "Bagian dari empat gedung baru ITB yang dibangun dengan dukungan JICA dan diresmikan pada 2016.",
      "Pada 2019 lantai 3-nya dinamai Eddy Sariaatmadja sebagai penghargaan atas sumbangan dana abadi."
    ],
    sources: [S.newBuildings, S.names2019]
  }],
  [/^CIBE/i, {
    official: "Center for Infrastructure and Built Environment (CIBE)",
    built: "Diresmikan Agustus 2016",
    use: "Laboratorium dan ruang riset bidang infrastruktur dan lingkungan binaan (Fakultas Teknik Sipil dan Lingkungan).",
    history: ["Satu dari empat gedung riset baru yang dibangun dengan pinjaman JICA dan diresmikan pada 2016. Setelah CIBE selesai, laboratorium lama di Labtek I diubah menjadi ruang kuliah."],
    sources: [S.newBuildings, S.labtek1]
  }],
  [/^CADL/i, {
    official: "Center for Arts, Design and Language (CADL)",
    built: "Diresmikan Agustus 2016",
    use: "Studio, ruang kuliah dan pusat bahasa.",
    history: ["Satu dari empat gedung baru (CAS, CADL, CIBE, CRCS) yang dibangun dengan pinjaman JICA dan diresmikan pada 2016."],
    sources: [S.newBuildings, S.liputan]
  }],
  [/Campus Center Timur/i, {
    official: "Campus Center Timur · Gedung Benny Subianto II",
    built: "Pembangunan disiapkan sejak 2004 di bekas lahan Student Center",
    use: "Ruang publik mahasiswa: sekretariat unit, ruang kegiatan, ruang belajar dan kantin.",
    history: [
      "Campus Center dibangun di lahan bekas Student Center; Rektor ITB membentuk tim koordinasi pembangunannya pada 2004.",
      "Dirancang sebagai ruang publik yang netral dan selalu berubah kegiatannya, dengan bahasa arsitektur modern. Kompleksnya terdiri dari dua gedung, Barat dan Timur, mengapit sumbu utama kampus.",
      "Pada 2019 gedung timurnya dinamai Benny Subianto II."
    ],
    sources: [S.ccDecree, S.ccPaper, S.past, S.names2019]
  }],
  [/Campus Center Barat/i, {
    official: "Campus Center Barat",
    built: "Pembangunan disiapkan sejak 2004 di bekas lahan Student Center",
    use: "Ruang publik mahasiswa: sekretariat unit kegiatan, ruang serba guna dan tempat berkumpul.",
    history: [
      "Pasangan Campus Center Timur di sisi barat sumbu kampus, dibangun di lahan bekas Student Center.",
      "Dirancang sebagai ruang publik netral yang aktivitasnya selalu berubah, dengan gaya arsitektur modern."
    ],
    sources: [S.ccDecree, S.ccPaper, S.past]
  }],
  [/^GKU barat/i, {
    official: "Gedung Kuliah Umum Barat · Wardah Foundation",
    use: "Ruang kuliah bersama, terutama untuk mahasiswa Tahap Persiapan Bersama (tahun pertama).",
    history: ["Pada 26 September 2019 ITB meresmikan nama baru lima gedung; gedung ini menjadi Gedung Kuliah Umum Barat Wardah Foundation."],
    sources: [S.names2019]
  }],
  [/^GKU Timur/i, {
    official: "Gedung Kuliah Umum Timur · Paragon Foundation",
    use: "Ruang kuliah bersama untuk kelas besar dan mahasiswa tahun pertama.",
    history: ["Diberi nama Gedung Kuliah Umum Timur Paragon Foundation dalam peresmian nama lima gedung pada 26 September 2019."],
    sources: [S.names2019]
  }],
  [/Perpustakaan Pusat/i, {
    official: "Perpustakaan Pusat ITB · Gedung T.P. Rachmat II",
    use: "UPT Perpustakaan ITB: koleksi buku dan jurnal, ruang baca dan ruang belajar 4 lantai.",
    history: [
      "Sebelum punya gedung sendiri, perpustakaan pusat menempati Aula Timur dari 1961 sampai 1987.",
      "Pada 2019 gedungnya dinamai Gedung Perpustakaan T.P. Rachmat II. UPT Perpustakaan ITB meraih akreditasi A dari Perpustakaan Nasional."
    ],
    sources: [S.library, S.names2019, S.gnfi]
  }],
  [/Gedung kuliah SBM|^MBA ITB/i, {
    official: "Gedung School of Business and Management (SBM) ITB",
    built: "Gedung lama 1954 (diperluas 1962); Labtek XIV/Freeport Indonesia Business Research Center 2015–2017",
    use: "Ruang kuliah, kantor dan pusat riset Sekolah Bisnis dan Manajemen.",
    history: [
      "Gedung lama SBM dibangun pada 1954 dan diperluas pada 1962; kini termasuk bangunan bersejarah kampus.",
      "Perluasannya, Labtek XIV (Freeport Indonesia Business Research Center), enam lantai seluas ± 5.482 m², mulai dibangun 10 September 2015 oleh WIKA dan diserahkan sebagai hibah PT Freeport Indonesia pada 2017."
    ],
    sources: [S.sbm]
  }],
  [/Galeri Soemardja/i, {
    official: "Galeri Soemardja",
    built: "Didirikan 1974; di tempat sekarang sejak 1993",
    use: "Galeri seni universitas di lingkungan Fakultas Seni Rupa dan Desain.",
    history: [
      "Didirikan pada 1974 dan dinamai dari Syafe'i Soemardja, salah satu peletak dasar pendidikan seni rupa di Indonesia. Disebut sebagai galeri universitas tertua di Indonesia.",
      "Menempati lokasinya sekarang di gedung Seni Rupa sejak 1993; awalnya menjadi tempat sivitas akademika ITB memamerkan karya."
    ],
    sources: [S.soemardja]
  }]
]

/** Tempat-tempat terbuka yang punya cerita (ditampilkan di panel "Tentang kampus"). */
export const campusStory: BuildingInfo = {
  official: "Kampus ITB Ganesha · Jl. Ganesha 10, Bandung",
  built: "Technische Hoogeschool te Bandoeng dibuka 3 Juli 1920",
  architect: "Henri Maclaine Pont (perencana induk pertama)",
  use: "Kampus utama Institut Teknologi Bandung.",
  history: [
    "Maclaine Pont menetapkan sumbu imajiner utara–selatan yang mengarah ke Gunung Tangkuban Parahu sebagai pengikat massa bangunan dan ruang terbuka. Sumbu ini dipertahankan oleh semua generasi perencana kampus sesudahnya.",
    "Pada akhir 1960-an dan 1970-an disusun Rencana Induk Akademik dan Fisik jangka panjang; restorasi dan pembangunan pada 1970-an yang dipimpin Prof. Slamet Wirasonjaya membentuk wajah kampus seperti sekarang.",
    "Rencana Induk Pengembangan 1992–2001 menambah Labtek-Labtek (termasuk Labtek Kembar V–VIII) dan kompleks Sabuga di Lembah Siliwangi.",
    "Di tengah empat Labtek Kembar ada Plaza Widya Nusantara (\"Plawid\") dan Kolam Indonesia Tenggelam (\"Intel\"): dasar kolamnya ubin hijau membentuk peta Indonesia, dengan ubin merah menandai ibu kota provinsi. Di dekatnya berdiri Tugu Soekarno, peringatan peresmian ITB oleh Presiden Soekarno pada Maret 1959."
  ],
  sources: [S.campus, S.development, S.past, S.heart, S.plawid]
}

export function infoOf(b: Building): BuildingInfo | null {
  for (const [re, info] of buildingInfo) if (re.test(b.name)) return info
  return null
}
