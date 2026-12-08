/**
 * Menggambar dalam meter ke model tinta (`Drawing`): satuan lantainya petak 3,92 m dan tingginya 10 px
 * per meter, skala yang sama dengan orang 1,7 m (lihat `itb-kit.ts`). Sumbu peta: x ke timur, y ke utara;
 * di model, u ke timur dan v ke selatan.
 */
import { Drawing, mix, palette, type Vertex } from "../render/pixi3d/assets/primitives.ts"
import { CELL_M, PX } from "../render/pixi3d/assets/itb-kit.ts"
import type { Xy } from "./types.ts"

export { CELL_M, PX }
export const P = (x: number, y: number, z: number): Vertex => [x / CELL_M, -y / CELL_M, z * PX]
/** Kebalikan `P` di lantai: titik model (u, v) ke meter. */
export const toMetres = (u: number, v: number): Xy => [u * CELL_M, -v * CELL_M]

/** Arah cahaya di bidang peta (dari barat daya, kiri layar pada sudut kamera awal). */
const light: Xy = (() => {
  const x = -0.55, y = -0.83, l = Math.hypot(x, y)
  return [x / l, y / l]
})()
/** Warna dinding yang menghadap (nx, ny): terang ke arah cahaya, gelap membelakanginya. */
export const lit = (bright: number, dark: number, nx: number, ny: number) => mix(bright, dark, (1 - (nx * light[0] + ny * light[1])) / 2)

const cross = (o: Xy, a: Xy, b: Xy) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
const signedArea = (p: ReadonlyArray<Xy>) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length]![1] - p[(i + 1) % p.length]![0] * a[1], 0) / 2
export const isConvex = (p: ReadonlyArray<Xy>) => {
  const sign = Math.sign(signedArea(p))
  for (let i = 0; i < p.length; i++) if (cross(p[i]!, p[(i + 1) % p.length]!, p[(i + 2) % p.length]!) * sign < -1e-6) return false
  return true
}

/** Segitiga-segitiga sebuah poligon sederhana (potong telinga). */
export function earcut(points: ReadonlyArray<Xy>): Array<[Xy, Xy, Xy]> {
  const p = signedArea(points) > 0 ? [...points] : [...points].reverse()
  const out: Array<[Xy, Xy, Xy]> = []
  const inTri = (q: Xy, a: Xy, b: Xy, c: Xy) => cross(a, b, q) >= -1e-9 && cross(b, c, q) >= -1e-9 && cross(c, a, q) >= -1e-9
  let guard = 0
  while (p.length > 3 && guard++ < 10000) {
    let clipped = false
    for (let i = 0; i < p.length; i++) {
      const a = p[(i + p.length - 1) % p.length]!, b = p[i]!, c = p[(i + 1) % p.length]!
      if (cross(a, b, c) <= 1e-9) continue
      if (p.some((q) => q !== a && q !== b && q !== c && inTri(q, a, b, c))) continue
      out.push([a, b, c])
      p.splice(i, 1)
      clipped = true
      break
    }
    if (!clipped) {
      // a degenerate outline: fan what is left
      for (let i = 1; i + 1 < p.length; i++) out.push([p[0]!, p[i]!, p[i + 1]!])
      return out
    }
  }
  if (p.length === 3) out.push([p[0]!, p[1]!, p[2]!])
  return out
}

/** Bidang mendatar setinggi `z` (m) seluas poligon `ring`; garis tepinya setebal `width` (0: tanpa garis). */
export function flat(d: Drawing, ring: ReadonlyArray<Xy>, z: number, color: number, width = 1, edge = palette.ink) {
  if (ring.length < 3) return
  if (isConvex(ring)) {
    d.face(ring.map(([x, y]) => P(x, y, z)), color, width, edge)
    return
  }
  for (const [a, b, c] of earcut(ring)) d.face([P(a[0], a[1], z), P(b[0], b[1], z), P(c[0], c[1], z)], color, 0)
  if (width > 0) d.line([...ring, ring[0]!].map(([x, y]) => P(x, y, z)), width, edge)
}

/** Dinding tegak dari a ke b, dari z0 ke z1 (m), diwarnai menurut arahnya. Cincin berlawanan arah jarum jam: luar di kanan. */
export function wall(d: Drawing, a: Xy, b: Xy, z0: number, z1: number, bright: number, dark: number, width = 1) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy)
  if (l < 0.05 || z1 - z0 < 0.01) return
  d.face([P(a[0], a[1], z0), P(b[0], b[1], z0), P(b[0], b[1], z1), P(a[0], a[1], z1)], lit(bright, dark, dy / l, -dx / l), width)
}

/** Titik sejauh `s` m sepanjang ruas a→b, keluar `out` m dari dindingnya. */
export const along = (a: Xy, b: Xy, s: number, out = 0.04): Xy => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1
  return [a[0] + (dx / l) * s + (dy / l) * out, a[1] + (dy / l) * s - (dx / l) * out]
}
