/**
 * Info dan sejarah Universitas Brawijaya, Malang, dari sumber terbuka. Hanya yang ada sumbernya yang ditulis.
 */
import type { BuildingInfo, Source } from "../info.ts"

const S = {
  wiki: { title: "Wikipedia: Brawijaya University", url: "https://en.wikipedia.org/wiki/Brawijaya_University" },
  detik: { title: "detikJatim: Sejarah Universitas Brawijaya", url: "https://www.detik.com/jatim/berita/d-7213165/sejarah-universitas-brawijaya-lengkap-daftar-jurusan-dan-biaya-kuliahnya" },
  keppres: { title: "Keputusan Presiden No. 196 Tahun 1963 (JDIH BPK)", url: "https://peraturan.bpk.go.id/Download/149312/Keppres%20No%20196%20Tahun%201963.pdf" },
  profile: { title: "Universitas Brawijaya: Buku Profil UB PTNBH", url: "https://www.ub.ac.id/wp-content/uploads/2023/04/Buku_Profil_UB_PTNBH_Baru.pdf" },
  greenBuilding: { title: "Repository UB: Studi Implementasi Konsep Green Building pada Gedung Rektorat Universitas Brawijaya", url: "https://repository.ub.ac.id/id/eprint/1699/" },
  auditorium: { title: "detikEdu: Mahasiswa Universitas Brawijaya bakal punya 2 gedung baru", url: "https://www.detik.com/edu/perguruan-tinggi/d-6357387/mahasiswa-universitas-brawijaya-bakal-punya-2-gedung-baru-akhir-tahun-ini" },
  majapahit: { title: "Medcom: Padukan arsitektur modern dan Majapahit, intip gedung baru Unibraw", url: "https://www.medcom.id/properti/news-properti/ZkeaZVZk-padukan-arsitektur-modern-dan-majapahit-intip-gedung-baru-unbraw-seharga-rp140-miliar" },
  entrepreneurship: { title: "Medcom: Intip progres pembangunan Gedung Entrepreneurship Unibraw", url: "https://www.medcom.id/properti/news-properti/aNrx18ak-intip-progres-pembangunan-gedung-entrepreneurship-unbraw-senilai-rp127-6-miliar" },
  fia: { title: "FIA UB: History of Faculty of Administrative Sciences", url: "https://fia.ub.ac.id/en/?p=61146" }
} satisfies Record<string, Source>

export const buildingInfo: ReadonlyArray<readonly [RegExp, BuildingInfo]> = [
  [/^Gedung Rektorat$/i, {
    official: "Gedung Rektorat Universitas Brawijaya",
    use: "Kantor pimpinan universitas: 7 lantai perkantoran dan 1 lantai ruang pertemuan.",
    history: [
      "Menara berdinding krem dengan atap limas bersusun dan menara runcing ini menghadap Lapangan Rektorat, lapangan rumput tempat mahasiswa berkumpul, dengan bundaran air mancur di depannya.",
      "Sebuah studi di Repository UB mencatat gedung ini terdiri atas tujuh lantai perkantoran dan satu lantai ruang pertemuan, dan bahwa konsep green building di dalamnya masih minim."
    ],
    facts: ["Pimpinan universitas yang makin banyak membuat sebagian kantor rektorat dipindah ke gedung auditorium baru di sebelah Samantha Krida (lihat Samantha Krida)."],
    sources: [S.greenBuilding, S.auditorium]
  }],
  [/^Samantha Krida/i, {
    official: "Gedung Samantha Krida",
    use: "Gedung serbaguna untuk wisuda, upacara dan acara besar kampus.",
    history: [
      "Di sebelahnya dibangun Gedung Auditorium Brawijaya di bekas lahan Gedung Kebudayaan Mahasiswa (GKM): 6 lantai, luas 9.579 m², sekaligus menjadi gedung rektorat baru. Pembangunannya dikerjakan PT Adhi Karya dan diresmikan Kementerian PUPR pada Februari 2024.",
      "Gedung baru itu memadukan arsitektur modern dengan kearifan lokal Majapahit: tampilannya didominasi bata ekspos, selaras dengan konsep kawasan kampus. Sumber berbeda soal biaya (Rp140 miliar menurut Medcom) dan bulan mulai pembangunan (2021)."
    ],
    sources: [S.auditorium, S.majapahit]
  }],
  [/^Gedung Tekno Enterpreneurship/i, {
    official: "Gedung Entrepreneurship Universitas Brawijaya",
    use: "Pusat kewirausahaan dan inkubasi bisnis kampus.",
    history: ["Salah satu gedung tinggi baru UB, dibangun dengan anggaran sekitar Rp127,6 miliar (menurut Medcom) dan berdinding bata ekspos bergaris putih seperti gedung-gedung baru lainnya."],
    sources: [S.entrepreneurship]
  }],
  [/^Masjid Raden Patah/i, {
    official: "Masjid Raden Patah Universitas Brawijaya",
    use: "Masjid kampus.",
    history: ["Masjid kampus UB, tercatat di profil universitas sebagai salah satu fasilitas kampus. Dindingnya bata merah dengan hiasan bertangga, di bawah atap tajug abu-abu gelap berpuncak mustaka emas (lihat foto acuan)."],
    sources: [S.profile]
  }],
  [/^FIA [A-E]$/i, {
    official: "Fakultas Ilmu Administrasi (FIA)",
    use: "Gedung kuliah dan kantor Fakultas Ilmu Administrasi.",
    history: ["FIA adalah salah satu fakultas UB; sejarahnya ditulis di situs fakultas."],
    sources: [S.fia]
  }]
]

/** Cerita kampus (panel "Tentang kampus"). */
export const campusStory: BuildingInfo = {
  official: "Universitas Brawijaya · Jl. Veteran, Malang",
  built: "Negeri sejak 5 Januari 1963 (berawal 1957)",
  use: "Kampus utama Universitas Brawijaya di Ketawanggede, Lowokwaru, Kota Malang.",
  history: [
    "Pada 1957 di Malang dibuka cabang Universitas Sawerigading Makassar dengan dua fakultas, Hukum dan Ekonomi. Pada 1 Juli 1960 namanya menjadi Universitas Kotapraja Malang.",
    "Nama Universitas Brawijaya diberikan Presiden Soekarno lewat telegram No. 258/K/1961 tertanggal 11 Juli 1961. Nama Brawijaya diambil dari gelar raja-raja Majapahit.",
    "UB beserta semua fakultasnya menjadi universitas negeri pada 5 Januari 1963 (Keputusan Menteri PTIP No. 1 Tahun 1963, dikukuhkan Keputusan Presiden No. 196 Tahun 1963); tanggal itu diperingati sebagai Dies Natalis UB.",
    "Gedung-gedung barunya memakai bata merah ekspos, konsep \"Majapahit\" yang menyelaraskan kawasan kampus."
  ],
  sources: [S.detik, S.keppres, S.wiki, S.majapahit]
}
