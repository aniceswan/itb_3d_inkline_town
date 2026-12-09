/**
 * Rupa gedung yang dicocokkan dengan foto (Wikimedia Commons, seri "A2613-ITB-…", 2025): jumlah lantai,
 * bentuk atap dan warna dinding yang tak tercatat di OpenStreetMap. Jumlah lantai dihitung dari foto, jadi perkiraan.
 * Gedung yang tak ada di sini memakai tebakan dari jenis dan tapaknya (`styleOf` di campus.ts).
 */
import type { Style } from "../campus.ts"

export interface Look {
  readonly style?: Style
  /** Nama tampilan bila nama OSM-nya kurang jelas. */
  readonly label?: string
  readonly levels?: number
  /** Abaikan tinggi dari OSM (yang salah, mis. Labtek VIII 12 m padahal kembar dengan Labtek V). */
  readonly ignoreHeight?: boolean
  /** Dinding: terang dan gelap. */
  readonly wall?: readonly [number, number]
  readonly roof?: number
  /** Gedung modern: kisi logam di lantai atas, jalur kaca biru, sirip tegak, lis warna. */
  readonly screen?: boolean
  readonly glassStrip?: boolean
  readonly fins?: boolean
  readonly band?: number
  /** Pita berwarna di bawah jendela tiap lantai (Labtek III). */
  readonly floorBand?: number
  /** Foto acuan (nama berkas di Wikimedia Commons). */
  readonly photo: string
}

const white: readonly [number, number] = [0xf3f2ee, 0xc9c8c2]
const greyBlue: readonly [number, number] = [0xc8d0d8, 0x97a3ae]
const concrete: readonly [number, number] = [0xd9d6ce, 0xaaa69c]
const salmon: readonly [number, number] = [0xe9ae9c, 0xc08473]
const terracotta = 0x9c4a30

export const looks: ReadonlyArray<readonly [RegExp, Look]> = [
  // Labtek Kembar: empat kembar, sama tinggi; "School of Pharmacy" di OSM adalah Labtek VII (Sekolah Farmasi)
  [/^School of Pharmacy/i, { style: "labtek", levels: 4, ignoreHeight: true, label: "Labtek VII · Sekolah Farmasi", photo: "A2613-ITB-Labtek VII.jpg" }],
  [/^Labtek (V|VI|VII|VIII)$/i, { style: "labtek", levels: 4, ignoreHeight: true, photo: "A2613-ITB-Labtek V.jpg" }],
  [/^Labtek (X|XI)$/i, { style: "modern", levels: 4, wall: greyBlue, photo: "A2613-ITB-Labtek X.jpg" }],
  [/^Labtek I\b/i, { style: "modern", levels: 3, wall: white, photo: "A2613-ITB-Labtek I.jpg" }],
  [/^CRiMSE/i, { style: "modern", levels: 8, wall: white, fins: true, photo: "A2613-ITB-CRIMSE.jpg" }],
  [/Center for Advanced Sciences|^CAS\b/i, { style: "modern", levels: 8, wall: white, screen: true, photo: "A2613-ITB-CAS.jpg" }],
  [/^CADL$/i, { style: "modern", levels: 7, wall: white, fins: true, photo: "A2613-ITB-CADL.jpg" }],
  [/^CIBE$/i, { style: "modern", levels: 8, wall: [0xe4e6e6, 0xb4b8ba], glassStrip: true, photo: "A2613-ITB-CIBE.jpg" }],
  [/^CRCS$/i, { style: "modern", levels: 7, wall: [0xe2e4e4, 0xafb3b5], screen: true, glassStrip: true, photo: "A2613-ITB-CRCS.jpg" }],
  [/Rekayasa Molekular/i, { style: "modern", levels: 8, wall: white, fins: true, photo: "A2613-ITB-Labtek XV.jpg" }],
  [/Gedung kuliah SBM/i, { style: "modern", levels: 6, wall: [0x7fa9c7, 0x4f7896], band: 0x58b39a, photo: "A2613-ITB-Gedung SBM.jpg" }],
  [/^GKU barat/i, { style: "modern", levels: 3, wall: salmon, screen: true, photo: "A2613-ITB-GKU barat.jpg" }],
  [/^GKU Timur/i, { style: "limas", levels: 4, wall: white, roof: terracotta, photo: "A2613-ITB-GKU timur.jpg" }],
  [/^(Oktagon|TVST)$/i, { style: "limas", levels: 2, wall: salmon, roof: terracotta, band: 0xf3f2ee, photo: "A2613-ITB-Oktagon.jpg" }],
  [/Gedung Kerjasama PLN/i, { style: "limas", levels: 2, wall: white, roof: 0x9c3b3f, photo: "A2613-ITB-PLN.jpg" }],
  [/^Basic Science/i, { style: "limas", levels: 5, wall: [0xf1ece0, 0xc8bfa9], roof: 0x8f8b84, photo: "A2613-ITB-BSC A.jpg" }],
  [/Perpustakaan Pusat/i, { style: "perpus", levels: 4, ignoreHeight: true, wall: [0xd9dcde, 0xa3a9ae], photo: "A2613-ITB-Perpus.jpg" }],
  [/^Campus Center (Timur|Barat)/i, { style: "cc", levels: 3, ignoreHeight: true, wall: white, photo: "A2613-ITB-CC timur.jpg" }],
  [/^Fakultas Teknik Mesin dan Dirgantara/i, { style: "modern", levels: 4, wall: concrete, photo: "A2613-ITB-Gedung FTMD.jpg" }],
  [/^Gedung Kimia Baru/i, { style: "modern", levels: 5, wall: [0xeeebe3, 0xc4bfb3], band: 0x9b2f45, photo: "A2613-ITB-Gedung kimia.jpg" }],
  [/FTTM/i, { style: "modern", levels: 5, wall: concrete, photo: "A2613-ITB-Gedung FTTM.jpg" }],
  // the old physics buildings: two storeys, white walls with dark windows, slate-grey shingles, red trim
  [/^Fisika$/i, { levels: 2, wall: [0xf3f0e6, 0xcfc8b6], roof: 0x5e5c59, photo: "A2613-ITB-Gedung fisika.jpg" }],
  // Labtek III (Teknik Industri, Matematika): white with an orange band under every floor's windows, flat roof
  [/^Gedung kuliah teknik Industri|^Gedung Kuliah Matematika/i, { style: "modern", levels: 5, wall: [0xf2f1ec, 0xc9c7bf], floorBand: 0xcf5f36, photo: "A2613-ITB-Labtek III.jpg" }],
  // Lab Fisika Dasar (Lab Fisika Terpadu): white, under a maroon gable, a maroon panel down one end
  [/^Lab Fisika Dasar/i, { style: "pelana", levels: 3, wall: [0xf4f3ef, 0xcdcbc4], roof: 0x8b3a3e, band: 0x8b3a3e, photo: "A2613-ITB-LFD.jpg" }],
  // Lab Struktur dan Bahan: a tall white hall under a low grey gable
  [/^Lab\. Struktur dan Bahan/i, { style: "pelana", levels: 3, wall: [0xf4f3ef, 0xcdcbc4], roof: 0x4f5459, photo: "A2613-ITB-Lab struktur dan bahan.jpg" }],
  // floor counts from id.wikipedia "Kampus ITB Ganesha": Labtek IV two blocks of four floors; the shared block
  // between Labtek X and XI ("Labtek Biru", blue like them); CRCS seven floors
  [/^Labtek IV$/i, { levels: 4, photo: "fttm.itb.ac.id: simulasi kebakaran Labtek IV Selatan" }],
  [/^Labtek Biru/i, { style: "modern", levels: 4, wall: greyBlue, photo: "A2613-ITB-Labtek X.jpg" }],
  [/^Amphit/i, { style: "kubah", photo: "A2613-ITB-Amphitheater.jpg" }],
  // the pavilions either side of the Jl. Ganesha gate: low, dark timber under shingles, bougainvillea over the pergolas
  [/^(FTSL Administration|FSRD)$/i, { style: "tumpang", levels: 1, wall: [0x7a6452, 0x5a4939], photo: "A2613-ITB-Gerbang depan.jpg" }],
  // Liga Film Mahasiswa: the old campus style, white walls and timber under tall pointed gables
  [/^Bioskop Kampus/i, { wall: [0xf1ede2, 0xcbc3b0], roof: 0x5e5450, photo: "A2613-ITB-Gedung LFM.jpg" }]
]

export function lookOf(name: string): Look | null {
  for (const [re, look] of looks) if (re.test(name)) return look
  return null
}
