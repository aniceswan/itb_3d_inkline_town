/**
 * Homes around the ITB campus, to human scale (see `itb-kit.ts`): the one-storey kampung houses of
 * Tamansari and Pelesiran, the two-storey rooming houses (kos) students live in, and the three-storey
 * houses of the streets above Dago. Clay tile roofs, plastered walls in Bandung's soft colours.
 */
import { U } from "../../../game/world/iso.ts"
import { Drawing, palette, sides, type Side } from "./primitives.ts"
import { block } from "./workshops.ts"
import {
  andesite, concrete, door, gableRoof, genteng, hipRoof, m, parapet, person, plaster, railing, turned, windows
} from "./itb-kit.ts"

type Shades = readonly [number, number, number]
/** The door colour the house tests look for. */
export const HOUSE_DOOR = 0xb59b77

const walls: ReadonlyArray<Shades> = [
  plaster,
  [0xf3f0e4, 0xe1dccb, 0xcfc9b4],
  [0xe9f0e4, 0xd6e0cf, 0xc2cfba],
  [0xe6edf2, 0xd2dce3, 0xbecad3],
  [0xf6eadf, 0xe7d6c6, 0xd5c1ae]
]
const roofs = [genteng, 0x9a5b3a, 0x7d6a5c, 0xc4523f, 0x6f6a66]

/** The storey height and the plinth of a home, and its eave (`residentialHeight`). */
export const HOUSE_PLINTH = 3
export const houseEave = (tier: 1 | 2 | 3) => HOUSE_PLINTH + tier * person.houseStorey
/** Half the width of a home of a tier, in cells. */
export const houseHalf = (tier: 1 | 2 | 3) => (tier === 1 ? 5.4 : 5.6) * U

const quarter: Record<Side, number> = { left: 0, right: 1, backLeft: 2, backRight: 3 }

export function itbHouse(tier: 1 | 2 | 3, n: number, id: string, options: { doors?: Partial<Record<Side, boolean>>; fit?: number; plate?: boolean } = {}) {
  const fit = options.fit ?? 1
  const d = new Drawing(
    id,
    tier === 1 ? "Kampung house" : tier === 2 ? "Rooming house (kos)" : "Three-storey house",
    tier === 1
      ? "A one-storey kampung house on a low plinth, with a tiled gable roof and a small porch."
      : tier === 2
        ? "A two-storey student rooming house with a balcony over the door and a hipped tile roof."
        : "A three-storey house with balconies, a flat front and a hipped tile roof."
  )
  d.asset.category = "homes"
  d.asset.reference = { type: "house", tier, variant: n }
  d.asset.footprint = 1
  if (options.plate !== false) d.plate(1)
  const wall = walls[Math.floor(n * 31) % walls.length]!, roof = roofs[Math.floor(n * 97) % roofs.length]!
  const a = houseHalf(tier), H = houseEave(tier), z0 = HOUSE_PLINTH
  const doorSides = sides.filter(side => (options.doors ? !!options.doors[side] : side === "right"))
  block(d, 0, 0, a + m(0.1), a + m(0.1), 0, z0, andesite, 0.9)
  block(d, 0, 0, a, a, z0, H - z0, wall, 1.2)
  // storey lines
  for (let f = 1; f < tier; f++) {
    const z = z0 + f * person.houseStorey
    d.line([[-a, a + 0.006, z], [a, a + 0.006, z], [a + 0.006, a, z], [a + 0.006, -a, z]], 0.6, palette.ink, 0.5)
    d.line([[-a - 0.006, a, z], [-a - 0.006, -a, z], [-a, -a - 0.006, z], [a, -a - 0.006, z]], 0.6, palette.ink, 0.5)
  }
  if (fit > 0.3) {
    const floors = Array.from({ length: tier }, (_, i) => z0 + i * person.houseStorey)
    // every side but a door's has windows; a door's side has them on the floors above
    for (const side of sides) {
      const isDoor = doorSides.includes(side)
      turned(d, quarter[side], () => {
        windows(d, 0, 0, a, a, {
          floors: isDoor ? floors.slice(1) : floors, width: m(0.9), pitch: m(1.6), glass: palette.glass,
          blind: ["right", "backRight", "backLeft"]
        })
        if (isDoor) {
          door(d, tier === 1 ? -m(0.35) : 0, 0, a, m(0.9), person.door, HOUSE_DOOR, 0, false, z0)
          if (tier === 1) d.face([[m(0.25), a + 0.006, z0 + person.sill], [m(1.05), a + 0.006, z0 + person.sill], [m(1.05), a + 0.006, z0 + person.head], [m(0.25), a + 0.006, z0 + person.head]], palette.glass, 0.8)
          // a step up to the door
          block(d, tier === 1 ? -m(0.35) : 0, a + m(0.15), m(0.6), m(0.12), 0, person.step, andesite, 0.6)
          if (tier >= 2) balconies(d, a, floors.slice(1), wall)
          else porch(d, a, z0, roof)
        }
      })
    }
  }
  if (fit > 0) {
    const rise = 12 * fit + 0.5
    if (tier === 1) {
      const along = Math.floor(n * 7) % 2 === 0
      turned(d, along ? 0 : 1, () => gableRoof(d, 0, 0, a + m(0.3), a, H, H + rise, roof, wall, m(0.3), H))
    } else if (tier === 2) hipRoof(d, 0, 0, a + m(0.3), a + m(0.3), H, a * 0.4, H + rise, roof)
    else {
      parapet(d, 0, 0, a, a, H, 4, concrete)
      hipRoof(d, -m(0.15), -m(0.15), a - m(0.35), a - m(0.35), H + 2, 0, H + 2 + rise * 0.9, roof)
    }
  }
  return d.asset
}

/** A tiled canopy (tritisan) over the door and the window of a kampung house, on two brackets. */
function porch(d: Drawing, a: number, z0: number, roof: number) {
  const front = a + m(0.3), z = z0 + 24
  for (const u of [-m(0.75), m(1.1)]) d.line([[u, a + 0.006, z - 3], [u, front - m(0.02), z]], 0.8, 0x8a6440)
  d.face([[-m(0.85), a, z + 2.5], [m(1.2), a, z + 2.5], [m(1.2), front, z], [-m(0.85), front, z]], roof === genteng ? 0xe3b6a2 : 0xd8c4b4, 1)
}

/** Concrete balconies with a railing over the door, one on each upper floor. */
function balconies(d: Drawing, a: number, floors: ReadonlyArray<number>, wall: Shades) {
  const w = a - m(0.4), depth = m(0.3)
  for (const z of floors) {
    block(d, 0, a + depth / 2, w, depth / 2, z - 1.5, 1.5, concrete, 0.7)
    railing(d, [[-w, a + depth, z], [w, a + depth, z]])
    d.face([[-m(0.45), a + 0.006, z], [m(0.45), a + 0.006, z], [m(0.45), a + 0.006, z + person.door], [-m(0.45), a + 0.006, z + person.door]], wall === plaster ? 0x9fb4c0 : palette.glass, 0.8)
  }
}
