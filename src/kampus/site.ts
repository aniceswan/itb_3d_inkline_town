/**
 * Satu kampus yang bisa dibuka peta ini: datanya dari OpenStreetMap, rupa gedung dari foto, sejarahnya,
 * dan kata-kata serta pandangan yang khas kampus itu. Lihat `sites/itb.ts` dan `sites/ub.ts`.
 */
import type { Building } from "./campus.ts"
import type { BuildingInfo } from "./data/info.ts"
import type { Look } from "./data/looks.ts"
import type { OsmCampus } from "./types.ts"

export type SiteId = "itb" | "ub"

export interface Site {
  readonly id: SiteId
  /** Nama aplikasi untuk kampus ini, dan keterangan di bawahnya. */
  readonly brand: string
  readonly tagline: string
  /** Sebutan singkat kampusnya ("Kampus ITB"), dan kota/daerah di sekelilingnya. */
  readonly short: string
  readonly city: string
  /** Kalimat pembuka di menu, dan keterangan pilihan "Jalan kaki" dan "Tentang kampus". */
  readonly lede: string
  readonly walkNote: string
  readonly aboutNote: string
  readonly osm: OsmCampus
  readonly looks: ReadonlyArray<readonly [RegExp, Look]>
  /** Rupa gedung kampus yang tak ada di `looks` (bila kampus itu punya gaya umum); tanpa ini dipakai gaya ITB. */
  readonly campusLook?: Look
  readonly story: BuildingInfo
  readonly info: ReadonlyArray<readonly [RegExp, BuildingInfo]>
  /** Pandangan awal peta. */
  readonly home: { readonly x: number; readonly y: number; readonly heading: number; readonly elevation: number; readonly zoom: number }
  /** Tempat mulai jalan kaki (gerbang utama) dan arahnya dari utara (derajat). */
  readonly gate: { readonly x: number; readonly y: number; readonly heading: number }
  /** Jalan-jalan raya di sekitar kampus: lebih banyak pohon di tepinya, lebih banyak orang datang darinya. */
  readonly avenues: RegExp
  /** Gunung di cakrawala: [arah dari utara (°), jarak (km), tinggi di atas kampus (m), setengah lebar (km)]. */
  readonly peaks: ReadonlyArray<readonly [number, number, number, number]>
  /** Lambang di menu (SVG). */
  readonly emblem: string
}

export const sites: Record<SiteId, { readonly name: string; readonly load: () => Promise<Site> }> = {
  itb: { name: "ITB · Bandung", load: async () => (await import("./sites/itb.ts")).site },
  ub: { name: "Universitas Brawijaya · Malang", load: async () => (await import("./sites/ub.ts")).site }
}

export function siteIdOf(value: string | null | undefined): SiteId {
  const v = (value ?? "").toLowerCase()
  return v === "ub" || v === "brawijaya" ? "ub" : "itb"
}

export function infoIn(site: Site, b: Building): BuildingInfo | null {
  for (const [re, info] of site.info) if (re.test(b.name)) return info
  return null
}
