/**
 * Tugu dan penanda kecil di kampus ITB yang tak tercatat sebagai gedung di OpenStreetMap. Letaknya dari OSM
 * (gerbang depan: tiang bendera `man_made=flagpole`; Tugu Soekarno: bundaran `way 376626831`; Monumen Kubus: `tourism=artwork`) atau dari foto (tugu perunggu
 * bertuliskan "Institut Teknologi Bandung" di pulau jalan antara lajur masuk dan keluar gerbang Jl. Ganesha,
 * foto "A2613-ITB-Gerbang depan.jpg"). Meter dari tengah kampus.
 */
export type LandmarkKind = "tugu-gerbang" | "tugu-soekarno" | "kubus"

export interface Landmark {
  readonly kind: LandmarkKind
  readonly name: string
  readonly x: number
  readonly y: number
}

export const landmarks: ReadonlyArray<Landmark> = [
  { kind: "tugu-gerbang", name: "Gerbang depan ITB", x: 3.3, y: -207.2 },
  { kind: "tugu-soekarno", name: "Tugu Soekarno", x: -3, y: 32 },
  { kind: "kubus", name: "Monumen Kubus", x: 7, y: -236 }
]
