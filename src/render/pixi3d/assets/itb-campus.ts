/**
 * The town's workplaces and services as buildings of the ITB campus and the kampungs around it,
 * to human scale (see `itb-kit.ts`). Each stands at the back of its plot with its work yard and its
 * door towards the road (+v, turned by `orient`), and the approach in front of its door kept clear.
 */
import type { KindId } from "../../../game/content/index.ts"
import { U } from "../../../game/world/iso.ts"
import { Drawing, palette, sides, type InkAsset, type Vertex } from "./primitives.ts"
import { beam, block, iron, orient, wheel, wood, workshopPoint } from "./workshops.ts"
import type { BuildingOptions } from "./buildings.ts"
import {
  andesite, brick, building, concrete, door, finishing, gableRoof, gabletRoof, genteng, glassBlue, hipRoof, lamp, m,
  pane, parapet, person, plaster, posts, railing, ring, shadow, shrub, sign, sirap, skirt, tajug, teak, windows,
  type Openings
} from "./itb-kit.ts"

type Shades = readonly [number, number, number]
/** Half of a 2×2 and a 3×3 plate. */
const P2 = 15 * U, P3 = 23 * U
const bamboo: Shades = [0xe6d49a, 0xd2bd7c, 0xbba465]
const ijuk = 0x4a4038
const steel: Shades = [0xb8c0bb, 0x95a09a, 0x77837c]
const red: Shades = [0xd86a5a, 0xc4523f, 0xa94434]

// ------------------------------------------------------------------ a building body

export interface Body {
  cu: number
  cv: number
  A: number
  B: number
  plinth?: number
  /** Storey heights from the top of the plinth up. */
  storeys?: ReadonlyArray<number>
  wall?: Shades
  windows?: Openings | false
  door?: { width?: number; height?: number; color?: number; offset?: number } | false
  roof?: "tumpang" | "gablet" | "hip" | "gable" | "flat" | "none"
  roofColor?: number
  /** Height of the roof above the eave. */
  rise?: number
  overhang?: number
}

/** Draws a building body and its roof, and returns the height of its eave. */
export function body(d: Drawing, b: Body, open = 0): number {
  const plinthH = b.plinth ?? 3, storeys = b.storeys ?? [person.storey], wall = b.wall ?? plaster
  const eave = plinthH + storeys.reduce((s, h) => s + h, 0)
  const o = b.overhang ?? m(0.45), rise = b.rise ?? 24, color = b.roofColor ?? sirap
  block(d, b.cu, b.cv, b.A + m(0.12), b.B + m(0.12), 0, plinthH, andesite, 0.9)
  block(d, b.cu, b.cv, b.A, b.B, plinthH, eave - plinthH, wall, 1.2)
  const floors: Array<number> = []
  let z = plinthH
  for (const h of storeys) (floors.push(z), (z += h))
  for (const f of floors.slice(1))
    d.line([[b.cu - b.A, b.cv + b.B + 0.006, f], [b.cu + b.A, b.cv + b.B + 0.006, f], [b.cu + b.A + 0.006, b.cv + b.B, f], [b.cu + b.A + 0.006, b.cv - b.B, f]], 0.6, palette.ink, 0.5)
  const doorW = b.door === false ? 0 : b.door?.width ?? m(1.6)
  if (b.windows !== false) windows(d, b.cu, b.cv, b.A, b.B, { floors, clear: { left: doorW / 2 + m(0.4) + Math.abs(b.door ? b.door.offset ?? 0 : 0) }, ...b.windows })
  if (b.door !== false)
    door(d, b.cu + (b.door?.offset ?? 0), b.cv, b.B, doorW, b.door?.height ?? person.publicDoor, b.door?.color, open, undefined, plinthH)
  if (b.door !== false && plinthH > 1) {
    const n = Math.max(1, Math.round(plinthH / person.step))
    for (let i = 0; i < n; i++) block(d, b.cu + (b.door?.offset ?? 0), b.cv + b.B + m(0.15) + m(0.3) * (n - 1 - i), doorW / 2 + m(0.2), m(0.15), 0, ((i + 1) * plinthH) / n, andesite, 0.6)
  }
  switch (b.roof ?? "gablet") {
    case "tumpang": {
      // a skirt roof all round, a short clerestory, and a gabled hip roof above
      const zi = eave + rise * 0.28
      skirt(d, b.cu, b.cv, b.A + o, b.B + o, eave, b.A - m(0.4), b.B - m(0.4), zi, color)
      block(d, b.cu, b.cv, b.A - m(0.4), b.B - m(0.4), zi, rise * 0.14, wall, 0.9)
      const zu = zi + rise * 0.14
      gabletRoof(d, b.cu, b.cv, b.A - m(0.15), b.B - m(0.15), zu, Math.max(m(0.4), b.B - b.A * 0.7), zu + rise * 0.6, (b.A - m(0.15)) * 0.3, color)
      break
    }
    case "gablet":
      gabletRoof(d, b.cu, b.cv, b.A + o, b.B + o, eave, Math.max(m(0.4), b.B - b.A * 0.6), eave + rise, (b.A + o) * 0.32, color)
      break
    case "hip":
      hipRoof(d, b.cu, b.cv, b.A + o, b.B + o, eave, Math.max(0, b.B - b.A), eave + rise, color)
      break
    case "gable":
      gableRoof(d, b.cu, b.cv, b.A + o, b.B, eave, eave + rise, color, wall, o, eave)
      break
    case "flat":
      parapet(d, b.cu, b.cv, b.A, b.B, eave, 5, wall === plaster ? concrete : wall)
      break
    case "none":
      break
  }
  return eave
}

/** A drawing of a kind's building, with its plate. */
function start(id: KindId, title: string, note: string, size: number, options: BuildingOptions) {
  const d = new Drawing(id, title, note)
  building(d, id, size)
  if (options.plate !== false) d.plate(size)
  return d
}
/** Turns a model to its road and raises its roof with `fit`. */
function finish(d: Drawing, eave: number, options: BuildingOptions) {
  return finishing(orient(d.asset, options.doors), eave, options.fit ?? 1)
}
const detailed = (options: BuildingOptions) => (options.fit ?? 1) > 0.6

// ------------------------------------------------------------------ gathering

/** Pondok Kayu: a woodcutter's hut with a log stack, a chopping block and an axe. */
function lumberjack(o: BuildingOptions) {
  const d = start("lumberjack", "Woodcutter's hut", "A plastered hut under a shingled gablet roof, with a stack of logs, a chopping block and an axe.", 2, o)
  const eave = body(d, { cu: -m(0.6), cv: -m(1.35), A: m(1.75), B: m(1.4), rise: 22, door: { width: m(1), height: person.door, offset: -m(0.5) } }, o.open)
  if (detailed(o)) {
    // the log stack between two pairs of stakes
    for (const [du, z] of [[-1.6, 0], [0, 0], [1.6, 0], [-0.8, 2.6], [0.8, 2.6]] as const)
      d.log("v", m(2.3) + du * m(0.32), m(0.2), m(2.6), z + 1.5, 1.6, 0xb08a5e, 0xe9d2a8)
    for (const v of [m(0.25), m(2.55)]) for (const u of [m(1.7), m(2.9)]) block(d, u, v, m(0.06), m(0.06), 0, 7, teak, 0.5)
    d.cylinder(-m(2.2), m(2.3), m(0.3), 0, 5, 0xb08a5e, 0xe9d2a8, 1)
    beam(d, [-m(2.2), m(2.3), 5], [-m(2.15), m(2.45), 10], 0.9)
    block(d, -m(2.15), m(2.47), m(0.12), m(0.05), 9, 2, iron, 0.6)
    lamp(d, -m(3.2), m(1.2))
  }
  return finish(d, eave, o)
}

/** Persemaian: a glasshouse nursery, raised seedling beds and a potted tree. */
function forester(o: BuildingOptions) {
  const d = start("forester", "Nursery", "A glasshouse nursery with raised seedling beds of young trees and a potted mahogany by the door.", 2, o)
  const cu = -m(1.1), cv = -m(1.2), A = m(1.9), B = m(1.5), eave = 3 + 26
  block(d, cu, cv, A + m(0.1), B + m(0.1), 0, 3, andesite, 0.9)
  const glass: Shades = [0xe8f1ee, 0xd5e6e1, 0xc3d8d2]
  block(d, cu, cv, A, B, 3, eave - 3, glass, 1)
  for (const side of sides) {
    const long = side === "right" || side === "backRight", half = long ? B : A
    for (let s = -half + m(0.6); s < half; s += m(0.6)) {
      const p = (h: number): Vertex => (long ? [cu + (side === "right" ? A : -A) + (side === "right" ? 0.006 : -0.006), cv + s, h] : [cu + s, cv + (side === "left" ? B : -B) + (side === "left" ? 0.006 : -0.006), h])
      d.line([p(3), p(eave)], 0.5, palette.ink, 0.5)
    }
  }
  gableRoof(d, cu, cv, A + m(0.1), B, eave, eave + 16, 0xc3d8d2, glass, m(0.1), eave)
  door(d, cu, cv, B, m(0.9), person.door, teak[1], o.open ?? 0, false, 3)
  if (detailed(o)) {
    for (const [u, v] of [[m(1.9), -m(1.4)], [m(1.9), m(0.4)]] as const) {
      block(d, u, v, m(0.6), m(0.7), 0, 4, teak, 0.7)
      block(d, u, v, m(0.5), m(0.6), 4, 0.5, [0x9d977e, 0x9d977e, 0x9d977e], 0)
      for (const x of [-1, 1]) for (const y of [-1, 0, 1]) d.fir(u + x * m(0.25), v + y * m(0.38), 4.5, 0.35, 1)
    }
    d.cylinder(-m(2.7), m(1.6), m(0.3), 0, 4, 0xd5a86c, 0x7d6140, 0.8)
    d.fir(-m(2.7), m(1.6), 4, 1.1, 3)
    shrub(d, m(0.2), m(2.6), m(0.35))
  }
  return finish(d, eave, o)
}

/** Balai Ikan: a fishers' house on stilts, nets drying on a frame, baskets of fish. */
function fishery(o: BuildingOptions) {
  const d = start("fishery", "Fishers' house", "A bamboo-walled fishers' house on stilts with a tiled roof, nets drying on a frame and baskets of fish.", 2, o)
  const cu = -m(0.9), cv = -m(1.3), A = m(1.6), B = m(1.3), floor = 7, eave = floor + 26
  for (const [u, v] of ring(cu, cv, A - m(0.1), B - m(0.1), m(1.5))) block(d, u, v, m(0.1), m(0.1), 0, floor, teak, 0.5)
  block(d, cu, cv, A + m(0.25), B + m(0.25), floor - 1.2, 1.2, teak, 0.8)
  block(d, cu, cv, A, B, floor, eave - floor, bamboo, 1.1)
  windows(d, cu, cv, A, B, { floors: [floor], sill: 9, head: 19, width: m(0.9), pitch: m(1.4), clear: { left: m(0.9) } })
  door(d, cu, cv, B, m(0.9), person.door - 1, teak[1], o.open ?? 0, false, floor)
  // a ladder of steps down from the door
  for (let i = 0; i < 4; i++) block(d, cu, cv + B + m(0.35) + m(0.25) * i, m(0.45), m(0.12), (3 - i) * 1.6, 1.4, teak, 0.5)
  gableRoof(d, cu, cv, A + m(0.4), B, eave, eave + 16, genteng, bamboo, m(0.4), eave)
  if (detailed(o)) {
    // a net drying between two poles
    for (const v of [-m(1.2), m(0.6)]) block(d, m(2.6), v, m(0.06), m(0.06), 0, 20, teak, 0.5)
    d.face([[m(2.6), -m(1.2), 19], [m(2.6), m(0.6), 19], [m(2.6), m(0.6), 7], [m(2.6), -m(1.2), 7]], 0xe7ecea, 0.6)
    for (let k = 1; k < 6; k++) d.line([[m(2.61), -m(1.2) + (m(1.8) * k) / 6, 19], [m(2.61), -m(1.2) + (m(1.8) * k) / 6, 7]], 0.35, palette.ink, 0.5)
    for (const z of [11, 15]) d.line([[m(2.61), -m(1.2), z], [m(2.61), m(0.6), z]], 0.35, palette.ink, 0.5)
    for (const [u, v] of [[m(1.6), m(2.3)], [m(2.3), m(2.6)]] as const) d.cylinder(u, v, m(0.28), 0, 3.5, 0xc9a86a, 0x8fb7c4, 0.7, 12)
    block(d, -m(2.4), m(2.1), m(0.7), m(0.35), 0, 7, teak, 0.6)
  }
  return finish(d, eave, o)
}

// ------------------------------------------------------------------ food

/** Kebun: a farmhouse, a Sundanese rice barn (leuit) and sheaves of rice. */
function farm(o: BuildingOptions) {
  const d = start("farm", "Farm", "A farmhouse under a tiled roof beside a leuit, the Sundanese rice barn on legs, with sheaves of rice drying.", 3, o)
  const eave = body(d, { cu: -m(2.4), cv: -m(2.4), A: m(2.2), B: m(1.8), rise: 18, roof: "gable", roofColor: genteng, door: { width: m(1), height: person.door } }, o.open)
  leuit(d, m(2.6), -m(2.6), 1, detailed(o))
  if (detailed(o)) {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) sheaf(d, m(0.8) + i * m(0.7), m(2.2) + j * m(1), 0)
    // a bamboo drying rack
    for (const u of [-m(3.8), -m(1.6)]) block(d, u, m(2.8), m(0.05), m(0.05), 0, 14, bamboo, 0.4)
    beam(d, [-m(3.8), m(2.8), 14], [-m(1.6), m(2.8), 14], 0.7, bamboo)
    for (let k = 0; k < 5; k++) d.line([[-m(3.6) + k * m(0.45), m(2.8), 14], [-m(3.6) + k * m(0.45), m(2.8), 7]], 1.4, 0xd6ae2e)
  }
  return finish(d, eave, o)
}
/** A sheaf of rice standing in the field. */
function sheaf(d: Drawing, u: number, v: number, z: number) {
  d.cylinder(u, v, m(0.18), z, 5, 0xe0c46a, 0xf0dc94, 0.6, 8)
  d.line([[u, v, z + 5], [u, v, z + 8]], 1.2, 0xd6ae2e)
}
/** A leuit: a small rice barn on four legs with a steep thatched roof. `s` scales it. */
function leuit(d: Drawing, u: number, v: number, s: number, details = true) {
  const a = m(0.9) * s, b = m(1.1) * s, legs = 7, wall = 16 * s
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) block(d, u + x * (a - m(0.1)), v + y * (b - m(0.1)), m(0.08), m(0.08), 0, legs, teak, 0.5)
  if (details) for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) d.cylinder(u + x * (a - m(0.1)), v + y * (b - m(0.1)), m(0.16), legs - 1.2, 1.2, 0xd5c6a5, 0xe9dcbf, 0.5, 10)
  block(d, u, v, a, b, legs, wall, bamboo, 1)
  for (const k of [-0.5, 0, 0.5]) d.line([[u + k * a, v + b + 0.006, legs], [u + k * a, v + b + 0.006, legs + wall]], 0.4, palette.ink, 0.5)
  gableRoof(d, u, v, a + m(0.35), b, legs + wall, legs + wall + 22 * s, ijuk, bamboo, m(0.3), legs + wall)
}

/** Penggilingan: a rice mill under a tiled roof, with a small wind turbine (its rotor turns with work; see `itbMotion`). */
function mill(o: BuildingOptions) {
  const d = start("mill", "Rice mill", "A plastered rice mill with a tiled roof, sacks of rice at the door and a small wind turbine on a steel mast.", 2, o)
  const eave = body(d, { cu: -m(0.7), cv: -m(1.2), A: m(1.9), B: m(1.5), rise: 16, roof: "gable", roofColor: genteng, door: { width: m(1.6), height: person.door + 2 } }, o.open)
  // the mast of the turbine; its rotor is the moving part
  const [mu, mv] = MILL_MAST
  block(d, mu, mv, m(0.28), m(0.28), 0, 2, concrete, 0.7)
  d.cylinder(mu, mv, m(0.07), 2, MILL_HUB - 2, steel[1], steel[0], 0.8, 10)
  block(d, mu - m(0.12), mv, m(0.25), m(0.12), MILL_HUB - 2, 4, steel, 0.6)
  if (detailed(o)) {
    for (const [u, v, z] of [[m(0.4), m(1.0), 0], [m(0.9), m(1.1), 0], [m(0.65), m(1.05), 3.2], [-m(1.6), m(1.1), 0]] as const) d.sack(u, v, z, 0xf2ecdc)
    block(d, m(2.5), m(1.9), m(0.5), m(0.35), 0, 7, teak, 0.6)
  }
  return finish(d, eave, o)
}
const MILL_MAST = [m(2.9), -m(1.5)] as const
const MILL_HUB = 72

/** The turbine's rotor: three slender blades about a hub, turning about u. */
export function makeTurbine() {
  const d = new Drawing("mill-sails", "Wind turbine rotor", "")
  const R = 24
  d.cylinder(m(0.05), 0, m(0.12), -1.5, 3, 0xf3f2ee, 0xdedcd6, 0.8, 12)
  for (let i = 0; i < 3; i++) {
    const t = (i * 2 * Math.PI) / 3, c = Math.cos(t), s = Math.sin(t)
    const at = (r: number, w: number): Vertex => [m(0.18), ((c * r - s * w) / 39.2), s * r + c * w]
    d.face([at(1.5, -0.8), at(R, -0.4), at(R, 0.5), at(1.5, 1.6)], 0xf6f5f1, 0.9)
  }
  return d.asset
}

/** Toko Roti: a bakery shop with an awning, a brick oven and its chimney (see `itbSmokeOrigin`). */
function bakery(o: BuildingOptions, flues = 1) {
  const d = start("bakery", "Bakery", "A small bakery shop with a striped awning and a sign, a brick oven beside it and its chimney.", 2, o)
  const eave = body(d, { cu: -m(0.9), cv: -m(1.2), A: m(1.8), B: m(1.5), rise: 16, roof: "hip", roofColor: genteng, door: { width: m(1.4), height: person.door, offset: -m(0.7) } }, o.open)
  // the oven: a brick block with a dark mouth towards the road, and its chimney
  block(d, m(2.4), -m(1.4), m(0.9), m(1.1), 0, 14, brick, 1)
  d.face([[m(2.0), -m(0.3) + 0.006, 4], [m(2.8), -m(0.3) + 0.006, 4], [m(2.8), -m(0.3) + 0.006, 10], [m(2.0), -m(0.3) + 0.006, 10]], shadow, 0.8)
  for (let i = 0; i < flues; i++) chimney(d, BAKERY_FLUES[i]!, brick)
  if (detailed(o)) {
    awning(d, -m(1.6), -m(1.2) + m(1.5), m(1.5), m(0.9), 24, [0xc4523f, 0xf7f3ea])
    sign(d, -m(0.6), -m(1.2) + m(1.5), eave - 9, m(1.1), 5, 0x8a6440)
    block(d, m(0.6), m(1.0), m(0.8), m(0.3), 0, 8, teak, 0.6)
    for (const u of [m(0.2), m(0.6), m(1.0)]) d.ellipsoid(u, m(1.0), 9, m(0.13), m(0.09), 1.1, 0xd5a86c, 0.5)
  }
  return finish(d, eave, o)
}
const BAKERY_FLUES: ReadonlyArray<readonly [number, number, number]> = [[m(2.7), -m(1.9), 44], [m(2.1), -m(1.9), 38]]
/** A square chimney from the ground (or a roof) at (u, v) up to its mouth at `top`, the mouth a dark square. */
function chimney(d: Drawing, [u, v, top]: readonly [number, number, number], colors: Shades) {
  block(d, u, v, m(0.25), m(0.25), 10, top - 10, colors, 0.9)
  block(d, u, v, m(0.32), m(0.32), top - 1.5, 1.5, colors, 0.7)
  d.face([[u - m(0.18), v - m(0.18), top + 0.02], [u + m(0.18), v - m(0.18), top + 0.02], [u + m(0.18), v + m(0.18), top + 0.02], [u - m(0.18), v + m(0.18), top + 0.02]], shadow, 0)
}
/** A striped awning on the +v face, from `front` out by `depth`. */
function awning(d: Drawing, cu: number, front: number, half: number, depth: number, z: number, colors: readonly [number, number]) {
  const n = 6
  for (let i = 0; i < n; i++) {
    const a = cu - half + (2 * half * i) / n, b = cu - half + (2 * half * (i + 1)) / n
    d.face([[a, front, z + 3], [b, front, z + 3], [b, front + depth, z], [a, front + depth, z]], colors[i % 2]!, i === 0 || i === n - 1 ? 0.8 : 0.4)
  }
  d.line([[cu - half, front, z + 3], [cu + half, front, z + 3], [cu + half, front + depth, z], [cu - half, front + depth, z], [cu - half, front, z + 3]], 0.9)
}

/** Pengasapan: a fish-smoking house of brick and timber, with racks of fish and a smoking vent. */
function smokehouse(o: BuildingOptions) {
  const d = start("smokehouse", "Fish smokehouse", "A brick-walled smoking house under a shingled roof with a vent, racks of fish and stacked firewood.", 2, o)
  const eave = body(d, { cu: -m(0.6), cv: -m(1.3), A: m(1.8), B: m(1.3), rise: 18, wall: brick, roof: "gable", roofColor: sirap, windows: false, door: { width: m(1), height: person.door, color: 0x6f5235 } }, o.open)
  chimney(d, SMOKEHOUSE_FLUE, brick)
  if (detailed(o)) {
    for (const u of [m(1.8), m(3.0)]) block(d, u, m(1.4), m(0.06), m(0.06), 0, 16, teak, 0.5)
    for (const z of [10, 15]) {
      beam(d, [m(1.8), m(1.4), z], [m(3.0), m(1.4), z], 0.7)
      for (let k = 0; k < 4; k++) d.ellipsoid(m(2.0) + k * m(0.27), m(1.4), z - 2, m(0.05), m(0.03), 1.8, 0xc9925f, 0.4)
    }
    for (let i = 0; i < 3; i++) d.log("u", -m(2.4) + i * m(0.25), -m(3.2), -m(1.8), 1.5 + (i % 2) * 2.4, 1.4, 0xb08a5e, 0xe9d2a8)
  }
  return finish(d, eave, o)
}
const SMOKEHOUSE_FLUE = [m(0.5), -m(1.9), 46] as const

// ------------------------------------------------------------------ crafts

/** Kandang domba: a raised sheep house (kandang panggung) of West Java, its yard and Garut sheep. */
function sheep(o: BuildingOptions) {
  const d = start("sheep", "Sheep house", "A raised West Javan sheep house on stilts with slatted walls and a tiled roof, a fenced yard and Garut sheep.", 3, o)
  const cu = -m(1.6), cv = -m(2.6), A = m(2.6), B = m(1.6), floor = 7, eave = floor + 24
  for (const [u, v] of ring(cu, cv, A - m(0.1), B - m(0.1), m(1.3))) block(d, u, v, m(0.1), m(0.1), 0, floor, teak, 0.5)
  block(d, cu, cv, A + m(0.15), B + m(0.15), floor - 1.2, 1.2, teak, 0.8)
  block(d, cu, cv, A, B, floor, 12, bamboo, 1)
  for (let s = -A + m(0.3); s < A; s += m(0.3)) d.line([[cu + s, cv + B + 0.006, floor], [cu + s, cv + B + 0.006, floor + 12]], 0.4, palette.ink, 0.45)
  for (const [u, v] of [[-A, -B], [A, -B], [-A, B], [A, B]] as const) block(d, cu + u, cv + v, m(0.1), m(0.1), floor, eave - floor, teak, 0.5)
  // a ramp from the yard up to the floor
  d.face([[cu + A - m(1.2), cv + B, floor], [cu + A - m(0.4), cv + B, floor], [cu + A - m(0.4), cv + B + m(1.2), 0.1], [cu + A - m(1.2), cv + B + m(1.2), 0.1]], teak[0], 0.8)
  gableRoof(d, cu, cv, A + m(0.4), B, eave, eave + 18, genteng, bamboo, m(0.4), eave)
  if (detailed(o)) {
    const fence: Array<Vertex> = [[-P3 + m(0.3), m(0.2), 0], [-P3 + m(0.3), P3 - m(0.3), 0], [P3 - m(0.3), P3 - m(0.3), 0], [P3 - m(0.3), -m(1.2), 0], [m(1.6), -m(1.2), 0]]
    railing(d, fence, teak)
    for (const [u, v, f] of [[-m(1.5), m(1.6), 1], [m(0.6), m(2.6), -1], [m(2.6), m(1.2), 1], [-m(3.4), m(3.6), 1], [m(3.1), m(3.8), -1]] as const) garut(d, u, v, f)
    block(d, m(3.4), -m(2.8), m(0.8), m(0.5), 0, 9, teak, 0.6)
    for (let k = 0; k < 3; k++) d.line([[m(2.7) + k * m(0.6), -m(2.3), 9], [m(2.7) + k * m(0.6), -m(2.3), 12]], 1.6, 0xd6ae2e)
  }
  return finish(d, eave, o)
}
/** A Garut ram, with its curled horns. */
function garut(d: Drawing, u: number, v: number, facing: number) {
  for (const du of [-0.12, 0.12]) for (const dv of [-0.07, 0.07]) d.line([[u + du * facing * 0.6, v + dv * 0.6, 0], [u + du * facing * 0.6, v + dv * 0.6, 3.5]], 1)
  d.ellipsoid(u, v, 5.5, m(0.38), m(0.22), 2.6, 0xf3f1ea, 1)
  const hu = u + facing * m(0.42)
  d.ellipsoid(hu, v, 7, m(0.13), m(0.11), 1.6, 0x5b524a, 0)
  for (const s of [-1, 1]) d.line([[hu, v + s * m(0.08), 8], [hu - facing * m(0.08), v + s * m(0.16), 8.6], [hu - facing * m(0.02), v + s * m(0.18), 7]], 1, 0x8a7a64)
}

/** Studio Tenun: an open pavilion (pendopo) with a loom and batik cloth drying on a line. */
function weaver(o: BuildingOptions) {
  const d = start("weaver", "Weaving studio", "An open pavilion on teak posts under a stepped shingle roof, with a handloom inside and batik cloth drying on a line.", 2, o)
  const cu = -m(0.5), cv = -m(1.1), A = m(2.2), B = m(1.8), eave = 3 + 34
  block(d, cu, cv, A + m(0.2), B + m(0.2), 0, 3, andesite, 0.9)
  posts(d, ring(cu, cv, A, B, m(2.2)), 3, eave)
  block(d, cu, cv - B + m(0.06), A, m(0.06), 3, eave - 3, plaster, 0.8)
  skirt(d, cu, cv, A + m(0.5), B + m(0.5), eave, A - m(0.4), B - m(0.4), eave + 8, sirap)
  hipRoof(d, cu, cv, A - m(0.3), B - m(0.3), eave + 8, Math.max(0, B - A), eave + 24, sirap)
  if (detailed(o)) {
    // the loom: a frame, the warp and the cloth on the beam
    const lu = cu - m(0.6), lv = cv - m(0.2)
    for (const u of [lu - m(0.7), lu + m(0.7)]) for (const v of [lv - m(0.5), lv + m(0.5)]) block(d, u, v, m(0.05), m(0.05), 3, 12, teak, 0.5)
    beam(d, [lu - m(0.7), lv - m(0.5), 15], [lu + m(0.7), lv - m(0.5), 15], 0.7)
    d.face([[lu - m(0.6), lv - m(0.5), 14], [lu + m(0.6), lv - m(0.5), 14], [lu + m(0.6), lv + m(0.4), 9], [lu - m(0.6), lv + m(0.4), 9]], 0x8a58a8, 0.6)
    block(d, lu, lv + m(0.9), m(0.5), m(0.15), 3, 4.5, teak, 0.5)
    // batik on the line
    for (const u of [m(0.9), m(3.2)]) block(d, u, m(2.2), m(0.05), m(0.05), 0, 20, teak, 0.5)
    d.line([[m(0.9), m(2.2), 19], [m(3.2), m(2.2), 19]], 0.6)
    const cloths = [0x8a5a3c, 0x3d5a8a, 0xb5654a]
    cloths.forEach((c, i) => {
      const a = m(1.0) + i * m(0.75), b = a + m(0.6)
      d.face([[a, m(2.2), 19], [b, m(2.2), 19], [b, m(2.2), 8], [a, m(2.2), 8]], c, 0.6)
      for (const z of [11, 15]) d.line([[a, m(2.21), z], [b, m(2.21), z]], 0.5, 0xf3e3a8, 0.8)
    })
  }
  return finish(d, eave, o)
}

/** Bengkel: a builders' workshop under a corrugated roof, with racks of timber, sacks of cement and a barrow. */
function builder(o: BuildingOptions) {
  const d = start("builder", "Works yard", "The campus works yard: a workshop under a corrugated roof, racks of timber, sacks of cement, a ladder and a barrow.", 2, o)
  const eave = body(d, { cu: -m(0.8), cv: -m(1.3), A: m(1.9), B: m(1.4), rise: 10, roof: "gable", roofColor: 0x8f9891, door: { width: m(2), height: person.door + 3 } }, o.open)
  if (detailed(o)) {
    for (const v of [-m(1.6), m(0.0)]) for (const u of [m(1.9), m(3.1)]) block(d, u, v, m(0.06), m(0.06), 0, 14, teak, 0.5)
    for (const z of [5, 10]) for (const v of [-m(1.6), m(0.0)]) beam(d, [m(1.9), v, z], [m(3.1), v, z], 0.6)
    for (const z of [5.6, 10.6]) for (let k = 0; k < 4; k++) block(d, m(2.5), -m(1.5) + k * m(0.45), m(0.7), m(0.06), z, 0.8, wood, 0.4)
    for (let i = 0; i < 3; i++) d.sack(-m(2.6) + i * m(0.5), m(1.8), 0, 0xd9d6cc)
    d.sack(-m(2.35), m(1.8), 3.2, 0xd9d6cc)
    beam(d, [m(0.8), m(0.6), 0], [m(1.1), m(0.6), 22], 0.7)
    beam(d, [m(1.3), m(0.6), 0], [m(1.6), m(0.6), 22], 0.7)
    for (let z = 3; z < 22; z += 3.5) beam(d, [m(0.8) + (z / 22) * m(0.3), m(0.6), z], [m(1.3) + (z / 22) * m(0.3), m(0.6), z], 0.4)
    wheel(d, m(0.6), m(2.4), 1.8, 3.5, false)
    d.face([[m(0.7), m(2.0), 3.5], [m(1.5), m(2.0), 4.5], [m(1.5), m(2.8), 4.5], [m(0.7), m(2.8), 3.5]], steel[1], 0.7)
  }
  return finish(d, eave, o)
}

// ------------------------------------------------------------------ services

/** Kantin: the campus canteen, an open hall with stalls, tables and benches, and its sign. */
function market(o: BuildingOptions) {
  const d = start("market", "Canteen", "An open campus canteen under a tiled roof on slender posts, with food stalls along the back, tables, benches and its sign.", 2, o)
  const cu = 0, cv = -m(0.6), A = m(3.1), B = m(2.3), eave = 3 + 32
  block(d, cu, cv, A + m(0.15), B + m(0.15), 0, 3, concrete, 0.9)
  posts(d, ring(cu, cv, A, B, m(2.1)), 3, eave, m(0.09), concrete)
  gableRoof(d, cu, cv, A + m(0.5), B, eave, eave + 16, genteng, plaster, m(0.5), eave)
  // stalls along the back, each with a counter and a coloured front
  const stalls = [0xc4523f, 0x2f8c87, 0xd6ae2e, 0x3d6db5]
  stalls.forEach((c, i) => {
    const u = cu - A + m(0.8) + i * m(1.55)
    block(d, u, cv - B + m(0.6), m(0.65), m(0.45), 3, 8.5, plaster, 0.7)
    pane(d, "left", u, cv - B + m(0.6), m(0.65), m(0.45), -m(0.6), m(0.6), 4, 8, c, 0.5)
    block(d, u, cv - B + m(0.3), m(0.65), m(0.15), 3, 22, concrete, 0.6)
  })
  if (detailed(o)) {
    for (const [u, v] of [[-m(1.6), m(0.4)], [m(1.6), m(0.4)], [0, -m(0.4)]] as const) {
      block(d, u, v, m(0.5), m(0.35), 3, 7.5, teak, 0.6)
      for (const s of [-1, 1]) block(d, u, v + s * m(0.55), m(0.5), m(0.1), 3, 4.5, teak, 0.5)
    }
    sign(d, cu, cv + B + m(0.5), eave + 2, m(1.4), 5, 0x2f8c87, 6)
  }
  return finish(d, eave, o)
}

/** Musala: a small prayer house on a plinth under a two-tier pyramid roof (tajug) with its crown. */
function musala(o: BuildingOptions) {
  const d = start("chapel", "Prayer house", "A small prayer house (musala) on a stone plinth, with a front porch and a two-tier pyramid roof crowned by a mustaka.", 2, o)
  const cu = 0, cv = -m(0.7), A = m(2.3), eave = 4 + 30
  plinthSteps(d, cu, cv, A + m(0.8), A + m(0.2), 4)
  block(d, cu, cv - m(0.4), A, A - m(0.4), 4, eave - 4, plaster, 1.2)
  windows(d, cu, cv - m(0.4), A, A - m(0.4), { floors: [4], sill: 6, head: 23, width: m(0.8), pitch: m(1.3), clear: { left: m(0.9) }, glass: 0xc9d6ee })
  door(d, cu, cv - m(0.4), A - m(0.4), m(1.2), person.door + 2, teak[1], o.open ?? 0, true, 4)
  // the porch: posts carrying the lowest tier of the roof
  posts(d, [[cu - A, cv + A], [cu + A, cv + A], [cu - A * 0.35, cv + A], [cu + A * 0.35, cv + A]], 4, eave, m(0.1), plaster)
  tajug(d, cu, cv, A + m(0.6), eave, 16, 2, sirap)
  if (detailed(o)) {
    block(d, cu + A - m(0.3), cv + A + m(0.5), m(0.35), m(0.12), 0, 4, teak, 0.5)
    shrub(d, cu - A - m(0.3), cv + A + m(1.0), m(0.35))
    shrub(d, cu + A + m(0.3), cv + A + m(1.0), m(0.35))
  }
  return finish(d, eave, o)
}
function plinthSteps(d: Drawing, cu: number, cv: number, A: number, B: number, h: number) {
  block(d, cu, cv, A, B, 0, h, andesite, 1)
  const n = Math.round(h / person.step)
  for (let i = 0; i < n; i++) block(d, cu, cv + B + m(0.15) + m(0.3) * (n - 1 - i), m(1.2), m(0.15), 0, ((i + 1) * h) / n, andesite, 0.6)
}

/** Lumbung: two leuit, the Sundanese rice barns, side by side, with sacks of rice. */
function granary(o: BuildingOptions) {
  const d = start("granary", "Rice barns", "Two leuit, the Sundanese rice barns on legs with steep thatched roofs, and sacks of rice before them.", 2, o)
  leuit(d, -m(1.5), -m(1.3), 1.25, detailed(o))
  leuit(d, m(1.6), -m(1.6), 1.1, detailed(o))
  if (detailed(o)) for (const [u, v, z] of [[-m(0.3), m(1.0), 0], [m(0.2), m(1.2), 0], [-m(0.05), m(1.1), 3.2], [m(2.6), m(1.4), 0]] as const) d.sack(u, v, z, 0xf2ecdc)
  return finish(d, 7 + 20, o)
}

/** Pos Pemadam: a fire post with a steel lookout tower, its siren and a red door. */
function firewatch(o: BuildingOptions) {
  const d = start("firewatch", "Fire post", "A small fire post with a red roller door and a steel lookout tower whose ladder climbs to a railed platform with a siren.", 2, o)
  const eave = body(d, { cu: -m(1.2), cv: -m(1.1), A: m(1.7), B: m(1.5), rise: 14, roof: "flat", door: { width: m(2.2), height: person.publicDoor, color: red[1] } }, o.open)
  sign(d, -m(1.2), -m(1.1) + m(1.5), eave - 7, m(1.3), 4.5, red[1], 5)
  const [tu, tv] = FIRE_TOWER, top = FIRE_DECK, w = m(0.55)
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) beam(d, [tu + x * w * 1.3, tv + y * w * 1.3, 0], [tu + x * w, tv + y * w, top], 1.1, steel)
  for (const z of [20, 40, 60]) {
    const k = 1.3 - (0.3 * z) / top
    const c = ([x, y]: readonly [number, number]): Vertex => [tu + x * w * k, tv + y * w * k, z]
    d.line([c([-1, -1]), c([1, -1]), c([1, 1]), c([-1, 1]), c([-1, -1])], 0.7, steel[2])
  }
  block(d, tu, tv, w + m(0.25), w + m(0.25), top, 1.2, steel, 0.8)
  railing(d, [[tu - w - m(0.25), tv + w + m(0.25), top + 1.2], [tu + w + m(0.25), tv + w + m(0.25), top + 1.2], [tu + w + m(0.25), tv - w - m(0.25), top + 1.2], [tu - w - m(0.25), tv - w - m(0.25), top + 1.2], [tu - w - m(0.25), tv + w + m(0.25), top + 1.2]], steel)
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) d.line([[tu + x * w, tv + y * w, top + 1.2], [tu + x * w, tv + y * w, top + 22]], 0.9, steel[2])
  hipRoof(d, tu, tv, w + m(0.35), w + m(0.35), top + 22, 0, top + 29, red[1])
  d.cylinder(tu, tv, m(0.18), top + 12, 4, 0xd8dcd8, 0xc4523f, 0.7, 12)
  // the ladder up the front of the tower, from the ground to the deck
  const lv = tv + w * 1.3 + m(0.15)
  for (const s of [-1, 1]) beam(d, [tu + s * m(0.22), lv, 0], [tu + s * m(0.22), lv - m(0.15) * (1 - 0) * 0 - (w * 0.3), top + 1], 0.7, steel)
  for (let z = 3; z < top; z += 3) {
    const v = lv - (w * 0.3 * z) / top
    beam(d, [tu - m(0.22), v, z], [tu + m(0.22), v, z], 0.45, steel)
  }
  if (detailed(o)) {
    for (const u of [m(0.7), m(1.1)]) d.cylinder(u, m(1.7), m(0.2), 0, 4, red[1], red[0], 0.6, 12)
  }
  return finish(d, eave, o)
}
const FIRE_TOWER = [m(2.2), -m(1.9)] as const
const FIRE_DECK = 78

/** Klinik: a white clinic with a canopy over its door and a green cross. */
function healer(o: BuildingOptions) {
  const d = start("healer", "Clinic", "A white single-storey clinic with a flat roof, a canopy over its doors, a green cross, a bench and potted plants.", 2, o)
  const cu = -m(0.4), cv = -m(1.0), A = m(2.6), B = m(1.8)
  const eave = body(d, { cu, cv, A, B, storeys: [36], roof: "flat", door: { width: m(1.6), height: person.publicDoor, color: glassBlue }, windows: { glass: glassBlue, width: m(1.4), pitch: m(2.0) } }, o.open)
  canopy(d, cu, cv + B, m(1.4), m(1.3), 28)
  greenCross(d, cu + A - m(0.6), cv + B, eave - 6)
  if (detailed(o)) {
    block(d, cu + A - m(0.5), cv + B + m(0.6), m(0.6), m(0.18), 0, 4.5, teak, 0.5)
    shrub(d, cu - A + m(0.2), cv + B + m(0.6), m(0.35))
    shrub(d, m(3.1), m(1.9), m(0.45))
  }
  return finish(d, eave, o)
}
/** A flat canopy on two posts over a door on the +v face at `front`. */
function canopy(d: Drawing, cu: number, front: number, half: number, depth: number, z: number) {
  for (const s of [-1, 1]) block(d, cu + s * (half - m(0.1)), front + depth - m(0.1), m(0.07), m(0.07), 0, z, concrete, 0.6)
  block(d, cu, front + depth / 2, half, depth / 2, z, 2, concrete, 0.9)
}
/** The green cross of a clinic, on the +v face at `front`. */
function greenCross(d: Drawing, cu: number, front: number, z: number) {
  const s = m(0.22), t = m(0.08), f = front + 0.014
  d.face([[cu - t, f, z - 2.2], [cu + t, f, z - 2.2], [cu + t, f, z + 2.2], [cu - t, f, z + 2.2]], 0x3f9a62, 0.6)
  d.face([[cu - s, f, z - 0.8], [cu + s, f, z - 0.8], [cu + s, f, z + 0.8], [cu - s, f, z + 0.8]], 0x3f9a62, 0.6)
}

/** Rumah sakit: a three-storey hospital with window bands, a covered drop-off and a green cross on its roof. */
function hospital(o: BuildingOptions) {
  const d = start("hospital", "Hospital", "A three-storey hospital with bands of windows, a covered drop-off before its glass doors and a green cross on the roof.", 3, o)
  const cu = 0, cv = -m(1.2), A = m(4.6), B = m(3.4)
  const eave = body(d, {
    cu, cv, A, B, storeys: [person.groundStorey, 36, 36], roof: "flat",
    door: { width: m(2.2), height: person.publicDoor + 2, color: glassBlue },
    windows: { glass: glassBlue, width: m(1.6), pitch: m(2.1), sill: 10, head: 28 }
  }, o.open)
  canopy(d, cu, cv + B, m(2.4), m(1.8), 32)
  block(d, cu - A + m(1.2), cv - B + m(1.2), m(0.9), m(0.9), eave, 10, concrete, 0.8)
  d.cylinder(cu + A - m(1.2), cv - B + m(1.2), m(0.6), eave, 9, 0xe3e6de, 0xf3f2ee, 0.8, 14)
  const s = m(0.5), t = m(0.17), z = eave + 12, u = cu + A - m(1.6), v = cv + B - m(0.6)
  d.face([[u - t, v, z - 5], [u + t, v, z - 5], [u + t, v, z + 5], [u - t, v, z + 5]], 0x3f9a62, 0.7)
  d.face([[u - s, v, z - 1.7], [u + s, v, z - 1.7], [u + s, v, z + 1.7], [u - s, v, z + 1.7]], 0x3f9a62, 0.7)
  d.line([[u, v, eave], [u, v, z - 5]], 1.2)
  if (detailed(o)) for (const uu of [-m(3.2), m(3.2)]) shrub(d, uu, cv + B + m(1.0), m(0.45))
  return finish(d, eave, o)
}

/** Pos Satpam: a campus guard post with wide windows, a boom gate and a flagpole (its flag moves; see `itbMotion`). */
function watchhouse(o: BuildingOptions) {
  const d = start("watchhouse", "Guard post", "A campus guard post with wide windows under a shingled gablet roof, a boom gate across the drive and a flagpole.", 2, o)
  const eave = body(d, { cu: -m(1.3), cv: -m(1.0), A: m(1.5), B: m(1.4), rise: 18, door: { width: m(0.9), height: person.door, offset: m(0.7) }, windows: { width: m(1.6), pitch: m(2.2), sill: 9, head: 24, glass: glassBlue } }, o.open)
  sign(d, -m(1.8), -m(1.0) + m(1.4), eave - 6, m(0.8), 4, 0x3d4f6e, 6)
  // the boom gate: its post, the striped arm across the drive
  block(d, m(1.3), m(1.4), m(0.25), m(0.25), 0, 9, concrete, 0.7)
  for (let i = 0; i < 5; i++) beam(d, [m(1.3) + i * m(0.4), m(1.4), 8], [m(1.3) + (i + 1) * m(0.4), m(1.4), 8], 1.2, i % 2 ? red : [0xf7f3ea, 0xe9e5dc, 0xdedad0])
  const [fu, fv] = FLAGPOLE
  block(d, fu, fv, m(0.3), m(0.3), 0, 1.5, andesite, 0.7)
  d.line([[fu, fv, 1.5], [fu, fv, FLAG_TOP]], 1.3)
  if (detailed(o)) lamp(d, m(3.2), -m(2.8))
  return finish(d, eave, o)
}
const FLAGPOLE = [m(2.9), m(2.7)] as const
const FLAG_TOP = 64

/** Bengkel mebel: the carpenter's furniture workshop, open to the road, with a bench, chairs and stacked boards. */
function carpenter(o: BuildingOptions) {
  const d = start("carpenter", "Furniture workshop", "An open furniture workshop on teak posts under a shingled roof, with a workbench, finished chairs, a chest and stacked boards.", 2, o)
  const cu = -m(0.6), cv = -m(1.1), A = m(2.3), B = m(1.7), eave = 3 + 32
  block(d, cu, cv, A + m(0.15), B + m(0.15), 0, 3, andesite, 0.9)
  block(d, cu, cv - B + m(0.08), A, m(0.08), 3, eave - 3, plaster, 0.9)
  block(d, cu - A + m(0.08), cv, m(0.08), B, 3, eave - 3, plaster, 0.9)
  posts(d, [[cu + A, cv + B], [cu + A, cv - B], [cu - A, cv + B], [cu, cv + B]], 3, eave)
  gabletRoof(d, cu, cv, A + m(0.45), B + m(0.45), eave, Math.max(m(0.4), B - A * 0.6), eave + 20, (A + m(0.45)) * 0.32, sirap)
  if (detailed(o)) {
    block(d, cu, cv - m(0.3), m(1.0), m(0.35), 3, 8, teak, 0.6)
    for (const [u, v] of [[m(1.9), m(1.6)], [m(2.7), m(1.9)]] as const) chair(d, u, v)
    block(d, -m(2.4), m(1.8), m(0.5), m(0.35), 0, 5, teak, 0.6)
    for (let k = 0; k < 5; k++) block(d, m(2.6), -m(1.6) + k * m(0.06), m(0.7), m(0.03), 0, 14 - k, wood, 0.3)
  }
  return finish(d, eave, o)
}
function chair(d: Drawing, u: number, v: number) {
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) block(d, u + x * m(0.18), v + y * m(0.18), m(0.025), m(0.025), 0, 4.5, teak, 0.3)
  block(d, u, v, m(0.22), m(0.22), 4.5, 0.6, teak, 0.4)
  block(d, u, v - m(0.2), m(0.22), m(0.03), 5, 4.5, teak, 0.4)
}

// ------------------------------------------------------------------ the dispatcher

type Maker = (options: BuildingOptions) => InkAsset
export const itbMakers: Partial<Record<KindId, Maker>> = {
  lumberjack, forester, fishery, farm, mill, bakery: (o) => bakery(o), smokehouse, sheep, weaver, builder, market, chapel: musala,
  granary, firewatch, healer, hospital, watchhouse, carpenter
}

/** Presentation sizes: half the body, the eave and the highest point (markers, scaffolding, fire). */
export const itbDimensions: Partial<Record<KindId, { half: number; height: number; top: number }>> = {
  lumberjack: { half: m(1.9), height: 41, top: 66 },
  forester: { half: m(1.9), height: 29, top: 46 },
  fishery: { half: m(1.7), height: 33, top: 50 },
  farm: { half: m(2.4), height: 41, top: 60 },
  mill: { half: m(1.9), height: 41, top: 100 },
  bakery: { half: m(1.9), height: 41, top: 58 },
  smokehouse: { half: m(1.8), height: 41, top: 60 },
  sheep: { half: m(2.6), height: 31, top: 50 },
  weaver: { half: m(2.2), height: 37, top: 62 },
  builder: { half: m(1.9), height: 41, top: 55 },
  market: { half: m(3.1), height: 35, top: 58 },
  chapel: { half: m(2.3), height: 34, top: 82 },
  granary: { half: m(1.6), height: 27, top: 60 },
  firewatch: { half: m(1.7), height: 41, top: 110 },
  healer: { half: m(2.6), height: 39, top: 46 },
  hospital: { half: m(4.6), height: 115, top: 132 },
  watchhouse: { half: m(1.5), height: 41, top: 66 },
  carpenter: { half: m(2.3), height: 35, top: 58 }
}

/** Where a kind's working smoke rises: the mouth of its flue, turned to its road. */
export function itbSmokeOrigin(id: KindId, doors?: BuildingOptions["doors"]): Vertex | null {
  const flue = id === "bakery" ? BAKERY_FLUES[0] : id === "smokehouse" ? SMOKEHOUSE_FLUE : null
  return flue ? workshopPoint([flue[0], flue[1], flue[2] + 0.3], doors) : null
}

/** A kind's moving part: a flag at the top of its pole or a rotor on its mast, turned to its road; null if none. */
export function itbMotion(id: KindId, doors?: BuildingOptions["doors"]): { part: "flag" | "sails"; at: Vertex } | null {
  if (id === "watchhouse") return { part: "flag", at: workshopPoint([FLAGPOLE[0], FLAGPOLE[1], FLAG_TOP], doors) }
  if (id === "townhall") return { part: "flag", at: workshopPoint([AULA_FLAGPOLE[0], AULA_FLAGPOLE[1], AULA_FLAG_TOP], doors) }
  if (id === "mill") return { part: "sails", at: workshopPoint([MILL_MAST[0], MILL_MAST[1], MILL_HUB], doors) }
  return null
}
/** Aula Barat's flagpole stands on the lawn before it. */
export const AULA_FLAGPOLE = [m(3.9), m(4.4)] as const
export const AULA_FLAG_TOP = 72

/** The merah putih: red over white, hanging from the top of a pole. */
export function makeMerahPutih() {
  const d = new Drawing("flag-merah-putih", "Merah putih", "")
  const w = m(0.9), h = 3
  d.face([[0, 0, 0], [0, w, 0], [0, w, -h], [0, 0, -h]], 0xd8382f, 0.6)
  d.face([[0, 0, -h], [0, w, -h], [0, w, -2 * h], [0, 0, -2 * h]], 0xf7f7f2, 0.6)
  return d.asset
}

