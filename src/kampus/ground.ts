/**
 * Lantai peta dalam ukuran asli: tanah, kampus, taman dan hutan, lapangan, parkir, air, jalan raya dan jalan
 * setapak, selasar beratap, sungai, dan pohon. Semuanya dibagi ke petak-petak `TILE` meter supaya tiap
 * potongan modelnya tak terlalu besar.
 */
import { Drawing, mix } from "../render/pixi3d/assets/primitives.ts"
import type { Campus } from "./campus.ts"
import { GridIndex, inside, seeded, toSegment } from "./geo.ts"
import { CELL_M, flat, P } from "./ink.ts"
import { drawTree, treeSize, type Tree, type TreeKind, type TreeLook } from "./trees.ts"
import { landmarks, type Landmark } from "./data/landmarks.ts"

export type { Tree, TreeLook } from "./trees.ts"
import type { AreaKind, OsmRoad, Xy } from "./types.ts"

export const TILE = 170
export const tileOf = (x: number, y: number) => `${Math.floor(x / TILE)},${Math.floor(y / TILE)}`

const areaColor: Record<AreaKind, number> = {
  taman: 0xd3e2c2, hutan: 0xbdd5ab, air: 0xa9cbe0, parkir: 0xdddbd2, lapangan: 0xc4dca9, proyek: 0xe3d9c2
}
const areaLift: Record<AreaKind, number> = { parkir: 0.03, proyek: 0.03, taman: 0.05, lapangan: 0.06, hutan: 0.07, air: 0.08 }
const roadColor = (k: string) =>
  k === "primary" || k === "secondary" || k === "primary_link" ? 0xb9bcb6
  : k === "tertiary" || k === "residential" || k === "unclassified" ? 0xc8cac3
  : k === "service" || k === "living_street" ? 0xd2d2ca
  : k === "steps" ? 0xd9cfb8
  : 0xe6dcc4
const roadLift = (k: string) => (k === "footway" || k === "path" || k === "steps" || k === "corridor" || k === "pedestrian" || k === "cycleway" || k === "track" ? 0.1 : k === "service" || k === "living_street" ? 0.12 : 0.14)
const isWalk = (r: OsmRoad) => roadLift(r.k) === 0.1


/** Pohon dari OSM, ditambah pohon di taman, hutan kota, dan sepanjang jalan kampus (ITB kampus yang rimbun). */
export function plantTrees(campus: Campus): Array<Tree> {
  const random = seeded(1920)
  const buildings = new GridIndex<ReadonlyArray<Xy>>(30)
  for (const b of campus.buildings) {
    const xs = b.footprint.map((p) => p[0]), ys = b.footprint.map((p) => p[1])
    buildings.add(b.footprint, Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3)
  }
  const roads = new GridIndex<{ a: Xy; b: Xy; w: number }>(30)
  for (const r of campus.data.roads)
    for (let i = 0; i + 1 < r.p.length; i++) {
      const a = r.p[i]!, b = r.p[i + 1]!
      roads.add({ a, b, w: r.w }, Math.min(a[0], b[0]) - 10, Math.min(a[1], b[1]) - 10, Math.max(a[0], b[0]) + 10, Math.max(a[1], b[1]) + 10)
    }
  const water = campus.data.areas.filter((a) => a.k === "air" || a.k === "lapangan" || a.k === "parkir")
  const [x0, y0, x1, y1] = campus.data.area
  const clear = (x: number, y: number, margin: number) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false
    for (const f of buildings.near(x, y)) if (inside(x, y, f) || nearRing(x, y, f, margin)) return false
    for (const s of roads.near(x, y)) if (toSegment(x, y, s.a, s.b).distance < s.w / 2 + margin * 0.6) return false
    for (const a of water) if (inside(x, y, a.p)) return false
    return true
  }
  const out: Array<Tree> = []
  const placed = new GridIndex<Xy>(12)
  const crowded = (x: number, y: number, d: number) => placed.near(x, y).some((p) => Math.hypot(p[0] - x, p[1] - y) < d)
  /** Jenis pohon menurut tempatnya: [peneduh, trembesi, cemara, palem, bunga] sebagai peluang. */
  const mixes = {
    avenue: [0.86, 0.04, 0, 0, 0.1],
    walk: [0.6, 0.06, 0.07, 0.12, 0.15],
    park: [0.38, 0.32, 0.1, 0.08, 0.12],
    wood: [0.56, 0.26, 0.14, 0, 0.04],
    town: [0.7, 0.1, 0.05, 0.1, 0.05]
  } satisfies Record<string, readonly [number, number, number, number, number]>
  const kinds: ReadonlyArray<TreeKind> = ["peneduh", "trembesi", "cemara", "palem", "bunga"]
  const plant = (x: number, y: number, where: keyof typeof mixes, big = 1) => {
    let pick = random(), i = 0
    const odds = mixes[where]
    while (i < odds.length - 1 && pick >= odds[i]!) pick -= odds[i++]!
    const kind = kinds[i]!, size = treeSize[kind]
    const height = (size.height[0] + random() * (size.height[1] - size.height[0])) * big
    const crown = height * (size.crown[0] + random() * (size.crown[1] - size.crown[0]))
    out.push({ x, y, height, crown, kind, seed: random() })
    placed.add([x, y], x, y, x, y)
  }
  for (const [x, y] of campus.data.trees) plant(x, y, "walk")
  // parks and woods
  for (const a of campus.data.areas) {
    if (a.k !== "taman" && a.k !== "hutan") continue
    const spacing = a.k === "hutan" ? 7 : 11
    const xs = a.p.map((p) => p[0]), ys = a.p.map((p) => p[1])
    for (let x = Math.min(...xs); x < Math.max(...xs); x += spacing)
      for (let y = Math.min(...ys); y < Math.max(...ys); y += spacing) {
        const tx = x + (random() - 0.5) * spacing * 0.8, ty = y + (random() - 0.5) * spacing * 0.8
        if (a.k === "taman" && random() < 0.35) continue
        if (!inside(tx, ty, a.p) || !clear(tx, ty, 2.5) || crowded(tx, ty, spacing * 0.6)) continue
        plant(tx, ty, a.k === "hutan" ? "wood" : "park", a.k === "hutan" ? 1.1 : 1)
      }
  }
  // along the campus's roads and walks, and the town's avenues (Jl. Ganesha, Jl. Tamansari, Jl. Djuanda)
  for (const r of campus.data.roads) {
    const avenue = /Ganesha|Tamansari|Djuanda|Siliwangi|Dayang Sumbi|Boulevard/i.test(r.n ?? "")
    const onCampus = r.p.some(([x, y]) => inside(x, y, campus.data.campus))
    if (!avenue && !onCampus) continue
    if (r.k === "steps" || r.k === "corridor") continue
    // the Boulevard's old trees stand close, their crowns meeting overhead (as in the photos)
    const boulevard = /Boulevard/i.test(r.n ?? "")
    const step = boulevard ? 8 : avenue ? 11 : 15
    for (let i = 0; i + 1 < r.p.length; i++) {
      const a = r.p[i]!, b = r.p[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1])
      const nx = -(b[1] - a[1]) / (l || 1), ny = (b[0] - a[0]) / (l || 1)
      for (let s = step / 2; s < l; s += step)
        for (const side of [-1, 1]) {
          if (random() < (boulevard ? 0.05 : 0.3)) continue
          const off = r.w / 2 + 2.2 + random() * 1.5
          const tx = a[0] + ((b[0] - a[0]) * s) / l + nx * side * off, ty = a[1] + ((b[1] - a[1]) * s) / l + ny * side * off
          if (!clear(tx, ty, 2) || crowded(tx, ty, boulevard ? 5.5 : 7)) continue
          plant(tx, ty, avenue ? "avenue" : onCampus ? "walk" : "town", boulevard ? 1.25 : avenue ? 1.05 : 0.9)
        }
    }
  }
  return out
}

const nearRing = (x: number, y: number, ring: ReadonlyArray<Xy>, margin: number) => {
  for (let i = 0; i < ring.length; i++) if (toSegment(x, y, ring[i]!, ring[(i + 1) % ring.length]!).distance < margin) return true
  return false
}

/** Lingkaran (segi-n) di titik (x, y) sejari-jari `r`. */
const disc = (x: number, y: number, r: number, n = 8): Array<Xy> => Array.from({ length: n }, (_, i): Xy => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r])

function drawRoad(d: Drawing, r: OsmRoad, color: number, z: number, w: number) {
  for (let i = 0; i + 1 < r.p.length; i++) {
    const a = r.p[i]!, b = r.p[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 0.05) continue
    const nx = (-(b[1] - a[1]) / l) * (w / 2), ny = ((b[0] - a[0]) / l) * (w / 2)
    d.face([P(a[0] - nx, a[1] - ny, z), P(b[0] - nx, b[1] - ny, z), P(b[0] + nx, b[1] + ny, z), P(a[0] + nx, a[1] + ny, z)], color, 0)
  }
  for (const [x, y] of r.p) flat(d, disc(x, y, w / 2, w > 5 ? 10 : 6), z, color, 0)
}

/** Selasar beratap: tiang tiap 3,6 m dan atap tipis 3 m di atas jalannya. */
function drawCorridor(d: Drawing, r: OsmRoad) {
  const w = Math.max(2.4, r.w), z = 3
  for (let i = 0; i + 1 < r.p.length; i++) {
    const a = r.p[i]!, b = r.p[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 0.3) continue
    const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, nx = -uy * (w / 2 + 0.3), ny = ux * (w / 2 + 0.3)
    for (let s = 0; s <= l; s += 3.6)
      for (const k of [-1, 1]) {
        const px = a[0] + ux * s + k * nx * 0.85, py = a[1] + uy * s + k * ny * 0.85
        d.line([P(px, py, 0), P(px, py, z)], 1.3, 0x7a5a3c)
      }
    const roof = [P(a[0] - nx, a[1] - ny, z), P(b[0] - nx, b[1] - ny, z), P(b[0] + nx, b[1] + ny, z + 0.25), P(a[0] + nx, a[1] + ny, z + 0.25)]
    d.face(roof, 0x8c7a6b, 0.9)
  }
}

export interface GroundTile {
  readonly key: string
  readonly drawing: Drawing
}

/** Lantai peta, petak demi petak. */
export function drawGround(campus: Campus, trees: ReadonlyArray<Tree>, look: TreeLook = { sides: 8, variety: false }): Array<GroundTile> {
  const tiles = new Map<string, Drawing>()
  const tile = (x: number, y: number) => {
    const key = tileOf(x, y)
    let d = tiles.get(key)
    if (!d) {
      d = new Drawing(`tanah-${key}`, "Lantai peta", "Kampus ITB dari OpenStreetMap")
      tiles.set(key, d)
    }
    return d
  }
  const [x0, y0, x1, y1] = campus.data.area
  // the ground, one square a tile
  for (let x = Math.floor(x0 / TILE) * TILE; x < x1; x += TILE)
    for (let y = Math.floor(y0 / TILE) * TILE; y < y1; y += TILE) {
      const a = Math.max(x, x0), b = Math.max(y, y0), c = Math.min(x + TILE, x1), e = Math.min(y + TILE, y1)
      tile(a + 1, b + 1).face([P(a, b, 0), P(c, b, 0), P(c, e, 0), P(a, e, 0)], 0xe6e3d8, 0)
    }
  const centre = (p: ReadonlyArray<Xy>) => {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1])
    return [Math.max(x0 + 1, Math.min(x1 - 1, (Math.min(...xs) + Math.max(...xs)) / 2)), Math.max(y0 + 1, Math.min(y1 - 1, (Math.min(...ys) + Math.max(...ys)) / 2))] as const
  }
  // the campus's own ground, paler
  flat(tile(0, 0), campus.data.campus, 0.015, 0xf0ede4, 1.4, 0x9aa39c)
  for (const a of campus.data.areas) {
    const p = a.p.map(([x, y]): Xy => [Math.max(x0, Math.min(x1, x)), Math.max(y0, Math.min(y1, y))])
    const d = tile(...centre(p))
    flat(d, p, areaLift[a.k], areaColor[a.k], a.k === "air" ? 1 : 0.6, a.k === "air" ? 0x6f95ad : mix(areaColor[a.k], 0x3d4943, 0.35))
  }
  for (const river of campus.data.rivers) {
    const fake: OsmRoad = { id: 0, k: "river", w: river.w, p: river.p, q: [] }
    const d = tile(...centre(river.p))
    drawRoad(d, fake, areaColor.air, 0.09, river.w)
  }
  // roads under walks under nothing: the order of their heights
  for (const r of [...campus.data.roads].sort((a, b) => roadLift(a.k) - roadLift(b.k))) {
    const d = tile(...centre(r.p))
    const z = roadLift(r.k), color = roadColor(r.k)
    if (!isWalk(r)) drawRoad(d, r, mix(color, 0x3d4943, 0.25), z - 0.005, r.w + 0.6)
    drawRoad(d, r, color, z, r.w)
    if (r.k === "primary" || r.k === "secondary") {
      // a dashed centre line
      for (let i = 0; i + 1 < r.p.length; i++) {
        const a = r.p[i]!, b = r.p[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1])
        for (let s = 2; s + 3 < l; s += 9) {
          const p0: Xy = [a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l], p1: Xy = [a[0] + ((b[0] - a[0]) * (s + 3)) / l, a[1] + ((b[1] - a[1]) * (s + 3)) / l]
          d.line([P(p0[0], p0[1], z + 0.01), P(p1[0], p1[1], z + 0.01)], 0.8, 0xf6f4ee)
        }
      }
    }
    if (r.c) drawCorridor(d, r)
  }
  for (const t of trees) drawTree(tile(t.x, t.y), t, look)
  for (const m of landmarks) drawLandmark(tile(m.x, m.y), m)
  return [...tiles].map(([key, drawing]) => ({ key, drawing }))
}

/**
 * Beyond the map: a wide plain of town under it (for low and first-person views to a horizon), and the
 * mountains round the Bandung basin, for the first-person view only: Tangkuban Parahu to the north on the
 * campus's axis, Burangrang, Bukit Tunggul and Manglayang, and the southern rim (Malabar, Patuha) far off.
 */
export function drawSurroundings(campus: Campus): { plain: Drawing; town: Drawing; mountains: Drawing } {
  const plain = new Drawing("dataran", "Kota Bandung", "")
  const [x0, y0, x1, y1] = campus.data.area, R = 1600, FAR = 12000
  const ring: Array<Xy> = [[-R, -R], [R, -R], [R, R], [-R, R]]
  // a square with the map cut out, in four strips, so the two never share a plane
  const strips: Array<Array<Xy>> = [
    [ring[0]!, ring[1]!, [R, y0], [-R, y0]], [[-R, y1], [R, y1], ring[2]!, ring[3]!],
    [[-R, y0], [x0, y0], [x0, y1], [-R, y1]], [[x1, y0], [R, y0], [R, y1], [x1, y1]]
  ]
  for (const s of strips) plain.face(s.map(([x, y]) => P(x, y, -0.4)), 0xe2dfd4, 0)
  const town = new Drawing("kota", "Kota di sekitar kampus", "")
  // the plain on to the hills, for the view on foot only (from above it would stand in for the sky)
  const far: Array<Array<Xy>> = [
    [[-FAR, -FAR], [FAR, -FAR], [FAR, -R], [-FAR, -R]], [[-FAR, R], [FAR, R], [FAR, FAR], [-FAR, FAR]],
    [[-FAR, -R], [-R, -R], [-R, R], [-FAR, R]], [[R, -R], [FAR, -R], [FAR, R], [R, R]]
  ]
  for (const s of far) town.face(s.map(([x, y]) => P(x, y, -0.6)), 0xdcd9cc, 0)
  // town blocks fading out: low pale boxes on a loose grid, enough to read as a city to the horizon
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 900; i++) {
    const x = (rand() * 2 - 1) * 1500, y = (rand() * 2 - 1) * 1500
    if (x > x0 - 20 && x < x1 + 20 && y > y0 - 20 && y < y1 + 20) continue
    const w = 8 + rand() * 18, l = 8 + rand() * 22, h = 3 + rand() * (rand() < 0.1 ? 30 : 8)
    const a = rand() * 0.3, c = Math.cos(a), s = Math.sin(a)
    const pts: Array<Xy> = ([[-l, -w], [l, -w], [l, w], [-l, w]] as const).map(([u, v]): Xy => [x + u * c - v * s, y + u * s + v * c])
    for (let k = 0; k < 4; k++) {
      const p = pts[k]!, q = pts[(k + 1) % 4]!
      town.face([P(p[0], p[1], 0), P(q[0], q[1], 0), P(q[0], q[1], h), P(p[0], p[1], h)], k % 2 ? 0xe9e5da : 0xd9d4c6, 0.6)
    }
    town.face(pts.map(([px, py]) => P(px, py, h)), rand() < 0.55 ? 0xd59b82 : 0xeeebe3, 0.6)
  }
  const mountains = new Drawing("gunung", "Gunung di sekeliling Bandung", "")
  // [bearing from north (deg), distance (km), height above campus (m), half width (km)]
  const peaks: Array<[number, number, number, number]> = [
    [2, 17, 1330, 9], [-28, 21, 1300, 6], [-48, 26, 900, 7], [28, 17, 1450, 5], [62, 14, 600, 4], [80, 18, 500, 6],
    [178, 32, 1500, 10], [205, 33, 1300, 8], [150, 30, 1100, 9], [230, 30, 900, 9], [-80, 22, 450, 9], [110, 24, 700, 9]
  ]
  const shade = [0xc4cfd6, 0xb8c5cf, 0xcdd6dc]
  peaks.forEach(([bearing, km, height, half], i) => {
    const b = (bearing * Math.PI) / 180, cx = Math.sin(b) * km * 1000, cy = Math.cos(b) * km * 1000
    const ax = Math.cos(b), ay = -Math.sin(b), steps = 14
    const ridge: Array<[number, number, number]> = []
    for (let k = 0; k <= steps; k++) {
      const t = k / steps * 2 - 1, wob = Math.sin(t * 9 + i) * 0.06 + Math.sin(t * 23 + i * 3) * 0.03
      ridge.push([cx + ax * t * half * 1000, cy + ay * t * half * 1000, Math.max(0, height * (1 - t * t) * (0.92 + wob))])
    }
    for (let k = 0; k < steps; k++) {
      const p = ridge[k]!, q = ridge[k + 1]!
      mountains.face([P(p[0], p[1], 0), P(q[0], q[1], 0), P(q[0], q[1], q[2]), P(p[0], p[1], p[2])], shade[i % 3]!, 0)
    }
    mountains.line(ridge.map(([x, y, z]) => P(x, y, z)), 1.2, 0x7d8d99)
  })
  return { plain, town, mountains }
}

/** Tugu-tugu kampus (lihat `data/landmarks.ts`). */
function drawLandmark(d: Drawing, m: Landmark) {
  const u = m.x / CELL_M, v = -m.y / CELL_M
  switch (m.kind) {
    case "tugu-gerbang":
      // a bronze drum, green with age, on a low stone base, on its kerbed island
      flat(d, disc(m.x, m.y, 3.2, 14), 0.18, 0xdedbd2, 1)
      d.cylinder(u, v, 2.0 / CELL_M, 1.8, 6, 0x8d8b84, 0xa9a7a0, 1, 14)
      d.cylinder(u, v, 1.75 / CELL_M, 7.8, 17, 0x5f8a7c, 0x7ea597, 1, 16)
      d.cylinder(u, v, 1.9 / CELL_M, 24.8, 1.6, 0x4f7568, 0x6f9588, 1, 16)
      break
    case "tugu-soekarno": {
      // a white stone portal, its tablet inside, on a round paved plaza
      flat(d, disc(m.x, m.y, 5.5, 16), 0.16, 0xe9e6dd, 1)
      const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number) => {
        const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const
        for (let k = 0; k < 4; k++) {
          const a = q[k]!, b = q[(k + 1) % 4]!
          d.face([P(m.x + a[0], m.y + a[1], z0), P(m.x + b[0], m.y + b[1], z0), P(m.x + b[0], m.y + b[1], z1), P(m.x + a[0], m.y + a[1], z1)], k % 2 ? mix(c, 0x000000, 0.1) : c, 1)
        }
        d.face(q.map(([a, b]) => P(m.x + a, m.y + b, z1)), mix(c, 0xffffff, 0.3), 1)
      }
      box(-2.1, -1.3, -0.5, 0.5, 0.16, 4.8, 0xe8e6e0)
      box(1.3, 2.1, -0.5, 0.5, 0.16, 4.8, 0xe8e6e0)
      box(-2.1, 2.1, -0.5, 0.5, 4.8, 5.6, 0xe8e6e0)
      box(-0.8, 0.8, -0.15, 0.15, 0.16, 3.2, 0x8f8d86)
      break
    }
    case "kubus": {
      // a cube balanced on one corner
      const s = 1.4, z = s * Math.sqrt(3)
      const corner = (i: number, j: number, k: number) => {
        // rotate the cube so its long diagonal stands upright
        const x = (i - 0.5) * 2 * s, y = (j - 0.5) * 2 * s, w = (k - 0.5) * 2 * s
        const a = Math.PI / 4, b = Math.atan(Math.SQRT1_2)
        const x1 = x * Math.cos(a) - y * Math.sin(a), y1 = x * Math.sin(a) + y * Math.cos(a)
        const y2 = y1 * Math.cos(b) - w * Math.sin(b), z2 = y1 * Math.sin(b) + w * Math.cos(b)
        return P(m.x + x1, m.y + y2, 0.4 + z + z2)
      }
      const faces: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
        [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [[0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0, 1]],
        [[0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0]], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]],
        [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]], [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]]
      ]
      faces.forEach((f, i) => d.face(f.map(([a, b, c]) => corner(a, b, c)), [0xb7b3a8, 0xd6d2c7, 0xa29e93][i % 3]!, 1))
      flat(d, disc(m.x, m.y, 1.2, 10), 0.3, 0x8f8d86, 1)
      break
    }
  }
}
