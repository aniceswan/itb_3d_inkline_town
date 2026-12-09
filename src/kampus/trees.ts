/**
 * Pohon kampus dalam ukuran asli, menurut jenis yang tampak di foto-foto kampus ITB (Wikimedia Commons, seri
 * "A2613-ITB": Boulevard, Plawid, Intel, Jacaranda, Kebun Botani):
 *   peneduh   mahoni/kenari di Boulevard dan jalan kampus: batang tinggi, tajuk bergerumbul;
 *   trembesi  ki hujan di taman: batang pendek bercabang, tajuk lebar seperti payung;
 *   cemara    Araucaria/pinus (Plawid, Intel): tiang tinggi lurus dengan dahan bersusun;
 *   palem     batang ramping dan pelepah yang melengkung;
 *   bunga     jacaranda (ungu), flamboyan (merah), tabebuya (merah muda) di antara pohon hijau.
 * Tajuk dibuat dari gerumbul bersisi-banyak yang permukaannya tak rata, diterangi dari barat daya seperti
 * gedungnya; warnanya dari palet kecil supaya model tetap ringan. Di tanah, bayangan tiap pohon.
 */
import { mix, type Drawing, type Vertex } from "../render/pixi3d/assets/primitives.ts"
import { P } from "./ink.ts"

export type TreeKind = "peneduh" | "trembesi" | "cemara" | "palem" | "bunga"

export interface Tree {
  readonly x: number
  readonly y: number
  /** Tinggi pohon dan jari-jari tajuknya (m). */
  readonly height: number
  readonly crown: number
  readonly kind: TreeKind
  /** 0–1, tetap untuk pohon ini: memilih warna, arah dan bentuk. */
  readonly seed: number
}

/** How trees are drawn: sides round a crown's clump, and whether trees have their kinds and many clumps. */
export interface TreeLook {
  readonly sides: number
  readonly variety: boolean
}

/** Ukuran khas tiap jenis: tinggi (m) dan nisbah jari-jari tajuk terhadap tinggi. */
export const treeSize: Record<TreeKind, { readonly height: readonly [number, number]; readonly crown: readonly [number, number] }> = {
  peneduh: { height: [13, 21], crown: [0.3, 0.38] },
  trembesi: { height: [11, 16], crown: [0.5, 0.65] },
  cemara: { height: [16, 26], crown: [0.13, 0.17] },
  palem: { height: [8, 13], crown: [0.28, 0.34] },
  bunga: { height: [8, 12], crown: [0.36, 0.44] }
}

// the palette: a few greens and blossoms, each in four shades (sunlit, lit, shaded, deep)
const greens = [0x5f8f45, 0x6d9a4c, 0x557f44, 0x7aa556]
const needles = 0x3f6b40
const fronds = 0x6f9b47
export const BOUGAINVILLEA = 3
const blossoms = [0xa98fd0, 0xd9653f, 0xe293b4, 0xc24f97]
const bark = [0x7a6552, 0x5e4c3d]
const SHADES = 4
const shadeOf = (base: number, level: number) => {
  // 0 sunlit … 3 deep
  const t = level / (SHADES - 1)
  return t < 0.34 ? mix(base, 0xf4f1c8, 0.28 - t * 0.5) : mix(base, 0x1d2e1f, (t - 0.34) * 0.62)
}

// the light, as for the buildings (ink.ts): from the south-west and high
const sun = (() => {
  const x = -0.55 * 0.62, y = -0.83 * 0.62, z = 0.78, l = Math.hypot(x, y, z)
  return [x / l, y / l, z / l] as const
})()
/** Shadows fall away from the sun, to the north-east. */
const shadowDir = [0.55, 0.83] as const

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/**
 * Gerumbul daun: bola pipih bersisi `n` yang permukaannya bergelombang, tiap sisi diwarnai menurut arah
 * hadapnya terhadap cahaya (dengan sedikit acak supaya tampak seperti daun), garis tinta di siluetnya.
 */
/** Gumpalan daun (atau bunga: `flower` indeks `blossoms`, 3 = bugenvil) yang disinari matahari. */
export function clump(d: Drawing, cx: number, cy: number, cz: number, r: number, rz: number, base: number, n: number, seed: number, flower = -1, outline = 0.8) {
  const lat = Math.max(3, Math.round(n / 2)), start = d.asset.faces.length
  const ring: Array<Array<[number, number, number]>> = []
  for (let j = 0; j <= lat; j++) {
    const phi = -Math.PI / 2 + (j / lat) * Math.PI, row: Array<[number, number, number]> = []
    for (let i = 0; i < n; i++) {
      const theta = (i / n) * Math.PI * 2 + seed * 6
      // the pole points stay put; the rest bulge in and out, the underside flatter
      const bump = j === 0 || j === lat ? 1 : 0.84 + hash(seed * 97 + i, j) * 0.32
      const flatten = phi < 0 ? 0.7 : 1
      row.push([cx + Math.cos(phi) * Math.cos(theta) * r * bump, cy + Math.cos(phi) * Math.sin(theta) * r * bump, cz + Math.sin(phi) * rz * bump * flatten])
    }
    ring.push(row)
  }
  for (let j = 0; j < lat; j++)
    for (let i = 0; i < n; i++) {
      const a = ring[j]![i]!, b = ring[j]![(i + 1) % n]!, c = ring[j + 1]![(i + 1) % n]!, e = ring[j + 1]![i]!
      const pts = j === 0 ? [a, c, e] : j === lat - 1 ? [a, b, e] : [a, b, c, e]
      // the outward normal, from the face's centre away from the clump's centre
      const m = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length, s[2] + p[2] / pts.length], [0, 0, 0])
      const nx = (m[0] - cx) / r, ny = (m[1] - cy) / r, nz = (m[2] - cz) / rz, nl = Math.hypot(nx, ny, nz) || 1
      const lightness = (nx * sun[0] + ny * sun[1] + nz * sun[2]) / nl
      const jitter = hash(seed * 31 + i, j * 7) - 0.5
      const level = Math.max(0, Math.min(SHADES - 1, Math.round((1 - lightness) * 1.6 + jitter * 1.2)))
      const color = flower >= 0 && hash(seed * 13 + i * 3, j) < 0.55 ? shadeOf(blossoms[flower]!, Math.min(level, 2)) : shadeOf(base, level)
      d.face(pts.map(([x, y, z]): Vertex => P(x, y, z)), color, 0)
    }
  if (outline > 0) d.volume(start, outline)
}

/** Batang meruncing bersisi lima, dari (x, y, z0) ke (tx, ty, z1). */
function trunk(d: Drawing, x: number, y: number, z0: number, tx: number, ty: number, z1: number, r0: number, r1: number) {
  const n = 5, start = d.asset.faces.length
  const at = (cx: number, cy: number, z: number, r: number) => Array.from({ length: n }, (_, i) => P(cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r, z))
  const lo = at(x, y, z0, r0), hi = at(tx, ty, z1, r1)
  for (let i = 0; i < n; i++) {
    const a = (((i + 0.5) / n) * Math.PI * 2)
    const facing = Math.cos(a) * sun[0] + Math.sin(a) * sun[1]
    d.face([lo[i]!, lo[(i + 1) % n]!, hi[(i + 1) % n]!, hi[i]!], facing > 0 ? bark[0]! : bark[1]!, 0)
  }
  d.volume(start, 0.9)
}

/** Bayangan pohon di tanah: elips gelap tembus pandang, bergeser menjauhi matahari. */
function shadow(d: Drawing, t: Tree, r: number, sides: number) {
  const off = t.height * 0.22, sx = t.x + shadowDir[0] * off, sy = t.y + shadowDir[1] * off
  const pts = Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2
    return P(sx + Math.cos(a) * r * 1.15, sy + Math.sin(a) * r * 0.9, 0.17)
  })
  d.face(pts, 0x33442f, 0, undefined, 0.2)
}

export function drawTree(d: Drawing, t: Tree, look: TreeLook) {
  const n = Math.max(5, look.sides), s = t.seed
  if (!look.variety) {
    // the light version: one trunk, one clump
    const top = t.height - t.crown * 0.7
    trunk(d, t.x, t.y, 0, t.x, t.y, top, 0.3, 0.2)
    clump(d, t.x, t.y, top, t.crown, t.crown * 0.75, greens[Math.floor(s * greens.length)]!, n, s)
    return
  }
  const kind = t.kind
  if (kind !== "palem") shadow(d, t, kind === "cemara" ? t.crown * 1.3 : t.crown, Math.min(10, n))
  if (kind === "cemara") return cemara(d, t, n)
  if (kind === "palem") return palem(d, t)
  const green = greens[Math.floor(s * greens.length)]!
  const flower = kind === "bunga" ? Math.floor(hash(s, 3) * blossoms.length) : -1
  if (kind === "trembesi") {
    // a short stout trunk forking into three limbs under a wide, flat-topped crown
    const fork = t.height * 0.32
    trunk(d, t.x, t.y, 0, t.x, t.y, fork, 0.55, 0.42)
    const k = n >= 8 ? 5 : 4, zc = t.height * 0.72
    for (let i = 0; i < k; i++) {
      const a = s * 9 + (i / k) * Math.PI * 2, rr = t.crown * (0.55 + hash(s, i) * 0.12)
      const cx = t.x + Math.cos(a) * rr, cy = t.y + Math.sin(a) * rr
      if (i % 2 === 0) trunk(d, t.x, t.y, fork - 0.4, t.x + Math.cos(a) * rr * 0.6, t.y + Math.sin(a) * rr * 0.6, zc - 1, 0.3, 0.14)
      clump(d, cx, cy, zc + hash(s, i + 9) * 1.2, t.crown * 0.52, t.crown * 0.26, green, n, s + i * 0.13)
    }
    clump(d, t.x, t.y, zc + 1.4, t.crown * 0.6, t.crown * 0.3, green, n, s + 0.71)
    return
  }
  // peneduh (mahoni, kenari) and the flowering trees: a tall trunk under a crown of clumps
  const clear = t.height * (kind === "bunga" ? 0.35 : 0.42), top = t.height - t.crown * 0.55
  trunk(d, t.x, t.y, 0, t.x, t.y, top - t.crown * 0.3, kind === "bunga" ? 0.25 : 0.38, 0.18)
  const k = n >= 10 ? 4 : 3
  for (let i = 0; i < k; i++) {
    const a = s * 11 + (i / k) * Math.PI * 2, rr = t.crown * 0.5
    const cz = clear + (top - clear) * (0.45 + hash(s, i + 4) * 0.35)
    const cx = t.x + Math.cos(a) * rr, cy = t.y + Math.sin(a) * rr
    d.line([P(t.x, t.y, clear + 0.5), P(cx * 0.7 + t.x * 0.3, cy * 0.7 + t.y * 0.3, cz)], 1.3, bark[1]!)
    clump(d, cx, cy, cz, t.crown * 0.58, t.crown * 0.5, green, n, s + i * 0.17, i === 0 ? flower : -1)
  }
  clump(d, t.x, t.y, top, t.crown * 0.66, t.crown * 0.55, green, n, s + 0.5, flower)
}

/** Araucaria: tiang lurus sampai pucuk, dahan bersusun mendatar yang makin kecil ke atas, ujungnya sedikit turun. */
function cemara(d: Drawing, t: Tree, n: number) {
  trunk(d, t.x, t.y, 0, t.x, t.y, t.height, 0.28, 0.06)
  const tiers = Math.round(6 + t.seed * 3), spokes = n >= 8 ? 8 : 6, low = t.height * 0.22
  for (let k = 0; k < tiers; k++) {
    const f = k / tiers, z = low + (t.height - low - 1.2) * f, r = t.crown * (1.05 - f * 0.8), start = d.asset.faces.length
    const tip = Array.from({ length: spokes * 2 }, (_, i) => {
      const a = (i / (spokes * 2)) * Math.PI * 2 + t.seed * 5 + k * 0.6, rr = i % 2 ? r * 0.45 : r
      return [t.x + Math.cos(a) * rr, t.y + Math.sin(a) * rr, z - (i % 2 ? 0.15 : 0.55)] as const
    })
    for (let i = 0; i < tip.length; i++) {
      const a = tip[i]!, b = tip[(i + 1) % tip.length]!
      const ang = ((i + 0.5) / tip.length) * Math.PI * 2 + t.seed * 5 + k * 0.6
      const level = Math.max(0, Math.min(SHADES - 1, Math.round(1.4 - (Math.cos(ang) * sun[0] + Math.sin(ang) * sun[1]) * 1.2)))
      d.face([P(t.x, t.y, z + 0.5), P(a[0], a[1], a[2]), P(b[0], b[1], b[2])], shadeOf(needles, level), 0)
    }
    d.volume(start, 0.7)
  }
  clump(d, t.x, t.y, t.height - 0.6, 0.5, 1.2, needles, 5, t.seed)
}

/** Palem: batang ramping agak condong, sembilan pelepah yang naik lalu melengkung turun. */
function palem(d: Drawing, t: Tree) {
  const lean = (t.seed - 0.5) * 1.2, tx = t.x + lean, ty = t.y + lean * 0.5, top = t.height
  trunk(d, t.x, t.y, 0, tx, ty, top, 0.22, 0.16)
  const fronds9 = 9, len = t.crown * 1.1
  for (let i = 0; i < fronds9; i++) {
    const a = t.seed * 7 + (i / fronds9) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a), wx = -uy * 0.55, wy = ux * 0.55
    const mid = [tx + ux * len * 0.5, ty + uy * len * 0.5, top + 0.9] as const
    const end = [tx + ux * len, ty + uy * len, top - 1.4] as const
    const facing = ux * sun[0] + uy * sun[1]
    const c = shadeOf(fronds, facing > 0.3 ? 0 : facing > -0.3 ? 1 : 2)
    d.face([P(tx, ty, top), P(mid[0] + wx, mid[1] + wy, mid[2] - 0.2), P(mid[0], mid[1], mid[2])], c, 0)
    d.face([P(tx, ty, top), P(mid[0], mid[1], mid[2]), P(mid[0] - wx, mid[1] - wy, mid[2] - 0.2)], shadeOf(fronds, Math.min(3, (facing > 0.3 ? 0 : 1) + 1)), 0)
    d.face([P(mid[0] + wx, mid[1] + wy, mid[2] - 0.2), P(end[0], end[1], end[2]), P(mid[0], mid[1], mid[2])], c, 0)
    d.face([P(mid[0], mid[1], mid[2]), P(end[0], end[1], end[2]), P(mid[0] - wx, mid[1] - wy, mid[2] - 0.2)], shadeOf(fronds, 2), 0)
    d.line([P(tx, ty, top), P(mid[0], mid[1], mid[2]), P(end[0], end[1], end[2])], 0.8, 0x41562f)
  }
}
