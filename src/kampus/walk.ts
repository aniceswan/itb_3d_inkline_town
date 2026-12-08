/**
 * Jaringan pejalan kaki kampus dari jalan dan jalan setapak OSM: titik-titik OSM yang sama menyambung ruas
 * jadi satu graf. Tiap gedung tujuan punya pintu (titik di tepi tapaknya) yang tersambung ke titik jaringan
 * terdekat; orang datang dari tepi peta lewat jalan-jalan kota (`sources`).
 */
import type { Building, Campus } from "./campus.ts"
import { GridIndex, inside, nearestOnRing } from "./geo.ts"
import type { Xy } from "./types.ts"

/** Berat langkah tiap kelas jalan: orang lebih suka jalan setapak dan selasar daripada menyeberang jalan raya. */
const effort: Record<string, number> = {
  footway: 1, pedestrian: 1, path: 1.05, corridor: 0.95, steps: 1.3, cycleway: 1.05, track: 1.1, service: 1.05, living_street: 1.05,
  residential: 1.1, unclassified: 1.1, tertiary: 1.2, secondary: 1.3, primary: 1.35, primary_link: 1.3
}

export interface Door {
  /** Titik di tepi tapak gedung, dan titik jaringan yang dituju dari sana. */
  readonly at: Xy
  readonly node: number
}
export interface Source {
  readonly node: number
  readonly label: string
  readonly weight: number
}

export class WalkGraph {
  readonly points: Array<Xy> = []
  readonly edges: Array<Array<{ to: number; length: number; cost: number }>> = []
  /** Titik-titik di jaringan utama (yang terbesar). */
  readonly main = new Set<number>()
  readonly doors = new Map<number, Door>()
  readonly sources: Array<Source> = []
  private readonly index = new GridIndex<number>(40)
  private readonly trees = new Map<number, Int32Array>()
  readonly campus: Campus

  constructor(campus: Campus) {
    this.campus = campus
    const ids = new Map<number, number>()
    const node = (q: number, p: Xy) => {
      let i = ids.get(q)
      if (i === undefined) {
        i = this.points.length
        ids.set(q, i)
        this.points.push(p)
        this.edges.push([])
      }
      return i
    }
    const names = new Map<number, string>()
    for (const road of campus.data.roads) {
      const k = effort[road.k] ?? 1.1
      for (let j = 0; j + 1 < road.p.length; j++) {
        const a = node(road.q[j]!, road.p[j]!), b = node(road.q[j + 1]!, road.p[j + 1]!)
        if (a === b) continue
        const length = Math.hypot(road.p[j + 1]![0] - road.p[j]![0], road.p[j + 1]![1] - road.p[j]![1])
        this.edges[a]!.push({ to: b, length, cost: length * k })
        this.edges[b]!.push({ to: a, length, cost: length * k })
        if (road.n && (road.k === "primary" || road.k === "secondary" || road.k === "tertiary" || road.k === "residential")) {
          names.set(a, road.n)
          names.set(b, road.n)
        }
      }
    }
    // the largest connected network
    const seen = new Int32Array(this.points.length).fill(-1)
    let bestSize = 0, best = -1
    for (let s = 0; s < this.points.length; s++) {
      if (seen[s] !== -1) continue
      const stack = [s]
      seen[s] = s
      let size = 0
      while (stack.length) {
        const c = stack.pop()!
        size++
        for (const e of this.edges[c]!) if (seen[e.to] === -1) (seen[e.to] = s), stack.push(e.to)
      }
      if (size > bestSize) (bestSize = size), (best = s)
    }
    for (let i = 0; i < this.points.length; i++) if (seen[i] === best) {
      this.main.add(i)
      const [x, y] = this.points[i]!
      this.index.add(i, x, y, x, y)
    }
    for (const b of campus.buildings) {
      const door = this.doorOf(b)
      if (door) this.doors.set(b.id, door)
    }
    // where people come from: the town's streets at the edge of the map, and the campus gates
    const [x0, y0, x1, y1] = campus.data.area
    const edgeLabel = (x: number, y: number) => (y > y1 - 40 ? "utara" : y < y0 + 40 ? "selatan" : x < x0 + 40 ? "barat" : "timur")
    const taken = new Set<string>()
    for (const i of this.main) {
      const [x, y] = this.points[i]!
      const name = names.get(i)
      if (!name) continue
      const near = Math.min(x - x0, x1 - x, y - y0, y1 - y)
      if (near > 25) continue
      const label = `${name} (${edgeLabel(x, y)})`
      if (taken.has(label)) continue
      taken.add(label)
      // Jl. Ganesha and Jl. Tamansari carry most of the campus's angkot and its walkers
      const weight = /Ganesha/.test(name) ? 3 : /Taman ?Sari|Tamansari/i.test(name) ? 2.5 : /Dayang Sumbi|Siliwangi|Juanda|Dago/i.test(name) ? 1.5 : 1
      this.sources.push({ node: i, label, weight })
    }
    if (this.sources.length === 0) this.sources.push({ node: [...this.main][0]!, label: "Jl. Ganesha", weight: 1 })
  }

  /** Titik jaringan utama terdekat ke (x, y), dicari makin jauh sampai `limit` meter. */
  nearestNode(x: number, y: number, limit = 400, accept: (i: number) => boolean = () => true): number | null {
    let best: number | null = null, bestD = Infinity
    for (let r = 0; r <= limit; r += 40) {
      for (let dx = -r; dx <= r; dx += 40)
        for (let dy = -r; dy <= r; dy += 40) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
          for (const i of this.index.near(x + dx, y + dy)) {
            const [px, py] = this.points[i]!
            const d = Math.hypot(px - x, py - y)
            if (d < bestD && accept(i)) (bestD = d), (best = i)
          }
        }
      if (best !== null && bestD <= r) return best
    }
    return best
  }

  private doorOf(b: Building): Door | null {
    // the network node nearest the building's outline, outside it
    const node = this.nearestNode(b.centre[0], b.centre[1], 400, (i) => !inside(this.points[i]![0], this.points[i]![1], b.footprint))
    if (node === null) return null
    const [x, y] = this.points[node]!
    return { at: nearestOnRing(x, y, b.footprint).at, node }
  }

  /**
   * Jalur terpendek antara dua titik jaringan, sebagai deret titik; kosong kalau tak tersambung. Tiap tujuan
   * menyimpan pohon jalur terpendek (Dijkstra dari tujuan) sekali, lalu siapa pun ke sana tinggal mengikuti langkahnya.
   */
  path(from: number, to: number): ReadonlyArray<number> {
    if (from === to) return [from]
    let next = this.trees.get(to)
    if (!next) {
      next = this.treeTo(to)
      this.trees.set(to, next)
    }
    if (next[from] === -1) return []
    const out = [from]
    for (let c = from; c !== to && out.length <= this.points.length; ) out.push((c = next[c]!))
    return out
  }
  /** Distance along the network from every node to `to` is not kept; only each node's next step towards it. */
  private treeTo(to: number): Int32Array {
    const n = this.points.length, g = new Float64Array(n).fill(Infinity), next = new Int32Array(n).fill(-1)
    const heap = new MinHeap(), closed = new Uint8Array(n)
    g[to] = 0
    next[to] = to
    heap.push(to, 0)
    while (heap.size) {
      const c = heap.pop()
      if (closed[c]) continue
      closed[c] = 1
      for (const e of this.edges[c]!) {
        const ng = g[c]! + e.cost
        if (ng < g[e.to]!) {
          g[e.to] = ng
          next[e.to] = c
          heap.push(e.to, ng)
        }
      }
    }
    return next
  }
}

class MinHeap {
  private items: Array<number> = []
  private keys: Array<number> = []
  get size() {
    return this.items.length
  }
  push(item: number, key: number) {
    const a = this.items, k = this.keys
    a.push(item)
    k.push(key)
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (k[p]! <= k[i]!) break
      ;[a[p], a[i]] = [a[i]!, a[p]!]
      ;[k[p], k[i]] = [k[i]!, k[p]!]
      i = p
    }
  }
  pop(): number {
    const a = this.items, k = this.keys, top = a[0]!
    const lastItem = a.pop()!, lastKey = k.pop()!
    if (a.length) {
      a[0] = lastItem
      k[0] = lastKey
      let i = 0
      for (;;) {
        const l = 2 * i + 1, r = l + 1
        let m = i
        if (l < a.length && k[l]! < k[m]!) m = l
        if (r < a.length && k[r]! < k[m]!) m = r
        if (m === i) break
        ;[a[m], a[i]] = [a[i]!, a[m]!]
        ;[k[m], k[i]] = [k[i]!, k[m]!]
        i = m
      }
    }
    return top
  }
}
