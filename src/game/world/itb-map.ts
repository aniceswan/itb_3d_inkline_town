/**
 * The ITB Ganesha campus as a town's land (see `itb-land-data.ts`, drawn from OpenStreetMap):
 * the city streets and the campus lanes are already laid, the Cikapundung river, the ponds of
 * Taman Ganesha and the zoo, and Kolam Indonesia Tenggelam are water, the zoo's woods and
 * Babakan Siliwangi are dense forest, the parks have a few trees. The town hall (Aula Barat)
 * stands where it stands. Stone and ore crop out on the wooded slope of the Cikapundung valley,
 * between Jalan Tamansari and the river.
 * Pure: the same charter always makes the same land; only the trees and rocks vary with the seed.
 */
import * as Random from "@typeonce/ritmo/Random"

import { GROWN, kinds, type CharterValue } from "../content/index.ts"
import type { Rules } from "../rules/config.ts"
import { key } from "./grid.ts"
import { ITB_HALL, ITB_ROWS } from "./itb-land-data.ts"
import { GRID, inside, type Point } from "./iso.ts"
import type { Land } from "./mapgen.ts"

/** Rocks are counted as on a medium island (about this many cells), not the whole campus. */
const REFERENCE_CELLS = 1200

export const itbLand = (charter: CharterValue, rules: Rules): Land => {
  const random = Random.make(charter.seed)
  const richness = rules.lands[charter.land]
  const at = (c: Point) => (inside(c.x, c.y) ? ITB_ROWS[c.y]![c.x]! : " ")
  const taken = new Set<number>()
  const take = (c: Point) => taken.add(key(c.x, c.y))
  const free = (c: Point) => inside(c.x, c.y) && !taken.has(key(c.x, c.y)) && ".pkF".includes(at(c))
  const cellsOf = (ch: string): Array<Point> => {
    const out: Array<Point> = []
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (ITB_ROWS[y]![x] === ch) out.push({ x, y })
    return out
  }

  const hall = ITB_HALL
  const size = kinds.townhall.size
  for (let dx = 0; dx < size; dx++) for (let dy = 0; dy < size; dy++) take({ x: hall.x + dx, y: hall.y + dy })
  const roads = cellsOf("r")
  roads.forEach(take)
  const water = cellsOf("w")
  water.forEach(take)

  // Outcrops of stone and deposits of ore on the rocky ground.
  const rocks: Array<{ cell: Point; ore: boolean; amount: number }> = []
  const rocky = cellsOf("k")
  const per = (perThousand: number) => Math.max(1, Math.round((REFERENCE_CELLS / 1000) * perThousand))
  const outcrop = (ore: boolean) => {
    for (let tries = 0; tries < 50; tries++) {
      const centre = rocky[random.integer(0, rocky.length)]!
      if (!free(centre)) continue
      const count = random.integer(3, 7)
      for (let i = 0; i < count; i++) {
        const c = { x: centre.x + random.integer(-1, 2), y: centre.y + random.integer(-1, 2) }
        if (!free(c)) continue
        rocks.push({ cell: c, ore, amount: richness.rock })
        take(c)
      }
      return
    }
  }
  for (let i = 0; i < per(richness.stone); i++) outcrop(false)
  for (let i = 0; i < per(richness.ore); i++) outcrop(true)

  // Forests and parks, thicker on richer land; a few lone trees on open ground.
  const trees: Array<{ cell: Point; growth: number }> = []
  const plant = (c: Point) => {
    if (!free(c)) return
    trees.push({ cell: c, growth: random.next() < 0.8 ? GROWN.tree : random.integer(0, GROWN.tree) })
    take(c)
  }
  const dense = 0.45 + richness.forests * 0.05
  for (const c of cellsOf("F")) if (random.next() < dense) plant(c)
  for (const c of cellsOf("p")) if (random.next() < 0.25) plant(c)
  // The rocky slope of the Cikapundung valley stays wooded between its outcrops.
  for (const c of cellsOf("k")) if (random.next() < dense * 0.6) plant(c)
  for (const c of cellsOf(".")) if (random.next() < 0.012) plant(c)

  // The whole square is land: the campus runs on past the map's edges.
  const mask = "1".repeat(GRID * GRID)
  return { mask, cells: GRID * GRID, hall, roads, water, trees, rocks }
}
