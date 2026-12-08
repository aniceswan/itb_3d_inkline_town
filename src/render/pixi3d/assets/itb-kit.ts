/**
 * The ITB campus's architecture as reusable ink parts, all to one human scale.
 *
 * Scale. Heights are authored in pixels and a walker is 17 px tall including its cap: 1 px = 10 cm,
 * so a person is 1.7 m. On the floor one cell is `floorScale / heightScale` = 39.2 px = 3.92 m, one
 * unit (`U`, a sixteenth of a cell) 24.5 cm. Everything a person touches is drawn to that scale:
 * doors 2.1–2.6 m, steps 16 cm, sills 0.9 m, railings 1 m, a house storey 3 m, a campus storey
 * 3.6–4 m. A plot is still the game's plot (a 3×3 plate is 11.3 m across), so the great campus
 * buildings (Aula Barat is 62 m long) are drawn shorter on the ground than they are, with their
 * storeys, openings and steps at full size.
 *
 * Every part is drawn in a building's own frame, +v towards the road (see `orient`).
 */
import type { KindId } from "../../../game/content/index.ts"
import { U } from "../../../game/world/iso.ts"
import { Drawing, pale, palette, sides, type InkAsset, type Side, type Vertex } from "./primitives.ts"
import { block } from "./workshops.ts"

// ------------------------------------------------------------------ scale

/** Pixels of height per metre (a walker is 17 px, 1.7 m). */
export const PX = 10
/** Cells per metre on the floor (a cell is 3.92 m). */
export const CELL_M = (32 * Math.SQRT2 * Math.cos(Math.PI / 6)) / PX
/** A length on the floor, in metres, as cells. */
export const m = (metres: number) => metres / CELL_M
/** A height, in metres, as pixels. */
export const hm = (metres: number) => metres * PX

/** Human dimensions, in pixels (1 px = 10 cm). */
export const person = {
  height: 17,
  door: 21,
  publicDoor: 26,
  houseStorey: 30,
  storey: 38,
  groundStorey: 40,
  sill: 9,
  head: 22,
  step: 1.6,
  rail: 10
} as const

// ------------------------------------------------------------------ palette

type Shades = readonly [top: number, left: number, right: number]
/** Lime-washed plaster, the campus's walls. */
export const plaster: Shades = [0xf6f1e6, 0xe8e0cf, 0xd9cfba]
/** Andesite: the stone of ITB's plinths and steps. */
export const andesite: Shades = [0xd6d6cf, 0xbfc0b8, 0xa9aba3]
/** Fair-faced concrete. */
export const concrete: Shades = [0xf0efeb, 0xdedcd6, 0xcac7c0]
/** Teak, for posts and doors. */
export const teak: Shades = [0xc49a6c, 0xa77d52, 0x8a6440]
/** Red brick. */
export const brick: Shades = [0xd99a7e, 0xc77d63, 0xb5654a]
/** Dark ironwood shingles (sirap), the roofs of the old campus. */
export const sirap = 0x5c4a3e
/** Clay roof tiles (genteng), the roofs of Bandung's houses. */
export const genteng = 0xb5654a
/** The blue-grey glass of the campus's windows. */
export const glassBlue = 0xa9c6dd
export const timber = 0x7a5a3c
export const doorTeak = 0x8a6440
export const shadow = 0x68726c

/** Two shades of a roof colour: the lit slope and the shaded one. */
export const roofShades = (c: number) => ({ light: pale(c, 0.48), dark: pale(c, 0.32) })

// ------------------------------------------------------------------ frames

/** Moves what `draw` adds by (du, dv, dz). */
export function shifted(d: Drawing, du: number, dv: number, dz: number, draw: () => void) {
  const f = d.asset.faces.length, s = d.asset.strokes.length
  draw()
  const move = ([u, v, z]: Vertex): Vertex => [u + du, v + dv, z + dz]
  for (const face of d.asset.faces.slice(f)) face.points = face.points.map(move)
  for (const stroke of d.asset.strokes.slice(s)) stroke.points = stroke.points.map(move)
}

/** Turns what `draw` adds a quarter at a time about (u, v): 1 turns +v to +u. */
export function turned(d: Drawing, quarters: number, draw: () => void, u = 0, v = 0) {
  const f = d.asset.faces.length, s = d.asset.strokes.length
  draw()
  const q = ((quarters % 4) + 4) % 4
  const turn = ([x, y, z]: Vertex): Vertex => {
    let a = x - u, b = y - v
    for (let i = 0; i < q; i++) [a, b] = [b, -a]
    return [a + u, b + v, z]
  }
  for (const face of d.asset.faces.slice(f)) face.points = face.points.map(turn)
  for (const stroke of d.asset.strokes.slice(s)) stroke.points = stroke.points.map(turn)
}

/**
 * Raises a finished model the way a building is finished: walls stand at full height from the start
 * (construction has built them), and all above `eave` (roofs, towers, chimneys) rises with `fit`.
 * Never flattened completely, so no face loses its area.
 */
export function finishing(asset: InkAsset, eave: number, fit: number): InkAsset {
  if (fit >= 1) return asset
  const k = Math.max(0.05, fit)
  const lower = ([u, v, z]: Vertex): Vertex => [u, v, z > eave ? eave + (z - eave) * k : z]
  for (const face of asset.faces) face.points = face.points.map(lower)
  for (const stroke of asset.strokes) stroke.points = stroke.points.map(lower)
  return asset
}

/** Sets the catalogue fields of a building model. */
export function building(d: Drawing, kind: KindId, size: number) {
  d.asset.category = "buildings"
  d.asset.reference = { type: "building", kind }
  d.asset.footprint = size
}

// ------------------------------------------------------------------ walls

const isLong = (side: Side) => side === "right" || side === "backRight"

/** A point on a side of an a×b box centred at (cu, cv). */
export function wallPoint(side: Side, cu: number, cv: number, a: number, b: number, along: number, z: number, out = 0.006): Vertex {
  switch (side) {
    case "right": return [cu + a + out, cv + along, z]
    case "backRight": return [cu - a - out, cv + along, z]
    case "left": return [cu + along, cv + b + out, z]
    case "backLeft": return [cu + along, cv - b - out, z]
  }
}
/** Half the length of a side of an a×b box. */
export const span = (side: Side, a: number, b: number) => (isLong(side) ? b : a)

/** A flat rectangle on a wall, from `s0` to `s1` along it and `z0` to `z1` up it. */
export function pane(d: Drawing, side: Side, cu: number, cv: number, a: number, b: number, s0: number, s1: number, z0: number, z1: number, color: number, width = 0.8, out = 0.006) {
  const p = (s: number, z: number) => wallPoint(side, cu, cv, a, b, s, z, out)
  d.face([p(s0, z0), p(s1, z0), p(s1, z1), p(s0, z1)], color, width)
}

export interface Openings {
  /** Height of the sill and the head, in pixels above the floor of each storey. */
  sill?: number
  head?: number
  /** Window width and spacing along the wall, in cells. */
  width?: number
  pitch?: number
  /** Heights of the floors that have windows. */
  floors?: ReadonlyArray<number>
  glass?: number
  /** Keep clear of this many cells either side of the middle of these sides (a door is there). */
  clear?: Partial<Record<Side, number>>
  /** Sides without windows. */
  blind?: ReadonlyArray<Side>
  /** Draw a mullion. */
  mullion?: boolean
}

/** Rows of windows on every side of an a×b box at (cu, cv). */
export function windows(d: Drawing, cu: number, cv: number, a: number, b: number, o: Openings = {}) {
  const sill = o.sill ?? person.sill, head = o.head ?? person.head, w = (o.width ?? m(1.2)) / 2
  const pitch = o.pitch ?? m(2.4), glass = o.glass ?? palette.glass
  for (const side of sides) {
    if (o.blind?.includes(side)) continue
    const half = span(side, a, b), n = Math.max(1, Math.floor((2 * half - m(0.6)) / pitch))
    for (let i = 0; i < n; i++) {
      const s = -((n - 1) * pitch) / 2 + i * pitch
      const clear = o.clear?.[side]
      if (clear !== undefined && Math.abs(s) < clear + w) continue
      for (const floor of o.floors ?? [0]) {
        pane(d, side, cu, cv, a, b, s - w, s + w, floor + sill, floor + head, glass, 0.8)
        if (o.mullion !== false) d.line([wallPoint(side, cu, cv, a, b, s, floor + sill, 0.01), wallPoint(side, cu, cv, a, b, s, floor + head, 0.01)], 0.5, palette.ink, 0.6)
      }
    }
  }
}

/**
 * A door on the +v face of an a×b box at (cu, cv): a frame, one or two leaves that swing out with
 * `open`, and a dark opening behind them. Width and height in cells and pixels.
 */
export function door(d: Drawing, cu: number, cv: number, b: number, width: number, height: number, color = doorTeak, open = 0, double = width > m(1.2), z = 0) {
  const front = cv + b
  const w = width / 2, angle = Math.max(0, Math.min(1, open)) * Math.PI / 3
  d.face([[cu - w, front + 0.005, z], [cu + w, front + 0.005, z], [cu + w, front + 0.005, z + height], [cu - w, front + 0.005, z + height]], shadow, 1.1)
  const leaves = double ? [-1, 1] : [-1]
  for (const sign of leaves) {
    const leafW = double ? w : 2 * w
    const hinge = cu + sign * w
    const leaf = (t: number, h: number): Vertex => [hinge - sign * t * leafW * Math.cos(angle), front + 0.01 + t * leafW * Math.sin(angle), z + h]
    d.face([leaf(0, 0), leaf(1, 0), leaf(1, height), leaf(0, height)], color, 0.8)
    d.line([leaf(0.82, height * 0.45), leaf(0.82, height * 0.52)], 0.8)
    d.line([leaf(0.15, height * 0.7), leaf(0.85, height * 0.7)], 0.4, palette.ink, 0.5)
  }
}

/** A plinth of stone under an a×b box, with steps up to the door on +v. */
export function plinth(d: Drawing, cu: number, cv: number, a: number, b: number, h: number, colors: Shades = andesite, stepsWide = m(2)) {
  block(d, cu, cv, a, b, 0, h, colors, 1)
  const n = Math.round(h / person.step)
  for (let i = 0; i < n; i++) {
    const depth = m(0.3)
    block(d, cu, cv + b + depth * (n - i - 0.5), stepsWide / 2, depth / 2, 0, (i + 1) * (h / n), colors, 0.6)
  }
}

/** Posts (square, `r` half-width) at the given points, from z0 to z1. */
export function posts(d: Drawing, points: ReadonlyArray<readonly [number, number]>, z0: number, z1: number, r = m(0.12), colors: Shades = teak) {
  for (const [u, v] of points) block(d, u, v, r, r, z0, z1 - z0, colors, 0.6)
}

/** Points every `pitch` round the edge of an a×b rectangle at (cu, cv), corners included. */
export function ring(cu: number, cv: number, a: number, b: number, pitch: number): Array<readonly [number, number]> {
  const out: Array<readonly [number, number]> = []
  const nu = Math.max(1, Math.round((2 * a) / pitch)), nv = Math.max(1, Math.round((2 * b) / pitch))
  for (let i = 0; i <= nu; i++) for (const s of [-1, 1]) out.push([cu - a + (2 * a * i) / nu, cv + s * b])
  for (let j = 1; j < nv; j++) for (const s of [-1, 1]) out.push([cu + s * a, cv - b + (2 * b * j) / nv])
  return out
}

/** A railing between points, at `z`, rail at `z + person.rail`. */
export function railing(d: Drawing, points: ReadonlyArray<Vertex>, colors: Shades = teak) {
  const top = points.map(([u, v, z]): Vertex => [u, v, z + person.rail])
  d.line(top, 1.1, colors[2])
  for (const [u, v, z] of points) d.line([[u, v, z], [u, v, z + person.rail]], 0.8, colors[2])
}

// ------------------------------------------------------------------ roofs

/** A ring of roof between an outer eave rectangle and a higher, smaller one (a skirt roof, emper). */
export function skirt(d: Drawing, cu: number, cv: number, outA: number, outB: number, outZ: number, inA: number, inB: number, inZ: number, color = sirap, width = 1.1) {
  const { light, dark } = roofShades(color)
  const o = (su: number, sv: number): Vertex => [cu + su * outA, cv + sv * outB, outZ]
  const i = (su: number, sv: number): Vertex => [cu + su * inA, cv + sv * inB, inZ]
  d.face([o(-1, 1), o(1, 1), i(1, 1), i(-1, 1)], light, width)
  d.face([o(-1, -1), o(1, -1), i(1, -1), i(-1, -1)], dark, width)
  d.face([o(1, -1), o(1, 1), i(1, 1), i(1, -1)], dark, width)
  d.face([o(-1, -1), o(-1, 1), i(-1, 1), i(-1, -1)], light, width)
  courses(d, cu, cv, outA, outB, outZ, inA, inB, inZ)
}

function courses(d: Drawing, cu: number, cv: number, outA: number, outB: number, outZ: number, inA: number, inB: number, inZ: number) {
  for (const t of [0.5]) {
    const a = outA + (inA - outA) * t, b = outB + (inB - outB) * t, z = outZ + (inZ - outZ) * t
    d.line([[cu - a, cv - b, z], [cu + a, cv - b, z], [cu + a, cv + b, z], [cu - a, cv + b, z], [cu - a, cv - b, z]], 0.5, palette.ink, 0.4)
  }
}

/**
 * A hipped roof with a gablet (a small vertical gable) under each end of the ridge and two short
 * horns at the ridge tips: the roof of the Labtek blocks and of the campus's smaller buildings.
 * e, b: eave half-width (across u) and half-length (along v); r: ridge half-length; g: gablet half-width.
 */
export function gabletRoof(d: Drawing, cu: number, cv: number, e: number, b: number, ze: number, ridge: number, zr: number, g: number, color = sirap, horns = false) {
  const { light, dark } = roofShades(color)
  // a short ridge makes a pyramid with a notch: keep it at least nearly half the roof's length
  const r = Math.min(b - m(0.1), Math.max(ridge, b * 0.45))
  const zg = ze + (zr - ze) * (1 - g / e)
  const P = (u: number, v: number, z: number): Vertex => [cu + u, cv + v, z]
  for (const s of [1, -1] as const)
    d.face([P(s * e, -b, ze), P(s * e, b, ze), P(s * g, r, zg), P(0, r, zr), P(0, -r, zr), P(s * g, -r, zg)], s > 0 ? dark : light, 1.1)
  for (const t of [1, -1] as const) {
    d.face([P(-e, t * b, ze), P(e, t * b, ze), P(g, t * r, zg), P(-g, t * r, zg)], t > 0 ? light : dark, 1.1)
    d.face([P(-g, t * r, zg), P(g, t * r, zg), P(0, t * r, zr)], pale(timber, 0.55), 1)
    const out = t * 0.004
    for (const k of [-0.5, 0, 0.5]) d.line([P(k * g, t * r + out, zg), P(k * g, t * r + out, zg + (zr - zg) * (1 - Math.abs(k)))], 0.6, palette.ink, 0.6)
    if (horns) d.line([P(0, t * r, zr), P(0, t * (r + m(0.2)), zr + 2)], 1.1)
  }
  for (const s of [1, -1] as const) {
    const f = 0.5, u = s * (e + (g - e) * f), z = ze + (zg - ze) * f, v = b + (r - b) * f
    d.line([P(u, -v, z), P(u, v, z)], 0.5, palette.ink, 0.4)
  }
  d.line([P(0, -r, zr), P(0, r, zr)], 1.5)
}

/** A hipped roof (limasan): eave half-sizes e×b at ze, ridge of half-length r at zr (r = 0 for a pyramid). */
export function hipRoof(d: Drawing, cu: number, cv: number, e: number, b: number, ze: number, r: number, zr: number, color = genteng) {
  const { light, dark } = roofShades(color)
  const P = (u: number, v: number, z: number): Vertex => [cu + u, cv + v, z]
  if (r > 0.0005) {
    for (const s of [1, -1] as const) d.face([P(s * e, -b, ze), P(s * e, b, ze), P(0, r, zr), P(0, -r, zr)], s > 0 ? dark : light, 1.1)
    for (const t of [1, -1] as const) d.face([P(-e, t * b, ze), P(e, t * b, ze), P(0, t * r, zr)], t > 0 ? light : dark, 1.1)
    d.line([P(0, -r, zr), P(0, r, zr)], 1.4)
  } else {
    const c = P(0, 0, zr)
    d.face([P(e, -b, ze), P(e, b, ze), c], dark, 1.1)
    d.face([P(-e, -b, ze), P(-e, b, ze), c], light, 1.1)
    d.face([P(-e, b, ze), P(e, b, ze), c], light, 1.1)
    d.face([P(-e, -b, ze), P(e, -b, ze), c], dark, 1.1)
  }
}

/** A gable roof (pelana) along v: eave half-width e across u, half-length b, eave ze, ridge zr; gables in `wall`. */
export function gableRoof(d: Drawing, cu: number, cv: number, e: number, b: number, ze: number, zr: number, color = genteng, wall: Shades = plaster, overhang = m(0.3), gableTop = ze) {
  const { light, dark } = roofShades(color)
  const P = (u: number, v: number, z: number): Vertex => [cu + u, cv + v, z]
  const L = b + overhang
  d.face([P(e, -L, ze), P(e, L, ze), P(0, L, zr), P(0, -L, zr)], dark, 1.1)
  d.face([P(-e, -L, ze), P(-e, L, ze), P(0, L, zr), P(0, -L, zr)], light, 1.1)
  // gable walls, from the wall top up under the roof
  const k = (e - m(0.3)) / e
  for (const t of [1, -1]) d.face([P(-e * k, t * b, gableTop), P(e * k, t * b, gableTop), P(0, t * b, zr - (zr - ze) * 0.12)], t > 0 ? wall[1] : wall[2], 0.9)
  for (const s of [1, -1]) d.line([P(s * e * 0.5, -L, (ze + zr) / 2), P(s * e * 0.5, L, (ze + zr) / 2)], 0.5, palette.ink, 0.4)
  d.line([P(0, -L, zr), P(0, L, zr)], 1.4)
}

/** A stepped pyramid roof (tajug tumpang) of `tiers` tiers over a square of half-size a: the roof of a musala. */
export function tajug(d: Drawing, cu: number, cv: number, a: number, ze: number, rise: number, tiers: number, color = sirap) {
  let e = a, z = ze
  for (let i = 0; i < tiers; i++) {
    const last = i === tiers - 1
    const inner = last ? 0 : e * 0.55, top = z + rise * (last ? 1.1 : 0.7)
    if (last) hipRoof(d, cu, cv, e, e, z, 0, top, color)
    else {
      skirt(d, cu, cv, e, e, z, inner, inner, top, color)
      block(d, cu, cv, inner * 0.92, inner * 0.92, top, rise * 0.35, plaster, 0.8)
    }
    z = top + (last ? 0 : rise * 0.35)
    e = inner * 1.05
  }
  // the mustaka, the crown on the peak
  d.line([[cu, cv, z], [cu, cv, z + rise * 0.6]], 1.5)
  d.ellipsoid(cu, cv, z + rise * 0.35, m(0.15), m(0.15), 1.5, 0xd9b44a, 0.6)
}

/** A flat roof with a parapet: top of the slab at z, the parapet `h` higher, inset by `w`. */
export function parapet(d: Drawing, cu: number, cv: number, a: number, b: number, z: number, h = 6, colors: Shades = concrete, w = m(0.2)) {
  block(d, cu, cv + b - w / 2, a, w / 2, z, h, colors, 0.7)
  block(d, cu, cv - b + w / 2, a, w / 2, z, h, colors, 0.7)
  block(d, cu + a - w / 2, cv, w / 2, b - w, z, h, colors, 0.7)
  block(d, cu - a + w / 2, cv, w / 2, b - w, z, h, colors, 0.7)
}

/** A signboard on the +v face of a box at (cu, cv): a coloured panel with a few strokes of lettering. */
export function sign(d: Drawing, cu: number, front: number, z: number, w: number, h: number, color: number, letters = 4) {
  d.face([[cu - w, front + 0.012, z], [cu + w, front + 0.012, z], [cu + w, front + 0.012, z + h], [cu - w, front + 0.012, z + h]], color, 0.8)
  for (let i = 0; i < letters; i++) {
    const x = cu - w * 0.7 + ((1.4 * w) * (i + 0.5)) / letters
    d.line([[x - w * 0.08, front + 0.016, z + h * 0.3], [x + w * 0.08, front + 0.016, z + h * 0.7]], 0.6, 0xffffff)
  }
}

/** A potted shrub, a campus bush. */
export function shrub(d: Drawing, u: number, v: number, r = m(0.5), z = 0) {
  const tall = r * CELL_M * PX * 0.9
  d.ellipsoid(u, v, z + tall, r, r, tall, 0xbccfa8, 1, 0xdde8cf)
}

/** A campus lamp post (about 3.5 m). */
export function lamp(d: Drawing, u: number, v: number) {
  d.line([[u, v, 0], [u, v, 35]], 1.3)
  d.ellipsoid(u, v, 35, m(0.15), m(0.15), 2.2, 0xf3e3a8, 0.8)
}
