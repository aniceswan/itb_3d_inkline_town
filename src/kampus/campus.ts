/**
 * Gedung-gedung kampus seperti yang digambar dan dipakai simulasi: tapak OSM, tinggi dari jumlah lantainya,
 * gaya atap, dan pintunya ke jaringan jalan setapak (lihat `walk.ts`).
 * Semua dalam meter, skala asli: satu lantai kampus 4 m, satu lantai rumah 3,2 m, orang 1,7 m.
 */
import { lookOf, type Look } from "./data/looks.ts"
import { OSM_CAMPUS } from "./data/osm.ts"
import { areaOf, centroidOf, rectOf, wingsOf, type Rect } from "./geo.ts"
import type { BuildingKind, OsmBuilding, OsmCampus, Xy } from "./types.ts"

/** Cara sebuah gedung digambar (lihat `models.ts`). */
export type Style = "aula" | "labtek" | "salman" | "sabuga" | "tumpang" | "tajug" | "rumah" | "datar" | "modern" | "limas" | "perpus" | "cc" | "pelana" | "kubah"

export interface Building {
  readonly id: number
  readonly name: string
  /** Nama yang ditampilkan: namanya, atau jenisnya kalau tak bernama. */
  readonly label: string
  readonly kind: BuildingKind
  readonly campus: boolean
  readonly footprint: ReadonlyArray<Xy>
  readonly centre: Xy
  readonly rect: Rect
  /** Luas tapak (m²). */
  readonly area: number
  readonly levels: number
  /** Tinggi satu lantai, tinggi alas, tinggi dinding (lis atap) dan titik tertingginya (m). */
  readonly storey: number
  readonly base: number
  readonly eave: number
  readonly top: number
  readonly style: Style
  /** Sayap-sayap persegi tapaknya (gedung berbentuk L, T, U), atau persegi tapaknya saja. */
  readonly wings: ReadonlyArray<Rect>
  /** Rupa dari foto (data/looks.ts), bila ada. */
  readonly look: Look | null
}

export const kindLabel: Record<BuildingKind, string> = {
  kuliah: "Gedung kuliah & laboratorium", kampus: "Gedung kampus", kantin: "Kantin", masjid: "Masjid", perpustakaan: "Perpustakaan",
  kantor: "Kantor", aula: "Aula & gedung pertemuan", olahraga: "Sarana olahraga", asrama: "Asrama", bank: "Bank", klinik: "Klinik",
  sekolah: "Sekolah", rumah: "Rumah", toko: "Toko & usaha", lain: "Bangunan"
}

const defaultLevels: Record<BuildingKind, number> = {
  kuliah: 3, kampus: 2, kantin: 1, masjid: 1, perpustakaan: 4, kantor: 3, aula: 1, olahraga: 1, asrama: 3, bank: 2, klinik: 2,
  sekolah: 2, rumah: 1, toko: 2, lain: 1
}
/** Angka tetap dari id (untuk ragam yang sama setiap kali). */
export const hashOf = (n: number) => {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function styleOf(b: OsmBuilding, rect: Rect, fill: number, wings: ReadonlyArray<Rect> | null = null): Style {
  const name = b.n ?? ""
  if (/^Aula (Barat|Timur)/i.test(name)) return "aula"
  if (/^Labtek/i.test(name)) return "labtek"
  if (/Masjid Salman/i.test(name)) return "salman"
  if (/Sasana Budaya Ganesha|Sabuga/i.test(name)) return "sabuga"
  const squarish = fill > 0.82
  if (b.k === "masjid" && squarish && rect.length / rect.width < 1.6) return "tajug"
  if (b.c && squarish && rect.width >= 6 && rect.length < 110) return "tumpang"
  // the older campus buildings in L, T and U shapes: a shingled roof over each wing
  if (b.c && wings && wings.length > 1 && wings.every((w) => w.width >= 6 && w.width <= 24)) return "tumpang"
  if (!b.c && squarish && rect.width <= 16 && (b.k === "rumah" || b.k === "toko" || b.k === "lain" || b.k === "asrama")) return "rumah"
  return "datar"
}

function makeBuilding(b: OsmBuilding): Building {
  const rect = rectOf(b.p), area = Math.abs(areaOf(b.p)), fill = area / (rect.length * rect.width)
  const look = b.n ? lookOf(b.n) : null
  const parts = fill > 0.82 ? null : wingsOf(b.p, rect)
  const style = look?.style ?? styleOf(b, rect, fill, parts)
  const wings = parts ?? [rect]
  const campus = b.c === 1
  const residential = !campus && (b.k === "rumah" || b.k === "toko" || b.k === "lain")
  const levels = look?.levels ?? b.l ?? (b.k === "rumah" ? (hashOf(b.id) < 0.55 ? 1 : 2) : defaultLevels[b.k])
  const storey = residential ? 3.2 : style === "aula" ? 4.5 : style === "cc" ? 4.4 : style === "modern" ? 3.9 : 4
  const base = style === "cc" ? 1.6 : campus ? 0.45 : 0.25
  let eave = base + levels * storey
  let top: number
  switch (style) {
    case "aula": eave = 4.5; top = eave + 4 + rect.width * 0.42; break
    case "labtek": top = eave + 3.2 + Math.min(rect.width * 0.4, 10); break
    case "salman": eave = 10.5; top = 32; break
    case "sabuga": eave = 12; top = eave + Math.min(rect.width * 0.07, 10); break
    case "tumpang": top = eave + 1.6 + Math.min(Math.max(...wings.map((w) => w.width)) * 0.38, 9); break
    case "pelana": top = eave + rect.width * 0.2; break
    case "tajug": top = eave + Math.min(rect.width * 0.55, 10); break
    case "rumah": top = eave + Math.min(rect.width * 0.32, 4.5); break
    case "limas": top = eave + Math.min(rect.width * 0.14, 4.5); break
    case "modern": case "perpus": top = eave + 1.2; break
    case "cc": top = eave + 0.9; break
    case "kubah": eave = base + 2.6; top = base + Math.min(rect.width * 0.55, 7); break
    default: top = eave + 1
  }
  // A height in the map wins over the storeys' sum: it is the building's top.
  if (b.h && b.h > eave * 0.6 && !look?.ignoreHeight) {
    const scale = b.h / top
    eave *= scale
    top = b.h
  }
  const name = b.n ?? ""
  return {
    id: b.id, name, label: look?.label ?? (name || kindLabel[b.k]), kind: b.k, campus, footprint: b.p, centre: centroidOf(b.p), rect, area,
    levels, storey, base, eave, top, style, wings, look
  }
}

export interface Campus {
  readonly data: OsmCampus
  readonly buildings: ReadonlyArray<Building>
  readonly byId: ReadonlyMap<number, Building>
}

export function loadCampus(data: OsmCampus = OSM_CAMPUS): Campus {
  const buildings = data.buildings.map(makeBuilding)
  return { data, buildings, byId: new Map(buildings.map((b) => [b.id, b])) }
}
