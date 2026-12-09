/**
 * Rupa gedung yang dicocokkan dengan foto (Wikimedia Commons, seri "A2613-ITB-…", 2025): jumlah lantai,
 * bentuk atap dan warna dinding yang tak tercatat di OpenStreetMap. Jumlah lantai dihitung dari foto, jadi perkiraan.
 * Gedung yang tak ada di sini memakai tebakan dari jenis dan tapaknya (`styleOf` di campus.ts).
 * Tabel di sini untuk ITB; kampus lain punya tabelnya sendiri (mis. `data/ub/looks.ts`).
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
  /** Atap limas bersusun (tingkat di atas atap utama) dan menara runcing di puncaknya. */
  readonly tiers?: number
  readonly spire?: boolean
  /** Foto acuan (nama berkas di Wikimedia Commons). */
  readonly photo: string
}

export const white: readonly [number, number] = [0xf3f2ee, 0xc9c8c2]
const greyBlue: readonly [number, number] = [0xc8d0d8, 0x97a3ae]
export const concrete: readonly [number, number] = [0xd9d6ce, 0xaaa69c]
const salmon: readonly [number, number] = [0xe9ae9c, 0xc08473]
const terracotta = 0x9c4a30

export const looks: ReadonlyArray<readonly [RegExp, Look]> = [
  // Labtek Kembar: empat kembar, sama tinggi; "School of Pharmacy" di OSM adalah Labtek VII (Sekolah Farmasi)
  [/^School of Pharmacy/i, { style: "labtek", levels: 4, ignoreHeight: true, label: "Labtek VII · Sekolah Farmasi", photo: "A2613-ITB-Labtek VII.jpg" }],
  [/^Labtek (V|VI|VII|VIII)$/i, { style: "labtek", levels: 4, ignoreHeight: true, photo: "A2613-ITB-Labtek V.jpg" }],
  [/^Labtek (X|XI)$/i, { style: "modern", levels: 5, wall: greyBlue, photo: "A2613-ITB-Labtek X.jpg" }],
  [/^Labtek I\b/i, { style: "modern", levels: 3, wall: white, photo: "A2613-ITB-Labtek I.jpg" }],
  [/^CRiMSE/i, { style: "modern", levels: 7, wall: white, fins: true, photo: "A2613-ITB-CRIMSE.jpg" }],
  [/Center for Advanced Sciences|^CAS\b/i, { style: "modern", levels: 8, wall: white, screen: true, photo: "A2613-ITB-CAS.jpg" }],
  [/^CADL$/i, { style: "modern", levels: 8, wall: white, fins: true, photo: "A2613-ITB-CADL.jpg" }],
  [/^CIBE$/i, { style: "modern", levels: 8, wall: [0xe4e6e6, 0xb4b8ba], glassStrip: true, photo: "A2613-ITB-CIBE.jpg" }],
  [/^CRCS$/i, { style: "modern", levels: 8, wall: [0xe2e4e4, 0xafb3b5], screen: true, glassStrip: true, photo: "A2613-ITB-CRCS.jpg" }],
  [/Rekayasa Molekular/i, { style: "modern", levels: 8, wall: white, fins: true, photo: "A2613-ITB-Labtek XV.jpg" }],
  [/Gedung kuliah SBM/i, { style: "modern", levels: 6, wall: [0x7fa9c7, 0x4f7896], band: 0x58b39a, photo: "A2613-ITB-Gedung SBM.jpg" }],
  [/^GKU barat/i, { style: "modern", levels: 5, wall: salmon, screen: true, photo: "A2613-ITB-GKU barat.jpg" }],
  [/^GKU Timur/i, { style: "limas", levels: 5, wall: white, roof: terracotta, photo: "A2613-ITB-GKU timur.jpg" }],
  [/^(Oktagon|TVST)$/i, { style: "limas", levels: 2, wall: salmon, roof: terracotta, band: 0xf3f2ee, photo: "A2613-ITB-Oktagon.jpg" }],
  [/Gedung Kerjasama PLN/i, { style: "limas", levels: 2, wall: white, roof: 0x9c3b3f, photo: "A2613-ITB-PLN.jpg" }],
  [/^Basic Science/i, { style: "limas", levels: 4, wall: [0xf1ece0, 0xc8bfa9], roof: 0x8f8b84, photo: "A2613-ITB-BSC A.jpg" }],
  [/Perpustakaan Pusat/i, { style: "perpus", levels: 4, ignoreHeight: true, wall: [0xd9dcde, 0xa3a9ae], photo: "A2613-ITB-Perpus.jpg" }],
  [/^Campus Center (Timur|Barat)/i, { style: "cc", levels: 2, ignoreHeight: true, wall: white, photo: "A2613-ITB-CC timur.jpg" }],
  [/^Fakultas Teknik Mesin dan Dirgantara/i, { style: "modern", levels: 4, wall: concrete, photo: "A2613-ITB-Gedung FTMD.jpg" }],
  [/^Gedung Kimia Baru/i, { style: "modern", levels: 5, wall: [0xeeebe3, 0xc4bfb3], band: 0x9b2f45, photo: "A2613-ITB-Gedung kimia.jpg" }],
  [/FTTM/i, { style: "modern", levels: 5, wall: concrete, photo: "A2613-ITB-Gedung FTTM.jpg" }],
  [/^Fisika$/i, { roof: 0x55585b, photo: "A2613-ITB-Gedung fisika.jpg" }]
]

export function lookIn(table: ReadonlyArray<readonly [RegExp, Look]>, name: string): Look | null {
  for (const [re, look] of table) if (re.test(name)) return look
  return null
}
