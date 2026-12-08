/**
 * What the town's great buildings become, as the campus's (see `itb-kit.ts` for the scale):
 * the town hall, Aula Barat, grows into Sabuga (Sasana Budaya Ganesha), ITB's great hall, and then the
 * Rectorate, the seat of the campus's government (each taller than the last: the skyline marks the town's rise); the canteen into a two-storey food court; and the upgrades to the other buildings.
 */
import type { KindId } from "../../../game/content/index.ts"
import { U } from "../../../game/world/iso.ts"
import { Drawing, palette, type InkAsset, type Vertex } from "./primitives.ts"
import { beam, block, orient, wheel } from "./workshops.ts"
import type { BuildingOptions } from "./buildings.ts"
import { body } from "./itb-campus.ts"
import {
  andesite, building, concrete, door, finishing, gabletRoof, genteng, glassBlue, hipRoof, lamp, m, person, plaster, posts, ring, sign, sirap, shrub,
  roofShades, teak, windows
} from "./itb-kit.ts"

type Shades = readonly [number, number, number]
const P3 = 23 * U
const red: Shades = [0xd86a5a, 0xc4523f, 0xa94434]
/** The civic buildings' doors: pale teak (the colour the milestone tests look for). */
const CIVIC_DOOR = 0xbda683

/** Each civic level's eave and highest point (level 1 is Sabuga, 2 the Rectorate). */
export const ITB_CIVIC: Readonly<Record<1 | 2, { readonly height: number; readonly top: number }>> = {
  1: { height: 44, top: 140 },
  2: { height: 3 + person.groundStorey + 36 + 36, top: 168 }
}

/** Gedung Rektorat: three storeys of white walls and blue glass behind fins, a portico, and a stepped shingle crown. */
export function makeRektorat(options: BuildingOptions = {}) {
  const d = new Drawing("cityhall", "Rectorate", "ITB's Rectorate: three storeys of white walls and blue glass between fins, a columned portico, and a stepped shingle roof as the campus's.")
  building(d, "townhall", 3)
  if (options.plate !== false) d.plate(3)
  const cu = 0, cv = -m(0.8), A = m(4.6), B = m(3.4)
  const eave = body(d, {
    cu, cv, A, B, storeys: [person.groundStorey, 36, 36], roof: "tumpang", rise: 46,
    door: { width: m(2.4), height: person.publicDoor + 4, color: CIVIC_DOOR },
    windows: { glass: glassBlue, width: m(1.1), pitch: m(1.6), sill: 8, head: 30 }
  }, options.open)
  // fins up the walls between the windows
  for (let s = -A + m(0.8); s < A; s += m(1.6)) block(d, cu + s, cv + B + m(0.1), m(0.07), m(0.1), 3, eave - 3, concrete, 0.4)
  // the portico: four columns and a slab before the doors, the name above
  posts(d, [[-m(2.2), cv + B + m(1.6)], [-m(0.8), cv + B + m(1.6)], [m(0.8), cv + B + m(1.6)], [m(2.2), cv + B + m(1.6)]], 3, 46, m(0.14), plaster)
  block(d, 0, cv + B + m(0.85), m(2.6), m(0.9), 46, 3, concrete, 0.9)
  sign(d, 0, cv + B + m(1.75), 46.5, m(1.6), 2, 0x3d4f6e, 8)
  block(d, 0, cv + B + m(1.0), m(2.8), m(1.1), 0, 3, andesite, 0.8)
  if ((options.fit ?? 1) > 0.6) for (const u of [-m(4.4), m(4.4)]) shrub(d, u, m(3.6), m(0.5))
  return finishing(orient(d.asset, options.doors), eave, options.fit ?? 1)
}

/**
 * Sabuga, Sasana Budaya Ganesha: a fan-shaped auditorium behind a colonnade. Its great tiled roof rises
 * from the curved eave to the stage house at the back, a tall plain block over the stage. Its plan (a half
 * ellipse) and its proportions follow the Sabuga reference model, made to fit the plot.
 */
export function makeSabuga(options: BuildingOptions = {}) {
  const d = new Drawing("guildhall", "Sabuga", "Sasana Budaya Ganesha, ITB's great hall: a fan-shaped auditorium behind a colonnade, under a single great tiled roof that rises to the stage house.")
  building(d, "townhall", 3)
  if (options.plate !== false) d.plate(3)
  const detail = (options.fit ?? 1) > 0.6
  const back = -m(3.4), Ru = m(5.3), Rv = m(8.0), n = 16, wallTop = 40, eave = ITB_CIVIC[1].height
  // the stage house: across the back, from the ground to well above the hall
  const sw = m(3.0), sd = m(1.0), sv = back - sd + m(0.05), stageTop = SABUGA_STAGE
  const at = (t: number, k = 1, z = 0): Vertex => [Math.cos(t) * Ru * k, back + Math.sin(t) * Rv * k, z]
  const arc = (k: number, z: number) => Array.from({ length: n + 1 }, (_, i) => at((Math.PI * i) / n, k, z))
  // the podium and the hall walls behind the colonnade
  const podium = arc(1.03, 0), walls = arc(0.9, 0)
  for (let i = 0; i < n; i++) {
    const [a, b] = [podium[i]!, podium[i + 1]!]
    d.face([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], 4], [a[0], a[1], 4]], andesite[1], 0.8)
    const [c, e] = [walls[i]!, walls[i + 1]!]
    d.face([[c[0], c[1], 4], [e[0], e[1], 4], [e[0], e[1], wallTop], [c[0], c[1], wallTop]], i % 2 ? plaster[1] : plaster[2], 0.9)
    if (i % 2 === 0) d.face([[c[0] + (e[0] - c[0]) * 0.2, c[1] + (e[1] - c[1]) * 0.2, 8], [c[0] + (e[0] - c[0]) * 0.8, c[1] + (e[1] - c[1]) * 0.8, 8], [c[0] + (e[0] - c[0]) * 0.8, c[1] + (e[1] - c[1]) * 0.8, 32], [c[0] + (e[0] - c[0]) * 0.2, c[1] + (e[1] - c[1]) * 0.2, 32]], glassBlue, 0.6)
  }
  d.face([...podium.map(([u, v]): Vertex => [u, v, 4])].reverse(), andesite[0], 0.8)
  // the colonnade round the curve
  for (const [u, v] of arc(1.0, 0)) d.cylinder(u, v, m(0.16), 4, eave - 4, 0xf3f2ee, 0xdedcd6, 0.6, 10)
  // the back wall of the hall, up to where the roof meets the stage house
  const ridge = 92
  d.face([[-Ru * 1.03, back, 0], [Ru * 1.03, back, 0], [Ru * 1.03, back, eave], [sw, back, ridge], [-sw, back, ridge], [-Ru * 1.03, back, eave]], plaster[2], 1.1)
  // the great roof: each bay of the curved eave rises to its share of the stage house's front
  const eaves = arc(1.03, eave), { light, dark } = roofShades(genteng)
  const top = (i: number): Vertex => [sw * Math.cos((Math.PI * i) / n), back, ridge]
  for (let i = 0; i < n; i++) d.face([eaves[i]!, eaves[i + 1]!, top(i + 1), top(i)], i < n / 2 ? dark : light, 0.9)
  for (const k of [0.33, 0.66]) d.line(eaves.map(([u, v, z], i): Vertex => { const t = top(i); return [u + (t[0] - u) * k, v + (t[1] - v) * k, z + (t[2] - z) * k] }), 0.5, palette.ink, 0.4)
  d.line(eaves, 1.1)
  // the stage house, with a band of louvres near its top
  block(d, 0, sv, sw, sd, 0, stageTop, plaster, 1.2)
  if (detail) for (const side of ["right", "left"] as const) for (let k = -2; k <= 2; k++) {
    const u = k * m(1.1)
    if (side === "left") d.face([[u - m(0.35), sv + sd + 0.006, stageTop - 14], [u + m(0.35), sv + sd + 0.006, stageTop - 14], [u + m(0.35), sv + sd + 0.006, stageTop - 5], [u - m(0.35), sv + sd + 0.006, stageTop - 5]], 0x8f9a94, 0.5)
  }
  block(d, 0, sv, sw + m(0.1), sd + m(0.1), stageTop, 2, concrete, 0.8)
  // the main doors in the middle of the curve, and broad steps up to them
  door(d, 0, 0, back + Rv * 0.9, m(2.2), person.publicDoor + 4, CIVIC_DOOR, options.open ?? 0, true, 4)
  for (let i = 0; i < 3; i++) block(d, 0, back + Rv * 1.03 + m(0.125) + m(0.25) * (2 - i), m(2.2), m(0.125), 0, (i + 1) * 4 / 3, andesite, 0.6)
  if (detail) for (const u of [-P3 + m(0.5), P3 - m(0.5)]) lamp(d, u, P3 - m(0.6))
  return finishing(orient(d.asset, options.doors), eave, options.fit ?? 1)
}
const SABUGA_STAGE = 138

/** The town hall at an upgrade level: Sabuga, then the Rectorate. */
export function itbCivic(level: number, options: BuildingOptions = {}): InkAsset {
  return level >= 2 ? makeRektorat(options) : makeSabuga(options)
}

/** Kantin bersama: a two-storey food court, stalls under the open ground floor, glazed dining above. */
export function makeFoodCourt(options: BuildingOptions = {}) {
  const d = new Drawing("market-hall", "Food court", "A two-storey campus food court: stalls on an open ground floor of slender columns, glazed dining above, under a shingled gablet roof.")
  building(d, "market", 2)
  d.asset.reference = { type: "building", kind: "market", tier: 2 }
  if (options.plate !== false) d.plate(2)
  const cu = 0, cv = -m(0.5), A = m(3.0), B = m(2.4), g = 3 + person.storey, eave = g + 34
  block(d, cu, cv, A + m(0.15), B + m(0.15), 0, 3, concrete, 0.9)
  posts(d, ring(cu, cv, A, B, m(2.0)), 3, g, m(0.12), concrete)
  // the stalls along the back of the ground floor
  ;[0xc4523f, 0x2f8c87, 0xd6ae2e, 0x3d6db5].forEach((c, i) => {
    const u = cu - A + m(0.75) + i * m(1.5)
    block(d, u, cv - B + m(0.55), m(0.65), m(0.45), 3, 9, plaster, 0.7)
    d.face([[u - m(0.6), cv - B + m(1.0) + 0.006, 4], [u + m(0.6), cv - B + m(1.0) + 0.006, 4], [u + m(0.6), cv - B + m(1.0) + 0.006, 9], [u - m(0.6), cv - B + m(1.0) + 0.006, 9]], c, 0.5)
  })
  // the upper floor: a slab, glazing and a railing
  block(d, cu, cv, A + m(0.2), B + m(0.2), g, 2, concrete, 0.9)
  block(d, cu, cv, A - m(0.3), B - m(0.3), g + 2, eave - g - 2, [0xe8f0f3, 0xd2e0e7, 0xbfd0d9], 1)
  windows(d, cu, cv, A - m(0.3), B - m(0.3), { floors: [g + 2], sill: 3, head: 28, width: m(1.3), pitch: m(1.5), glass: glassBlue })
  gabletRoof(d, cu, cv, A + m(0.4), B + m(0.4), eave, Math.max(m(0.4), B - A * 0.6), eave + 22, (A + m(0.4)) * 0.32, sirap)
  sign(d, cu, cv + B + m(0.2), g + 3, m(1.5), 5, 0x2f8c87, 8)
  if ((options.fit ?? 1) > 0.6) for (const [u, v] of [[-m(1.4), m(2.6)], [m(1.4), m(2.6)]] as const) {
    block(d, u, v, m(0.5), m(0.35), 0, 7.5, teak, 0.6)
    for (const s of [-1, 1]) block(d, u, v + s * m(0.55), m(0.5), m(0.1), 0, 4.5, teak, 0.5)
  }
  return finishing(orient(d.asset, options.doors), eave, options.fit ?? 1)
}
export const FOOD_COURT = { eave: 3 + person.storey + 34, top: 3 + person.storey + 34 + 25 }

// ------------------------------------------------------------------ what upgrades add

/** What an upgrade adds to a kind's ITB building, in its own frame (+v to the road). */
export function itbDress(id: KindId, _level: number): InkAsset | null {
  const d = new Drawing(`${id}-upgrade`, "Upgrade", "")
  switch (id) {
    case "warehouse": {
      // a loading dock beside the Labtek: a canopy on posts, pallets of crates and a pallet truck
      const u = 16.5 * U, v = 4 * U
      posts(d, [[u - 4.5 * U, v - 9 * U], [u + 4.5 * U, v - 9 * U], [u - 4.5 * U, v + 9 * U], [u + 4.5 * U, v + 9 * U]], 0, 30, m(0.1), [0xb8c0bb, 0x95a09a, 0x77837c])
      block(d, u, v, 5 * U, 9.5 * U, 30, 1.5, [0xdfe3df, 0xc9cec9, 0xb5bbb5], 0.9)
      block(d, u, v, 5 * U, 9 * U, 0, 3, concrete, 0.8)
      for (const [x, y, c] of [[-2, -5, 0x8a58a8], [2, -5, 0x2f8c87], [-2, 0, 0xd6ae2e], [0, 0, 0xc4523f]] as const) d.crate(u + x * U, v + y * U, 3, c, 1.6 * U, 6)
      d.crate(u - 2 * U, v - 5 * U, 9, 0xc4523f, 1.6 * U, 6)
      block(d, u + 2 * U, v + 5 * U, 1.2 * U, 2 * U, 3, 1.2, [0xc4523f, 0xa94434, 0x8f3a2c], 0.6)
      beam(d, [u + 2 * U, v + 7 * U, 4], [u + 2 * U, v + 8.5 * U, 11], 0.7)
      return d.asset
    }
    case "bakery": {
      // a second oven and its chimney
      block(d, m(2.6), -m(3.2), m(0.9), m(0.45), 0, 10, [0xd99a7e, 0xc77d63, 0xb5654a], 1)
      block(d, m(2.1), -m(1.9), m(0.25), m(0.25), 10, 28, [0xd99a7e, 0xc77d63, 0xb5654a], 0.9)
      block(d, m(2.1), -m(1.9), m(0.32), m(0.32), 36.5, 1.5, [0xd99a7e, 0xc77d63, 0xb5654a], 0.7)
      d.face([[m(2.1) - m(0.18), -m(1.9) - m(0.18), 38.02], [m(2.1) + m(0.18), -m(1.9) - m(0.18), 38.02], [m(2.1) + m(0.18), -m(1.9) + m(0.18), 38.02], [m(2.1) - m(0.18), -m(1.9) + m(0.18), 38.02]], 0x68726c, 0)
      for (let i = 0; i < 3; i++) block(d, -m(2.9), m(1.2) + i * m(0.5), m(0.4), m(0.18), 0, 9 - i, [0xc49a6c, 0xa77d52, 0x8a6440], 0.5)
      return d.asset
    }
    case "farm": {
      // a second leuit and a saung, the bamboo shelter where farmers rest
      const u = -m(3.4), v = m(2.6)
      posts(d, [[u - m(0.9), v - m(0.9)], [u + m(0.9), v - m(0.9)], [u - m(0.9), v + m(0.9)], [u + m(0.9), v + m(0.9)]], 0, 26, m(0.07), [0xe6d49a, 0xd2bd7c, 0xbba465])
      block(d, u, v, m(1.0), m(1.0), 4, 1.2, [0xe6d49a, 0xd2bd7c, 0xbba465], 0.7)
      hipRoof(d, u, v, m(1.3), m(1.3), 26, 0, 38, 0x4a4038)
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) d.cylinder(m(1.0) + i * m(0.6), -m(0.2) + j * m(0.6), m(0.18), 0, 5, 0xe0c46a, 0xf0dc94, 0.6, 8)
      return d.asset
    }
    case "firewatch": {
      // a motor pump on a red cart and a hose reel
      const u = m(1.0), v = m(2.1)
      block(d, u, v, m(0.7), m(0.4), 2.5, 5, red, 0.8)
      for (const du of [-m(0.5), m(0.5)]) wheel(d, u + du, v + m(0.45), 2.5, 2.6)
      beam(d, [u - m(0.7), v, 6], [u - m(1.3), v, 4], 0.7)
      d.cylinder(-m(1.4), m(2.3), m(0.45), 0, 1.2, 0xc4523f, 0xd86a5a, 0.6, 14)
      for (let i = 0; i < 3; i++) d.cylinder(-m(1.4), m(2.3), m(0.42), 1.2 + i * 0.8, 0.6, 0xe9e5dc, 0xf7f3ea, 0.4, 14)
      return d.asset
    }
  }
  return null
}

