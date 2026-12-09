/**
 * Gedung-gedung kampus sebagai gambar tinta, dari tapak OSM-nya dalam ukuran asli (meter): dinding per lantai,
 * jendela, pintu, dan atapnya menurut gayanya (`campus.ts`):
 *   tumpang  gedung kampus ITB: atap sirap bertingkat (lis miring, jendela atap, atap pelana-perisai);
 *   labtek   lis atap sirap di tiap lantai, lantai dasar berkaca di antara tiang gelap (Labtek V–XI);
 *   aula     Aula Barat/Timur: beranda bertiang kayu, atap tumpang, atap atas yang bubungannya melengkung naik di ujung;
 *   salman   Masjid Salman: aula persegi bersirip beton, atap datar cekung, menara ramping;
 *   sabuga   Sasana Budaya Ganesha; tajug  masjid beratap limas bertingkat; rumah  atap genteng/asbes; datar  atap dak.
 */
import { Drawing, mix, palette, type Vertex } from "../render/pixi3d/assets/primitives.ts"
import { hashOf, type Building } from "./campus.ts"
import { insetRing, nearestOnRing, onRect, rectCorners, type Rect } from "./geo.ts"
import { along, CELL_M, flat, isConvex, lit, P, wall } from "./ink.ts"
import type { Door } from "./walk.ts"
import type { Xy } from "./types.ts"

const ink = palette.ink
const glass = 0xa9c6dd, glassDark = 0x8fb0c8, sirap = 0x5c4a3e, genteng = 0xb5654a, teak = 0x8a6440
const plinthBright = 0xcfd0c8, plinthDark = 0xa3a59d
/** Dinding kampus: putih gading. */
const campusWall: readonly [number, number] = [0xf5f1e7, 0xd3cab6]
const houseWalls: ReadonlyArray<readonly [number, number]> = [
  [0xf6efdc, 0xd8ccae], [0xf2e6c2, 0xd4c193], [0xe4ecdc, 0xbccab0], [0xe2eaf0, 0xb6c4cf], [0xf3e1d6, 0xd3b9a8], [0xf1f0ea, 0xcfcdc2]
]
const roofOf = (c: number) => ({ light: mix(c, 0xffffff, 0.42), dark: mix(c, 0xffffff, 0.22) })

/** Titik pada persegi gedung (u sepanjang, v melintang, m) setinggi z. */
const R = (r: Rect, u: number, v: number, z: number): Vertex => {
  const [x, y] = onRect(r, u, v)
  return P(x, y, z)
}
/** Warna bidang atap yang turun ke arah (u, v) persegi `r`. */
const slopeColor = (r: Rect, du: number, dv: number, color: number) => {
  const c = Math.cos(r.angle), s = Math.sin(r.angle), nx = du * c - dv * s, ny = du * s + dv * c
  const { light, dark } = roofOf(color)
  return lit(light, dark, nx, ny)
}

// ------------------------------------------------------------------ roofs on a building's rectangle

/** Atap perisai (limasan) dari lis setinggi ze ke bubungan zr; persegi dibesarkan `grow` m. */
function hipRoof(d: Drawing, r: Rect, grow: number, ze: number, zr: number, color: number) {
  const L = r.length / 2 + grow, W = r.width / 2 + grow, k = Math.max(0, L - W)
  d.face([R(r, -L, -W, ze), R(r, L, -W, ze), R(r, k, 0, zr), R(r, -k, 0, zr)], slopeColor(r, 0, -1, color), 1)
  d.face([R(r, L, W, ze), R(r, -L, W, ze), R(r, -k, 0, zr), R(r, k, 0, zr)], slopeColor(r, 0, 1, color), 1)
  d.face([R(r, L, -W, ze), R(r, L, W, ze), R(r, k, 0, zr)], slopeColor(r, 1, 0, color), 1)
  d.face([R(r, -L, W, ze), R(r, -L, -W, ze), R(r, -k, 0, zr)], slopeColor(r, -1, 0, color), 1)
  if (k > 0) d.line([R(r, -k, 0, zr), R(r, k, 0, zr)], 1.3)
}

/** Atap pelana-perisai (julang ngapak sederhana): perisai dengan segitiga tegak kecil di ujung bubungan. */
function gabletRoof(d: Drawing, r: Rect, grow: number, ze: number, zr: number, color: number) {
  const L = r.length / 2 + grow, W = r.width / 2 + grow
  const k = Math.min(L - W * 0.25, Math.max(L - W, L * 0.45)), g = W * 0.3, zg = ze + (zr - ze) * (1 - g / W)
  for (const s of [-1, 1] as const) {
    d.face([R(r, -L, s * W, ze), R(r, L, s * W, ze), R(r, k, s * g, zg), R(r, -k, s * g, zg)], slopeColor(r, 0, s, color), 1)
    d.face([R(r, -k, s * g, zg), R(r, k, s * g, zg), R(r, k, 0, zr), R(r, -k, 0, zr)], slopeColor(r, 0, s, color), 0.6)
    d.face([R(r, s * L, -W, ze), R(r, s * L, W, ze), R(r, s * k, g, zg), R(r, s * k, -g, zg)], slopeColor(r, s, 0, color), 1)
    d.face([R(r, s * k, -g, zg), R(r, s * k, g, zg), R(r, s * k, 0, zr)], mix(teak, 0xffffff, 0.55), 1)
  }
  d.line([R(r, -k, 0, zr), R(r, k, 0, zr)], 1.5)
}

/** Lis atap miring (atap tumpang) dari persegi luar setinggi zo ke persegi dalam setinggi zi. */
function skirt(d: Drawing, r: Rect, outGrow: number, zo: number, inGrow: number, zi: number, color: number) {
  const o = rectCorners(r, outGrow), i = rectCorners(r, inGrow)
  const dirs: ReadonlyArray<readonly [number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]]
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4
    d.face([P(o[k]![0], o[k]![1], zo), P(o[j]![0], o[j]![1], zo), P(i[j]![0], i[j]![1], zi), P(i[k]![0], i[k]![1], zi)], slopeColor(r, dirs[k]![0], dirs[k]![1], color), 1)
  }
}

/** Dinding tegak sekeliling persegi (dibesarkan `grow`) dari z0 ke z1. */
function rectWalls(d: Drawing, r: Rect, grow: number, z0: number, z1: number, colors: readonly [number, number], width = 1) {
  const c = rectCorners(r, grow)
  for (let k = 0; k < 4; k++) wall(d, c[k]!, c[(k + 1) % 4]!, z0, z1, colors[0], colors[1], width)
}

// ------------------------------------------------------------------ walls, windows and doors on the footprint

function walls(d: Drawing, ring: ReadonlyArray<Xy>, z0: number, z1: number, colors: readonly [number, number], width = 1.1) {
  for (let i = 0; i < ring.length; i++) wall(d, ring[i]!, ring[(i + 1) % ring.length]!, z0, z1, colors[0], colors[1], width)
}

/** Jendela tiap lantai di tiap sisi yang cukup panjang: daun selebar `w` m tiap `pitch` m, dari ambang ke kepala. */
/** Where lit windows go for the night (a drawing of their own, shown after dusk), or null. */
let lights: Drawing | null = null
let lightSeed = 0
export function drawLightsInto(d: Drawing | null) {
  lights = d
  lightSeed = 0
}
const warm = [0xffe2a0, 0xffd27a, 0xfff0c8]
function light(p0: Xy, p1: Xy, z0: number, z1: number) {
  if (!lights) return
  const h = Math.sin(++lightSeed * 12.9898) * 43758.5453
  const f = h - Math.floor(h)
  if (f > 0.62) return
  lights.face([P(p0[0], p0[1], z0), P(p1[0], p1[1], z0), P(p1[0], p1[1], z1), P(p0[0], p0[1], z1)], warm[Math.floor(f * 30) % 3]!, 0)
}

function windows(d: Drawing, ring: ReadonlyArray<Xy>, floors: ReadonlyArray<number>, o: { w: number; pitch: number; sill: number; head: number; color: number; band?: boolean }) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!, l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < o.w + 1.2) continue
    const n = Math.max(1, Math.floor((l - 1.2) / o.pitch)), start = (l - (n - 1) * o.pitch) / 2
    for (const f of floors) {
      if (o.band && n > 2) {
        // one band of glass with mullions: lighter on long facades
        const s0 = start - o.w / 2, s1 = start + (n - 1) * o.pitch + o.w / 2
        const p0 = along(a, b, s0), p1 = along(a, b, s1)
        d.face([P(p0[0], p0[1], f + o.sill), P(p1[0], p1[1], f + o.sill), P(p1[0], p1[1], f + o.head), P(p0[0], p0[1], f + o.head)], o.color, 0.6)
        for (let k = 0; k < n; k++) light(along(a, b, start + (k - 0.5) * o.pitch, 0.1), along(a, b, start + (k + 0.5) * o.pitch, 0.1), f + o.sill, f + o.head)
        for (let k = 1; k < n; k++) {
          const q = along(a, b, start + (k - 0.5) * o.pitch, 0.06)
          d.line([P(q[0], q[1], f + o.sill), P(q[0], q[1], f + o.head)], 0.5, ink, 0.7)
        }
        continue
      }
      for (let k = 0; k < n; k++) {
        const s = start + k * o.pitch, p0 = along(a, b, s - o.w / 2), p1 = along(a, b, s + o.w / 2)
        d.face([P(p0[0], p0[1], f + o.sill), P(p1[0], p1[1], f + o.sill), P(p1[0], p1[1], f + o.head), P(p0[0], p0[1], f + o.head)], o.color, 0.55)
        light(along(a, b, s - o.w / 2, 0.1), along(a, b, s + o.w / 2, 0.1), f + o.sill, f + o.head)
      }
    }
  }
}

/** Pintu (bukaan gelap dengan daun kayu) di titik `at` pada tepi tapak, lebar `w` dan tinggi `h` m, dari lantai `z`. */
function door(d: Drawing, ring: ReadonlyArray<Xy>, at: Xy, w: number, h: number, z: number) {
  const { edge } = nearestOnRing(at[0], at[1], ring)
  const a = ring[edge]!, b = ring[(edge + 1) % ring.length]!, l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const s = Math.max(w / 2 + 0.2, Math.min(l - w / 2 - 0.2, Math.hypot(at[0] - a[0], at[1] - a[1])))
  const p0 = along(a, b, s - w / 2, 0.06), p1 = along(a, b, s + w / 2, 0.06)
  d.face([P(p0[0], p0[1], z), P(p1[0], p1[1], z), P(p1[0], p1[1], z + h), P(p0[0], p0[1], z + h)], 0x68726c, 1)
  const m0 = along(a, b, s - w / 2 + 0.1, 0.1), m1 = along(a, b, s + w / 2 - 0.1, 0.1)
  d.face([P(m0[0], m0[1], z), P(m1[0], m1[1], z), P(m1[0], m1[1], z + h - 0.15), P(m0[0], m0[1], z + h - 0.15)], mix(teak, 0xffffff, 0.15), 0.6)
  const c = along(a, b, s, 0.12)
  d.line([P(c[0], c[1], z), P(c[0], c[1], z + h - 0.15)], 0.6)
  // a step before it
  const q0 = along(a, b, s - w / 2 - 0.3, 0), q1 = along(a, b, s + w / 2 + 0.3, 0), q2 = along(a, b, s + w / 2 + 0.3, 0.7), q3 = along(a, b, s - w / 2 - 0.3, 0.7)
  if (z > 0.1) {
    d.face([P(q0[0], q0[1], z), P(q1[0], q1[1], z), P(q2[0], q2[1], z), P(q3[0], q3[1], z)], plinthBright, 0.6)
    d.face([P(q3[0], q3[1], 0), P(q2[0], q2[1], 0), P(q2[0], q2[1], z), P(q3[0], q3[1], z)], plinthDark, 0.6)
  }
}

const floorStep = (b: Building) => (b.eave - b.base) / Math.max(1, b.levels)
const floorsOf = (b: Building, from = 0) => {
  const step = floorStep(b)
  return Array.from({ length: Math.max(0, b.levels - from) }, (_, i) => b.base + (i + from) * step)
}

// ------------------------------------------------------------------ the styles

export function drawBuilding(d: Drawing, b: Building, doorAt?: Door) {
  const ring = b.footprint, r = b.rect
  const house = !b.campus && (b.style === "rumah" || b.kind === "rumah" || b.kind === "toko" || b.kind === "lain")
  const colors = b.look?.wall ?? (house ? houseWalls[Math.floor(hashOf(b.id) * houseWalls.length)]! : campusWall)
  const doorWidth = b.campus ? (b.area > 600 ? 2.4 : 1.8) : 1.1, doorHeight = b.campus ? 2.6 : 2.1
  // the plinth
  if (b.base > 0.05) walls(d, ring, 0, b.base, [plinthBright, plinthDark], 0.8)
  switch (b.style) {
    case "aula": return aula(d, b, doorAt)
    case "labtek": return labtek(d, b, doorAt)
    case "salman": return salman(d, b, doorAt)
    case "modern": return modern(d, b, doorAt)
    case "limas": return limas(d, b, doorAt)
    case "perpus": return perpus(d, b, doorAt)
    case "cc": return campusCentre(d, b, doorAt)
    default: break
  }
  walls(d, ring, b.base, b.eave, colors)
  const floors = floorsOf(b), fk = Math.min(1, floorStep(b) / b.storey)
  if (house) windows(d, ring, floors, { w: 1.1, pitch: 3.2, sill: 0.9 * fk, head: 2.2 * fk, color: 0xc9dbe4 })
  else if (b.style === "sabuga") windows(d, ring, [b.base], { w: 2.2, pitch: 4, sill: 0.4, head: b.eave - b.base - 1.2, color: glass, band: true })
  else windows(d, ring, floors, { w: 1.8, pitch: 3, sill: 0.95 * fk, head: 2.75 * fk, color: glass, band: b.style === "datar" })
  for (const f of floors.slice(1)) d.line([...ring, ring[0]!].map(([x, y]) => P(x, y, f)), 0.5, ink, 0.45)
  if (doorAt) door(d, ring, doorAt.at, doorWidth, doorHeight, b.base)
  const rise = b.top - b.eave
  switch (b.style) {
    case "rumah": {
      const color = hashOf(b.id * 7 + 3) < 0.68 ? genteng : 0x8d9aa3
      flat(d, ring, b.eave, mix(colors[1], 0x000000, 0.05), 0)
      hipRoof(d, r, 0.55, b.eave, b.top, color)
      break
    }
    case "sabuga": {
      // a broad, low roof following the hall's own outline, and a raised clerestory over the stage and seats
      const inset = Math.min(14, r.width * 0.16), zs = b.eave + rise * 0.55
      const outer = insetRing(ring, -1.2), inner = insetRing(ring, inset)
      const roof = 0x6d6258
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length, a = outer[i]!, e = outer[j]!
        const dx = e[0] - a[0], dy = e[1] - a[1], l = Math.hypot(dx, dy) || 1
        const { light, dark } = roofOf(roof)
        d.face([P(a[0], a[1], b.eave - 0.3), P(e[0], e[1], b.eave - 0.3), P(inner[j]![0], inner[j]![1], zs), P(inner[i]![0], inner[i]![1], zs)], lit(light, dark, dy / l, -dx / l), i % 3 === 0 ? 0.8 : 0.3)
      }
      d.line([...outer, outer[0]!].map(([x, y]) => P(x, y, b.eave - 0.3)), 1.2)
      walls(d, inner, zs, zs + 2.4, [0xe8e4da, 0xc9c2b2], 0.9)
      windows(d, inner, [zs], { w: 2.2, pitch: 3.2, sill: 0.4, head: 1.9, color: glassDark, band: true })
      flat(d, insetRing(inner, 0.3), zs + 2.4, mix(roof, 0xffffff, 0.3), 1)
      break
    }
    case "tumpang": {
      flat(d, ring, b.eave, 0xd8d3c6, 0)
      const zs = b.eave + Math.min(1.8, rise * 0.22), band = Math.min(1.4, rise * 0.15)
      skirt(d, r, 1.5, b.eave - 0.3, -1.0, zs, b.look?.roof ?? sirap)
      rectWalls(d, r, -1.0, zs, zs + band, colors, 0.8)
      const c = rectCorners(r, -1.0)
      for (let k = 0; k < 4; k++) {
        const a = c[k]!, e = c[(k + 1) % 4]!, l = Math.hypot(e[0] - a[0], e[1] - a[1])
        for (let s = 1.6; s < l - 1; s += 2.4) {
          const p0 = along(a, e, s - 0.7), p1 = along(a, e, s + 0.7)
          d.face([P(p0[0], p0[1], zs + band * 0.2), P(p1[0], p1[1], zs + band * 0.2), P(p1[0], p1[1], zs + band * 0.8), P(p0[0], p0[1], zs + band * 0.8)], glassDark, 0.4)
        }
      }
      gabletRoof(d, r, -0.4, zs + band, b.top, b.look?.roof ?? sirap)
      break
    }
    case "tajug": {
      flat(d, ring, b.eave, 0xd8d3c6, 0)
      const z1 = b.eave + rise * 0.42
      skirt(d, r, 1.2, b.eave, -r.width * 0.22, z1, b.look?.roof ?? sirap)
      rectWalls(d, r, -r.width * 0.22, z1, z1 + 1, colors, 0.8)
      hipRoof(d, r, -r.width * 0.2, z1 + 1, b.top - 0.8, b.look?.roof ?? sirap)
      const top = onRect(r, 0, 0)
      d.line([P(top[0], top[1], b.top - 0.8), P(top[0], top[1], b.top)], 1.6, 0xc9a54a)
      break
    }
    default: {
      // a flat concrete roof behind a parapet
      walls(d, ring, b.eave, b.eave + 0.9, [0xeeebe3, 0xcfcbc0], 0.9)
      const inner = insetRing(ring, 0.25)
      flat(d, inner, b.eave + 0.6, 0xd6d4cc, 0.5)
      if (b.area > 150 && b.campus) {
        // a water tank and a stair head on the roof
        const [x, y] = onRect(r, r.length * 0.25, 0)
        d.cylinder(x / CELL_M, -y / CELL_M, 0.32, (b.eave + 0.6) * 10, 14, 0x9fb3bf, 0xc6d4dc, 0.8, 12)
      }
    }
  }
}

/** Aula Barat dan Aula Timur (Maclaine Pont, 1920): beranda bertiang, atap tumpang dan atap atas yang bubungannya melengkung naik. */
function aula(d: Drawing, b: Building, doorAt?: Door) {
  const r = b.rect, L = r.length / 2, W = r.width / 2, z0 = b.base, ve = b.eave
  // the verandah floor and its posts all round, 4.5 m to the eave
  const inset = 0.7, pitch = 3.6
  const hallIn = Math.min(4.2, W * 0.26)
  const posts: Array<Xy> = []
  for (const s of [-1, 1]) for (let u = -L + inset; u <= L - inset + 0.01; u += (2 * (L - inset)) / Math.round((2 * (L - inset)) / pitch)) posts.push(onRect(r, u, s * (W - inset)))
  for (const s of [-1, 1]) for (let v = -W + inset + pitch; v < W - inset - 0.5; v += pitch) posts.push(onRect(r, s * (L - inset), v))
  for (const [x, y] of posts) d.line([P(x, y, z0), P(x, y, ve)], 2.4, teak)
  // the hall's walls, rising behind the verandah to the clerestory
  const hz = ve + 3.2
  rectWalls(d, r, -hallIn, z0, hz, campusWall, 1.1)
  const hc = rectCorners(r, -hallIn)
  for (let k = 0; k < 4; k++) {
    const a = hc[k]!, e = hc[(k + 1) % 4]!, l = Math.hypot(e[0] - a[0], e[1] - a[1])
    for (let s = 2.2; s < l - 1.5; s += 3.6) {
      const p0 = along(a, e, s - 0.8), p1 = along(a, e, s + 0.8)
      d.face([P(p0[0], p0[1], z0 + 0.9), P(p1[0], p1[1], z0 + 0.9), P(p1[0], p1[1], z0 + 3.4), P(p0[0], p0[1], z0 + 3.4)], glass, 0.6)
    }
  }
  if (doorAt) door(d, b.footprint, doorAt.at, 2.6, 2.9, z0)
  // the verandah's skirt roof, from its eave up to the hall
  skirt(d, r, 0.3, ve, -hallIn, hz, sirap)
  // the clerestory and the lower tier
  const cz = hz + 1.6
  rectWalls(d, r, -hallIn - 0.4, hz, cz, campusWall, 0.9)
  const t1 = cz + (b.top - cz) * 0.38
  const lowIn = hallIn - 0.6, upIn = W * 0.55
  skirt(d, r, -lowIn, cz, -upIn, t1, sirap)
  // the band between the tiers, then the upper tier: steep slopes, a ridge sweeping up to both gable ends
  const bz = t1 + 1.2
  rectWalls(d, r, -upIn - 0.3, t1, bz, [0xe8e0cf, 0xc9bda5], 0.8)
  const L2 = L - 1.2, W2 = W - upIn + 0.8, sweep = Math.min(6, b.top * 0.24), ridgeZ = b.top - sweep
  const ridge = (u: number) => ridgeZ + sweep * (u / L2) ** 6
  const n = 12
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < n; i++) {
      const u0 = -L2 + (2 * L2 * i) / n, u1 = -L2 + (2 * L2 * (i + 1)) / n
      d.face([R(r, u0, s * W2, bz), R(r, u1, s * W2, bz), R(r, u1, 0, ridge(u1)), R(r, u0, 0, ridge(u0))], slopeColor(r, 0, s, sirap), i === 0 || i === n - 1 ? 1 : 0.35)
    }
    // the gable end: timber, with a lattice
    d.face([R(r, s * L2, -W2, bz), R(r, s * L2, W2, bz), R(r, s * L2, 0, ridge(s * L2))], mix(teak, 0xffffff, 0.5), 1.1)
    for (const k of [-0.5, 0, 0.5]) d.line([R(r, s * (L2 + 0.03), k * W2, bz), R(r, s * (L2 + 0.03), k * W2, bz + (ridge(s * L2) - bz) * (1 - Math.abs(k)))], 0.6, ink, 0.6)
    // the finials at the ridge's tips
    d.line([R(r, s * L2, 0, ridge(s * L2)), R(r, s * (L2 + 1.2), 0, ridge(s * L2) + 1.2)], 1.5)
  }
  d.line(Array.from({ length: 25 }, (_, i) => { const u = -L2 + (2 * L2 * i) / 24; return R(r, u, 0, ridge(u)) }), 1.7)
  // red-painted bargeboards along the upper roof's eaves
  for (const s of [-1, 1]) d.line([R(r, -L2, s * W2, bz), R(r, L2, s * W2, bz)], 1.3, 0xa8443a)
  // the cross roof over the middle of the hall, its ridge across the building, horned at both ends (as in the photos)
  const cw = Math.min(L2 * 0.4, W2 * 1.1), cv = W2 + 1.2, crest = b.top + 1.5, cSweep = sweep * 0.9
  const cross = (v: number) => crest - cSweep + cSweep * (Math.abs(v) / cv) ** 6
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < 8; i++) {
      const v0 = -cv + (2 * cv * i) / 8, v1 = -cv + (2 * cv * (i + 1)) / 8
      d.face([R(r, s * cw, v0, bz), R(r, s * cw, v1, bz), R(r, 0, v1, cross(v1)), R(r, 0, v0, cross(v0))], slopeColor(r, s, 0, sirap), i === 0 || i === 7 ? 1 : 0.35)
    }
    d.face([R(r, -cw, s * cv, bz), R(r, cw, s * cv, bz), R(r, 0, s * cv, cross(s * cv))], mix(teak, 0xffffff, 0.5), 1.1)
    d.line([R(r, -cw, s * cv, bz), R(r, 0, s * (cv + 0.6), cross(s * cv) + 0.4), R(r, cw, s * cv, bz)], 1.4, 0xa8443a)
  }
  d.line(Array.from({ length: 17 }, (_, i) => { const v = -cv + (2 * cv * i) / 16; return R(r, 0, v, cross(v)) }), 1.6)
}

/** Labtek: lantai dasar berkaca di antara tiang gelap, lantai atas putih berjendela, lis sirap di tiap lantai, atap bertingkat. */
function labtek(d: Drawing, b: Building, doorAt?: Door) {
  const ring = b.footprint, r = b.rect, z0 = b.base
  const step = floorStep(b), fk = Math.min(1, step / b.storey), g = z0 + step
  // the ground floor: glass set back behind dark columns
  const inner = insetRing(ring, 1.2)
  walls(d, inner, z0, g, [0xdfe8ec, 0xa9bcc6], 0.9)
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, e = ring[(i + 1) % ring.length]!, l = Math.hypot(e[0] - a[0], e[1] - a[1])
    const n = Math.max(1, Math.round(l / 4.2))
    for (let k = 0; k <= n; k++) {
      const p = along(a, e, (l * k) / n, -0.25)
      // the ground floor's columns: rough river stone (batu kali), thick
      d.cylinder(p[0] / CELL_M, -p[1] / CELL_M, 0.16, z0 * 10, (g - z0) * 10, 0x6f6a63, 0x948e85, 0.7, 8)
    }
  }
  if (doorAt) door(d, inner, doorAt.at, 2.4, Math.min(2.7, g - z0 - 0.1), z0)
  // the upper floors
  walls(d, ring, g, b.eave, campusWall)
  windows(d, ring, floorsOf(b, 1), { w: 1.9, pitch: 2.6, sill: 0.9 * fk, head: 2.7 * fk, color: glass, band: true })
  // a skirt of shingles at every floor, the Labteks' signature
  for (let z = g; z < b.eave - 0.5; z += step) skirt(d, r, 1.5, z, 0.05, z + Math.min(1.1, step * 0.28), sirap)
  // the roof: a wide skirt, a clerestory, a gablet roof
  flat(d, ring, b.eave, 0xd8d3c6, 0)
  const zs = b.eave + 1.4
  skirt(d, r, 1.8, b.eave - 0.3, -1.4, zs, sirap)
  rectWalls(d, r, -1.4, zs, zs + 1.4, campusWall, 0.8)
  const c = rectCorners(r, -1.4)
  for (let k = 0; k < 4; k++) {
    const a = c[k]!, e = c[(k + 1) % 4]!, l = Math.hypot(e[0] - a[0], e[1] - a[1])
    for (let s = 1.6; s < l - 1; s += 2.2) {
      const p0 = along(a, e, s - 0.7), p1 = along(a, e, s + 0.7)
      d.face([P(p0[0], p0[1], zs + 0.3), P(p1[0], p1[1], zs + 0.3), P(p1[0], p1[1], zs + 1.1), P(p0[0], p0[1], zs + 1.1)], glassDark, 0.4)
    }
  }
  const zt = zs + 1.4
  skirt(d, r, -0.6, zt, -2.6, zt + 1.4, sirap)
  twinGables(d, r, -2.2, zt + 1.3, b.top + 2.5)
}

/**
 * Atap atas Labtek Kembar: dua atap pelana sejajar sepanjang gedung, tiap ujungnya segitiga runcing yang
 * menjorok dan ujung bubungannya mencuat (seperti di foto Labtek V–VIII), lis papan merah.
 */
function twinGables(d: Drawing, r: Rect, grow: number, ze: number, zr: number) {
  const L = r.length / 2 + grow, W = r.width / 2 + grow, half = W / 2
  for (const c of [-half, half]) {
    const v0 = c - half - 0.4, v1 = c + half + 0.4
    const ridge = (u: number) => zr + 2.2 * (Math.abs(u) / (L + 1.4)) ** 8
    const n = 10
    for (const [side, edge] of [[-1, v0], [1, v1]] as const) {
      for (let i = 0; i < n; i++) {
        const u0 = -L - 1.4 + ((2 * L + 2.8) * i) / n, u1 = -L - 1.4 + ((2 * L + 2.8) * (i + 1)) / n
        const e0 = Math.abs(u0) > L ? ze + (Math.abs(u0) - L) * 0.9 : ze, e1 = Math.abs(u1) > L ? ze + (Math.abs(u1) - L) * 0.9 : ze
        d.face([R(r, u0, edge, e0), R(r, u1, edge, e1), R(r, u1, c, ridge(u1)), R(r, u0, c, ridge(u0))], slopeColor(r, 0, side, sirap), i === 0 || i === n - 1 ? 1 : 0.3)
      }
      d.line(Array.from({ length: n + 1 }, (_, i) => { const u = -L - 1.4 + ((2 * L + 2.8) * i) / n; return R(r, u, edge, Math.abs(u) > L ? ze + (Math.abs(u) - L) * 0.9 : ze) }), 1.4, 0xa8443a)
    }
    for (const s of [-1, 1] as const) {
      const u = s * (L + 1.4), tip = ridge(u)
      // the gable: timber boards in the triangle, red bargeboards rising to the upswept tip
      d.face([R(r, s * L, v0 + 0.6, ze + 0.4), R(r, s * L, v1 - 0.6, ze + 0.4), R(r, s * L, c, tip - 2.6)], mix(teak, 0xffffff, 0.45), 0.9)
      d.line([R(r, u, v0, ze + 1.3), R(r, u, c, tip), R(r, u, v1, ze + 1.3)], 1.8, 0xa8443a)
      for (const k of [-0.5, 0, 0.5]) d.line([R(r, s * L, c + k * half, ze + 0.4), R(r, s * L, c + k * half * 0.4, ze + (tip - ze) * (1 - Math.abs(k)) * 0.8)], 0.6, ink, 0.6)
    }
    d.line(Array.from({ length: 21 }, (_, i) => { const u = -L - 1.4 + ((2 * L + 2.8) * i) / 20; return R(r, u, c, ridge(u)) }), 1.5)
  }
}

/** Masjid Salman (Achmad Noe'man, 1972): aula persegi bersirip beton di atas podium, atap datar yang melengkung naik di tepinya, menara ramping. */
function salman(d: Drawing, b: Building, doorAt?: Door) {
  const r = b.rect, z0 = 0.9, top = b.eave
  const concrete: readonly [number, number] = [0xf1f0ec, 0xcac7c0]
  // the podium and the hall
  rectWalls(d, r, 0, 0, z0, [plinthBright, plinthDark], 0.9)
  flat(d, rectCorners(r, 0), z0, 0xe9e7e1, 0.7)
  const hall = -2.2, c = rectCorners(r, hall)
  rectWalls(d, r, hall, z0, top, concrete, 1.2)
  for (let k = 0; k < 4; k++) {
    const a = c[k]!, e = c[(k + 1) % 4]!, l = Math.hypot(e[0] - a[0], e[1] - a[1])
    // timber panels low, glass high, concrete fins over both
    const p0 = along(a, e, 0.3), p1 = along(a, e, l - 0.3)
    d.face([P(p0[0], p0[1], z0 + 1.2), P(p1[0], p1[1], z0 + 1.2), P(p1[0], p1[1], z0 + 5.2), P(p0[0], p0[1], z0 + 5.2)], 0xb08356, 0.7)
    d.face([P(p0[0], p0[1], z0 + 5.6), P(p1[0], p1[1], z0 + 5.6), P(p1[0], p1[1], top - 0.5), P(p0[0], p0[1], top - 0.5)], glass, 0.6)
    for (let s = 0.6; s < l; s += 1.2) {
      const q = along(a, e, s, 0.35)
      d.line([P(q[0], q[1], z0), P(q[0], q[1], top)], 1.1, 0xe6e4de)
    }
  }
  if (doorAt) door(d, rectCorners(r, hall), doorAt.at, 3.2, 3, z0)
  // the roof: a thin slab, low in the middle and turned up at its cantilevered edges
  const o = rectCorners(r, 1.6), m = rectCorners(r, hall - 0.2), i = rectCorners(r, -r.width * 0.3)
  const dirs: ReadonlyArray<readonly [number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]]
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4
    d.face([P(m[k]![0], m[k]![1], top), P(m[j]![0], m[j]![1], top), P(o[j]![0], o[j]![1], top + 2.2), P(o[k]![0], o[k]![1], top + 2.2)], 0xc2bfb7, 0.8)
    d.face([P(o[k]![0], o[k]![1], top + 2.2), P(o[j]![0], o[j]![1], top + 2.2), P(o[j]![0], o[j]![1], top + 2.7), P(o[k]![0], o[k]![1], top + 2.7)], 0xf3f2ee, 1)
    d.face([P(o[k]![0], o[k]![1], top + 2.7), P(o[j]![0], o[j]![1], top + 2.7), P(i[j]![0], i[j]![1], top + 1.1), P(i[k]![0], i[k]![1], top + 1.1)], slopeColor(r, -dirs[k]![0], -dirs[k]![1], 0xe7e5df), 1)
  }
  flat(d, i, top + 1.1, 0xd4d2cb, 0.8)
  // the minaret: a slender square shaft at the corner of the plaza
  const [mx, my] = onRect(r, -r.length / 2 + 1.6, -r.width / 2 + 1.6), s = 1.3
  const shaft: ReadonlyArray<Xy> = [[mx - s, my - s], [mx + s, my - s], [mx + s, my + s], [mx - s, my + s]]
  walls(d, shaft, 0, b.top - 4, concrete, 1)
  for (const [x, y] of shaft) d.line([P(x, y, 0), P(x, y, b.top - 4)], 0.5, ink, 0.5)
  const cap: ReadonlyArray<Xy> = shaft.map(([x, y]) => [mx + (x - mx) * 1.4, my + (y - my) * 1.4])
  walls(d, cap, b.top - 4, b.top - 3.2, concrete, 0.8)
  flat(d, cap, b.top - 3.2, 0xe9e7e1, 0.8)
  const tip: ReadonlyArray<Xy> = shaft.map(([x, y]) => [mx + (x - mx) * 0.45, my + (y - my) * 0.45])
  walls(d, tip, b.top - 3.2, b.top, concrete, 0.7)
  flat(d, tip, b.top, 0xe9e7e1, 0.6)
}

// ------------------------------------------------------------------ the styles matched to photos (data/looks.ts)

/** Gedung modern beratap datar (CAS, CRCS, CADL, CIBE, Labtek X/XI, SBM…): jendela pita, lis lantai, dan pernik dari fotonya. */
function modern(d: Drawing, b: Building, doorAt?: Door) {
  const ring = b.footprint, r = b.rect, look = b.look
  const colors = look?.wall ?? campusWall
  walls(d, ring, b.base, b.eave, colors)
  const floors = floorsOf(b), fk = Math.min(1, floorStep(b) / b.storey)
  windows(d, ring, floors, { w: 1.8, pitch: 2.6, sill: 0.9 * fk, head: 2.7 * fk, color: glassDark, band: true })
  for (const f of floors.slice(1)) d.line([...ring, ring[0]!].map(([x, y]) => P(x, y, f)), 0.7, ink, 0.5)
  if (doorAt) door(d, ring, doorAt.at, 2.4, 2.7, b.base)
  const top = b.eave, hi = b.base + floorStep(b) * Math.max(1, Math.floor(b.levels / 2))
  for (const s of [-1, 1] as const) {
    const L = r.length / 2, W = r.width / 2
    if (look?.screen) {
      // a perforated metal screen over the upper floors, a little out from the wall
      d.face([R(r, -L * 0.8, s * (W + 0.5), hi), R(r, L * 0.8, s * (W + 0.5), hi), R(r, L * 0.8, s * (W + 0.5), top + 0.8), R(r, -L * 0.8, s * (W + 0.5), top + 0.8)], s < 0 ? 0xb9bfc3 : 0x9aa1a6, 1)
      for (let u = -L * 0.8 + 1.2; u < L * 0.8; u += 1.2) d.line([R(r, u, s * (W + 0.55), hi), R(r, u, s * (W + 0.55), top + 0.8)], 0.4, 0x6b7378, 0.6)
      for (let z = hi + 1.3; z < top + 0.8; z += 1.3) d.line([R(r, -L * 0.8, s * (W + 0.55), z), R(r, L * 0.8, s * (W + 0.55), z)], 0.4, 0x6b7378, 0.6)
    }
    if (look?.fins) for (let u = -L + 1.4; u < L - 1; u += 1.6) d.face([R(r, u, s * W, b.base + floorStep(b)), R(r, u, s * (W + 0.7), b.base + floorStep(b)), R(r, u, s * (W + 0.7), top), R(r, u, s * W, top)], 0xf6f6f2, 0.5)
    if (look?.band) d.face([R(r, -L, s * (W + 0.05), b.base), R(r, -L * 0.55, s * (W + 0.05), b.base), R(r, -L * 0.55, s * (W + 0.05), top), R(r, -L, s * (W + 0.05), top)], look.band, 0.8)
  }
  if (look?.glassStrip) {
    const L = r.length / 2, W = r.width / 2
    d.face([R(r, -L * 0.15, -W - 0.15, b.base + 2), R(r, L * 0.15, -W - 0.15, b.base + 2), R(r, L * 0.15, -W - 0.15, top + 0.8), R(r, -L * 0.15, -W - 0.15, top + 0.8)], 0x3f6eae, 0.8)
  }
  // the parapet and the flat roof, with a stair head and a water tank
  walls(d, ring, b.eave, b.eave + 1.1, [mix(colors[0], 0xffffff, 0.2), colors[1]], 0.9)
  flat(d, insetRing(ring, 0.25), b.eave + 0.7, 0xcfccc4, 0.5)
  const [hx, hy] = onRect(r, -r.length * 0.2, 0), head = rectCorners({ ...r, cx: hx, cy: hy, length: Math.min(8, r.length * 0.2), width: Math.min(6, r.width * 0.4) }, 0)
  for (let k = 0; k < 4; k++) wall(d, head[k]!, head[(k + 1) % 4]!, b.eave + 0.7, b.eave + 3.4, 0xe9e7e1, 0xbebab0, 0.8)
  flat(d, head, b.eave + 3.4, 0xd8d5cd, 0.8)
}

/** Atap limas bertritisan lebar (GKU Timur, Oktagon, TVST, PLN, Basic Science), genteng atau seng berwarna. */
function limas(d: Drawing, b: Building, doorAt?: Door) {
  const ring = b.footprint, r = b.rect, look = b.look
  const colors = look?.wall ?? campusWall
  walls(d, ring, b.base, b.eave, colors)
  const floors = floorsOf(b), fk = Math.min(1, floorStep(b) / b.storey)
  windows(d, ring, floors, { w: 1.6, pitch: 2.8, sill: 0.95 * fk, head: 2.6 * fk, color: glass, band: true })
  for (const f of floors.slice(1)) d.line([...ring, ring[0]!].map(([x, y]) => P(x, y, f)), 0.6, ink, 0.45)
  if (look?.band) walls(d, ring, b.eave - Math.min(2.4, floorStep(b) * 0.7), b.eave, [look.band, mix(look.band, 0x000000, 0.18)], 0.6)
  if (doorAt) door(d, ring, doorAt.at, 2.4, 2.7, b.base)
  flat(d, ring, b.eave, 0xd8d3c6, 0)
  const color = look?.roof ?? 0x9c4a30
  if (ring.length <= 4 || !isConvex(ring)) {
    hipRoof(d, r, 1.8, b.eave, b.top, color)
    // a tower's roof in tiers, each over a short band of wall, and a spire (Rektorat UB)
    let z = b.top - 0.6, k = 1
    for (let t = 0; t < (look?.tiers ?? 0); t++) {
      k *= 0.58
      const rr = { ...r, length: Math.max(4, r.length * k), width: Math.max(4, r.width * k) }
      const z1 = z + 3.4, z2 = z1 + Math.min(rr.width * 0.32, 4.5)
      rectWalls(d, rr, 0, z, z1, colors, 0.8)
      hipRoof(d, rr, 1.4, z1, z2, color)
      z = z2 - 0.4
    }
    if (look?.spire) {
      const [sx, sy] = onRect(r, 0, 0)
      d.line([P(sx, sy, z), P(sx, sy, z + 7)], 1.5, 0x55585b)
    }
    return
  }
  // an outline with more corners (the octagons): a roof following it, from wide eaves up to a short ridge
  const outer = insetRing(ring, -1.8), inner = insetRing(ring, Math.max(0.5, r.width / 2 - 1.2))
  const { light, dark } = roofOf(color)
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length, a = outer[i]!, e = outer[j]!, dx = e[0] - a[0], dy = e[1] - a[1], l = Math.hypot(dx, dy) || 1
    d.face([P(a[0], a[1], b.eave), P(e[0], e[1], b.eave), P(inner[j]![0], inner[j]![1], b.top), P(inner[i]![0], inner[i]![1], b.top)], lit(light, dark, dy / l, -dx / l), 1)
  }
  flat(d, inner, b.top, mix(color, 0xffffff, 0.3), 0.8)
}

/** Perpustakaan Pusat: lantai-lantai bertangga mundur, berlapis panel aluminium abu-abu, alas batu gelap. */
function perpus(d: Drawing, b: Building, doorAt?: Door) {
  const ring = b.footprint, look = b.look
  const colors = look?.wall ?? [0xd9dcde, 0xa3a9ae] as const
  const step = floorStep(b)
  walls(d, ring, b.base, b.base + step, [0x6a6660, 0x4f4b46])
  if (doorAt) door(d, ring, doorAt.at, 3, Math.min(3, step - 0.2), b.base)
  for (let i = 1; i < b.levels; i++) {
    const z0 = b.base + i * step, z1 = z0 + step, inner = insetRing(ring, (i - 1) * 3)
    walls(d, inner, z0, z1, colors, 1)
    // the cladding's bands and a strip of dark glass per floor
    windows(d, inner, [z0], { w: 2, pitch: 2.4, sill: step * 0.35, head: step * 0.62, color: 0x5d6e7a, band: true })
    d.line([...inner, inner[0]!].map(([x, y]) => P(x, y, z0 + step * 0.2)), 0.5, ink, 0.5)
    flat(d, inner, z1, 0xc6c9cb, 0.6)
  }
  const last = insetRing(ring, (b.levels - 2) * 3)
  walls(d, last, b.eave, b.eave + 1.1, colors, 0.9)
}

/** Campus Center Barat/Timur: podium batu kali bertangga, dinding putih berkaca, tiang ramping, atap pelat putih tipis yang melayang lebar. */
function campusCentre(d: Drawing, b: Building, doorAt?: Door) {
  const ring = b.footprint, r = b.rect
  walls(d, ring, 0, b.base, [0x77716a, 0x58534d], 1)
  flat(d, insetRing(ring, -2), b.base, 0xe6e3dc, 0.6)
  const inner = insetRing(ring, 1.5)
  walls(d, inner, b.base, b.eave, [0xf6f6f3, 0xd6d4ce])
  windows(d, inner, floorsOf(b), { w: 2.4, pitch: 3.2, sill: 0.3, head: floorStep(b) - 0.4, color: glass, band: true })
  if (doorAt) door(d, inner, doorAt.at, 3, 3, b.base)
  // slender white columns round the edge, under the roof's overhang
  const c = rectCorners(r, 1.2)
  for (let k = 0; k < 4; k++) {
    const a = c[k]!, e = c[(k + 1) % 4]!, l = Math.hypot(e[0] - a[0], e[1] - a[1])
    for (let s = 0; s <= l + 0.01; s += l / Math.max(1, Math.round(l / 4.5))) {
      const p = along(a, e, s, 0)
      d.cylinder(p[0] / CELL_M, -p[1] / CELL_M, 0.07, b.base * 10, (b.eave - b.base) * 10, 0xf7f7f4, 0xd9d8d2, 0.6, 8)
    }
  }
  // the roof: a thin white slab reaching well beyond the walls
  const slab = rectCorners(r, 3)
  for (let k = 0; k < 4; k++) wall(d, slab[k]!, slab[(k + 1) % 4]!, b.eave, b.eave + 0.6, 0xfbfbf8, 0xd3d2cc, 1)
  flat(d, slab, b.eave + 0.6, 0xeeede8, 0.8)
  flat(d, slab, b.eave, 0xd9d8d2, 0)
}
