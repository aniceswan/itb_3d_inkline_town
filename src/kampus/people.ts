/** Warga kampus: peran, nama, program studi dan gedung asalnya, dan pakaiannya. */
import type { PersonDress } from "../render/art.ts"

export type Role = "mahasiswa" | "dosen" | "tendik" | "pengunjung" | "satpam"
export const roleLabel: Record<Role, string> = {
  mahasiswa: "Mahasiswa", dosen: "Dosen", tendik: "Tenaga kependidikan", pengunjung: "Pengunjung", satpam: "Satpam"
}

/** Fakultas/sekolah dan program studi ITB; `home` mencari gedung prodi dari namanya di peta, kalau tercatat. */
export interface Prodi {
  readonly name: string
  readonly faculty: string
  readonly home?: RegExp
}
export const prodis: ReadonlyArray<Prodi> = [
  { name: "Matematika", faculty: "FMIPA", home: /Matematika/i },
  { name: "Fisika", faculty: "FMIPA", home: /^Fisika|Fisika Dasar/i },
  { name: "Astronomi", faculty: "FMIPA" },
  { name: "Kimia", faculty: "FMIPA", home: /Kimia/i },
  { name: "Biologi", faculty: "SITH" },
  { name: "Mikrobiologi", faculty: "SITH" },
  { name: "Farmasi", faculty: "SF", home: /Pharmacy|Farmasi/i },
  { name: "Teknik Geologi", faculty: "FITB" },
  { name: "Teknik Geodesi dan Geomatika", faculty: "FITB", home: /Geodesi/i },
  { name: "Meteorologi", faculty: "FITB" },
  { name: "Oseanografi", faculty: "FITB" },
  { name: "Teknik Pertambangan", faculty: "FTTM", home: /Pertambangan/i },
  { name: "Teknik Perminyakan", faculty: "FTTM", home: /Perminyakan/i },
  { name: "Teknik Geofisika", faculty: "FTTM" },
  { name: "Teknik Metalurgi", faculty: "FTTM" },
  { name: "Teknik Elektro", faculty: "STEI", home: /Konversi Energi Listrik/i },
  { name: "Teknik Informatika", faculty: "STEI" },
  { name: "Sistem dan Teknologi Informasi", faculty: "STEI" },
  { name: "Teknik Telekomunikasi", faculty: "STEI", home: /Telekomunikasi/i },
  { name: "Teknik Tenaga Listrik", faculty: "STEI", home: /Konversi Energi Listrik/i },
  { name: "Teknik Biomedis", faculty: "STEI" },
  { name: "Teknik Sipil", faculty: "FTSL", home: /^Teknik Sipil|Struktur dan Bahan|Hidrolika|Mekanika Tanah/i },
  { name: "Teknik Lingkungan", faculty: "FTSL", home: /Teknik Lingkungan/i },
  { name: "Teknik Kelautan", faculty: "FTSL" },
  { name: "Teknik Kimia", faculty: "FTI" },
  { name: "Teknik Fisika", faculty: "FTI" },
  { name: "Teknik Industri", faculty: "FTI", home: /teknik Industri/i },
  { name: "Manajemen Rekayasa Industri", faculty: "FTI", home: /teknik Industri/i },
  { name: "Teknik Mesin", faculty: "FTMD", home: /Teknik Mesin|Motor Bakar|Fluida/i },
  { name: "Teknik Dirgantara", faculty: "FTMD", home: /Dirgantara/i },
  { name: "Teknik Material", faculty: "FTMD", home: /Material/i },
  { name: "Arsitektur", faculty: "SAPPK", home: /Arsitektur/i },
  { name: "Perencanaan Wilayah dan Kota", faculty: "SAPPK", home: /PWK|Planologi/i },
  { name: "Seni Rupa", faculty: "FSRD", home: /Seni Rupa ITB|Gedung SR|^FSRD/i },
  { name: "Kriya", faculty: "FSRD", home: /Tekstil/i },
  { name: "Desain Komunikasi Visual", faculty: "FSRD", home: /^FSRD|Gedung SR/i },
  { name: "Desain Produk", faculty: "FSRD", home: /^FSRD|Gedung SR/i },
  { name: "Manajemen", faculty: "SBM", home: /SBM|MBA/i },
  { name: "Kewirausahaan", faculty: "SBM", home: /SBM|MBA/i }
]

const given = [
  "Adi", "Agus", "Ahmad", "Aldi", "Alya", "Anisa", "Arief", "Asep", "Ayu", "Bagas", "Bayu", "Bima", "Budi", "Cahya", "Citra", "Dadan", "Dewi", "Dimas",
  "Dina", "Eka", "Elsa", "Fajar", "Farhan", "Fitri", "Galih", "Gilang", "Hana", "Hendra", "Ilham", "Indah", "Intan", "Irfan", "Jihan", "Kevin", "Kirana",
  "Laras", "Lutfi", "Maya", "Nadia", "Naufal", "Nisa", "Nur", "Putri", "Raka", "Rani", "Reza", "Rizky", "Salsa", "Sari", "Sinta", "Teguh", "Tiara",
  "Ujang", "Wahyu", "Wulan", "Yoga", "Yudi", "Yusuf", "Zahra", "Zaki", "Neng", "Euis", "Cecep", "Dede", "Iis", "Lilis", "Rangga", "Sekar", "Wisnu"
]
const family = [
  "Pratama", "Saputra", "Hidayat", "Nugraha", "Permana", "Kurniawan", "Setiawan", "Wibowo", "Rahmawati", "Lestari", "Sutisna", "Suryana", "Gunawan",
  "Hakim", "Siregar", "Nasution", "Simanjuntak", "Tanjung", "Harahap", "Wijaya", "Santoso", "Firmansyah", "Ramadhan", "Maulana", "Kusuma", "Purnama",
  "Sukmana", "Supriatna", "Hermawan", "Anggraini", "Situmorang", "Daulay", "Tambunan", "Manurung", "Halim", "Tanoto", "Putra", "Utami", "Sembiring"
]
export const nameOf = (random: () => number, role: Role) => {
  const name = `${given[Math.floor(random() * given.length)]} ${family[Math.floor(random() * family.length)]}`
  return role === "dosen" ? `${random() < 0.6 ? "Dr." : "Prof. Dr."} ${name}` : name
}

const skins = [0xf0cfae, 0xe2b48f, 0xd6a47c, 0xc8936a, 0xb77f58]
const shirts = [0xf4f2ec, 0x9db4cf, 0x6f87a8, 0xc96f62, 0xd6b25e, 0x86a985, 0x4f5d75, 0xe7d5b5, 0x8d6e8f, 0xd88f55]
/** Jaket himpunan per fakultas (warna perkiraan, sebagai penanda). */
const jackets: Record<string, number> = {
  FMIPA: 0x4d6fa3, SITH: 0x5d9065, SF: 0xe8e4da, FITB: 0x8a6c4a, FTTM: 0x2f3a52, STEI: 0x3d4d7a, FTSL: 0xc8a24c, FTI: 0x7d3b3b, FTMD: 0x5c6f5c,
  SAPPK: 0x4d4d4d, FSRD: 0x9a4f8f, SBM: 0x2e5a8a
}
export function dressOf(random: () => number, role: Role, faculty?: string): PersonDress {
  const skin = skins[Math.floor(random() * skins.length)]!
  const hijab = random() < 0.42 && role !== "satpam"
  switch (role) {
    case "satpam":
      return { coat: 0x3c4a63, trim: 0x2a3346, skin, hat: "cap", long: false }
    case "dosen":
      return { coat: random() < 0.5 ? 0xf2f0ea : shirts[Math.floor(random() * shirts.length)]!, trim: 0x4a4a4a, skin, hat: hijab ? "hood" : "none", long: hijab }
    case "tendik":
      return { coat: random() < 0.5 ? 0x8a6a4a : 0x6b7f99, trim: 0x3d4943, skin, hat: hijab ? "hood" : "none", long: hijab }
    default: {
      const jacket = role === "mahasiswa" && faculty && random() < 0.25 ? jackets[faculty] : undefined
      return { coat: jacket ?? shirts[Math.floor(random() * shirts.length)]!, trim: 0x46505a, skin, hat: hijab ? "hood" : random() < 0.08 ? "cap" : "none", long: hijab && random() < 0.5 }
    }
  }
}
