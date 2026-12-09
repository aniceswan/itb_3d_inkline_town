/**
 * Tinta Ganesha / Tinta Brawijaya: peta 3D kampus (ITB Ganesha, Universitas Brawijaya) dalam ukuran asli.
 * Kampusnya dipilih dengan `?kampus=ub` (lihat `site.ts`); tanpa itu ITB.
 * Gedung dan jalan dari OpenStreetMap, digambar dengan gaya tinta Inkline Town.
 * Dua cara melihat: peta (ortografis, diputar 360° dan dimiringkan 1–90°) dan jalan kaki (perspektif, setinggi mata).
 */
import { Plane, Vector3 } from "@pixi/3d"
import { OrbitCamera } from "@pixi/3d/extras"
import { Keyboard } from "@typeonce/ritmo-browser"
import { keyRepeat } from "../render/pixi3d/key-repeat.ts"
import { buildAsset, type BuiltAsset } from "../render/pixi3d/assets/renderer.ts"
import { Drawing } from "../render/pixi3d/assets/primitives.ts"
import { holdStrokes } from "../render/pixi3d/materials.ts"
import { labViewer } from "../labs/viewer.ts"
import { kindLabel, loadCampus, type Building } from "./campus.ts"
import type { BuildingInfo } from "./data/info.ts"
import { drawGround, drawSurroundings, plantTrees, tileOf } from "./ground.ts"
import { inside, nearestOnRing } from "./geo.ts"
import { P } from "./ink.ts"
import { drawBuilding, drawLightsInto } from "./models.ts"
import { qualities, saveQuality, savedQuality, type Quality, type QualityId } from "./quality.ts"
import { WalkGraph } from "./walk.ts"
import { infoIn, siteIdOf, sites, type SiteId } from "./site.ts"
import "./style.css"

/** Satuan dunia per meter (sama ke segala arah: 1 petak 3,919 m = 45,25 satuan, 1 m tinggi = 11,55 satuan). */
const K = (32 * Math.SQRT2) / 3.919
const world = (x: number, y: number, z = 0) => ({ x: x * K, y: z * K, z: -y * K })
const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`
const fmt = (n: number, digits = 0) => n.toLocaleString("id-ID", { maximumFractionDigits: digits, minimumFractionDigits: digits })
const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
const radians = (d: number) => (d * Math.PI) / 180, degrees = (r: number) => (r * 180) / Math.PI
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const mixColor = (a: number, b: number, t: number) => {
  const c = (s: number) => Math.round(lerp((a >> s) & 0xff, (b >> s) & 0xff, clamp(t, 0, 1)))
  return (c(16) << 16) | (c(8) << 8) | c(0)
}

const root = document.querySelector<HTMLElement>("#kampus")!
const loading = document.querySelector<HTMLElement>("#loading")
const say = (text: string) => {
  const s = loading?.querySelector("span")
  if (s) s.textContent = text
}
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

// ------------------------------------------------------------------ which campus

const siteId: SiteId = siteIdOf(new URLSearchParams(location.search).get("kampus") ?? document.documentElement.dataset.kampus)
const site = await sites[siteId].load()
const infoOf = (b: Building) => infoIn(site, b)
document.title = `${site.brand} | Peta 3D ${site.short}`
const loadingTitle = loading?.querySelector("b")
if (loadingTitle) loadingTitle.textContent = site.brand
const otherSites = (Object.keys(sites) as Array<SiteId>).filter((id) => id !== siteId)

// Ikon garis tinta (24 × 24, goresan 1,6).
const icon = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
const I = {
  map: icon(`<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>`),
  walk: icon(`<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2.4-6.2L10 11l3-3 2.5 3.5H19M12.4 14.8L15 21M10 11l-3 2.5V17"/>`),
  book: icon(`<path d="M4 5.5C6.5 4 9.5 4 12 5.5 14.5 4 17.5 4 20 5.5V19c-2.5-1.4-5.5-1.4-8 0-2.5-1.4-5.5-1.4-8 0z"/><path d="M12 5.5V19"/>`),
  gear: icon(`<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>`),
  full: icon(`<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`),
  menu: icon(`<path d="M4 7h16M4 12h16M4 17h16"/>`),
  search: icon(`<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>`),
  sun: icon(`<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12H5M19 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>`),
  moon: icon(`<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>`),
  left: icon(`<path d="M9 7H5V3"/><path d="M5.6 7A8 8 0 1 1 4 12"/>`),
  right: icon(`<path d="M15 7h4V3"/><path d="M18.4 7A8 8 0 1 0 20 12"/>`),
  home: icon(`<path d="M4 11l8-6.5 8 6.5"/><path d="M6.5 9.5V20h11V9.5"/>`),
  tag: icon(`<path d="M3.5 12.5V4h8.5l8.5 8.5-8.5 8.5z"/><circle cx="8" cy="8.5" r="1.3"/>`),
  close: icon(`<path d="M6 6l12 12M18 6L6 18"/>`)
}
const emblem = site.emblem

root.innerHTML = `
  <div id="viewport"></div>
  <div id="labels" aria-hidden="true"></div>
  <div id="fp" aria-hidden="true"><i class="cross"></i><p id="facing"></p></div>
  <div id="stick" aria-label="Tuas jalan" hidden><i></i></div>
  <header class="bar top">
    <button class="brand" id="open-menu" title="Menu utama">${I.menu}<span><b>${site.brand}</b><small>${site.tagline}</small></span></button>
    <label class="search card">${I.search}<span class="sr">Cari gedung</span><input id="search" list="names" placeholder="Cari gedung…" autocomplete="off" enterkeyhint="search"><datalist id="names"></datalist></label>
    <div class="modes card" role="group" aria-label="Cara melihat">
      <button id="mode-map" aria-pressed="true">${I.map}<span>Peta</span></button><button id="mode-walk" aria-pressed="false">${I.walk}<span>Jalan kaki</span></button>
    </div>
    <div class="modes card" role="group" aria-label="Suasana waktu">
      <button id="time-day" aria-pressed="true" title="Suasana pagi">${I.sun}<span>Pagi</span></button><button id="time-night" aria-pressed="false" title="Suasana malam">${I.moon}<span>Malam</span></button>
    </div>
    <div class="tools">
      <button class="tool" id="open-about" title="Tentang kampus">${I.book}<span class="sr">Tentang kampus</span></button>
      <button class="tool" id="open-settings" title="Pengaturan">${I.gear}<span class="sr">Pengaturan</span></button>
      <button class="tool" id="fullscreen" title="Layar penuh">${I.full}<span class="sr">Layar penuh</span></button>
    </div>
  </header>
  <aside class="card info" id="info" hidden></aside>
  <button class="compass card" id="compass" aria-label="Hadapkan ke utara" title="Hadapkan ke utara"><span id="north" aria-hidden="true">▲</span><span>U</span></button>
  <nav class="card controls" id="map-controls" aria-label="Kendali kamera">
    <div class="group desktop-only"><button id="zoom-out" aria-label="Perkecil">−</button><output id="zoom">1,0×</output><button id="zoom-in" aria-label="Perbesar">+</button></div>
    <div class="group desktop-only"><button id="turn-left" aria-label="Putar ke kiri">${I.left}</button><button id="turn-right" aria-label="Putar ke kanan">${I.right}</button></div>
    <label class="tilt desktop-only"><span>Sudut</span><input id="tilt" type="range" min="1" max="90" step="1" value="40" aria-label="Sudut pandang kamera"><output id="tilt-out">40°</output></label>
    <div class="group"><button id="labels-toggle" aria-pressed="true" title="Nama gedung">${I.tag}</button><button id="reset" title="Kembali ke pandangan awal (Home)">${I.home}</button></div>
  </nav>
  <nav class="card controls walk" id="walk-controls" aria-label="Kendali jalan kaki" hidden>
    <p id="walk-who">Berjalan</p>
    <div class="group"><button id="run" aria-pressed="false" title="Lari (Shift)">Lari</button><button id="walk-exit">${I.map}<span>Kembali ke peta</span></button></div>
  </nav>
  <div class="dialog" id="menu" hidden>
    <div class="sheet menu" role="dialog" aria-modal="true" aria-labelledby="menu-title">
      ${emblem}
      <h1 id="menu-title">${site.brand}</h1>
      <p class="lede">${site.lede}</p>
      <div class="choices">
        <button data-go="peta" class="choice primary">${I.map}<span><b>Jelajahi peta</b><small>Putar 360°, miringkan, zoom; klik gedung untuk info</small></span></button>
        <button data-go="jalan" class="choice">${I.walk}<span><b>Jalan kaki</b><small>${site.walkNote}</small></span></button>
        <button data-go="tentang" class="choice">${I.book}<span><b>Tentang kampus</b><small>${site.aboutNote}</small></span></button>
        <button data-go="atur" class="choice">${I.gear}<span><b>Pengaturan</b><small>Kualitas grafis: <i id="menu-quality">Tinggi</i></small></span></button>
      </div>
      <p class="status" id="menu-status"></p>
      <p class="campuses">Kampus lain: ${otherSites.map((id) => `<a href="?kampus=${id}">${sites[id].name}</a>`).join(" · ")}</p>
    </div>
  </div>
  <div class="dialog" id="settings" hidden>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <button class="close" data-close aria-label="Tutup">${I.close}</button>
      <p class="kicker">Pengaturan</p>
      <h2 id="settings-title">Kualitas grafis</h2>
      <div class="qualities" role="radiogroup" aria-label="Kualitas grafis">
        ${Object.values(qualities).map((q) => `<label class="quality"><input type="radio" name="quality" value="${q.id}"><span><b>${q.label}</b><small>${escape(q.note)}</small></span></label>`).join("")}
      </div>
      <h3>Tampilan</h3>
      <label class="toggle"><input type="checkbox" id="opt-labels" checked><span>Nama gedung di peta</span></label>
      <p class="muted small" id="gpu"></p>
    </div>
  </div>
  <div class="dialog" id="about" hidden>
    <div class="sheet wide" role="dialog" aria-modal="true" aria-labelledby="about-title">
      <button class="close" data-close aria-label="Tutup">${I.close}</button>
      <div id="about-body"></div>
    </div>
  </div>
  <footer class="credit">Peta © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">kontributor OpenStreetMap</a> (ODbL) · gaya Inkline Town (Apache-2.0)</footer>
`
const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
const touch = matchMedia("(pointer: coarse), (hover: none)").matches
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches
document.body.classList.toggle("touch", touch)

// ------------------------------------------------------------------ the campus

say("membaca data OpenStreetMap…")
await frame()
const campus = loadCampus(site)
const graph = new WalkGraph(campus)
const params = new URLSearchParams(location.search)
const initialNight = (() => {
  const w = params.get("waktu")?.toLowerCase()
  if (w === "malam" || w === "night") return true
  if (w === "pagi" || w === "siang" || w === "day") return false
  const t = params.get("jam")
  if (!t) return false
  const [h] = t.split(/[.:]/).map(Number)
  return h !== undefined && (h < 6 || h >= 18)
})()

// ------------------------------------------------------------------ the view

let quality: Quality = qualities[savedQuality()]
const viewport = $<HTMLDivElement>("#viewport")
// a clear canvas: the sky behind it is the page's, a gradient that follows the hour
const viewer = await labViewer(viewport, { width: viewport.clientWidth || 1, height: viewport.clientHeight || 1, background: null })
const canvas = viewer.canvas, scene = viewer.view.root, camera = viewer.camera
const ORTHO = { near: 10, far: 160000 }
camera.useOrthographic(1000, ORTHO.near, ORTHO.far)
canvas.tabIndex = 0
canvas.setAttribute("aria-label", `Peta 3D ${site.short}. Seret untuk menggeser, klik kanan dan seret untuk memutar, gulir untuk zoom.`)
// ink strokes held between 0,7 and 4 screen pixels: no breaking up when far, no blots when near
holdStrokes([0.7, 4])

const trees = plantTrees(campus)
let built: Array<BuiltAsset> = []
let lights: BuiltAsset | null = null
let plain: BuiltAsset | null = null, town: BuiltAsset | null = null, mountains: BuiltAsset | null = null

/** Menggambar seluruh kampus untuk kualitas `q` (sekali di awal, dan saat kualitas diganti). */
async function buildWorld(q: Quality) {
  for (const a of built) a.dispose()
  for (const a of [lights, plain, town, mountains]) a?.dispose()
  built = []
  lights = plain = town = mountains = null
  say("menanam pohon dan menggambar jalan…")
  await frame()
  const tiles = drawGround(campus, trees, { sides: q.treeSides, variety: q.treeVariety })
  const byTile = new Map(tiles.map((t) => [t.key, t.drawing]))
  say("menggambar gedung…")
  await frame()
  const glow = q.lights ? new Drawing("lampu", "Jendela menyala", "") : null
  drawLightsInto(glow)
  for (const b of campus.buildings) {
    const key = tileOf(b.centre[0], b.centre[1])
    let d = byTile.get(key)
    if (!d) byTile.set(key, (d = new Drawing(`tanah-${key}`, "Lantai peta", "")))
    drawBuilding(d, b, graph.doors.get(b.id))
  }
  drawLightsInto(null)
  let n = 0
  for (const d of byTile.values()) {
    say(`membangun model ${++n}/${byTile.size}…`)
    if (n % 3 === 0) await frame()
    const a = buildAsset(d.asset, { batchFaces: true })
    scene.addChild(a.group)
    built.push(a)
  }
  if (glow) {
    lights = buildAsset(glow.asset, { batchFaces: true })
    scene.addChild(lights.group)
  }
  if (q.surroundings) {
    say("menggambar kota dan gunung di sekeliling…")
    await frame()
    const s = drawSurroundings(campus)
    plain = buildAsset(s.plain.asset, { batchFaces: true })
    town = buildAsset(s.town.asset, { batchFaces: true })
    mountains = buildAsset(s.mountains.asset, { batchFaces: true })
    for (const a of [plain, town, mountains]) scene.addChildAt(a.group, 0)
  }
  tintSent = -1
  showSurroundings()
}
function showSurroundings() {
  if (town) town.group.visible = walk.on
  if (mountains) mountains.group.visible = walk.on
}

// ------------------------------------------------------------------ the map camera (orthographic, 360°)

const controls = new OrbitCamera({
  view: viewer.view,
  target: { x: 0, y: 0, z: 0 },
  autoUpdate: false,
  screenSpacePanning: false,
  zoomToCursor: true,
  minZoom: 0.45,
  maxZoom: 60,
  // from straight down (90°) to the horizon (1°), all the way round
  minPolarAngle: radians(0.5),
  maxPolarAngle: radians(89),
  panSpeed: 0.85,
  rotateSpeed: 0.6,
  zoomSpeed: 0.9,
  mouseButtons: { left: "pan", middle: "zoom", right: "rotate" },
  touches: { one: "none", two: "none" }
})
const DISTANCE = 40000
/** Pandangan awal (lihat `site.home`). */
const HOME = site.home
function place(x: number, y: number, heading: number, elevation: number) {
  const t = world(x, y), h = radians(heading), e = radians(elevation)
  controls.target.set(t.x, 0, t.z)
  camera.position.set(t.x + Math.sin(h) * Math.cos(e) * DISTANCE, Math.sin(e) * DISTANCE, t.z + Math.cos(h) * Math.cos(e) * DISTANCE)
}
const heading = () => degrees(Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z))
const elevation = () => 90 - degrees(controls.polarAngle)
const targetMetres = () => [controls.target.x / K, -controls.target.z / K] as const
function reset() {
  place(HOME.x, HOME.y, HOME.heading, HOME.elevation)
  camera.zoom = HOME.zoom
  controls.update()
}
function orthoSize() {
  // at zoom 1: 900 m across, or 640 m top to bottom, whichever is wider
  camera.orthographicSize = (Math.max(900, (640 * viewer.width) / viewer.height) * K) / 2
}
function resize() {
  const width = viewport.clientWidth || 1, height = viewport.clientHeight || 1
  viewer.resize(width, height)
  viewer.app.renderer.resize(viewer.width, viewer.height, quality.resolution(devicePixelRatio || 1))
  if (!walk.on) orthoSize()
}
let flight: { from: [number, number, number]; to: [number, number, number]; t: number } | null = null
/** Terbang ke (x, y) meter dengan zoom `zoom`. */
function flyTo(x: number, y: number, zoom: number) {
  const [tx, ty] = targetMetres()
  flight = { from: [tx, ty, camera.zoom], to: [x, y, zoom], t: 0 }
}
function moveTarget(x: number, y: number) {
  const t = world(x, y), dx = t.x - controls.target.x, dz = t.z - controls.target.z
  controls.target.set(t.x, 0, t.z)
  camera.position.set(camera.position.x + dx, camera.position.y, camera.position.z + dz)
}
function zoomBy(f: number) {
  camera.zoom = clamp(camera.zoom * f, controls.minZoom, controls.maxZoom)
  controls.update()
}
function rotateBy(angle: number) {
  const t = controls.target, x = camera.position.x - t.x, z = camera.position.z - t.z, a = radians(angle)
  camera.position.set(t.x + x * Math.cos(a) + z * Math.sin(a), camera.position.y, t.z - x * Math.sin(a) + z * Math.cos(a))
  controls.update()
}
function setTilt(angle: number) {
  const [x, y] = targetMetres()
  place(x, y, heading(), clamp(angle, 1, 89.5))
  controls.update()
}
function panBy(right: number, forward: number) {
  const fx = controls.target.x - camera.position.x, fz = controls.target.z - camera.position.z, l = Math.hypot(fx, fz) || 1
  const dx = fx / l, dz = fz / l, [x, y] = targetMetres()
  moveTarget(x + (-dz * right + dx * forward) / K, y - (dx * right + dz * forward) / K)
  controls.update()
}

// ------------------------------------------------------------------ walking (perspective, eye height)

const EYE = 1.6
const PLAYER_R = 0.6
const walk = {
  on: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  /** Arah pandang dari utara, searah jarum jam (radian), dan menengadah/menunduk. */
  yaw: 0,
  pitch: 0,
  targetYaw: 0,
  targetPitch: 0,
  stride: 0,
  bob: 0,
  run: false,
  stick: { x: 0, y: 0 },
  saved: null as null | { x: number; y: number; heading: number; elevation: number; zoom: number }
}
function blocked(x: number, y: number) {
  const [x0, y0, x1, y1] = campus.data.area
  if (x < x0 - 400 || x > x1 + 400 || y < y0 - 400 || y > y1 + 400) return true
  for (const b of campus.buildings) {
    const reach = Math.hypot(b.rect.length, b.rect.width) / 2 + PLAYER_R + 0.5
    if (Math.abs(b.centre[0] - x) > reach || Math.abs(b.centre[1] - y) > reach) continue
    if (inside(x, y, b.footprint) || nearestOnRing(x, y, b.footprint).distance < PLAYER_R) return true
  }
  return false
}
/** Dorong posisi pejalan kaki keluar dari dinding gedung dengan radius `PLAYER_R` agar meluncur mulus. */
function resolveWalk(x: number, y: number): [number, number] {
  const [x0, y0, x1, y1] = campus.data.area
  x = clamp(x, x0 - 400, x1 + 400)
  y = clamp(y, y0 - 400, y1 + 400)
  for (let pass = 0; pass < 3; pass++) {
    let pushed = false
    for (const b of campus.buildings) {
      const reach = Math.hypot(b.rect.length, b.rect.width) / 2 + PLAYER_R + 1
      if (Math.abs(b.centre[0] - x) > reach || Math.abs(b.centre[1] - y) > reach) continue
      const isIn = inside(x, y, b.footprint)
      const hit = nearestOnRing(x, y, b.footprint)
      if (!isIn && hit.distance >= PLAYER_R) continue
      let nx = x - hit.at[0], ny = y - hit.at[1]
      const l = Math.hypot(nx, ny)
      if (l > 1e-6) {
        nx /= l
        ny /= l
        if (isIn) (nx = -nx), (ny = -ny)
      } else {
        const a = b.footprint[hit.edge]!, c = b.footprint[(hit.edge + 1) % b.footprint.length]!
        const dx = c[0] - a[0], dy = c[1] - a[1], el = Math.hypot(dx, dy) || 1
        nx = dy / el
        ny = -dx / el
      }
      x = hit.at[0] + nx * PLAYER_R
      y = hit.at[1] + ny * PLAYER_R
      pushed = true
    }
    if (!pushed) break
  }
  return [x, y]
}
/** Mulai berjalan di (x, y) m menghadap `yaw`. */
function startWalk(x: number, y: number, yaw: number) {
  if (!walk.on) {
    const [tx, ty] = targetMetres()
    walk.saved = { x: tx, y: ty, heading: heading(), elevation: elevation(), zoom: camera.zoom }
  }
  flight = null
  touches.clear()
  pinch = null
  look = null
  const [sx, sy] = resolveWalk(x, y)
  walk.on = true
  walk.x = sx
  walk.y = sy
  walk.vx = 0
  walk.vy = 0
  walk.yaw = yaw
  walk.pitch = 0
  walk.targetYaw = yaw
  walk.targetPitch = 0
  walk.stride = 0
  walk.bob = 0
  controls.enabled = false
  camera.zoom = 1
  camera.usePerspective(70, 4.5, 420000)
  document.body.classList.add("walking")
  $("#map-controls").hidden = true
  $("#walk-controls").hidden = false
  $("#stick").hidden = !touch
  showSurroundings()
  setMode()
  renderInfo(true)
}
function stopWalk() {
  if (!walk.on) return
  walk.on = false
  walk.vx = 0
  walk.vy = 0
  walk.bob = 0
  touches.clear()
  pinch = null
  look = null
  controls.enabled = true
  camera.useOrthographic(1000, ORTHO.near, ORTHO.far)
  orthoSize()
  const s = walk.saved
  if (s) {
    // back to the map over where the walk ended, looking the way the walker looked
    place(walk.x, walk.y, degrees(walk.yaw) + 180, s.elevation)
    camera.zoom = Math.max(s.zoom, 4)
  } else reset()
  controls.update()
  document.body.classList.remove("walking")
  $("#map-controls").hidden = false
  $("#walk-controls").hidden = true
  $("#stick").hidden = true
  showSurroundings()
  setMode()
  renderInfo(true)
}
/** Gerbang utama kampus (lihat `site.gate`). */
function walkFromGate() {
  startWalk(site.gate.x, site.gate.y, radians(site.gate.heading))
}
function walkTo(b: Building) {
  const door = graph.doors.get(b.id)?.at ?? b.centre
  let dx = door[0] - b.centre[0], dy = door[1] - b.centre[1]
  const l = Math.hypot(dx, dy) || 1
  dx /= l
  dy /= l
  let x = door[0] + dx * 14, y = door[1] + dy * 14
  for (let k = 0; k < 20 && blocked(x, y); k++) (x += dx * 3), (y += dy * 3)
  startWalk(x, y, Math.atan2(b.centre[0] - x, b.centre[1] - y))
}
function stepWalk(seconds: number, forward: number, strafe: number, turning: number) {
  walk.targetYaw += turning * seconds * radians(95)
  const lookEase = 1 - Math.exp(-22 * seconds)
  walk.yaw += (walk.targetYaw - walk.yaw) * lookEase
  walk.pitch += (walk.targetPitch - walk.pitch) * lookEase
  let f = clamp(forward + walk.stick.y, -1, 1), s = clamp(strafe + walk.stick.x, -1, 1)
  const mag = Math.hypot(f, s)
  if (mag > 1) (f /= mag), (s /= mag)
  const pace = walk.run ? 4.5 : 1.6
  const goalVx = (Math.sin(walk.yaw) * f + Math.cos(walk.yaw) * s) * pace
  const goalVy = (Math.cos(walk.yaw) * f - Math.sin(walk.yaw) * s) * pace
  const moveEase = 1 - Math.exp(-(mag > 0.01 ? 10 : 12) * seconds)
  walk.vx += (goalVx - walk.vx) * moveEase
  walk.vy += (goalVy - walk.vy) * moveEase
  if (mag < 0.01 && Math.hypot(walk.vx, walk.vy) < 0.01) (walk.vx = 0), (walk.vy = 0)
  const prevX = walk.x, prevY = walk.y
  if (walk.vx || walk.vy) {
    const [nx, ny] = resolveWalk(walk.x + walk.vx * seconds, walk.y + walk.vy * seconds)
    walk.x = nx
    walk.y = ny
  }
  if (seconds > 0) {
    const moved = Math.hypot(walk.x - prevX, walk.y - prevY)
    walk.stride += moved
    const bobGoal = moved > 1e-4 ? clamp(moved / (seconds * 1.6), 0, 1) : 0
    walk.bob += (bobGoal - walk.bob) * (1 - Math.exp(-10 * seconds))
  }
}
function aimWalk() {
  const bobY = reducedMotion ? 0 : Math.sin(walk.stride * Math.PI * 1.35) * 0.045 * walk.bob
  const eye = world(walk.x, walk.y, EYE + bobY)
  const c = Math.cos(walk.pitch)
  const d = world(Math.sin(walk.yaw) * c, Math.cos(walk.yaw) * c, Math.sin(walk.pitch))
  camera.position.set(eye.x, eye.y, eye.z)
  camera.lookAt({ x: eye.x + d.x * 100, y: eye.y + d.y * 100, z: eye.z + d.z * 100 })
}
/** Gedung pertama di depan mata, dan jaraknya. */
function facing(): { b: Building; d: number } | null {
  const sx = Math.sin(walk.yaw), sy = Math.cos(walk.yaw)
  for (let d = 1; d <= 160; d += 1) {
    const x = walk.x + sx * d, y = walk.y + sy * d
    for (const b of campus.buildings) {
      const reach = Math.hypot(b.rect.length, b.rect.width) / 2
      if (Math.abs(b.centre[0] - x) > reach || Math.abs(b.centre[1] - y) > reach) continue
      if (inside(x, y, b.footprint)) return { b, d }
    }
  }
  return null
}

// ------------------------------------------------------------------ selection and labels

let frameNo = 0
const screenOf = (x: number, y: number, z = 0) => viewer.view.worldToScreen(world(x, y, z), undefined, true)
let selectedBuilding: Building | null = null

const labelsEl = $<HTMLDivElement>("#labels")
let showLabels = params.get("label") !== "0"
const labelled = campus.buildings
  .filter((b) => b.name && (b.campus || b.kind === "kantin") && (b.area > 350 || /Salman|Aula|Labtek|Perpustakaan|Sasana|Campus Center|GKU|Oktagon|TVST/i.test(b.name)))
  // the buildings with a story first, then the largest
  .sort((a, b) => Number(!!infoOf(b)) - Number(!!infoOf(a)) || b.area - a.area)
const labelEls = labelled.map((b) => {
  const el = document.createElement("span")
  el.textContent = shortName(b.label)
  if (infoOf(b)) el.classList.add("story")
  labelsEl.append(el)
  return el
})
function shortName(name: string) {
  return name.replace(/,.*$/, "").replace(/ (ITB|UB)$/, "").replace(/^Labtek IX C.*/, "Labtek IX C").slice(0, 38)
}
function drawLabels() {
  labelsEl.hidden = !showLabels || walk.on
  if (labelsEl.hidden) return
  viewer.view.worldToScreen({ x: 0, y: 0, z: 0 })
  const zoom = camera.zoom, taken: Array<[number, number, number]> = []
  labelled.forEach((b, i) => {
    const el = labelEls[i]!
    const minArea = zoom > 3 ? 0 : zoom > 1.6 ? 700 : zoom > 0.7 ? 1500 : 3500
    const s = b.area >= minArea || el.classList.contains("story") ? screenOf(b.centre[0], b.centre[1], b.top + 2) : null
    const width = el.textContent!.length * 6.6 + 14
    if (!s || s.x < 0 || s.y < 0 || s.x > viewer.width || s.y > viewer.height || taken.some(([x, y, wd]) => Math.abs(x - s.x) < (wd + width) / 2 && Math.abs(y - s.y) < 22)) {
      el.style.display = "none"
      return
    }
    taken.push([s.x, s.y, width])
    el.style.display = ""
    el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px) translate(-50%, -100%)`
    el.classList.toggle("on", b === selectedBuilding)
  })
}

// ------------------------------------------------------------------ picking

const ground = new Plane(new Vector3(0, 1, 0), 0)
function local(event: { clientX: number; clientY: number }) {
  const r = canvas.getBoundingClientRect()
  return { x: ((event.clientX - r.left) / r.width) * viewer.width, y: ((event.clientY - r.top) / r.height) * viewer.height }
}
function pickBuilding(sx: number, sy: number): Building | null {
  const ray = viewer.view.screenToRay({ x: sx, y: sy })
  if (!ray) return null
  const o = ray.origin, d = ray.direction
  if (walk.on) {
    // on foot: march along the ray from the eye until it meets a wall, a roof or the ground
    const l = Math.hypot(d.x, d.y, d.z)
    for (let s = 0.5; s < 400; s += 0.5) {
      const x = (o.x + (d.x / l) * s * K) / K, y = -(o.z + (d.z / l) * s * K) / K, z = (o.y + (d.y / l) * s * K) / K
      if (z < 0) return null
      for (const b of campus.buildings) {
        const reach = Math.hypot(b.rect.length, b.rect.width) / 2
        if (z > b.top || Math.abs(b.centre[0] - x) > reach || Math.abs(b.centre[1] - y) > reach) continue
        if (inside(x, y, b.footprint)) return b
      }
    }
    return null
  }
  if (Math.abs(d.y) < 1e-6) return null
  // the ray at height h (m), on the map in metres
  const at = (h: number): [number, number] => {
    const t = (h * K - o.y) / d.y
    return [(o.x + d.x * t) / K, -(o.z + d.z * t) / K]
  }
  let best: Building | null = null, bestH = -1
  const g0 = at(0)
  for (const b of campus.buildings) {
    const top = at(b.top), lo = g0
    const minX = Math.min(top[0], lo[0]), maxX = Math.max(top[0], lo[0]), minY = Math.min(top[1], lo[1]), maxY = Math.max(top[1], lo[1])
    const r = b.rect, reach = Math.hypot(r.length, r.width) / 2 + 3
    if (b.centre[0] + reach < minX || b.centre[0] - reach > maxX || b.centre[1] + reach < minY || b.centre[1] - reach > maxY) continue
    let h = -1
    if (inside(top[0], top[1], b.footprint)) h = b.top
    else {
      const f = b.footprint
      for (let i = 0; i < f.length; i++) {
        const s = segmentHit(top, lo, f[i]!, f[(i + 1) % f.length]!)
        if (s !== null) h = Math.max(h, b.top * (1 - s))
      }
    }
    if (h > bestH) (bestH = h), (best = b)
  }
  return best
}
/** Where along a→b (0..1) it crosses c→d, or null. */
function segmentHit(a: readonly [number, number], b: readonly [number, number], c: readonly [number, number], d: readonly [number, number]) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-12) return null
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null
}

let highlight: BuiltAsset | null = null
function select(target: Building | null, fly = false) {
  highlight?.dispose()
  highlight = null
  selectedBuilding = null
  if (target) {
    selectedBuilding = target
    const d = new Drawing("pilihan", "Gedung terpilih", ""), f = target.footprint
    const loop = (z: number) => [...f, f[0]!].map(([x, y]) => P(x, y, z))
    d.line(loop(0.3), 3.2, 0xd9822b)
    d.line(loop(target.eave + 0.05), 2.2, 0xd9822b)
    for (const [x, y] of f) d.line([P(x, y, 0.3), P(x, y, target.eave)], 1.6, 0xd9822b)
    highlight = buildAsset(d.asset, { batchFaces: true })
    scene.addChild(highlight.group)
    tintSent = -1
    if (fly && !walk.on) flyTo(target.centre[0], target.centre[1], Math.max(camera.zoom, Math.min(9, 260 / Math.max(40, target.rect.length))))
  }
  renderInfo(true)
}

// ------------------------------------------------------------------ the info panel

const info = $<HTMLElement>("#info")
let infoKey = ""
/** While the pointer is on the panel or a control in it has focus, the panel holds still: a button is not swapped under a click. */
let holding = false
info.addEventListener("pointerenter", () => (holding = true))
info.addEventListener("pointerleave", () => (holding = false))
const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}
function story(i: BuildingInfo, open: boolean) {
  return `<details class="story" ${open ? "open" : ""}>
    <summary>${I.book}<span>Sejarah &amp; info gedung</span></summary>
    <dl class="facts">
      ${i.official ? `<div class="wide"><dt>Nama</dt><dd>${escape(i.official)}</dd></div>` : ""}
      ${i.built ? `<div class="wide"><dt>Dibangun</dt><dd>${escape(i.built)}</dd></div>` : ""}
      ${i.architect ? `<div class="wide"><dt>Arsitek</dt><dd>${escape(i.architect)}</dd></div>` : ""}
      <div class="wide"><dt>Fungsi</dt><dd>${escape(i.use)}</dd></div>
    </dl>
    ${i.history.map((h) => `<p>${escape(h)}</p>`).join("")}
    ${i.facts?.length ? `<ul class="bullets">${i.facts.map((f) => `<li>${escape(f)}</li>`).join("")}</ul>` : ""}
    <p class="sources">Sumber: ${i.sources.map((s, k) => `<a href="${escape(s.url)}" target="_blank" rel="noopener" title="${escape(s.title)}">[${k + 1}] ${escape(host(s.url))}</a>`).join(" ")}</p>
  </details>`
}
/** Keterangan umum untuk gedung tanpa catatan sejarah. */
function generic(b: Building) {
  const what = kindLabel[b.kind].toLowerCase()
  if (!b.name) return `<p class="muted">Bangunan ${what} tanpa nama di OpenStreetMap${b.campus ? ", di dalam kampus" : ", di sekitar kampus"}. Bentuk dan tingginya dari data peta (${b.levels || "?"} lantai).</p>`
  return `<p class="muted">Belum ada catatan sejarah terverifikasi untuk gedung ini. Data dari OpenStreetMap: ${escape(what)}${b.levels ? `, ${b.levels} lantai` : ""}.</p>`
}
function renderInfo(force = false) {
  const b = selectedBuilding
  if (!b) {
    info.hidden = true
    infoKey = ""
    return
  }
  info.hidden = false
  if (!force && (holding || info.contains(document.activeElement))) return
  const key = `b${b.id}:${walk.on}`
  if (!force && key === infoKey) return
  infoKey = key
  const known = infoOf(b)
  const wasOpen = info.querySelector<HTMLDetailsElement>("details.story")?.open
  info.innerHTML = `
    <button class="close" aria-label="Tutup">${I.close}</button>
    <p class="kicker">${escape(kindLabel[b.kind])}${b.campus ? ` · ${site.short}` : ""}</p>
    <h2>${escape(b.label)}</h2>
    <dl class="facts">
      <div><dt>Lantai</dt><dd>${b.style === "aula" ? "1 (aula tinggi)" : b.levels}</dd></div>
      <div><dt>Tinggi</dt><dd>± ${fmt(b.top, 0)} m</dd></div>
      <div><dt>Tapak</dt><dd>${fmt(b.rect.length, 0)} × ${fmt(b.rect.width, 0)} m</dd></div>
      <div><dt>Luas tapak</dt><dd>${fmt(b.area, 0)} m²</dd></div>
    </dl>
    ${known ? story(known, wasOpen ?? true) : generic(b)}
    <button class="action" data-walk-to="${b.id}">${I.walk}<span>Jalan kaki ke gedung ini</span></button>
    <p class="muted small">Data gedung © OpenStreetMap · id ${b.id}${b.levels && (b.style === "labtek" || b.style === "tumpang" || b.style === "datar" || b.style === "rumah" || b.style === "tajug") ? ` · tinggi dari ${b.levels} lantai × ${fmt(b.storey, 1)} m` : ""}</p>`
}
info.addEventListener("click", (event) => {
  const t = event.target as HTMLElement
  if (t.closest(".close")) return select(null)
  const building = t.closest<HTMLElement>("[data-building]")
  if (building) return select(campus.byId.get(Number(building.dataset.building))!, true)
  const to = t.closest<HTMLElement>("[data-walk-to]")
  if (to) return walkTo(campus.byId.get(Number(to.dataset.walkTo))!)
})

// ------------------------------------------------------------------ day and night sky

const DAY_SKY = { top: 0x9ec6e2, horizon: 0xe9f0ee, light: 0xffffff }
const NIGHT_SKY = { top: 0x0e1830, horizon: 0x26324d, light: 0x6f7aa3 }
let isNight = initialNight
let nightMix = initialNight ? 1 : 0
function setNight(on: boolean) {
  isNight = on
  $("#time-day").setAttribute("aria-pressed", String(!on))
  $("#time-night").setAttribute("aria-pressed", String(on))
}
$<HTMLButtonElement>("#time-day").onclick = () => setNight(false)
$<HTMLButtonElement>("#time-night").onclick = () => setNight(true)
setNight(initialNight)
let tintSent = -1, skyText = ""
/** Warna cahaya di atas semua model (kecuali jendela menyala), dikirim hanya bila berubah. */
function tintScene(tint: number) {
  if (tint === tintSent) return
  tintSent = tint
  const all = [...built, ...[highlight, plain, town, mountains].filter((a): a is BuiltAsset => a !== null)]
  for (const a of all) a.tint(tint)
}
function renderSky(seconds: number) {
  const goal = isNight ? 1 : 0
  if (Math.abs(goal - nightMix) < 0.002 || reducedMotion) nightMix = goal
  else nightMix = lerp(nightMix, goal, 1 - Math.exp(-6 * seconds))
  const top = mixColor(DAY_SKY.top, NIGHT_SKY.top, nightMix)
  const horizon = mixColor(DAY_SKY.horizon, NIGHT_SKY.horizon, nightMix)
  const light = mixColor(DAY_SKY.light, NIGHT_SKY.light, nightMix)
  const text = `linear-gradient(to bottom, ${hex(top)} 0%, ${hex(mixColor(top, horizon, 0.55))} 42%, ${hex(horizon)} 70%, ${hex(mixColor(horizon, 0xe4ebe6, 0.4))} 100%)`
  if (text + walk.on !== skyText) {
    skyText = text + walk.on
    viewport.style.background = text
    // the sky behind the scene: a gradient on foot; on the map (no horizon from above) one colour of it
    viewer.view.background = walk.on ? { skyColor: top, groundColor: horizon } : mixColor(horizon, top, 0.3)
  }
  tintScene(light)
  const dark = nightMix > 0.45
  if (lights) lights.group.visible = dark
  document.body.classList.toggle("night", dark)
}

// ------------------------------------------------------------------ search

const names = $<HTMLDataListElement>("#names")
const searchable = campus.buildings.filter((b) => b.name).sort((a, b) => a.name.localeCompare(b.name, "id"))
names.innerHTML = searchable.map((b) => `<option value="${escape(b.name)}"></option>`).join("")
const search = $<HTMLInputElement>("#search")
function runSearch() {
  const q = search.value.trim().toLowerCase()
  if (!q) return
  const found = searchable.find((b) => b.name.toLowerCase() === q) ?? searchable.find((b) => b.name.toLowerCase().includes(q))
  if (found) {
    if (walk.on) stopWalk()
    select(found, true)
    search.blur()
  }
}
search.addEventListener("change", runSearch)
search.addEventListener("keydown", (e) => e.key === "Enter" && runSearch())

// ------------------------------------------------------------------ menus and dialogs

function openDialog(id: "menu" | "settings" | "about") {
  walk.vx = 0
  walk.vy = 0
  walk.bob = 0
  for (const d of ["menu", "settings", "about"]) $(`#${d}`).hidden = d !== id
  $(`#${id}`).querySelector<HTMLElement>("button, input")?.focus({ preventScroll: true })
}
function closeDialogs() {
  for (const d of ["menu", "settings", "about"]) $(`#${d}`).hidden = true
  canvas.focus({ preventScroll: true })
}
const dialogOpen = () => ["menu", "settings", "about"].some((d) => !$(`#${d}`).hidden)
for (const d of root.querySelectorAll<HTMLElement>(".dialog")) {
  d.addEventListener("click", (e) => {
    const t = e.target as HTMLElement
    if (t === d || t.closest("[data-close]")) closeDialogs()
  })
}
$("#menu").addEventListener("click", (e) => {
  const go = (e.target as HTMLElement).closest<HTMLElement>("[data-go]")?.dataset.go
  if (!go) return
  if (go === "peta") {
    closeDialogs()
    if (walk.on) stopWalk()
  } else if (go === "jalan") {
    closeDialogs()
    walkFromGate()
  } else if (go === "tentang") openDialog("about")
  else if (go === "atur") openDialog("settings")
})
$<HTMLButtonElement>("#open-menu").onclick = () => openDialog("menu")
$<HTMLButtonElement>("#open-settings").onclick = () => openDialog("settings")
$<HTMLButtonElement>("#open-about").onclick = () => openDialog("about")
$<HTMLButtonElement>("#fullscreen").onclick = () => {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen?.().catch(() => {})
}
if (!document.fullscreenEnabled) $("#fullscreen").hidden = true
$("#about-body").innerHTML = `
  ${emblem}
  <p class="kicker">Tentang kampus</p>
  <h2 id="about-title">${escape(site.story.official ?? site.short)}</h2>
  ${story(site.story, true)}
  <h3>Gedung yang punya catatan sejarah</h3>
  <ul class="chips">${campus.buildings.filter((b) => b.name && infoOf(b)).map((b) => `<li><button data-about-building="${b.id}">${escape(shortName(b.label))}</button></li>`).join("")}</ul>
  <h3>Kendali</h3>
  <dl class="keys">
    <div><dt>Peta</dt><dd>seret: geser · klik kanan: putar · gulir: zoom · layar sentuh: 1 jari geser, 2 jari cubit (zoom), putar (360°), geser naik/turun (sudut)</dd></div>
    <div><dt>Jalan kaki</dt><dd>W/S maju-mundur · A/D ke samping · ←/→ atau seret: menoleh · Shift lari · layar sentuh: tuas kiri jalan, seret layar menoleh</dd></div>
    <div><dt>Waktu</dt><dd>tombol Pagi / Malam di bilah atas</dd></div>
  </dl>
  <p class="muted small">Peta dari OpenStreetMap (ODbL). Gaya gambar dan penggambar dari Inkline Town (Apache-2.0). Info sejarah dirangkum dari sumber yang ditautkan; bila ada kekeliruan, sumber aslinya yang benar.</p>`
$("#about").addEventListener("click", (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>("[data-about-building]")?.dataset.aboutBuilding
  if (!id) return
  closeDialogs()
  if (walk.on) stopWalk()
  select(campus.byId.get(Number(id))!, true)
})
function renderQualityChoice() {
  for (const r of root.querySelectorAll<HTMLInputElement>("input[name=quality]")) r.checked = r.value === quality.id
  $("#menu-quality").textContent = quality.label
}
for (const r of root.querySelectorAll<HTMLInputElement>("input[name=quality]"))
  r.addEventListener("change", async () => {
    if (!r.checked || r.value === quality.id) return
    quality = qualities[r.value as QualityId]
    saveQuality(quality.id)
    renderQualityChoice()
    loading?.classList.remove("done")
    await buildWorld(quality)
    resize()
    loading?.classList.add("done")
  })
const optLabels = $<HTMLInputElement>("#opt-labels")
optLabels.checked = showLabels
optLabels.onchange = () => setLabels(optLabels.checked)
$("#gpu").textContent = `Penggambar: ${viewer.app.renderer.name === "webgpu" ? "WebGPU" : "WebGL"}`
function setMode() {
  $("#mode-map").setAttribute("aria-pressed", String(!walk.on))
  $("#mode-walk").setAttribute("aria-pressed", String(walk.on))
}
$<HTMLButtonElement>("#mode-map").onclick = () => stopWalk()
$<HTMLButtonElement>("#mode-walk").onclick = () => {
  if (walk.on) return
  // from the middle of the map view, or the gate
  const [x, y] = targetMetres()
  if (Math.abs(x) < 400 && y > -360 && y < 600 && !blocked(x, y)) startWalk(x, y, radians(180 - heading()))
  else walkFromGate()
}
$<HTMLButtonElement>("#walk-exit").onclick = () => stopWalk()
const runButton = $<HTMLButtonElement>("#run")
runButton.onclick = () => {
  walk.run = !walk.run
  runButton.setAttribute("aria-pressed", String(walk.run))
}

// ------------------------------------------------------------------ input

canvas.addEventListener("wheel", (e) => e.preventDefault(), { passive: false })

let down: { x: number; y: number; button: number; id: number } | null = null
let look: { x: number; y: number; id: number } | null = null
const touches = new Map<number, { x: number; y: number }>()
let touchMoved = false
let touchMulti = false
let touchDownAt = { x: 0, y: 0 }
let lastTap = { time: 0, x: 0, y: 0 }
let pinch: {
  startA: { x: number; y: number }
  startB: { x: number; y: number }
  startDist: number
  startAngle: number
  dist: number
  angle: number
  cx: number
  cy: number
  mode: "pending" | "tilt" | "zoom-rotate"
  rotating: boolean
} | null = null

function startPinch() {
  const [a, b] = [...touches.values()]
  if (!a || !b) return
  const dist = Math.hypot(b.x - a.x, b.y - a.y)
  const angle = Math.atan2(b.y - a.y, b.x - a.x)
  pinch = {
    startA: { ...a },
    startB: { ...b },
    startDist: dist,
    startAngle: angle,
    dist,
    angle,
    cx: (a.x + b.x) / 2,
    cy: (a.y + b.y) / 2,
    mode: "pending",
    rotating: false
  }
}

const capture = (el: Element, id: number) => {
  try {
    el.setPointerCapture(id)
  } catch {
    // pointer may already have ended or be synthetic
  }
}

canvas.addEventListener("pointerdown", (e) => {
  canvas.focus({ preventScroll: true })
  if (e.pointerType === "touch") {
    if (walk.on) {
      if (!look) {
        look = { x: e.clientX, y: e.clientY, id: e.pointerId }
        touchDownAt = { x: e.clientX, y: e.clientY }
        touchMoved = false
        capture(canvas, e.pointerId)
      }
      return
    }
    flight = null
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    capture(canvas, e.pointerId)
    if (touches.size === 1) {
      touchMoved = false
      touchMulti = false
      touchDownAt = { x: e.clientX, y: e.clientY }
      pinch = null
    } else if (touches.size === 2) {
      touchMulti = true
      touchMoved = true
      startPinch()
    } else {
      pinch = null
    }
    return
  }
  down = { x: e.clientX, y: e.clientY, button: e.button, id: e.pointerId }
  if (walk.on && !look) {
    look = { x: e.clientX, y: e.clientY, id: e.pointerId }
    capture(canvas, e.pointerId)
  }
})
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch" && !walk.on) {
    const prev = touches.get(e.pointerId)
    if (!prev) return
    if (touches.size === 1) {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y
      prev.x = e.clientX
      prev.y = e.clientY
      if (Math.hypot(e.clientX - touchDownAt.x, e.clientY - touchDownAt.y) > 6) touchMoved = true
      if (touchMoved) controls.pan(dx, dy)
    } else if (touches.size === 2 && pinch) {
      prev.x = e.clientX
      prev.y = e.clientY
      const [a, b] = [...touches.values()]
      if (!a || !b) return
      const dist = Math.hypot(b.x - a.x, b.y - a.y)
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2
      const dAngle = Math.atan2(Math.sin(angle - pinch.angle), Math.cos(angle - pinch.angle))
      const dCx = cx - pinch.cx, dCy = cy - pinch.cy
      const moveAy = a.y - pinch.startA.y, moveBy = b.y - pinch.startB.y
      const moveAx = a.x - pinch.startA.x, moveBx = b.x - pinch.startB.x
      const totalDist = Math.abs(dist - pinch.startDist)
      const totalAngle = Math.abs(Math.atan2(Math.sin(angle - pinch.startAngle), Math.cos(angle - pinch.startAngle)))
      if (pinch.mode === "pending") {
        const bothVertical = moveAy * moveBy > 0 && Math.abs(moveAy) > 8 && Math.abs(moveBy) > 8
        const avgVy = Math.abs((moveAy + moveBy) / 2), avgVx = Math.abs((moveAx + moveBx) / 2)
        if (bothVertical && avgVy > totalDist * 1.1 && avgVy > avgVx * 1.1) {
          pinch.mode = "tilt"
        } else if (totalDist > 16 || totalAngle > radians(8)) {
          pinch.mode = "zoom-rotate"
          if (totalAngle > radians(8)) pinch.rotating = true
        }
      }
      if (pinch.mode === "tilt") {
        setTilt(elevation() + dCy * 0.25)
      } else if (pinch.mode === "zoom-rotate") {
        const midBefore = local({ clientX: pinch.cx, clientY: pinch.cy })
        const midAfter = local({ clientX: cx, clientY: cy })
        const anchor = elevation() >= 15 ? viewer.view.screenToWorld(midBefore, ground) : null
        if (pinch.dist > 10 && dist > 10) {
          camera.zoom = clamp(camera.zoom * (dist / pinch.dist), controls.minZoom, controls.maxZoom)
        }
        if (!pinch.rotating && totalAngle > radians(8)) pinch.rotating = true
        if (pinch.rotating) rotateBy(degrees(dAngle))
        else controls.update()
        if (anchor) {
          const nowAt = viewer.view.screenToWorld(midAfter, ground)
          if (nowAt) {
            const [tx, ty] = targetMetres()
            moveTarget(tx + (anchor.x - nowAt.x) / K, ty - (anchor.z - nowAt.z) / K)
            controls.update()
          }
        } else if (dCx || dCy) {
          controls.pan(dCx, dCy)
        }
      }
      pinch.dist = dist
      pinch.angle = angle
      pinch.cx = cx
      pinch.cy = cy
    }
    return
  }
  if (!walk.on || !look || look.id !== e.pointerId) return
  const dx = e.clientX - look.x, dy = e.clientY - look.y
  look.x = e.clientX
  look.y = e.clientY
  if (e.pointerType === "touch" && Math.hypot(e.clientX - touchDownAt.x, e.clientY - touchDownAt.y) > 6) touchMoved = true
  const k = touch ? 0.28 : 0.22
  walk.targetYaw -= radians(dx * k)
  walk.targetPitch = clamp(walk.targetPitch + radians(dy * k), radians(-70), radians(75))
})
const endTouch = (e: PointerEvent, cancelled: boolean) => {
  if (look && look.id === e.pointerId) {
    look = null
    if (!cancelled && walk.on && e.pointerType === "touch" && !touchMoved) {
      const s = local(e)
      select(pickBuilding(s.x, s.y))
    }
  }
  if (e.pointerType !== "touch" || !touches.has(e.pointerId)) return
  touches.delete(e.pointerId)
  if (touches.size === 2) {
    startPinch()
  } else if (touches.size === 1) {
    pinch = null
    touchMoved = true
  } else {
    pinch = null
    if (!cancelled && !walk.on && !touchMulti && !touchMoved) {
      const now = performance.now()
      const s = local(e)
      if (now - lastTap.time < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 36) {
        lastTap.time = 0
        const point = viewer.view.screenToWorld(s, ground)
        if (point) flyTo(point.x / K, -point.z / K, clamp(camera.zoom * 2, controls.minZoom, controls.maxZoom))
      } else {
        lastTap = { time: now, x: e.clientX, y: e.clientY }
        select(pickBuilding(s.x, s.y))
      }
    }
  }
}
canvas.addEventListener("pointercancel", (e) => endTouch(e, true))
canvas.addEventListener("pointerup", (e) => {
  if (e.pointerType === "touch") return endTouch(e, false)
  if (look && look.id === e.pointerId) look = null
  if (!down || down.button !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return
  down = null
  const s = local(e)
  select(pickBuilding(s.x, s.y))
})
canvas.addEventListener("dblclick", (e) => {
  if (walk.on || touch) return
  const s = local(e)
  const point = viewer.view.screenToWorld(s, ground)
  if (point) flyTo(point.x / K, -point.z / K, camera.zoom * 1.8)
})
// the walking stick for touch screens
const stick = $<HTMLElement>("#stick"), knob = stick.querySelector<HTMLElement>("i")!
let stickId = -1
const moveStick = (e: PointerEvent) => {
  const r = stick.getBoundingClientRect(), R = r.width / 2
  let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R)
  const l = Math.hypot(dx, dy)
  if (l > R) (dx *= R / l), (dy *= R / l)
  knob.style.transform = `translate(${dx}px, ${dy}px)`
  walk.stick = { x: dx / R, y: -dy / R }
  walk.run = l > R * 0.95 || runButton.getAttribute("aria-pressed") === "true"
}
stick.addEventListener("pointerdown", (e) => {
  e.stopPropagation()
  stickId = e.pointerId
  capture(stick, e.pointerId)
  moveStick(e)
})
stick.addEventListener("pointermove", (e) => e.pointerId === stickId && moveStick(e))
const releaseStick = () => {
  stickId = -1
  knob.style.transform = ""
  walk.stick = { x: 0, y: 0 }
  walk.run = runButton.getAttribute("aria-pressed") === "true"
}
stick.addEventListener("pointerup", releaseStick)
stick.addEventListener("pointercancel", releaseStick)

$<HTMLButtonElement>("#compass").onclick = () => {
  if (walk.on) {
    walk.targetYaw = 0
  } else {
    const [x, y] = targetMetres()
    place(x, y, 0, elevation())
    controls.update()
  }
}

$<HTMLButtonElement>("#zoom-in").onclick = () => zoomBy(1.3)
$<HTMLButtonElement>("#zoom-out").onclick = () => zoomBy(1 / 1.3)
$<HTMLButtonElement>("#turn-left").onclick = () => rotateBy(-45)
$<HTMLButtonElement>("#turn-right").onclick = () => rotateBy(45)
$<HTMLButtonElement>("#reset").onclick = () => {
  select(null)
  reset()
}
const tilt = $<HTMLInputElement>("#tilt")
tilt.oninput = () => setTilt(Number(tilt.value))
const labelsToggle = $<HTMLButtonElement>("#labels-toggle")
function setLabels(on: boolean) {
  showLabels = on
  labelsToggle.setAttribute("aria-pressed", String(on))
  optLabels.checked = on
}
labelsToggle.onclick = () => setLabels(!showLabels)
setLabels(showLabels)
// The keys, read once a frame (see `tick`): Keyboard.actions leaves keys to a focused field or button.
const keys = Keyboard.actions(window, {
  panLeft: ["a", "A"],
  panRight: ["d", "D"],
  panUp: ["w", "W", "ArrowUp"],
  panDown: ["s", "S", "ArrowDown"],
  arrowLeft: ["ArrowLeft"],
  arrowRight: ["ArrowRight"],
  turnLeft: ["q", "Q"],
  turnRight: ["e", "E"],
  zoomIn: ["+", "="],
  zoomOut: ["-"],
  run: ["Shift"],
  view: ["v", "V"],
  home: ["Home"],
  close: ["Escape"]
})
const repeat = keyRepeat<"panLeft" | "panRight" | "panUp" | "panDown" | "turnLeft" | "turnRight" | "zoomIn" | "zoomOut">()
function readKeys(seconds: number) {
  const { actions } = keys.snapshot()
  if (actions.close.pressed) {
    if (dialogOpen()) closeDialogs()
    else if (selectedBuilding) select(null)
    else if (walk.on) stopWalk()
  }
  if (dialogOpen()) return
  if (actions.view.pressed) {
    if (walk.on) stopWalk()
    else $<HTMLButtonElement>("#mode-walk").click()
    return
  }
  if (walk.on) {
    const f = Number(actions.panUp.held) - Number(actions.panDown.held)
    const s = Number(actions.panRight.held) - Number(actions.panLeft.held)
    const t = Number(actions.arrowRight.held || actions.turnRight.held) - Number(actions.arrowLeft.held || actions.turnLeft.held)
    walk.run = actions.run.held || runButton.getAttribute("aria-pressed") === "true" || (stickId >= 0 && Math.hypot(walk.stick.x, walk.stick.y) > 0.95)
    stepWalk(seconds, f, s, t)
    return
  }
  const step = (60 / camera.zoom) * K
  const moves = [
    [repeat("panLeft", actions.panLeft.held ? actions.panLeft : actions.arrowLeft, seconds), () => panBy(-step, 0)],
    [repeat("panRight", actions.panRight.held ? actions.panRight : actions.arrowRight, seconds), () => panBy(step, 0)],
    [repeat("panUp", actions.panUp, seconds), () => panBy(0, step)],
    [repeat("panDown", actions.panDown, seconds), () => panBy(0, -step)],
    [repeat("turnLeft", actions.turnLeft, seconds), () => rotateBy(-15)],
    [repeat("turnRight", actions.turnRight, seconds), () => rotateBy(15)],
    [repeat("zoomIn", actions.zoomIn, seconds), () => zoomBy(1.2)],
    [repeat("zoomOut", actions.zoomOut, seconds), () => zoomBy(1 / 1.2)]
  ] as const
  for (const [times, move] of moves) for (let i = 0; i < times; i++) move()
  if (actions.home.pressed) reset()
}

// ------------------------------------------------------------------ the loop

let previous = 0, frameId = 0, fps = 0, faced = ""
function tick(now: number) {
  frameId = requestAnimationFrame(tick)
  frameNo++
  const seconds = previous ? Math.min(0.25, (now - previous) / 1000) : 0
  if (seconds > 0) fps = fps * 0.95 + (1 / seconds) * 0.05
  previous = now
  readKeys(seconds)
  if (walk.on) {
    aimWalk()
    if (frameNo % 12 === 0) {
      const f = facing()
      const who = walk.run ? "Berlari" : "Berjalan"
      const text = `${f ? `Di depan: <b>${escape(shortName(f.b.name || kindLabel[f.b.kind]))}</b> · ${fmt(f.d, 0)} m` : ""}`
      if (text !== faced) $("#facing").innerHTML = faced = text
      $("#walk-who").textContent = who
    }
  } else {
    if (flight) {
      flight.t = Math.min(1, flight.t + seconds / 0.7)
      const e = flight.t < 0.5 ? 2 * flight.t * flight.t : 1 - (-2 * flight.t + 2) ** 2 / 2
      moveTarget(lerp(flight.from[0], flight.to[0], e), lerp(flight.from[1], flight.to[1], e))
      camera.zoom = flight.from[2] * (flight.to[2] / flight.from[2]) ** e
      if (flight.t >= 1) flight = null
    }
    controls.update()
  }
  for (const a of built) a.updateEffects(now / 1000)
  renderSky(seconds)
  drawLabels()
  renderInfo()
  if (!walk.on) {
    $("#zoom").textContent = `${fmt(camera.zoom, 1)}×`
    const e = Math.round(elevation())
    if (document.activeElement !== tilt) tilt.value = String(e)
    $("#tilt-out").textContent = `${e}°`
  }
  $<HTMLElement>("#north").style.transform = `rotate(${walk.on ? -degrees(walk.yaw) : heading()}deg)`
  viewer.render()
}

say("menyiapkan…")
await buildWorld(quality)
renderQualityChoice()
const resizeObserver = new ResizeObserver(resize)
resizeObserver.observe(viewport)
resize()
reset()
if (params.get("x") && params.get("y")) {
  const [x, y] = [Number(params.get("x")), Number(params.get("y"))]
  place(x, y, Number(params.get("arah") ?? HOME.heading), Number(params.get("sudut") ?? HOME.elevation))
  camera.zoom = Number(params.get("zoom") ?? 3)
  controls.update()
} else if (params.get("zoom")) {
  camera.zoom = Number(params.get("zoom"))
}
if (params.get("arah") && !params.get("x")) {
  place(HOME.x, HOME.y, Number(params.get("arah")), Number(params.get("sudut") ?? HOME.elevation))
  controls.update()
}
const pre = params.get("gedung")
if (pre) {
  const b = searchable.find((x) => x.name.toLowerCase().includes(pre.toLowerCase()))
  if (b) select(b, !params.get("x"))
}
if (params.get("mode") === "jalan") {
  const b = pre ? searchable.find((x) => x.name.toLowerCase().includes(pre.toLowerCase())) : undefined
  if (b) walkTo(b)
  else walkFromGate()
  if (params.get("arah")) walk.yaw = walk.targetYaw = radians(Number(params.get("arah")))
}
const quiet = ["x", "y", "gedung", "mode", "zoom", "arah"].some((k) => params.has(k)) || params.get("menu") === "0"
$("#menu-status").textContent = `${fmt(campus.buildings.length)} gedung · ±${fmt(trees.length)} pohon · skala 1:1 meter`
if (!quiet) openDialog("menu")
frameId = requestAnimationFrame(tick)
loading?.classList.add("done")

// for checks and screenshots
Object.assign(window, {
  kampus: {
    campus, graph, walk, viewer, select, flyTo, zoomBy, rotateBy, setTilt, setNight, reset, startWalk, stopWalk, walkTo, walkFromGate,
    setQuality: (id: QualityId) => root.querySelector<HTMLInputElement>(`input[name=quality][value=${id}]`)?.click(),
    stats: () => ({
      buildings: campus.buildings.length, trees: trees.length, tiles: built.length, zoom: camera.zoom, heading: heading(),
      elevation: elevation(), quality: quality.id, resolution: viewer.app.renderer.resolution, fps: Math.round(fps), walking: walk.on, night: isNight
    })
  }
})

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    cancelAnimationFrame(frameId)
    controls.destroy()
    resizeObserver.disconnect()
    keys.dispose()
    built.forEach((a) => a.dispose())
    for (const a of [lights, plain, town, mountains]) a?.dispose()
    viewer.dispose()
  })
