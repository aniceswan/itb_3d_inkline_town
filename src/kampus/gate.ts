/**
 * Gerbang depan ITB di Jl. Ganesha, bagian kampus yang paling dikenal, digambar menurut foto
 * ("A2613-ITB-Gerbang depan" 1–3, "Gerbang Selatan ITB", "ITB Ganesha Campus IMG_20250812_162559_04")
 * dan uraian id.wikipedia "Kampus ITB Ganesha" (Gerbang Utama, 1919–1921: tiang bendera, gerbang depan,
 * plaza luar dan dalam, selasar dengan deretan kolom silinder dari pasangan batu alam):
 *
 * - pulau jalan berbentuk lonjong di antara lajur masuk dan keluar, bergaris putih di aspal;
 * - di atasnya tugu perunggu berwarna hijau tua, bertingkat seperti mahkota, bertuliskan "Institut Teknologi
 *   Bandung" dengan lambang ITB, di atas alas batu gelap; tiang bendera putih menjulang dari puncaknya
 *   (`man_made=flagpole` di OSM, 3,3; −207,2);
 * - pergola panjang di depan paviliun FTSL dan FSRD, bertiang batu silindris dan berbalok kayu gelap,
 *   tertutup rimbun bugenvil magenta; di tengahnya lingkaran lambang di atas jalan;
 * - palang pintu di kedua lajur (`barrier=lift_gate` di OSM), bolard biru di tepi lajur, dan tiang
 *   putih berantai di tepi plaza luar sepanjang Jl. Ganesha.
 *
 * Monumen Kubus di seberang jalan: tiga kubus rangka baja tahan karat di tepi atas lempeng granit hitam
 * yang miring, di petak tanaman berbingkai batu (foto "Monumen di Ganeca, Angkringan Gerbang ITB").
 *
 * Semua ukuran dalam meter; x ke timur, y ke utara, seperti data peta.
 */
import { Drawing, mix } from "../render/pixi3d/assets/primitives.ts"
import { CELL_M, flat, P, PX } from "./ink.ts"
import { BOUGAINVILLEA, clump } from "./trees.ts"
import type { Xy } from "./types.ts"

/** Letak tiang bendera dan tugu (OSM). */
export const flagpole: Xy = [3.3, -207.2]
/** Lajur masuk (barat) dan keluar (timur), garis tengahnya di x ini (OSM), selebar 4,5 m. */
const lanes = [-1.7, 8.7] as const
/** Pergola gerbang: dari x0 ke x1, antara y0 dan y1. */
const pergola = { x0: -36, x1: 44, y0: -194.5, y1: -187.5, top: 3.5 }

/** Kawasan gerbang yang dibiarkan tanpa pohon (plaza, pulau dan pergola). */
export const gateClear: ReadonlyArray<readonly [number, number, number, number]> = [
  [-40, 48, -221, -184],
  // the inner plaza, open from the gate to the Boulevard
  [-8, 15, -184, -172]
]
export const inGate = (x: number, y: number) => gateClear.some(([x0, x1, y0, y1]) => x > x0 && x < x1 && y > y0 && y < y1)

const bronze = 0x5f8f80, bronzeTop = 0x86ad9f, bronzeDark = 0x3f5f55
const stone = 0x6e665c, stoneTop = 0x8d857a
const timber = 0x4a3a2e
const bloom = [0xc24f97, 0xd56aa9, 0xa8458a] as const
const leaf = [0x5f8f45, 0x6d9a4c, 0x557f44] as const

/** Silinder tegak di (x, y) setinggi z0..z1 m, jari-jari r m. */
function drum(d: Drawing, x: number, y: number, r: number, z0: number, z1: number, side: number, top: number, n = 16, width = 1) {
  d.cylinder(x / CELL_M, -y / CELL_M, r / CELL_M, z0 * PX, (z1 - z0) * PX, side, top, width, n)
}

/** Balok tegak lurus sumbu dari (x0, y0, z0) ke (x1, y1, z1), sisi-sisinya diwarnai menurut arah. */
function box(d: Drawing, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number, width = 1) {
  const q: ReadonlyArray<Xy> = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
  for (let k = 0; k < 4; k++) {
    const a = q[k]!, b = q[(k + 1) % 4]!
    d.face([P(a[0], a[1], z0), P(b[0], b[1], z0), P(b[0], b[1], z1), P(a[0], a[1], z1)], k % 2 ? mix(color, 0x000000, 0.18) : mix(color, 0xffffff, 0.06), width)
  }
  d.face(q.map(([x, y]) => P(x, y, z1)), mix(color, 0xffffff, 0.22), width)
}

/** Lonjong (stadion) di sekitar (cx, cy): setengah lebar `hw` ke timur-barat, setengah panjang `hl` ke utara. */
function stadium(cx: number, cy: number, hw: number, hl: number, n = 8): Array<Xy> {
  const out: Array<Xy> = []
  const straight = Math.max(0, hl - hw)
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI
    out.push([cx + Math.cos(a) * hw, cy + straight + Math.sin(a) * hw])
  }
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * Math.PI
    out.push([cx + Math.cos(a) * hw, cy - straight + Math.sin(a) * hw])
  }
  return out
}

/** Gerbang depan seutuhnya; `tile` memberi gambar petak untuk suatu titik. */
export function drawFrontGate(tile: (x: number, y: number) => Drawing) {
  island(tile(flagpole[0], flagpole[1]))
  monument(tile(flagpole[0], flagpole[1]))
  for (let x = pergola.x0; x < pergola.x1; x += 16) arbour(tile(x + 8, (pergola.y0 + pergola.y1) / 2), x, Math.min(x + 16, pergola.x1))
  emblem(tile(flagpole[0], pergola.y0))
  for (const lx of lanes) {
    const d = tile(lx, -190)
    liftGate(d, lx, lx === lanes[0] ? -189.9 : -189.6, lx === lanes[0] ? 1 : -1)
    bollards(d, lx)
  }
  chains(tile(-18, -218.8), -33, -5)
  chains(tile(25, -218.8), 12, 38)
}

/** Pulau jalan: garis putih di aspal, bingkai batu, lantai batu pucat. */
function island(d: Drawing) {
  const [cx, cy] = flagpole
  flat(d, stadium(cx, cy, 3.0, 6.6), 0.1, 0xf4f2ec, 0)
  flat(d, stadium(cx, cy, 2.75, 6.35), 0.11, 0x8b8f8c, 0)
  flat(d, stadium(cx, cy, 2.4, 6.0), 0.24, 0xc9c5bb, 1)
  flat(d, stadium(cx, cy, 2.1, 5.7), 0.25, 0xdedad0, 0.6)
}

/** Tugu perunggu bertingkat, alas batu, lambang dan tulisan, tiang bendera merah putih. */
function monument(d: Drawing) {
  const [x, y] = flagpole
  // the plinth: dark stone in vertical courses
  drum(d, x, y, 1.45, 0.25, 1.45, stone, stoneTop, 16)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    if (Math.sin(a) > 0.35) continue // only the courses on the side that is seen
    d.line([P(x + Math.cos(a) * 1.46, y + Math.sin(a) * 1.46, 0.3), P(x + Math.cos(a) * 1.46, y + Math.sin(a) * 1.46, 1.4)], 0.6, 0x4f4a43)
  }
  drum(d, x, y, 1.6, 1.45, 1.62, 0x2f3a35, 0x3f4c46, 16)
  // the bronze drum, its crown stepped back in three rings
  drum(d, x, y, 1.95, 1.62, 3.0, bronze, bronzeTop, 20)
  drum(d, x, y, 1.78, 3.0, 3.2, mix(bronze, 0xffffff, 0.05), bronzeTop, 20)
  drum(d, x, y, 1.52, 3.2, 3.38, bronze, bronzeTop, 18)
  drum(d, x, y, 1.18, 3.38, 3.52, mix(bronze, 0xffffff, 0.05), bronzeTop, 16)
  drum(d, x, y, 0.42, 3.52, 3.95, bronzeDark, bronze, 10)
  // the lettering round the south face, and the arms of ITB above it
  const r = 1.97
  for (let a = -2.25; a < -0.9; a += 0.075) {
    const p = (t: number): Xy => [x + Math.cos(t) * r, y + Math.sin(t) * r]
    const [ax, ay] = p(a), [bx, by] = p(a + 0.045)
    d.line([P(ax, ay, 2.05), P(bx, by, 2.05)], 1.6, 0xd9c89a)
  }
  const [px, py] = [x, y - r - 0.01]
  d.face([P(px - 0.24, py, 2.4), P(px + 0.24, py, 2.4), P(px + 0.24, py, 2.85), P(px - 0.24, py, 2.85)], 0x2c3a34, 1)
  d.face([P(px - 0.14, py - 0.01, 2.48), P(px + 0.14, py - 0.01, 2.48), P(px + 0.14, py - 0.01, 2.77), P(px - 0.14, py - 0.01, 2.77)], 0xc8a95a, 0.5)
  // the flagpole and the flag
  const top = 17
  drum(d, x, y, 0.11, 3.95, top, 0xf1f0ec, 0xffffff, 6, 0.8)
  drum(d, x, y, 0.17, top, top + 0.3, 0xd8b24a, 0xe9c968, 6, 0.6)
  const fx = (t: number) => x + 0.1 + t * 2.2, wave = (t: number) => y + Math.sin(t * 3.2) * 0.25 * t
  for (let i = 0; i < 3; i++) {
    const t0 = i / 3, t1 = (i + 1) / 3
    d.face([P(fx(t0), wave(t0), top - 0.1), P(fx(t1), wave(t1), top - 0.1), P(fx(t1), wave(t1), top - 0.8), P(fx(t0), wave(t0), top - 0.8)], 0xd23a32, 0.8)
    d.face([P(fx(t0), wave(t0), top - 0.8), P(fx(t1), wave(t1), top - 0.8), P(fx(t1), wave(t1), top - 1.5), P(fx(t0), wave(t0), top - 1.5)], 0xf6f4ee, 0.8)
  }
}

/** Sepotong pergola dari x0 ke x1: dua deret tiang batu, balok kayu, rimbun bugenvil di atasnya. */
function arbour(d: Drawing, x0: number, x1: number) {
  const { y0, y1, top } = pergola
  const lane = (x: number) => lanes.some((l) => Math.abs(x - l) < 2.6)
  for (let x = x0 + 1.8; x < x1; x += 3.6) {
    if (lane(x)) continue
    for (const y of [y0 + 0.4, y1 - 0.4]) drum(d, x, y, 0.3, 0, top, stone, stoneTop, 8)
  }
  // beams along both rows and joists across
  for (const y of [y0 + 0.4, y1 - 0.4]) box(d, x0, x1, y - 0.18, y + 0.18, top, top + 0.38, timber)
  for (let x = x0 + 0.6; x < x1; x += 1.2) d.line([P(x, y0 - 0.2, top + 0.42), P(x, y1 + 0.2, top + 0.42)], 1.4, timber)
  // the bougainvillea over it all, magenta among the leaves, spilling over the edges
  let k = Math.round(Math.abs(x0) * 7.31) + 1000
  for (let x = x0 + 1; x < x1; x += 2.3) {
    for (const [y, lift] of [[y0 + 1.1, 0.15], [(y0 + y1) / 2, 0.5], [y1 - 1.1, 0.15]] as const) {
      const h = Math.sin(++k * 12.9898) * 43758.5453, f = h - Math.floor(h)
      if (Math.abs(x - flagpole[0]) < 2.4) continue // the emblem stands clear, seen from both sides
      clump(d, x + (f - 0.5), y, top + 1.0 + lift + f * 0.3, 1.7 + f * 0.6, 1.1 + f * 0.4, leaf[k % 3]!, 6, f, f < 0.7 ? BOUGAINVILLEA : -1)
    }
    // and mounds over them, as the photos show it: a hedge of flowers higher than the pergola itself
    const hm = Math.sin(++k * 4.1414) * 43758.5453, fm = hm - Math.floor(hm)
    if (fm < 0.6 && Math.abs(x - flagpole[0]) > 2.6)
      clump(d, x + fm, (y0 + y1) / 2 + (fm - 0.3) * 2, top + 2.3 + fm * 0.6, 2.2 + fm * 0.6, 1.5 + fm * 0.6, leaf[k % 3]!, 7, fm, fm < 0.45 ? BOUGAINVILLEA : -1)
    // trails hanging down the front, toward the street
    const h = Math.sin(++k * 78.233) * 43758.5453, f = h - Math.floor(h)
    if (f < 0.55 && !lane(x)) {
      const y = y0 - 0.15, w = 1.2 + f * 1.4, drop = 0.8 + f * 1.3, c = bloom[k % 3]!
      d.face([P(x, y, top + 0.4), P(x + w, y, top + 0.4), P(x + w * 0.8, y - 0.1, top - drop * 0.7), P(x + w * 0.35, y - 0.12, top - drop), P(x + 0.1, y - 0.08, top - drop * 0.4)], c, 0.5)
    }
  }
}

/** Lingkaran lambang di atas pergola, di tengah jalan masuk. */
function emblem(d: Drawing) {
  const x = flagpole[0], y = pergola.y0 + 0.4, cz = top() + 1.9, R = 1.25, r = 0.98, n = 20
  function top() { return pergola.top + 0.4 }
  // seen from the street and from the campus alike: each face both ways
  const both = (pts: ReadonlyArray<ReturnType<typeof P>>, color: number, width: number) => {
    d.face(pts, color, width)
    d.face([...pts].reverse(), color, width)
  }
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2
    both([
      P(x + Math.cos(a0) * R, y, cz + Math.sin(a0) * R), P(x + Math.cos(a1) * R, y, cz + Math.sin(a1) * R),
      P(x + Math.cos(a1) * r, y, cz + Math.sin(a1) * r), P(x + Math.cos(a0) * r, y, cz + Math.sin(a0) * r)
    ], 0x33393a, 0)
  }
  d.line(Array.from({ length: n + 1 }, (_, i) => P(x + Math.cos((i / n) * Math.PI * 2) * R, y, cz + Math.sin((i / n) * Math.PI * 2) * R)), 1)
  // the Ganesha arms in the middle, gilt on dark
  both(Array.from({ length: 10 }, (_, i) => P(x + Math.cos((i / 10) * Math.PI * 2) * 0.42, y - 0.02, cz + Math.sin((i / 10) * Math.PI * 2) * 0.42)), 0xc8a95a, 0.8)
  // its two legs down to the beam
  for (const s of [-1, 1]) box(d, x + s * 0.9 - 0.08, x + s * 0.9 + 0.08, y - 0.08, y + 0.08, pergola.top + 0.38, cz - 0.85, 0x33393a, 0.6)
}

/** Palang pintu: tiang dan lengan merah putih melintang lajur. */
function liftGate(d: Drawing, lx: number, y: number, side: 1 | -1) {
  const px = lx - side * 2.5
  box(d, px - 0.2, px + 0.2, y - 0.2, y + 0.2, 0, 1.05, 0xe9e6dd)
  for (let i = 0; i < 6; i++) {
    const a = px + side * (0.2 + i * 0.75), b = a + side * 0.75
    d.line([P(a, y, 0.95), P(b, y, 0.95)], 2.4, i % 2 ? 0xf6f4ee : 0xd23a32)
  }
}

/** Bolard biru bertudung putih di tepi luar lajur, dari jalan raya sampai pergola. */
function bollards(d: Drawing, lx: number) {
  const x = lx + (lx < flagpole[0] ? -2.55 : 2.55)
  for (let y = -219.5; y < -196; y += 2.4) {
    box(d, x - 0.11, x + 0.11, y - 0.11, y + 0.11, 0, 0.8, 0x2f5fa8, 0.6)
    box(d, x - 0.12, x + 0.12, y - 0.12, y + 0.12, 0.8, 0.98, 0xf1f0ec, 0.6)
  }
}

/** Tiang putih berantai di tepi plaza luar, dari x0 ke x1 sepanjang Jl. Ganesha. */
function chains(d: Drawing, x0: number, x1: number) {
  const y = -218.8, step = 3
  for (let x = x0; x <= x1; x += step) {
    drum(d, x, y, 0.08, 0, 0.85, 0xf1f0ec, 0xffffff, 5, 0.6)
    drum(d, x, y, 0.12, 0.85, 0.98, 0xf1f0ec, 0xffffff, 5, 0.6)
    if (x + step <= x1) d.line([P(x, y, 0.78), P(x + step * 0.5, y, 0.52), P(x + step, y, 0.78)], 1.2, 0x5a5a5a)
  }
}

/** Monumen Kubus: lempeng granit hitam miring dengan tiga kubus rangka baja di tepi atasnya. */
export function drawCubes(d: Drawing, cx: number, cy: number) {
  // the planted bed in its stone kerb
  const bed: Array<Xy> = Array.from({ length: 14 }, (_, i) => [cx + Math.cos((i / 14) * Math.PI * 2) * 5, cy + Math.sin((i / 14) * Math.PI * 2) * 2.8])
  flat(d, bed, 0.4, 0x8a8478, 1)
  flat(d, bed.map(([x, y]): Xy => [cx + (x - cx) * 0.9, cy + (y - cy) * 0.86]), 0.42, 0x5d7f45, 0.5)
  // the slab, leaning up to the east
  const y0 = cy - 0.15, y1 = cy + 0.15
  const s: ReadonlyArray<readonly [number, number]> = [[-3.4, 0.4], [1.0, 0.4], [3.6, 2.9], [-0.8, 2.9]]
  const at = (i: number, y: number) => P(cx + s[i]![0], y, s[i]![1])
  d.face([at(0, y0), at(1, y0), at(2, y0), at(3, y0)], 0x2a2c2e, 1)
  d.face([at(0, y1), at(3, y1), at(2, y1), at(1, y1)], 0x1f2123, 1)
  for (let i = 0; i < 4; i++) d.face([at(i, y0), at((i + 1) % 4, y0), at((i + 1) % 4, y1), at(i, y1)], 0x3a3c3e, 0.8)
  // three steel cubes along the top edge, each turned, each with a smaller one inside
  const steel = 0xb4bcc3
  for (let k = 0; k < 3; k++) {
    const ox = cx - 0.2 + k * 1.55, oz = 3.9 + k * 0.12, turn = 0.45 + k * 0.35, tilt = 0.5 - k * 0.2
    for (const e of [0.82, 0.38]) {
      const c = (i: number, j: number, l: number) => {
        const x = (i ? e : -e), y = (j ? e : -e), z = (l ? e : -e)
        const x1 = x * Math.cos(turn) - y * Math.sin(turn), y1 = x * Math.sin(turn) + y * Math.cos(turn)
        const x2 = x1 * Math.cos(tilt) - z * Math.sin(tilt), z2 = x1 * Math.sin(tilt) + z * Math.cos(tilt)
        return P(ox + x2, cy + y1, oz + z2)
      }
      for (const [a, b] of [[[0, 0, 0], [1, 0, 0]], [[0, 1, 0], [1, 1, 0]], [[0, 0, 1], [1, 0, 1]], [[0, 1, 1], [1, 1, 1]],
        [[0, 0, 0], [0, 1, 0]], [[1, 0, 0], [1, 1, 0]], [[0, 0, 1], [0, 1, 1]], [[1, 0, 1], [1, 1, 1]],
        [[0, 0, 0], [0, 0, 1]], [[1, 0, 0], [1, 0, 1]], [[0, 1, 0], [0, 1, 1]], [[1, 1, 0], [1, 1, 1]]] as const)
        d.line([c(a[0], a[1], a[2]), c(b[0], b[1], b[2])], e > 0.5 ? 2.2 : 1.4, steel)
    }
  }
}
