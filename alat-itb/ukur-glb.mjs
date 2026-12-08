#!/usr/bin/env node
// Mengukur model acuan (GLB / glTF / .zip berisi glTF) untuk digambar ulang di gaya tinta.
// Tidak menyalin mesh: hanya ukuran, level, profil atap, warna, dan gambar tampak.
//
//   node alat-itb/ukur-glb.mjs referensi/labtek-nugolc-1.glb [--out referensi/hasil]
//
// Keluaran di <out>/<nama>/: ringkasan.json, atas.png, depan.png, samping.png, atas-tinggi.png
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import zlib from "node:zlib"
import { execFileSync } from "node:child_process"

const args = process.argv.slice(2)
const file = args.find((a) => !a.startsWith("--"))
const outRoot = args.includes("--out") ? args[args.indexOf("--out") + 1] : path.join(path.dirname(file ?? "."), "hasil")
if (!file) { console.error("pakai: node alat-itb/ukur-glb.mjs <model.glb|.gltf|.zip> [--out folder]"); process.exit(1) }

// ---------------------------------------------------------------- membaca glTF
function loadGltf(p) {
  if (p.endsWith(".zip")) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ukur-"))
    execFileSync("unzip", ["-q", "-o", p, "-d", dir])
    const found = []
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(glb|gltf)$/i.test(e.name)) found.push(f) } }
    walk(dir)
    if (!found.length) throw new Error("tidak ada .glb / .gltf di dalam zip")
    return loadGltf(found[0])
  }
  const buf = fs.readFileSync(p)
  if (buf.readUInt32LE(0) === 0x46546c67) { // "glTF"
    let off = 12, json, bin
    while (off < buf.length) {
      const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4), data = buf.subarray(off + 8, off + 8 + len)
      if (type === 0x4e4f534a) json = JSON.parse(data.toString("utf8"))
      else if (type === 0x004e4942) bin = data
      off += 8 + len
    }
    return { json, buffers: (json.buffers ?? []).map((b, i) => (b.uri ? readUri(b.uri, path.dirname(p)) : i === 0 ? bin : null)) }
  }
  const json = JSON.parse(buf.toString("utf8"))
  return { json, buffers: (json.buffers ?? []).map((b) => readUri(b.uri, path.dirname(p))) }
}
function readUri(uri, dir) {
  if (uri.startsWith("data:")) return Buffer.from(uri.split(",")[1], "base64")
  return fs.readFileSync(path.join(dir, decodeURIComponent(uri)))
}

const COMP = { 5120: [1, "getInt8"], 5121: [1, "getUint8"], 5122: [2, "getInt16"], 5123: [2, "getUint16"], 5125: [4, "getUint32"], 5126: [4, "getFloat32"] }
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
function readAccessor(g, idx) {
  const acc = g.json.accessors[idx]
  const n = NCOMP[acc.type], [size, getter] = COMP[acc.componentType]
  const out = new Float64Array(acc.count * n)
  if (acc.bufferView === undefined) return out
  const view = g.json.bufferViews[acc.bufferView], buffer = g.buffers[view.buffer]
  const dv = new DataView(buffer.buffer, buffer.byteOffset + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0))
  const stride = view.byteStride ?? size * n
  for (let i = 0; i < acc.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = dv[getter](i * stride + c * size, true)
  return out
}

// ---------------------------------------------------------------- matriks
const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
function mul(a, b) { // column-major
  const o = new Array(16).fill(0)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]
  return o
}
function nodeMatrix(n) {
  if (n.matrix) return n.matrix
  const [tx, ty, tz] = n.translation ?? [0, 0, 0], [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = n.scale ?? [1, 1, 1]
  return [
    (1 - 2 * (y * y + z * z)) * sx, (2 * (x * y + z * w)) * sx, (2 * (x * z - y * w)) * sx, 0,
    (2 * (x * y - z * w)) * sy, (1 - 2 * (x * x + z * z)) * sy, (2 * (y * z + x * w)) * sy, 0,
    (2 * (x * z + y * w)) * sz, (2 * (y * z - x * w)) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1
  ]
}
const apply = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]

// ---------------------------------------------------------------- segitiga dunia
const g = loadGltf(file)
const tris = [] // [ax,ay,az,bx,by,bz,cx,cy,cz, material]
let skipped = 0
const materials = (g.json.materials ?? []).map((m, i) => {
  const pbr = m.pbrMetallicRoughness ?? {}
  const f = pbr.baseColorFactor ?? [1, 1, 1, 1]
  let texture = null
  if (pbr.baseColorTexture) {
    const t = g.json.textures?.[pbr.baseColorTexture.index], im = t && g.json.images?.[t.source]
    texture = im?.uri ?? im?.name ?? `image#${t?.source}`
  }
  return { index: i, name: m.name ?? `material#${i}`, color: f.slice(0, 3).map((c) => Math.round(Math.pow(c, 1 / 2.2) * 255)), texture, area: 0 }
})
function visit(ni, parent) {
  const n = g.json.nodes[ni], m = mul(parent, nodeMatrix(n))
  if (n.mesh !== undefined) for (const prim of g.json.meshes[n.mesh].primitives) {
    if ((prim.mode ?? 4) !== 4) continue
    if (prim.extensions?.KHR_draco_mesh_compression || prim.extensions?.EXT_meshopt_compression) { skipped++; continue }
    const pos = readAccessor(g, prim.attributes.POSITION)
    const idx = prim.indices !== undefined ? readAccessor(g, prim.indices) : Float64Array.from({ length: pos.length / 3 }, (_, i) => i)
    const w = []
    for (let i = 0; i < pos.length; i += 3) w.push(apply(m, pos[i], pos[i + 1], pos[i + 2]))
    for (let i = 0; i + 2 < idx.length; i += 3) tris.push([...w[idx[i]], ...w[idx[i + 1]], ...w[idx[i + 2]], prim.material ?? -1])
  }
  for (const c of n.children ?? []) visit(c, m)
}
const scene = g.json.scenes?.[g.json.scene ?? 0]
for (const r of scene?.nodes ?? g.json.nodes.map((_, i) => i)) visit(r, ident())
if (!tris.length) { console.error(skipped ? "mesh terkompresi (Draco/meshopt) belum didukung: unduh versi glTF biasa" : "tidak ada segitiga"); process.exit(1) }

// ---------------------------------------------------------------- orientasi: sumbu panjang = "panjang"
let minY = Infinity, maxY = -Infinity
const areaOf = (t) => {
  const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2]
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz)
  return { area: l / 2, n: l ? [nx / l, ny / l, nz / l] : [0, 1, 0] }
}
let sw = 0, mx = 0, mz = 0
for (const t of tris) {
  for (const k of [1, 4, 7]) { minY = Math.min(minY, t[k]); maxY = Math.max(maxY, t[k]) }
  const { area } = areaOf(t); const cx = (t[0] + t[3] + t[6]) / 3, cz = (t[2] + t[5] + t[8]) / 3
  sw += area; mx += area * cx; mz += area * cz
}
mx /= sw; mz /= sw
let cxx = 0, czz = 0, cxz = 0
for (const t of tris) {
  const { area } = areaOf(t); const x = (t[0] + t[3] + t[6]) / 3 - mx, z = (t[2] + t[5] + t[8]) / 3 - mz
  cxx += area * x * x; czz += area * z * z; cxz += area * x * z
}
// arah bangunan: arah tepi horizontal yang paling dominan (mod 90°), ditimbang panjang tepinya;
// lebih tahan daripada sebaran massa untuk denah persegi dengan tambahan (menara, selasar)
const hist = new Float64Array(180)
for (const t of tris) for (const [i, j] of [[0, 3], [3, 6], [6, 0]]) {
  const dx = t[j] - t[i], dy = t[j + 1] - t[i + 1], dz = t[j + 2] - t[i + 2], len = Math.hypot(dx, dz)
  if (len < 1e-9 || Math.abs(dy) > 0.1 * len) continue
  const ang = ((Math.atan2(dz, dx) * 180 / Math.PI) % 90 + 90) % 90
  hist[Math.floor(ang * 2) % 180] += len
}
let best = 0
for (let k = 0; k < 180; k++) { const sm = hist[(k + 179) % 180] + hist[k] + hist[(k + 1) % 180]; const b = hist[(best + 179) % 180] + hist[best] + hist[(best + 1) % 180]; if (sm > b) best = k }
let theta = (best + 0.5) / 2 * Math.PI / 180
{ // pilih sumbu yang lebih panjang sebagai "panjang"
  const pca = 0.5 * Math.atan2(2 * cxz, cxx - czz)
  const d = Math.abs(Math.cos(theta - pca))
  if (d < Math.SQRT1_2) theta += Math.PI / 2
}
const ca = Math.cos(theta), sa = Math.sin(theta)
// koordinat lokal: a = sepanjang (panjang), b = melintang (lebar), h = tinggi dari tanah
const local = (x, y, z) => [(x - mx) * ca + (z - mz) * sa, -(x - mx) * sa + (z - mz) * ca, y - minY]
const L = tris.map((t) => [...local(t[0], t[1], t[2]), ...local(t[3], t[4], t[5]), ...local(t[6], t[7], t[8]), t[9]])
let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity
for (const t of L) for (const k of [0, 3, 6]) { aMin = Math.min(aMin, t[k]); aMax = Math.max(aMax, t[k]); bMin = Math.min(bMin, t[k + 1]); bMax = Math.max(bMax, t[k + 1]) }
let A = aMax - aMin, B = bMax - bMin
const H = maxY - minY

// ---------------------------------------------------------------- level horizontal & material
const levels = new Map()
for (let i = 0; i < L.length; i++) {
  const { area, n } = areaOf(tris[i]); const mat = tris[i][9]
  if (mat >= 0 && materials[mat]) materials[mat].area += area
  if (Math.abs(n[1]) > 0.97) {
    const h = (L[i][2] + L[i][5] + L[i][8]) / 3, key = Math.round(h / (H / 200))
    levels.set(key, (levels.get(key) ?? 0) + area)
  }
}
const totalArea = sw
const topLevels = [...levels.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
  .map(([k, area]) => ({ tinggi: +(k * H / 200).toFixed(3), relatif: +((k * H / 200) / H).toFixed(3), luas_rel: +(area / totalArea).toFixed(4) }))
  .sort((a, b) => a.tinggi - b.tinggi)

// ---------------------------------------------------------------- raster kecil (z-buffer, flat shading)
function render(proj, W, Hpx, color) {
  const img = Buffer.alloc(W * Hpx * 3, 255), depth = new Float64Array(W * Hpx).fill(Infinity)
  for (let i = 0; i < L.length; i++) {
    const t = L[i], p = [proj(t[0], t[1], t[2]), proj(t[3], t[4], t[5]), proj(t[6], t[7], t[8])]
    const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0])))
    const y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]))), y1 = Math.min(Hpx - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])))
    const den = (p[1][1] - p[2][1]) * (p[0][0] - p[2][0]) + (p[2][0] - p[1][0]) * (p[0][1] - p[2][1])
    if (Math.abs(den) < 1e-12) continue
    const rgb = color(i)
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5
      const w0 = ((p[1][1] - p[2][1]) * (px - p[2][0]) + (p[2][0] - p[1][0]) * (py - p[2][1])) / den
      const w1 = ((p[2][1] - p[0][1]) * (px - p[2][0]) + (p[0][0] - p[2][0]) * (py - p[2][1])) / den
      const w2 = 1 - w0 - w1
      if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue
      const d = w0 * p[0][2] + w1 * p[1][2] + w2 * p[2][2], o = y * W + x
      if (d < depth[o]) { depth[o] = d; img[o * 3] = rgb[0]; img[o * 3 + 1] = rgb[1]; img[o * 3 + 2] = rgb[2] }
    }
  }
  // garis tepi: beda kedalaman tajam -> tinta
  const span = Math.max(A, B, H)
  for (let y = 1; y < Hpx - 1; y++) for (let x = 1; x < W - 1; x++) {
    const o = y * W + x, d = depth[o]
    const nb = [depth[o - 1], depth[o + 1], depth[o - W], depth[o + W]]
    if (nb.some((e) => (d === Infinity) !== (e === Infinity) || (d !== Infinity && Math.abs(e - d) > span * 0.02))) img[o * 3] = img[o * 3 + 1] = img[o * 3 + 2] = 40
  }
  return { img, depth }
}
const shade = (i, light) => {
  const { n } = areaOf(tris[i]); const mat = materials[tris[i][9]]
  const base = mat?.color ?? [210, 210, 205]
  const l = 0.55 + 0.45 * Math.abs(n[0] * light[0] + n[1] * light[1] + n[2] * light[2])
  return base.map((c) => Math.min(255, Math.round(c * l)))
}
const size = 900, pad = 20
const s = (size - 2 * pad) / Math.max(A, B, H)
// atas: a ke kanan, b ke bawah, kedalaman = -tinggi
const top = render((a, b, h) => [pad + (a - aMin) * s, pad + (b - bMin) * s, -h], Math.ceil(A * s) + 2 * pad, Math.ceil(B * s) + 2 * pad, (i) => shade(i, [0.3, 0.9, 0.3]))
// depan: lihat dari -b (a ke kanan, h ke atas)
const front = render((a, b, h) => [pad + (a - aMin) * s, pad + (H - h) * s, b], Math.ceil(A * s) + 2 * pad, Math.ceil(H * s) + 2 * pad, (i) => shade(i, [0.4, 0.5, 0.75]))
// samping: lihat dari +a (b ke kanan, h ke atas)
const side = render((a, b, h) => [pad + (b - bMin) * s, pad + (H - h) * s, -a], Math.ceil(B * s) + 2 * pad, Math.ceil(H * s) + 2 * pad, (i) => shade(i, [0.75, 0.5, 0.4]))
// peta tinggi atap (abu-abu)
const tw = Math.ceil(A * s) + 2 * pad, th = Math.ceil(B * s) + 2 * pad, heightImg = Buffer.alloc(tw * th * 3, 255)
for (let o = 0; o < tw * th; o++) if (top.depth[o] !== Infinity) { const v = Math.round(230 - 200 * (-top.depth[o] / H)); heightImg[o * 3] = heightImg[o * 3 + 1] = heightImg[o * 3 + 2] = v }

// profil atap: tinggi maksimum sepanjang garis tengah dan penampang melintang di tengah
const prof = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)))
const sampleTop = (fa, fb) => { const x = Math.round(pad + fa * A * s), y = Math.round(pad + fb * B * s); const d = top.depth[y * tw + x]; return d === Infinity ? 0 : +(-d / H).toFixed(3) }
const maxAlong = (fa) => { let m = 0; for (let k = 0; k <= 40; k++) m = Math.max(m, sampleTop(fa, k / 40)); return m }
const maxAcross = (fb) => { let m = 0; for (let k = 0; k <= 40; k++) m = Math.max(m, sampleTop(k / 40, fb)); return m }

// ---------------------------------------------------------------- tulis
function png(file, W, Hpx, rgb) {
  const raw = Buffer.alloc((W * 3 + 1) * Hpx)
  for (let y = 0; y < Hpx; y++) { raw[y * (W * 3 + 1)] = 0; rgb.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3) }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(Hpx, 4); ihdr[8] = 8; ihdr[9] = 2
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]))
}
const name = path.basename(file).replace(/\.(glb|gltf|zip)$/i, "")
const out = path.join(outRoot, name)
fs.mkdirSync(out, { recursive: true })
png(path.join(out, "atas.png"), tw, th, top.img)
png(path.join(out, "atas-tinggi.png"), tw, th, heightImg)
png(path.join(out, "depan.png"), Math.ceil(A * s) + 2 * pad, Math.ceil(H * s) + 2 * pad, front.img)
png(path.join(out, "samping.png"), Math.ceil(B * s) + 2 * pad, Math.ceil(H * s) + 2 * pad, side.img)

const summary = {
  file: path.basename(file),
  segitiga: tris.length,
  dilewati_terkompresi: skipped,
  satuan_catatan: "satuan asli model (glTF biasanya meter, tapi ekspor SketchUp kadang berskala lain): pakai perbandingannya",
  ukuran: { panjang: +A.toFixed(3), lebar: +B.toFixed(3), tinggi: +H.toFixed(3) },
  perbandingan: { panjang_per_lebar: +(A / B).toFixed(3), tinggi_per_lebar: +(H / B).toFixed(3) },
  sudut_sumbu_panjang_derajat: +(theta * 180 / Math.PI).toFixed(1),
  level_horizontal: topLevels,
  profil_atap_sepanjang: prof(21, maxAlong),
  profil_atap_melintang: prof(21, maxAcross),
  material: materials.filter((m) => m.area > 0).sort((a, b) => b.area - a.area).slice(0, 12)
    .map((m) => ({ nama: m.name, warna: "#" + m.color.map((c) => c.toString(16).padStart(2, "0")).join(""), tekstur: m.texture, luas_rel: +(m.area / totalArea).toFixed(3) }))
}
fs.writeFileSync(path.join(out, "ringkasan.json"), JSON.stringify(summary, null, 2))
console.log(JSON.stringify(summary, null, 2))
console.log(`\ngambar: ${out}/{atas,atas-tinggi,depan,samping}.png`)
