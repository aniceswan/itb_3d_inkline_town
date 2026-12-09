/** Geometri bidang datar (meter) untuk peta kampus: luas, titik berat, titik di dalam poligon, persegi tapak terkecil. */
import type { Xy } from "./types.ts"

export const areaOf = (p: ReadonlyArray<Xy>): number => {
  let s = 0
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!
    s += a[0] * b[1] - b[0] * a[1]
  }
  return s / 2
}

/** Titik berat poligon (bukan rata-rata titiknya: tapak dengan banyak titik di satu sisi tidak bergeser). */
export const centroidOf = (p: ReadonlyArray<Xy>): Xy => {
  const a = areaOf(p)
  if (Math.abs(a) < 1e-9) return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]
  let x = 0, y = 0
  for (let i = 0; i < p.length; i++) {
    const s = p[i]!, t = p[(i + 1) % p.length]!, c = s[0] * t[1] - t[0] * s[1]
    x += (s[0] + t[0]) * c
    y += (s[1] + t[1]) * c
  }
  return [x / (6 * a), y / (6 * a)]
}

export const inside = (x: number, y: number, p: ReadonlyArray<Xy>): boolean => {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [x1, y1] = p[i]!, [x2, y2] = p[j]!
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) c = !c
  }
  return c
}

/** Jarak titik ke ruas a–b, dan titik terdekat di ruas itu. */
export const toSegment = (x: number, y: number, a: Xy, b: Xy): { distance: number; at: Xy; t: number } => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy
  const t = l === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l))
  const at: Xy = [a[0] + dx * t, a[1] + dy * t]
  return { distance: Math.hypot(x - at[0], y - at[1]), at, t }
}

/** Titik di tepi poligon yang paling dekat ke (x, y). */
export const nearestOnRing = (x: number, y: number, p: ReadonlyArray<Xy>): { at: Xy; distance: number; edge: number } => {
  let best = { at: p[0]!, distance: Infinity, edge: 0 }
  for (let i = 0; i < p.length; i++) {
    const s = toSegment(x, y, p[i]!, p[(i + 1) % p.length]!)
    if (s.distance < best.distance) best = { at: s.at, distance: s.distance, edge: i }
  }
  return best
}

/** Persegi panjang terkecil yang memuat poligon: pusat, arah sumbu panjang (radian), panjang dan lebar. */
export interface Rect {
  readonly cx: number
  readonly cy: number
  /** Arah sisi panjang, dari sumbu x (timur), berlawanan arah jarum jam. */
  readonly angle: number
  readonly length: number
  readonly width: number
}
export const rectOf = (p: ReadonlyArray<Xy>): Rect => {
  let best: Rect | null = null, bestArea = Infinity
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(angle), s = Math.sin(angle)
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const [x, y] of p) {
      const u = x * c + y * s, v = -x * s + y * c
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v)
    }
    const area = (u1 - u0) * (v1 - v0)
    if (area < bestArea - 1e-6) {
      bestArea = area
      const um = (u0 + u1) / 2, vm = (v0 + v1) / 2
      const long = u1 - u0 >= v1 - v0
      best = {
        cx: um * c - vm * s,
        cy: um * s + vm * c,
        angle: long ? angle : angle + Math.PI / 2,
        length: Math.max(u1 - u0, v1 - v0),
        width: Math.min(u1 - u0, v1 - v0)
      }
    }
  }
  return best!
}
/** Sudut persegi `r`, diperbesar `grow` meter tiap sisi, berlawanan arah jarum jam. */
export const rectCorners = (r: Rect, grow = 0): Array<Xy> => {
  const c = Math.cos(r.angle), s = Math.sin(r.angle), L = r.length / 2 + grow, W = r.width / 2 + grow
  return ([[-L, -W], [L, -W], [L, W], [-L, W]] as const).map(([u, v]): Xy => [r.cx + u * c - v * s, r.cy + u * s + v * c])
}
/** Titik pada persegi `r` dalam koordinat sumbunya sendiri (u sepanjang, v melintang). */
export const onRect = (r: Rect, u: number, v: number): Xy => {
  const c = Math.cos(r.angle), s = Math.sin(r.angle)
  return [r.cx + u * c - v * s, r.cy + u * s + v * c]
}

/** Cincin yang digeser masuk (negatif: keluar) `d` meter dari tiap sisinya (sudut dipotong miring). */
export const insetRing = (p: ReadonlyArray<Xy>, d: number): Array<Xy> => {
  const n = p.length, out: Array<Xy> = []
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n]!, b = p[i]!, c = p[(i + 1) % n]!
    const n1 = normalLeft(a, b), n2 = normalLeft(b, c)
    const mx = n1[0] + n2[0], my = n1[1] + n2[1], ml = Math.hypot(mx, my) || 1
    const cos = (mx / ml) * n1[0] + (my / ml) * n1[1]
    const k = d / Math.max(0.35, cos)
    out.push([b[0] + (mx / ml) * k, b[1] + (my / ml) * k])
  }
  return out
}
/** Normal kiri satuan dari ruas a→b (ke dalam untuk cincin berlawanan arah jarum jam). */
const normalLeft = (a: Xy, b: Xy): Xy => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1
  return [-dy / l, dx / l]
}

/** Indeks petak sederhana untuk mencari benda di sekitar suatu titik. */
export class GridIndex<T> {
  private readonly cells = new Map<number, Array<T>>()
  private readonly size: number
  constructor(size: number) {
    this.size = size
  }
  private key(i: number, j: number) {
    return (i + 4096) * 8192 + (j + 4096)
  }
  add(item: T, x0: number, y0: number, x1: number, y1: number) {
    for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++)
      for (let j = Math.floor(y0 / this.size); j <= Math.floor(y1 / this.size); j++) {
        const k = this.key(i, j)
        const list = this.cells.get(k)
        if (list) list.push(item)
        else this.cells.set(k, [item])
      }
  }
  near(x: number, y: number): ReadonlyArray<T> {
    return this.cells.get(this.key(Math.floor(x / this.size), Math.floor(y / this.size))) ?? []
  }
}

/** Bilangan acak yang sama untuk benih yang sama (mulberry32). */
export const seeded = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Sayap-sayap persegi sebuah tapak bersudut siku (L, T, U, E), dalam arah persegi `r`: tapak diiris sepanjang
 * sumbunya di tiap sudutnya, irisan yang bentang melintangnya sama digabung. Null bila tapaknya tidak bersudut
 * siku (ada sisi miring atau lengkung) atau terpecah terlalu banyak.
 */
export const wingsOf = (p: ReadonlyArray<Xy>, r: Rect, snap = 1.5, most = 5): Array<Rect> | null => {
  const c = Math.cos(r.angle), s = Math.sin(r.angle)
  const local = p.map(([x, y]): Xy => [(x - r.cx) * c + (y - r.cy) * s, -(x - r.cx) * s + (y - r.cy) * c])
  // every side must run along u or along v
  for (let i = 0; i < local.length; i++) {
    const a = local[i]!, b = local[(i + 1) % local.length]!, du = Math.abs(b[0] - a[0]), dv = Math.abs(b[1] - a[1])
    if (Math.min(du, dv) > Math.max(1.2, Math.max(du, dv) * 0.08)) return null
  }
  const cluster = (values: Array<number>) => {
    const sorted = [...values].sort((a, b) => a - b), out: Array<number> = []
    for (const v of sorted) if (!out.length || v - out[out.length - 1]! > snap) out.push(v)
    return out
  }
  const us = cluster(local.map((q) => q[0]))
  type Slab = { u0: number; u1: number; spans: Array<[number, number]> }
  const slabs: Array<Slab> = []
  for (let i = 0; i + 1 < us.length; i++) {
    const u0 = us[i]!, u1 = us[i + 1]!, um = (u0 + u1) / 2
    // where the line u = um crosses the outline, in pairs
    const cuts: Array<number> = []
    for (let k = 0; k < local.length; k++) {
      const a = local[k]!, b = local[(k + 1) % local.length]!
      if ((a[0] > um) !== (b[0] > um)) cuts.push(a[1] + ((um - a[0]) / (b[0] - a[0])) * (b[1] - a[1]))
    }
    cuts.sort((a, b) => a - b)
    const spans: Array<[number, number]> = []
    for (let k = 0; k + 1 < cuts.length; k += 2) spans.push([cuts[k]!, cuts[k + 1]!])
    const last = slabs[slabs.length - 1]
    const same = last && last.spans.length === spans.length && last.spans.every((sp, k) => Math.abs(sp[0] - spans[k]![0]) < snap && Math.abs(sp[1] - spans[k]![1]) < snap)
    if (same) last.u1 = u1
    else slabs.push({ u0, u1, spans })
  }
  const wings: Array<Rect> = []
  for (const slab of slabs)
    for (const [v0, v1] of slab.spans) {
      const lu = slab.u1 - slab.u0, lv = v1 - v0
      if (lu < 2 || lv < 2) continue
      const um = (slab.u0 + slab.u1) / 2, vm = (v0 + v1) / 2
      const long = lu >= lv
      wings.push({ cx: r.cx + um * c - vm * s, cy: r.cy + um * s + vm * c, angle: long ? r.angle : r.angle + Math.PI / 2, length: Math.max(lu, lv), width: Math.min(lu, lv) })
    }
  return wings.length && wings.length <= most ? wings : null
}
