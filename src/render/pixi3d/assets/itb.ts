/** ITB Ganesha campus buildings, drawn in the same ink as the rest of the town. */
import { U } from "../../../game/world/iso.ts"
import { Drawing, pale, palette, sides, type Vertex } from "./primitives.ts"
import { block, orient, stone, wood } from "./workshops.ts"
import { finishing, m } from "./itb-kit.ts"
import { AULA_FLAG_TOP, AULA_FLAGPOLE } from "./itb-campus.ts"
import type { BuildingOptions } from "./buildings.ts"

const plaster = [0xf6f1e6, 0xe8e0cf, 0xd9cfba] as const
const shingle = 0x5c4a3e
const timber = 0x7a5a3c

/** A strip of roof between a straight eave and a ridge that may sweep upwards at its ends.
 * Filled as thin quads with no outline (they need not be planar), then inked along its edges. */
function sweptSlope(d: Drawing, sign: 1 | -1, eaveU: number, eaveZ: number, ridgeU: number, ridge: (v: number) => number, from: number, to: number, color: number, n = 24) {
  const eave = (v: number): Vertex => [sign * eaveU, v, eaveZ]
  const top = (v: number): Vertex => [sign * ridgeU, v, ridge(v)]
  for (let i = 0; i < n; i++) {
    const v0 = from + (to - from) * i / n, v1 = from + (to - from) * (i + 1) / n
    d.face([eave(v0), eave(v1), top(v1)], color, 0)
    d.face([eave(v0), top(v1), top(v0)], color, 0)
  }
  // shingle courses: a few lines parallel to the eave
  for (const t of [0.33, 0.66]) {
    const pts: Vertex[] = []
    for (let i = 0; i <= n; i++) {
      const v = from + (to - from) * i / n, e = eave(v), r = top(v)
      pts.push([e[0] + (r[0] - e[0]) * t, v, e[2] + (r[2] - e[2]) * t])
    }
    d.line(pts, 0.6, palette.ink, 0.45)
  }
  d.line([eave(from), eave(to)], 1.2)
  d.line([eave(from), top(from)], 1.2)
  d.line([eave(to), top(to)], 1.2)
}

/** A vertical gable end at v, between the two eaves and the (swept) ridge, with timber lattice. */
function gableEnd(d: Drawing, v: number, eaveU: number, eaveZ: number, ridgeZ: number, lattice = true) {
  const pts: Vertex[] = [[-eaveU, v, eaveZ], [eaveU, v, eaveZ], [0, v, ridgeZ]]
  d.face(pts, pale(timber, 0.55), 1.1)
  if (!lattice) return
  const out = v > 0 ? 0.004 : -0.004
  for (let k = -3; k <= 3; k++) {
    const u = k * eaveU / 4
    const zTop = eaveZ + (ridgeZ - eaveZ) * (1 - Math.abs(u) / eaveU)
    if (zTop - eaveZ > 2) d.line([[u, v + out, eaveZ], [u, v + out, zTop]], 0.6, palette.ink, 0.6)
  }
  const z = eaveZ + (ridgeZ - eaveZ) * 0.4, w = eaveU * 0.6
  d.line([[-w, v + out, z], [w, v + out, z]], 0.6, palette.ink, 0.6)
}

/** Aula Barat, ITB: a long hall on a stone base, timber verandah posts, a skirt roof all round,
 * and a two-tier roof (Maclaine Pont, 1920). Proportions follow the Labtek reference models, whose roofs
 * share its language: a straight ridge that lifts only at its very ends. Local +v faces the road. */
export function makeAulaBarat(options: BuildingOptions = {}) {
  const d = new Drawing("townhall", "Aula Barat", "ITB's west hall: stone base, timber verandah, skirt roof and a two-tier roof whose straight ridge lifts at its ends.")
  d.asset.category = "buildings"
  d.asset.reference = { type: "building", kind: "townhall" }
  d.asset.footprint = 3
  if (options.plate !== false) d.plate(3)
  const detail = (options.fit ?? 1) > 0.6

  // andesite plinth (50 cm) and three front steps
  const base = 5
  block(d, 0, 0, 14 * U, 20 * U, 0, base, stone, 1)
  for (let i = 0; i < 3; i++) block(d, 0, (20.42 + (2 - i) * 0.84) * U, (6 - i * 0.5) * U, 0.42 * U, 0, (i + 1) * base / 3, stone, 0.7)

  // the hall, its walls rising behind the verandah to the clerestory
  const A = 10.5 * U, B = 17.5 * U, verandah = 42, iz = 56
  block(d, 0, 0, A, B, base, iz - base, plaster, 1.2)
  for (const side of sides) {
    const long = side === "right" || side === "backRight"
    const a = long ? A : B, span = long ? B : A
    const p = (s: number, h: number, out = 0.006) => d.wall(side, a, s, h, out)
    // a dark timber sill band and tall windows (2.2 m) in a regular rhythm
    d.line([p(-span, base + 8), p(span, base + 8)], 0.8, timber, 0.8)
    const step = 3.5 * U
    for (let s = -span + 2.5 * U; s <= span - 2.5 * U + 0.001; s += step) {
      if (side === "left" && Math.abs(s) < 3.5 * U) continue // the entrance
      d.face([p(s - 0.9 * U, base + 10), p(s + 0.9 * U, base + 10), p(s + 0.9 * U, base + 32), p(s - 0.9 * U, base + 32)], palette.glass, 0.8)
      d.line([p(s, base + 10, 0.01), p(s, base + 32, 0.01)], 0.5, palette.ink, 0.6)
    }
    if (side === "left") {
      // teak double doors, 2.6 m, under a glazed transom
      d.face([p(-2.6 * U, base), p(2.6 * U, base), p(2.6 * U, base + 26), p(-2.6 * U, base + 26)], pale(timber, 0.2), 1)
      d.line([p(0, base, 0.01), p(0, base + 26, 0.01)], 0.7)
      d.face([p(-2.6 * U, base + 27), p(2.6 * U, base + 27), p(2.6 * U, base + 32), p(-2.6 * U, base + 32)], palette.glass, 0.7)
    }
  }

  // the verandah: timber posts on the plinth all round, 3.7 m to the eave
  const postU = 12.8 * U, postV = 19.6 * U
  const post = (u: number, v: number) => block(d, u, v, 0.45 * U, 0.45 * U, base, verandah - base, wood, 0.6)
  for (let v = -postV; v <= postV + 0.001; v += postV / 5) { post(-postU, v); post(postU, v) }
  for (const u of [-postU / 2, 0, postU / 2]) { post(u, -postV); if (Math.abs(u) > 0.01) post(u, postV) }

  // the skirt roof all round, from the verandah eave up to the clerestory
  const ea = 14.2 * U, eb = 21.5 * U, ia = 9.6 * U, ib = 17 * U
  const sk = pale(shingle, 0.5), skShade = pale(shingle, 0.36)
  d.face([[-ea, eb, verandah], [ea, eb, verandah], [ia, ib, iz], [-ia, ib, iz]], sk, 1.1)
  d.face([[-ea, -eb, verandah], [ea, -eb, verandah], [ia, -ib, iz], [-ia, -ib, iz]], skShade, 1.1)
  d.face([[ea, -eb, verandah], [ea, eb, verandah], [ia, ib, iz], [ia, -ib, iz]], skShade, 1.1)
  d.face([[-ea, -eb, verandah], [-ea, eb, verandah], [-ia, ib, iz], [-ia, -ib, iz]], sk, 1.1)

  // the clerestory band with small panes
  const cz = iz, ch = 8
  block(d, 0, 0, ia, ib, cz, ch, plaster, 1)
  if (detail) for (const side of sides) {
    const long = side === "right" || side === "backRight", a = long ? ia : ib, span = long ? ib : ia
    for (let s = -span + 2 * U; s <= span - 2 * U + 0.001; s += 3 * U)
      d.face([d.wall(side, a, s - 0.8 * U, cz + 2, 0.006), d.wall(side, a, s + 0.8 * U, cz + 2, 0.006), d.wall(side, a, s + 0.8 * U, cz + 6, 0.006), d.wall(side, a, s - 0.8 * U, cz + 6, 0.006)], palette.glass, 0.5)
  }

  // the lower tier of the main roof: straight slopes, gabled ends
  const l1 = { eaveU: 11 * U, eaveZ: cz + ch, topU: 5.6 * U, topZ: cz + ch + 20, len: 18.5 * U }
  const roofLight = pale(shingle, 0.48), roofShade = pale(shingle, 0.32)
  for (const sign of [1, -1] as const)
    sweptSlope(d, sign, l1.eaveU, l1.eaveZ, l1.topU, () => l1.topZ, -l1.len, l1.len, sign > 0 ? roofShade : roofLight, 4)
  for (const v of [-l1.len, l1.len]) {
    d.face([[-l1.eaveU, v, l1.eaveZ], [l1.eaveU, v, l1.eaveZ], [l1.topU, v, l1.topZ], [-l1.topU, v, l1.topZ]], pale(timber, 0.55), 1.1)
  }
  // the band between the tiers, a lattice of short posts
  const band = l1.topZ + 6
  block(d, 0, 0, 5.4 * U, 17.6 * U, l1.eaveZ, band - l1.eaveZ, plaster, 0)
  for (const v of [-17.6 * U, 17.6 * U]) for (let k = -2; k <= 2; k++) d.line([[k * 2.2 * U, v + Math.sign(v) * 0.004, l1.topZ], [k * 2.2 * U, v + Math.sign(v) * 0.004, band]], 0.7, timber)

  // the upper tier: steep slopes and a ridge that sweeps up towards both gable ends
  const l2 = { eaveU: 7.2 * U, eaveZ: band - 1, len: 19.5 * U, ridgeZ: band + 26, sweep: 5 }
  const ridge = (v: number) => l2.ridgeZ + l2.sweep * (v / l2.len) ** 8
  for (const sign of [1, -1] as const)
    sweptSlope(d, sign, l2.eaveU, l2.eaveZ, 0, ridge, -l2.len, l2.len, sign > 0 ? roofShade : roofLight)
  d.line(Array.from({ length: 41 }, (_, i): Vertex => { const v = -l2.len + 2 * l2.len * i / 40; return [0, v, ridge(v)] }), 1.6)
  for (const v of [-l2.len, l2.len]) gableEnd(d, v, l2.eaveU, l2.eaveZ, ridge(v))
  // finials at the ridge tips
  for (const v of [-l2.len, l2.len]) d.line([[0, v, ridge(v)], [0, v + Math.sign(v) * 0.8 * U, ridge(v) + 4]], 1.4)

  // the flagpole on the lawn before the hall (its merah putih moves; see `itbMotion`)
  const [fu, fv] = AULA_FLAGPOLE
  block(d, fu, fv, m(0.3), m(0.3), 0, 1.5, stone, 0.7)
  d.line([[fu, fv, 1.5], [fu, fv, AULA_FLAG_TOP]], 1.3)
  return finishing(orient(d.asset, options.doors), verandah, options.fit ?? 1)
}
/** Aula Barat's eave (its verandah) and its highest point. */
export const AULA = { half: 14.2 * U, height: 42, top: 128 }

// ------------------------------------------------------------------ shared roof pieces

/** A ring of roof between an outer eave rectangle and a higher inner one (a skirt roof). */
function skirt(d: Drawing, outA: number, outB: number, outZ: number, inA: number, inB: number, inZ: number, light: number, dark: number, width = 1.1) {
  d.face([[-outA, outB, outZ], [outA, outB, outZ], [inA, inB, inZ], [-inA, inB, inZ]], light, width)
  d.face([[-outA, -outB, outZ], [outA, -outB, outZ], [inA, -inB, inZ], [-inA, -inB, inZ]], dark, width)
  d.face([[outA, -outB, outZ], [outA, outB, outZ], [inA, inB, inZ], [inA, -inB, inZ]], dark, width)
  d.face([[-outA, -outB, outZ], [-outA, outB, outZ], [-inA, inB, inZ], [-inA, -inB, inZ]], light, width)
}

/** The Labtek roof: hipped at both ends, with a small vertical gable (gablet) under the ridge ends,
 * crowned by two short upturned horns. All faces are planar: the gablet base lies on the long slopes.
 * e, b: eave half-width and half-length; r: ridge half-length; g: gablet half-width. */
function gabletRoof(d: Drawing, e: number, b: number, ze: number, r: number, zr: number, g: number, light: number, dark: number) {
  const zg = ze + (zr - ze) * (1 - g / e)
  for (const s of [1, -1] as const)
    d.face([[s * e, -b, ze], [s * e, b, ze], [s * g, r, zg], [0, r, zr], [0, -r, zr], [s * g, -r, zg]], s > 0 ? dark : light, 1.1)
  for (const t of [1, -1] as const) {
    d.face([[-e, t * b, ze], [e, t * b, ze], [g, t * r, zg], [-g, t * r, zg]], t > 0 ? light : dark, 1.1)
    // the gablet, with a timber lattice and horns at the apex
    d.face([[-g, t * r, zg], [g, t * r, zg], [0, t * r, zr]], pale(timber, 0.55), 1)
    const out = t * 0.004
    for (const k of [-0.5, 0, 0.5]) d.line([[k * g, t * r + out, zg], [k * g, t * r + out, zg + (zr - zg) * (1 - Math.abs(k))]], 0.6, palette.ink, 0.6)
    d.line([[0, t * r, zr], [0, t * (r + 0.9 * U), zr + 4]], 1.3)
  }
  // shingle courses along the long slopes
  for (const s of [1, -1] as const) for (const f of [0.35, 0.7]) {
    const u = s * (e + (g - e) * f), z = ze + (zg - ze) * f, v = b + (r - b) * f
    d.line([[u, -v, z], [u, v, z]], 0.6, palette.ink, 0.45)
  }
  d.line([[0, -r, zr], [0, r, zr]], 1.5)
}

function asset(d: Drawing, kind: "warehouse" | "chapel" | "townhall", size: number) {
  d.asset.category = "buildings"
  d.asset.reference = { type: "building", kind }
  d.asset.footprint = size
}

// ------------------------------------------------------------------ Labtek

/** Labtek, ITB's laboratory blocks: dark columns on an open ground floor, a white upper floor,
 * two skirt roofs and a gabled hip roof. Proportions (2:1 plan; skirts at ~0.45 and ~0.6 of the
 * height; straight ridge over ~80% of the length) are taken from the Labtek reference models. */
export function makeLabtek(options: BuildingOptions = {}) {
  const d = new Drawing("warehouse", "Labtek", "ITB laboratory block: open ground floor on dark columns, white upper floors, two skirt roofs and a gabled hip roof.")
  asset(d, "warehouse", 3)
  if (options.plate !== false) d.plate(3)
  const detail = (options.fit ?? 1) > 0.6
  const A = 11 * U, B = 19 * U, g = LABTEK.height, f1 = g + 36
  // the ground floor (4 m): recessed glazing behind a row of dark columns
  block(d, 0, 0, A - 1.2 * U, B - 1.2 * U, 0, g, [0xdfe7ea, 0xc9d6dc, 0xb8c7ce], 1)
  for (const s of [1, -1]) for (let k = 0; k <= 10; k++) d.cylinder(s * (A - 0.4 * U), -B + 0.4 * U + k * (2 * B - 0.8 * U) / 10, 0.45 * U, 0, g, 0x6a6d6c, 0x8a8d8c, 0.7, 10)
  for (const s of [1, -1]) for (const u of [-A / 2, 0, A / 2]) d.cylinder(u, s * (B - 0.4 * U), 0.45 * U, 0, g, 0x6a6d6c, 0x8a8d8c, 0.7, 10)
  // the upper floor (3.6 m): white walls with a band of windows
  block(d, 0, 0, A, B, g, f1 - g, plaster, 1.2)
  if (detail) for (const side of sides) {
    const long = side === "right" || side === "backRight", a = long ? A : B, span = long ? B : A
    for (let s = -span + 1.6 * U; s <= span - 1.6 * U + 0.001; s += 2.4 * U)
      d.face([d.wall(side, a, s - 0.9 * U, g + 9, 0.006), d.wall(side, a, s + 0.9 * U, g + 9, 0.006), d.wall(side, a, s + 0.9 * U, g + 27, 0.006), d.wall(side, a, s - 0.9 * U, g + 27, 0.006)], 0xa9c6dd, 0.6)
  }
  const light = pale(shingle, 0.48), dark = pale(shingle, 0.32)
  // the first skirt roof, the clerestory, the second skirt
  const c0 = f1 + 10, c1 = c0 + 10
  skirt(d, A + 2.6 * U, B + 2.6 * U, f1, A - 1 * U, B - 1 * U, c0, light, dark)
  block(d, 0, 0, A - 1 * U, B - 1 * U, c0, c1 - c0, plaster, 1)
  if (detail) for (const side of sides) {
    const long = side === "right" || side === "backRight", a = long ? A - 1 * U : B - 1 * U, span = long ? B - 1 * U : A - 1 * U
    for (let s = -span + 1.5 * U; s <= span - 1.5 * U + 0.001; s += 2.2 * U)
      d.face([d.wall(side, a, s - 0.8 * U, c0 + 2.5, 0.006), d.wall(side, a, s + 0.8 * U, c0 + 2.5, 0.006), d.wall(side, a, s + 0.8 * U, c1 - 2.5, 0.006), d.wall(side, a, s - 0.8 * U, c1 - 2.5, 0.006)], 0xa9c6dd, 0.5)
  }
  skirt(d, A + 0.8 * U, B + 0.8 * U, c1, A - 2.4 * U, B - 2.4 * U, c1 + 6, light, dark)
  // the main roof
  gabletRoof(d, A - 1.8 * U, B - 1.8 * U, c1 + 5, 13.5 * U, c1 + 36, 3.2 * U, light, dark)
  // the entrance on the road side: a porch and 2.6 m doors
  block(d, 0, B + 1.2 * U, 2.6 * U, 1.2 * U, 0, 1.5, stone, 0.7)
  d.face([[-2 * U, B - 1.2 * U + 0.004, 1.5], [2 * U, B - 1.2 * U + 0.004, 1.5], [2 * U, B - 1.2 * U + 0.004, 27.5], [-2 * U, B - 1.2 * U + 0.004, 27.5]], pale(timber, 0.25), 0.9)
  return finishing(orient(d.asset, options.doors), g, options.fit ?? 1)
}
/** Labtek's ground floor, and its highest point. */
export const LABTEK = { half: 19 * U, height: 40, top: 131 }

// ------------------------------------------------------------------ Masjid Salman

/** Masjid Salman ITB (Achmad Noe'man, 1972): a square hall on a podium, walled with slender concrete
 * fins over timber panels, under a flat roof whose cantilevered edges turn up like a shallow dish,
 * and a slender minaret set apart. Proportions from the Salman reference models. */
export function makeSalman(options: BuildingOptions = {}) {
  const d = new Drawing("church", "Masjid Salman", "ITB's mosque: square hall on a podium, concrete fins over timber panels, an upturned flat roof and a slender minaret.")
  asset(d, "chapel", 2)
  if (options.plate !== false) d.plate(2)
  const detail = (options.fit ?? 1) > 0.6
  const concrete = [0xf0efeb, 0xdedcd6, 0xcac7c0] as const
  const h0 = 6, h1 = SALMAN.height
  // the podium (60 cm) and the wide front stair
  block(d, 1 * U, 0.5 * U, 12.5 * U, 11.5 * U, 0, h0, concrete, 1)
  for (let i = 0; i < 4; i++) block(d, 1 * U, (12.35 + (3 - i) * 0.7) * U, (6 - i * 0.4) * U, 0.35 * U, 0, (i + 1) * h0 / 4, concrete, 0.6)
  // the minaret: a slender square shaft at the back corner, tied to the podium by a low wall
  const mu = -13 * U, mv = -12.6 * U, mh = 150
  block(d, mu, mv, 1.2 * U, 1.2 * U, 0, mh, concrete, 1)
  if (detail) {
    const at = ([u, v, h]: Vertex): Vertex => [u + mu, v + mv, h]
    for (const side of sides) for (const g of [-0.5 * U, 0.5 * U]) d.line([at(d.wall(side, 1.2 * U, g, 12, 0.004)), at(d.wall(side, 1.2 * U, g, mh - 12, 0.004))], 0.5, palette.ink, 0.5)
  }
  block(d, mu, mv, 1.6 * U, 1.6 * U, mh, 3, concrete, 0.8)
  block(d, mu, mv, 0.5 * U, 0.5 * U, mh + 3, 10, concrete, 0.6)
  // the hall: 5.4 m of fins over timber panels, glazing above
  const A = 10 * U, cu = 1 * U, cv = 0.5 * U
  block(d, cu, cv, A, A, h0, h1 - h0, concrete, 1.2)
  for (const side of sides) {
    const p = (s: number, h: number, out = 0.006): Vertex => { const [u, v, zz] = d.wall(side, A, s, h, out); return [u + cu, v + cv, zz] }
    d.face([p(-A, h0 + 16), p(A, h0 + 16), p(A, h0 + 40), p(-A, h0 + 40)], 0xb08356, 0.8)
    d.face([p(-A, h0 + 43), p(A, h0 + 43), p(A, h1 - 2), p(-A, h1 - 2)], palette.glass, 0.6)
    if (detail) for (let k = 0; k <= 12; k++) {
      const s = -A + (2 * A) * k / 12, [u, v] = p(s, 0, 0.25 * U)
      const across = side === "right" || side === "backRight"
      block(d, u, v, across ? 0.25 * U : 0.14 * U, across ? 0.14 * U : 0.25 * U, h0, h1 - h0, concrete, 0.5)
    }
    if (side === "left") d.face([p(-1.8 * U, h0, 0.3 * U), p(1.8 * U, h0, 0.3 * U), p(1.8 * U, h0 + 26, 0.3 * U), p(-1.8 * U, h0 + 26, 0.3 * U)], 0x7c5a3a, 0.8)
  }
  // the roof: a thin dish, low in the middle, turned up at its cantilevered edges
  const R = 13.5 * U, r = 6 * U, zIn = h1 + 2, zOut = h1 + 12, zLow = h1 + 8
  const sq = (a: number, h: number): Vertex[] => [[cu - a, cv - a, h], [cu + a, cv - a, h], [cu + a, cv + a, h], [cu - a, cv + a, h]]
  const top = sq(R, zOut), inner = sq(r, zIn), low = sq(R, zLow), wall = sq(A, h1)
  const shade = [0xe9e8e3, 0xd9d7d1, 0xe2e0da, 0xcfcdc6]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    d.face([wall[i]!, wall[j]!, low[j]!, low[i]!], 0xc2bfb7, 0.8)
    d.face([low[i]!, low[j]!, top[j]!, top[i]!], 0xf3f2ee, 1)
    d.face([top[i]!, top[j]!, inner[j]!, inner[i]!], shade[i]!, 1)
  }
  d.face(inner, 0xd4d2cb, 0.8)
  return finishing(orient(d.asset, options.doors), h1, options.fit ?? 1)
}
/** Masjid Salman's eave (the top of its hall walls) and its highest point. */
export const SALMAN = { half: 13.5 * U, height: 60, top: 164 }
