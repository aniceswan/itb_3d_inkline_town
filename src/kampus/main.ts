/**
 * Tinta Ganesha: peta 3D kampus ITB Ganesha dalam ukuran asli, dengan simulasi kehidupan sehari-hari.
 * Gedung dan jalan dari OpenStreetMap, digambar dengan gaya tinta Inkline Town; orang setinggi 1,7 m.
 * Dua cara melihat: peta (ortografis, diputar 360° dan dimiringkan 1–90°) dan jalan kaki (perspektif, setinggi mata).
 */
import { Plane, Vector3 } from "@pixi/3d"
import { OrbitCamera } from "@pixi/3d/extras"
import { Keyboard } from "@typeonce/ritmo-browser"
import { Container, Graphics } from "pixi.js"
import { keyRepeat } from "../render/pixi3d/key-repeat.ts"
import { buildAsset, type BuiltAsset } from "../render/pixi3d/assets/renderer.ts"
import { makePerson } from "../render/pixi3d/assets/people.ts"
import { Drawing } from "../render/pixi3d/assets/primitives.ts"
import { holdStrokes } from "../render/pixi3d/materials.ts"
import { ModelPool, ModelHandle } from "../render/pixi3d/pool.ts"
import { labViewer } from "../labs/viewer.ts"
import { kindLabel, loadCampus, type Building } from "./campus.ts"
import { campusStory, infoOf, type BuildingInfo } from "./data/info.ts"
import { drawGround, drawSurroundings, plantTrees, tileOf } from "./ground.ts"
import { inside } from "./geo.ts"
import { P } from "./ink.ts"
import { drawBuilding, drawLightsInto } from "./models.ts"
import { roleLabel, type Role } from "./people.ts"
import { qualities, saveQuality, savedQuality, type Quality, type QualityId } from "./quality.ts"
import { CampusSim, clockText, dayText, DAY, type Person } from "./sim.ts"
import { WalkGraph } from "./walk.ts"
import "./style.css"

/** Satuan dunia per meter (sama ke segala arah: 1 petak 3,919 m = 45,25 satuan, 1 m tinggi = 11,55 satuan). */
const K = (32 * Math.SQRT2) / 3.919
const world = (x: number, y: number, z = 0) => ({ x: x * K, y: z * K, z: -y * K })
const roleColor: Record<Role, number> = { mahasiswa: 0x3f6fb0, dosen: 0xd0782f, tendik: 0x4f9466, pengunjung: 0x9a5aa6, satpam: 0x2a3346 }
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
/** Selisih sudut a − b, di antara −π dan π. */
const turn = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

const root = document.querySelector<HTMLElement>("#kampus")!
const loading = document.querySelector<HTMLElement>("#loading")
const say = (text: string) => {
  const s = loading?.querySelector("span")
  if (s) s.textContent = text
}
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

// Ikon garis tinta (24 × 24, goresan 1,6).
const icon = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
const I = {
  map: icon(`<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>`),
  walk: icon(`<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2.4-6.2L10 11l3-3 2.5 3.5H19M12.4 14.8L15 21M10 11l-3 2.5V17"/>`),
  book: icon(`<path d="M4 5.5C6.5 4 9.5 4 12 5.5 14.5 4 17.5 4 20 5.5V19c-2.5-1.4-5.5-1.4-8 0-2.5-1.4-5.5-1.4-8 0z"/><path d="M12 5.5V19"/>`),
  gear: icon(`<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>`),
  full: icon(`<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`),
  menu: icon(`<path d="M4 7h16M4 12h16M4 17h16"/>`),
  search: icon(`<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>`),
  eye: icon(`<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>`),
  left: icon(`<path d="M9 7H5V3"/><path d="M5.6 7A8 8 0 1 1 4 12"/>`),
  right: icon(`<path d="M15 7h4V3"/><path d="M18.4 7A8 8 0 1 0 20 12"/>`),
  home: icon(`<path d="M4 11l8-6.5 8 6.5"/><path d="M6.5 9.5V20h11V9.5"/>`),
  tag: icon(`<path d="M3.5 12.5V4h8.5l8.5 8.5-8.5 8.5z"/><circle cx="8" cy="8.5" r="1.3"/>`),
  close: icon(`<path d="M6 6l12 12M18 6L6 18"/>`),
  people: icon(`<circle cx="9" cy="8" r="2.6"/><circle cx="16.5" cy="9" r="2.1"/><path d="M4 19c.5-3.5 2.6-5.3 5-5.3s4.5 1.8 5 5.3M14.5 14.2c2.6-.6 4.9.9 5.5 4.3"/>`)
}
/** Lambang: atap julang ngapak Aula Barat di atas sumbu kampus ke Tangkuban Parahu. */
const emblem = `<svg class="emblem" viewBox="0 0 120 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
  <path d="M4 30c14-2 26-3 34-9" opacity=".5"/><path d="M82 21c8 6 20 7 34 9" opacity=".5"/>
  <path d="M14 40c16-3 28-9 34-17 3-4 8-9 12-12 4 3 9 8 12 12 6 8 18 14 34 17"/>
  <path d="M24 38l-2 4h76l-2-4"/><path d="M30 42v14M90 42v14M44 42v14M76 42v14M60 42v14"/><path d="M22 56h76"/>
  <path d="M60 11V5"/><path d="M48 26l12-9 12 9"/>
</svg>`

root.innerHTML = `
  <div id="viewport"></div>
  <div id="labels" aria-hidden="true"></div>
  <div id="fp" aria-hidden="true"><i class="cross"></i><p id="facing"></p></div>
  <div id="stick" aria-label="Tuas jalan" hidden><i></i></div>
  <header class="bar top">
    <button class="brand" id="open-menu" title="Menu utama">${I.menu}<span><b>Tinta Ganesha</b><small>Kampus ITB · skala asli</small></span></button>
    <label class="search card">${I.search}<span class="sr">Cari gedung</span><input id="search" list="names" placeholder="Cari gedung…" autocomplete="off" enterkeyhint="search"><datalist id="names"></datalist></label>
    <div class="modes card" role="group" aria-label="Cara melihat">
      <button id="mode-map" aria-pressed="true">${I.map}<span>Peta</span></button><button id="mode-walk" aria-pressed="false">${I.walk}<span>Jalan kaki</span></button>
    </div>
    <div class="tools">
      <button class="tool" id="open-about" title="Tentang kampus">${I.book}<span class="sr">Tentang kampus</span></button>
      <button class="tool" id="open-settings" title="Pengaturan">${I.gear}<span class="sr">Pengaturan</span></button>
      <button class="tool" id="fullscreen" title="Layar penuh">${I.full}<span class="sr">Layar penuh</span></button>
    </div>
  </header>
  <section class="card clock" aria-label="Waktu simulasi">
    <button class="time" id="clock-toggle" aria-expanded="true" title="Tampilkan/sembunyikan rincian"><span id="day">Senin</span><b id="time">06.30</b></button>
    <div class="speeds" role="group" aria-label="Kecepatan waktu">
      <button data-speed="0" title="Jeda (spasi)">❚❚</button><button data-speed="1" title="Waktu nyata">1×</button><button data-speed="10">10×</button><button data-speed="60">60×</button><button data-speed="300">300×</button>
    </div>
    <div class="more">
      <dl class="counts">
        <div><dt>Di kampus</dt><dd id="c-kampus">0</dd></div>
        <div><dt>Berjalan</dt><dd id="c-jalan">0</dd></div>
        <div><dt>Bersantai</dt><dd id="c-santai">0</dd></div>
        <div><dt>Di gedung</dt><dd id="c-gedung">0</dd></div>
      </dl>
      <ul class="legend" id="legend"></ul>
    </div>
  </section>
  <aside class="card info" id="info" hidden></aside>
  <aside class="compass card" aria-label="Arah kamera" title="Utara"><span id="north" aria-hidden="true">▲</span><span>U</span></aside>
  <nav class="card controls" id="map-controls" aria-label="Kendali kamera">
    <div class="group"><button id="zoom-out" aria-label="Perkecil">−</button><output id="zoom">1,0×</output><button id="zoom-in" aria-label="Perbesar">+</button></div>
    <div class="group"><button id="turn-left" aria-label="Putar ke kiri">${I.left}</button><button id="turn-right" aria-label="Putar ke kanan">${I.right}</button></div>
    <label class="tilt"><span>Sudut</span><input id="tilt" type="range" min="1" max="90" step="1" value="40" aria-label="Sudut pandang kamera"><output id="tilt-out">40°</output></label>
    <div class="group"><button id="labels-toggle" aria-pressed="true" title="Nama gedung">${I.tag}</button><button id="reset" title="Kembali ke pandangan awal (Home)">${I.home}</button></div>
  </nav>
  <nav class="card controls walk" id="walk-controls" aria-label="Kendali jalan kaki" hidden>
    <p id="walk-who">Berjalan sendiri</p>
    <div class="group"><button id="run" aria-pressed="false" title="Lari (Shift)">Lari</button><button id="walk-exit">${I.map}<span>Kembali ke peta</span></button></div>
  </nav>
  <div class="hint card" id="hint"></div>
  <div class="dialog" id="menu" hidden>
    <div class="sheet menu" role="dialog" aria-modal="true" aria-labelledby="menu-title">
      ${emblem}
      <h1 id="menu-title">Tinta Ganesha</h1>
      <p class="lede">Kampus ITB Ganesha dalam skala asli: 257 gedung dari OpenStreetMap, ±2.100 pohon, dan 2.400 warga kampus yang menjalani harinya. Satu orang setinggi 1,7 m.</p>
      <div class="choices">
        <button data-go="peta" class="choice primary">${I.map}<span><b>Jelajahi peta</b><small>Putar 360°, miringkan, zoom; klik gedung dan orang</small></span></button>
        <button data-go="jalan" class="choice">${I.walk}<span><b>Jalan kaki</b><small>Masuk dari gerbang Jl. Ganesha, setinggi mata</small></span></button>
        <button data-go="tentang" class="choice">${I.book}<span><b>Tentang kampus</b><small>Sejarah, sumbu Tangkuban Parahu, Aula, Salman</small></span></button>
        <button data-go="atur" class="choice">${I.gear}<span><b>Pengaturan</b><small>Kualitas grafis: <i id="menu-quality">Tinggi</i></small></span></button>
      </div>
      <p class="status" id="menu-status"></p>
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
      <label class="toggle"><input type="checkbox" id="opt-dots" checked><span>Titik orang saat jauh</span></label>
      <label class="toggle"><input type="checkbox" id="opt-hint" checked><span>Petunjuk kendali</span></label>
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
const touch = matchMedia("(pointer: coarse)").matches
document.body.classList.toggle("touch", touch)

// ------------------------------------------------------------------ the campus and its people

say("membaca data OpenStreetMap…")
await frame()
const campus = loadCampus()
const graph = new WalkGraph(campus)
const params = new URLSearchParams(location.search)
const startAt = (() => {
  const t = params.get("jam")
  if (!t) return 6 * 3600 + 50 * 60
  const [h, m] = t.split(/[.:]/).map(Number)
  return (h ?? 6) * 3600 + (m ?? 0) * 60
})()
const sim = new CampusSim(campus, graph, { start: startAt + Number(params.get("hari") ?? 0) * DAY })

// ------------------------------------------------------------------ the view

let quality: Quality = qualities[savedQuality()]
const viewport = $<HTMLDivElement>("#viewport")
// a clear canvas: the sky behind it is the page's, a gradient that follows the hour
const viewer = await labViewer(viewport, { width: viewport.clientWidth || 1, height: viewport.clientHeight || 1, background: null })
const canvas = viewer.canvas, scene = viewer.view.root, camera = viewer.camera
const ORTHO = { near: 10, far: 160000 }
camera.useOrthographic(1000, ORTHO.near, ORTHO.far)
canvas.tabIndex = 0
canvas.setAttribute("aria-label", "Peta 3D kampus ITB. Seret untuk menggeser, klik kanan dan seret untuk memutar, gulir untuk zoom.")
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
  touches: { one: "pan", two: "zoom-rotate" }
})
const DISTANCE = 40000
/** Pandangan awal: dari selatan, di atas Jl. Ganesha, memandang Boulevard ke utara. */
const HOME = { x: 0, y: 40, heading: 18, elevation: 42, zoom: 1 }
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
const walk = {
  on: false,
  x: 0,
  y: 0,
  /** Arah pandang dari utara, searah jarum jam (radian), dan menengadah/menunduk. */
  yaw: 0,
  pitch: 0,
  /** Orang simulasi yang matanya dipinjam, dan arah pandang relatif terhadap arah jalannya. */
  rider: null as Person | null,
  look: 0,
  run: false,
  stick: { x: 0, y: 0 },
  saved: null as null | { x: number; y: number; heading: number; elevation: number; zoom: number; speed: number }
}
function blocked(x: number, y: number) {
  const [x0, y0, x1, y1] = campus.data.area
  if (x < x0 - 400 || x > x1 + 400 || y < y0 - 400 || y > y1 + 400) return true
  for (const b of campus.buildings) {
    const reach = b.rect.length / 2 + 0.6
    if (Math.abs(b.centre[0] - x) > reach || Math.abs(b.centre[1] - y) > reach) continue
    if (inside(x, y, b.footprint)) return true
  }
  return false
}
/** Mulai berjalan di (x, y) m menghadap `yaw`; dengan `rider`, ikut melihat dari mata orang itu. */
function startWalk(x: number, y: number, yaw: number, rider: Person | null = null) {
  if (!walk.on) {
    const [tx, ty] = targetMetres()
    walk.saved = { x: tx, y: ty, heading: heading(), elevation: elevation(), zoom: camera.zoom, speed }
    setSpeed(1)
  }
  flight = null
  following = false
  walk.on = true
  walk.x = x
  walk.y = y
  walk.yaw = yaw
  walk.pitch = 0
  walk.look = 0
  walk.rider = rider
  controls.enabled = false
  camera.zoom = 1
  camera.usePerspective(70, 3, 420000)
  document.body.classList.add("walking")
  $("#map-controls").hidden = true
  $("#walk-controls").hidden = false
  $("#stick").hidden = !touch
  showSurroundings()
  setMode()
  renderHint()
  renderInfo(true)
}
function stopWalk() {
  if (!walk.on) return
  walk.on = false
  walk.rider = null
  controls.enabled = true
  camera.useOrthographic(1000, ORTHO.near, ORTHO.far)
  orthoSize()
  const s = walk.saved
  if (s) {
    // back to the map over where the walk ended, looking the way the walker looked
    place(walk.x, walk.y, degrees(walk.yaw) + 180, s.elevation)
    camera.zoom = Math.max(s.zoom, 4)
    setSpeed(s.speed)
  } else reset()
  controls.update()
  document.body.classList.remove("walking")
  $("#map-controls").hidden = false
  $("#walk-controls").hidden = true
  $("#stick").hidden = true
  showSurroundings()
  setMode()
  renderHint()
  renderInfo(true)
}
/** Gerbang utama di Jl. Ganesha, menghadap ke utara sepanjang sumbu kampus. */
function walkFromGate() {
  startWalk(0, -40, radians(0))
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
  walk.yaw += turning * seconds * radians(90)
  const p = walk.rider
  if (p) {
    // ride along: the eye where they are, the gaze where they go (plus where one looks round)
    const [x, y] = p.state === "di" && p.at !== null ? (graph.doors.get(p.at)?.at ?? [p.x, p.y]) : [p.x, p.y]
    walk.x = lerp(walk.x, x, Math.min(1, seconds * 8))
    walk.y = lerp(walk.y, y, Math.min(1, seconds * 8))
    const goal = Math.PI / 2 - p.heading + walk.look
    walk.yaw += turn(goal, walk.yaw) * Math.min(1, seconds * 3)
    if (forward || strafe) walk.rider = null
    return
  }
  const pace = walk.run ? 4.2 : 1.4
  const f = clamp(forward + walk.stick.y, -1, 1), s = clamp(strafe + walk.stick.x, -1, 1)
  if (!f && !s) return
  const dx = (Math.sin(walk.yaw) * f + Math.cos(walk.yaw) * s) * pace * seconds
  const dy = (Math.cos(walk.yaw) * f - Math.sin(walk.yaw) * s) * pace * seconds
  // slide along walls: try the whole step, then each half of it
  if (!blocked(walk.x + dx, walk.y + dy)) (walk.x += dx), (walk.y += dy)
  else if (!blocked(walk.x + dx, walk.y)) walk.x += dx
  else if (!blocked(walk.x, walk.y + dy)) walk.y += dy
}
function aimWalk() {
  const eye = world(walk.x, walk.y, EYE)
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
      const reach = b.rect.length / 2
      if (Math.abs(b.centre[0] - x) > reach || Math.abs(b.centre[1] - y) > reach) continue
      if (inside(x, y, b.footprint)) return { b, d }
    }
  }
  return null
}

// ------------------------------------------------------------------ people

const pool = new ModelPool()
const peopleLayer = new Graphics()
const overlay = new Container()
overlay.addChild(peopleLayer)
viewer.app.stage.addChild(overlay)
const handles = new Map<number, { handle: ModelHandle; seen: number }>()
const dressKey = (p: Person) => `${p.dress.coat}.${p.dress.trim}.${p.dress.skin}.${p.dress.hat}.${p.dress.long ? 1 : 0}`
let frameNo = 0
let showDots = true
const screenOf = (x: number, y: number, z = 0) => viewer.view.worldToScreen(world(x, y, z), undefined, true)
/** Piksel layar per meter, pada zoom sekarang (peta). */
const pxPerMetre = () => (viewer.width / ((2 * camera.orthographicSize) / camera.zoom)) * K
let selectedPerson: Person | null = null
let selectedBuilding: Building | null = null
let following = false
const marker = buildAsset(ring(1.1, 0xd9822b).asset, { batchFaces: true })
scene.addChild(marker.group)
marker.group.visible = false

function ring(r: number, color: number) {
  const d = new Drawing("penanda", "Penanda", "")
  const pts = Array.from({ length: 24 }, (_, i) => P(Math.cos((i / 24) * Math.PI * 2) * r, Math.sin((i / 24) * Math.PI * 2) * r, 0.25))
  d.line([...pts, pts[0]!], 3, color)
  return d
}

function drawPeople() {
  frameNo++
  const g = peopleLayer
  g.clear()
  viewer.view.worldToScreen({ x: 0, y: 0, z: 0 })
  const w = viewer.width, h = viewer.height
  let three = new Set<number>()
  if (walk.on) {
    // on foot: everyone near enough in 3D, nearest first; no dots
    const near: Array<{ p: Person; d: number }> = []
    const sx = Math.sin(walk.yaw), sy = Math.cos(walk.yaw)
    for (const p of sim.people) {
      if (p.state === "luar" || p.state === "di" || p === walk.rider) continue
      const dx = p.x - walk.x, dy = p.y - walk.y, d = Math.hypot(dx, dy)
      if (d > 260 || (d > 6 && (dx * sx + dy * sy) / d < -0.2)) continue
      near.push({ p, d })
    }
    near.sort((a, b) => a.d - b.d)
    three = new Set(near.slice(0, quality.people3d).map((v) => v.p.id))
  } else {
    const ppm = pxPerMetre()
    const show3d = ppm * 1.7 >= 7
    const visible: Array<{ p: Person; sx: number; sy: number; d: number }> = []
    for (const p of sim.people) {
      if (p.state === "luar" || p.state === "di") continue
      const s = screenOf(p.x, p.y, 0.9)
      if (!s || s.x < -20 || s.y < -20 || s.x > w + 20 || s.y > h + 20) continue
      visible.push({ p, sx: s.x, sy: s.y, d: Math.hypot(s.x - w / 2, s.y - h / 2) })
    }
    if (show3d) {
      visible.sort((a, b) => a.d - b.d)
      three = new Set(visible.slice(0, quality.people3d).map((v) => v.p.id))
      if (selectedPerson && selectedPerson.state !== "luar" && selectedPerson.state !== "di") three.add(selectedPerson.id)
    }
    if (showDots || show3d)
      for (const v of visible) {
        if (three.has(v.p.id)) continue
        const r = clamp(ppm * 0.5, 2.3, 3.6)
        g.circle(v.sx, v.sy, r + 0.9).fill({ color: 0xffffff, alpha: 0.85 })
        g.circle(v.sx, v.sy, r).fill({ color: roleColor[v.p.role] })
      }
  }
  for (const id of three) {
    const p = sim.people[id]!
    let entry = handles.get(id)
    if (!entry) {
      entry = { handle: new ModelHandle(pool, id), seen: frameNo }
      scene.addChild(entry.handle.root)
      handles.set(id, entry)
    }
    entry.seen = frameNo
    const phase = p.state === "jalan" ? Math.floor(p.walked / 0.75) % 2 : 0
    const key = `${dressKey(p)}|${phase}`
    entry.handle.use(key, () => makePerson(`orang-${key}`, p.name, p.dress, { kind: "none" }, null, phase))
    entry.handle.root.visible = true
    entry.handle.tint = sceneTint
    const at = world(p.x, p.y)
    entry.handle.root.position.set(at.x, 0, at.z)
    entry.handle.root.rotation.y = p.heading
  }
  for (const [id, entry] of handles) {
    if (entry.seen === frameNo) continue
    entry.handle.root.visible = false
    if (frameNo - entry.seen > 240) {
      entry.handle.dispose()
      handles.delete(id)
    }
  }
  pool.flush()
  // the selected one: a ring at their feet, and a pin on the overlay when they are inside
  if (selectedPerson && !walk.on) {
    const p = selectedPerson
    const inBuilding = p.state === "di" && p.at !== null ? campus.byId.get(p.at)! : null
    const [x, y] = inBuilding ? graph.doors.get(inBuilding.id)!.at : [p.x, p.y]
    marker.group.visible = p.state !== "luar"
    const at = world(x, y)
    marker.group.position.set(at.x, 0, at.z)
    const s = screenOf(x, y, inBuilding ? inBuilding.eave + 2 : 2.4)
    if (s && p.state !== "luar") {
      g.moveTo(s.x, s.y - 4).lineTo(s.x - 6, s.y - 16).lineTo(s.x + 6, s.y - 16).closePath().fill({ color: 0xd9822b }).stroke({ color: 0x3d4943, width: 1.2 })
    }
  } else marker.group.visible = false
}

// ------------------------------------------------------------------ building labels

const labelsEl = $<HTMLDivElement>("#labels")
let showLabels = params.get("label") !== "0"
const labelled = campus.buildings
  .filter((b) => b.name && (b.campus || b.kind === "kantin") && (b.area > 350 || /Salman|Aula|Labtek|Perpustakaan|Sasana|Campus Center|GKU|Oktagon|TVST/i.test(b.name)))
  .sort((a, b) => b.area - a.area)
const labelEls = labelled.map((b) => {
  const el = document.createElement("span")
  el.textContent = shortName(b.name)
  if (infoOf(b)) el.classList.add("story")
  labelsEl.append(el)
  return el
})
function shortName(name: string) {
  return name.replace(/,.*$/, "").replace(/ ITB$/, "").replace(/^Labtek IX C.*/, "Labtek IX C").slice(0, 38)
}
function drawLabels() {
  labelsEl.hidden = !showLabels || walk.on
  if (labelsEl.hidden) return
  const zoom = camera.zoom, taken: Array<[number, number, number]> = []
  labelled.forEach((b, i) => {
    const el = labelEls[i]!
    const minArea = zoom > 3 ? 0 : zoom > 1.6 ? 700 : zoom > 0.9 ? 1500 : 3500
    const s = b.area >= minArea || /Aula|Salman|Sasana|Perpustakaan/i.test(b.name) ? screenOf(b.centre[0], b.centre[1], b.top + 2) : null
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
function pickPerson(sx: number, sy: number): Person | null {
  let best: Person | null = null, bestD = walk.on ? 26 : Math.max(9, pxPerMetre() * 0.9)
  for (const p of sim.people) {
    if (p.state === "luar" || p.state === "di") continue
    if (walk.on) {
      const dx = p.x - walk.x, dy = p.y - walk.y, d = Math.hypot(dx, dy)
      if (d > 120 || dx * Math.sin(walk.yaw) + dy * Math.cos(walk.yaw) < 0.5) continue
    }
    const s = screenOf(p.x, p.y, 0.9)
    if (!s) continue
    const d = Math.hypot(s.x - sx, s.y - sy)
    if (d < bestD) (bestD = d), (best = p)
  }
  return best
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
        const reach = b.rect.length / 2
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
    const r = b.rect, reach = r.length / 2 + 3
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
function select(target: Building | Person | null, fly = false) {
  highlight?.dispose()
  highlight = null
  selectedBuilding = null
  selectedPerson = null
  following = false
  if (target && "footprint" in target) {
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
  } else if (target) {
    selectedPerson = target
    if (fly && !walk.on) {
      const [x, y] = target.state === "di" && target.at !== null ? campus.byId.get(target.at)!.centre : [target.x, target.y]
      flyTo(x, y, Math.max(camera.zoom, 8))
    }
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
  const b = selectedBuilding, p = selectedPerson
  if (!b && !p) {
    info.hidden = true
    infoKey = ""
    return
  }
  info.hidden = false
  if (!force && (holding || info.contains(document.activeElement))) return
  if (b) {
    const inside = sim.inside(b.id)
    const key = `b${b.id}:${inside.length}:${Math.floor(sim.time / 60)}:${walk.on}`
    if (!force && key === infoKey) return
    infoKey = key
    const doing = new Map<string, number>()
    for (const q of inside) doing.set(q.doing, (doing.get(q.doing) ?? 0) + 1)
    const roles = new Map<Role, number>()
    for (const q of inside) roles.set(q.role, (roles.get(q.role) ?? 0) + 1)
    const known = infoOf(b)
    const wasOpen = info.querySelector<HTMLDetailsElement>("details.story")?.open
    info.innerHTML = `
      <button class="close" aria-label="Tutup">${I.close}</button>
      <p class="kicker">${escape(kindLabel[b.kind])}${b.campus ? " · Kampus ITB" : ""}</p>
      <h2>${escape(b.label)}</h2>
      <dl class="facts">
        <div><dt>Lantai</dt><dd>${b.style === "aula" ? "1 (aula tinggi)" : b.levels}</dd></div>
        <div><dt>Tinggi</dt><dd>± ${fmt(b.top, 0)} m</dd></div>
        <div><dt>Tapak</dt><dd>${fmt(b.rect.length, 0)} × ${fmt(b.rect.width, 0)} m</dd></div>
        <div><dt>Luas tapak</dt><dd>${fmt(b.area, 0)} m²</dd></div>
      </dl>
      ${known ? story(known, wasOpen ?? true) : generic(b)}
      <button class="action" data-walk-to="${b.id}">${I.walk}<span>Jalan kaki ke gedung ini</span></button>
      <h3>${I.people}Di dalam sekarang: ${fmt(inside.length)} orang</h3>
      ${inside.length ? `<p class="roles">${[...roles].map(([r, n]) => `<span><i style="background:${hex(roleColor[r])}"></i>${roleLabel[r]} ${n}</span>`).join("")}</p>
      <ul class="doing">${[...doing].sort((a, c) => c[1] - a[1]).slice(0, 5).map(([d, n]) => `<li><span>${escape(d)}</span><b>${n}</b></li>`).join("")}</ul>
      <ul class="who">${inside.slice(0, 8).map((q) => `<li><button data-person="${q.id}"><i style="background:${hex(roleColor[q.role])}"></i>${escape(q.name)}</button></li>`).join("")}${inside.length > 8 ? `<li class="more">dan ${inside.length - 8} lainnya</li>` : ""}</ul>` : `<p class="muted">Kosong saat ini.</p>`}
      <p class="muted small">Data gedung © OpenStreetMap · id ${b.id}${b.levels && (b.style === "labtek" || b.style === "tumpang" || b.style === "datar" || b.style === "rumah" || b.style === "tajug") ? ` · tinggi dari ${b.levels} lantai × ${fmt(b.storey, 1)} m` : ""}</p>`
  } else if (p) {
    const riding = walk.rider === p
    const key = `p${p.id}:${p.step}:${p.state}:${p.doing}:${following}:${riding}`
    if (!force && key === infoKey) {
      const walked = info.querySelector("#walked")
      if (walked) walked.textContent = `${fmt(p.walked, 0)} m`
      return
    }
    infoKey = key
    const where = p.state === "di" && p.at !== null ? campus.byId.get(p.at)!.label : p.state === "jalan" ? "Di jalan" : p.state === "luar" ? "Di luar kampus" : p.state === "jaga" ? "Gerbang kampus" : "Di ruang terbuka"
    info.innerHTML = `
      <button class="close" aria-label="Tutup">${I.close}</button>
      <p class="kicker"><i style="background:${hex(roleColor[p.role])}"></i>${roleLabel[p.role]}${p.prodi ? ` · ${escape(p.prodi.faculty)}` : ""}</p>
      <h2>${escape(p.name)}</h2>
      ${p.prodi ? `<p class="muted">${p.role === "dosen" ? "Dosen" : "Mahasiswa"} ${escape(p.prodi.name)}</p>` : ""}
      <dl class="facts">
        <div class="wide"><dt>Sekarang</dt><dd>${escape(p.doing)}</dd></div>
        <div class="wide"><dt>Lokasi</dt><dd>${escape(where)}</dd></div>
        <div><dt>Jalan kaki hari ini</dt><dd id="walked">${fmt(p.walked, 0)} m</dd></div>
        <div><dt>Kecepatan</dt><dd>${fmt(p.speed * 3.6, 1)} km/j</dd></div>
      </dl>
      ${p.state !== "luar" ? `<div class="actions"><button class="action" data-ride aria-pressed="${riding}">${I.eye}<span>${riding ? "Lepas pandangan" : "Lihat dari mata orang ini"}</span></button>${walk.on ? "" : `<button class="action follow" aria-pressed="${following}">${following ? "Berhenti mengikuti" : "Ikuti di peta"}</button>`}</div>` : ""}
      ${p.home !== null ? `<p class="small">Gedung asal: <button class="link" data-building="${p.home}">${escape(campus.byId.get(p.home)!.label)}</button></p>` : ""}
      ${p.plan.length ? `<h3>Rencana ${dayText(sim.time)}</h3><ol class="plan">${p.plan.map((s, i) => `<li class="${i < p.step - (p.state === "jalan" ? 1 : 0) ? "done" : i === p.step - 1 || (i === p.step && p.state === "jalan") ? "now" : ""}"><time>${String(Math.floor(s.at / 60)).padStart(2, "0")}.${String(s.at % 60).padStart(2, "0")}</time><span>${escape(s.label)}${s.place !== null ? ` <button class="link" data-building="${s.place}">${escape(campus.byId.get(s.place)!.label)}</button>` : ""}</span></li>`).join("")}</ol>` : p.role === "satpam" ? `<p class="muted">Berjaga sepanjang hari.</p>` : `<p class="muted">Tidak ke kampus hari ini.</p>`}`
  }
}
info.addEventListener("click", (event) => {
  const t = event.target as HTMLElement
  if (t.closest(".close")) return select(null)
  const person = t.closest<HTMLElement>("[data-person]")
  if (person) return select(sim.people[Number(person.dataset.person)]!, true)
  const building = t.closest<HTMLElement>("[data-building]")
  if (building) return select(campus.byId.get(Number(building.dataset.building))!, true)
  const to = t.closest<HTMLElement>("[data-walk-to]")
  if (to) return walkTo(campus.byId.get(Number(to.dataset.walkTo))!)
  if (t.closest("[data-ride]") && selectedPerson) {
    const p = selectedPerson
    if (walk.rider === p) walk.rider = null
    else startWalk(p.x, p.y, Math.PI / 2 - p.heading, p)
    return renderInfo(true)
  }
  if (t.closest(".follow")) {
    following = !following
    if (following && selectedPerson) camera.zoom = Math.max(camera.zoom, 8)
    renderInfo(true)
  }
})

// ------------------------------------------------------------------ the clock, the sky, the night

let speed = 60
const speedButtons = [...root.querySelectorAll<HTMLButtonElement>("[data-speed]")]
function setSpeed(s: number) {
  speed = s
  for (const b of speedButtons) b.setAttribute("aria-pressed", String(Number(b.dataset.speed) === s))
}
for (const b of speedButtons) b.onclick = () => setSpeed(Number(b.dataset.speed))
setSpeed(Number(params.get("laju") ?? 60))
$("#legend").innerHTML = (Object.keys(roleLabel) as Array<Role>).map((r) => `<li><i style="background:${hex(roleColor[r])}"></i>${roleLabel[r]}</li>`).join("")
const clockCard = $<HTMLElement>(".clock")
$<HTMLButtonElement>("#clock-toggle").onclick = () => {
  const open = clockCard.classList.toggle("folded")
  $("#clock-toggle").setAttribute("aria-expanded", String(!open))
}
if (matchMedia("(max-width: 760px), (max-height: 560px)").matches) clockCard.classList.add("folded")
function renderClock() {
  $("#day").textContent = dayText(sim.time)
  $("#time").textContent = clockText(sim.time)
  const c = sim.counts()
  $("#c-kampus").textContent = fmt(c.kampus)
  $("#c-jalan").textContent = fmt(c.jalan)
  $("#c-santai").textContent = fmt(c.santai)
  $("#c-gedung").textContent = fmt(c.gedung)
}
/** Langit per jam: [jam, warna puncak, warna cakrawala, warna cahaya di kampus]. */
const skies: Array<[number, number, number, number]> = [
  [0, 0x0e1830, 0x26324d, 0x6f7aa3],
  [4.6, 0x111d38, 0x2d3a58, 0x7480a8],
  [5.6, 0x3c4f80, 0xf0b98f, 0xc9a9a6],
  [6.4, 0x8db6d8, 0xf6dcc0, 0xf4e4d6],
  [8, 0x9ec6e2, 0xe9f0ee, 0xffffff],
  [16.5, 0x9ec6e2, 0xeef0e6, 0xffffff],
  [17.6, 0x7d97c4, 0xf6cf9f, 0xf6dcc6],
  [18.3, 0x4a4f86, 0xe89a78, 0xc3a3a8],
  [19.2, 0x18213f, 0x3b3d63, 0x7a7fa8],
  [24, 0x0e1830, 0x26324d, 0x6f7aa3]
]
function skyAt(hour: number): [number, number, number] {
  for (let i = 1; i < skies.length; i++) {
    const a = skies[i - 1]!, b = skies[i]!
    if (hour <= b[0]) {
      const t = (hour - a[0]) / (b[0] - a[0])
      return [mixColor(a[1], b[1], t), mixColor(a[2], b[2], t), mixColor(a[3], b[3], t)]
    }
  }
  return [skies[0]![1], skies[0]![2], skies[0]![3]]
}
let sceneTint = 0xffffff, tintSent = -1, skyText = ""
/** Warna cahaya di atas semua model (kecuali jendela menyala), dikirim hanya bila berubah. */
function tintScene(tint: number) {
  sceneTint = tint
  if (tint === tintSent) return
  tintSent = tint
  const all = [...built, marker, ...[highlight, plain, town, mountains].filter((a): a is BuiltAsset => a !== null)]
  for (const a of all) a.tint(tint)
}
function renderSky() {
  const hour = (sim.time % DAY) / 3600
  const [top, horizon, light] = skyAt(hour)
  const text = `linear-gradient(to bottom, ${hex(top)} 0%, ${hex(mixColor(top, horizon, 0.55))} 42%, ${hex(horizon)} 70%, ${hex(mixColor(horizon, 0xe4ebe6, 0.4))} 100%)`
  if (text + walk.on !== skyText) {
    skyText = text + walk.on
    viewport.style.background = text
    // the sky behind the scene: a gradient on foot; on the map (no horizon from above) one colour of it
    viewer.view.background = walk.on ? { skyColor: top, groundColor: horizon } : mixColor(horizon, top, 0.3)
  }
  tintScene(light)
  const dark = hour < 5.9 || hour > 18.1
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
  <h2 id="about-title">${escape(campusStory.official ?? "Kampus ITB Ganesha")}</h2>
  ${story(campusStory, true)}
  <h3>Gedung yang punya catatan sejarah</h3>
  <ul class="chips">${campus.buildings.filter((b) => b.name && infoOf(b)).map((b) => `<li><button data-about-building="${b.id}">${escape(shortName(b.name))}</button></li>`).join("")}</ul>
  <h3>Kendali</h3>
  <dl class="keys">
    <div><dt>Peta</dt><dd>seret: geser · klik kanan/dua jari: putar · gulir/cubit: zoom · Q/E putar · WASD geser · Home awal</dd></div>
    <div><dt>Jalan kaki</dt><dd>W/S maju-mundur · A/D ke samping · ←/→ atau seret: menoleh · Shift lari · V kembali ke peta</dd></div>
    <div><dt>Waktu</dt><dd>spasi jeda · tombol 1×–300×</dd></div>
  </dl>
  <p class="muted small">Peta dari OpenStreetMap (ODbL). Simulasi 2.400 orang adalah rekaan: nama, jadwal dan jumlahnya dibuat secara acak tetapi masuk akal. Gaya gambar dan penggambar dari Inkline Town (Apache-2.0). Info sejarah dirangkum dari sumber yang ditautkan; bila ada kekeliruan, sumber aslinya yang benar.</p>`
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
const optLabels = $<HTMLInputElement>("#opt-labels"), optDots = $<HTMLInputElement>("#opt-dots"), optHint = $<HTMLInputElement>("#opt-hint")
optLabels.checked = showLabels
optLabels.onchange = () => setLabels(optLabels.checked)
optDots.onchange = () => (showDots = optDots.checked)
optHint.onchange = () => ($("#hint").hidden = !optHint.checked)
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
function renderHint() {
  $("#hint").innerHTML = walk.on
    ? touch
      ? "Tuas kiri: berjalan · seret layar: menoleh · ketuk gedung atau orang untuk info"
      : "W/S maju · A/D samping · seret atau ←/→ menoleh · Shift lari · V kembali ke peta"
    : touch
      ? "Satu jari: geser · dua jari: putar &amp; zoom · ketuk gedung atau orang"
      : "Seret: geser · klik kanan + seret: putar 360° · gulir: zoom · klik gedung atau orang"
}

// ------------------------------------------------------------------ input

let down: { x: number; y: number; button: number; id: number } | null = null
let look: { x: number; y: number; id: number } | null = null
canvas.addEventListener("pointerdown", (e) => {
  down = { x: e.clientX, y: e.clientY, button: e.button, id: e.pointerId }
  canvas.focus({ preventScroll: true })
  if (following) following = false
  if (walk.on && !look) {
    look = { x: e.clientX, y: e.clientY, id: e.pointerId }
    canvas.setPointerCapture(e.pointerId)
  }
})
canvas.addEventListener("pointermove", (e) => {
  if (!walk.on || !look || look.id !== e.pointerId) return
  const dx = e.clientX - look.x, dy = e.clientY - look.y
  look.x = e.clientX
  look.y = e.clientY
  const k = touch ? 0.28 : 0.22
  if (walk.rider) walk.look -= radians(dx * k)
  walk.yaw -= radians(dx * k)
  walk.pitch = clamp(walk.pitch + radians(dy * k), radians(-70), radians(75))
})
const endLook = (e: PointerEvent) => {
  if (look && look.id === e.pointerId) look = null
}
canvas.addEventListener("pointercancel", endLook)
canvas.addEventListener("pointerup", (e) => {
  endLook(e)
  if (!down || down.button !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return
  down = null
  const s = local(e)
  select(pickPerson(s.x, s.y) ?? pickBuilding(s.x, s.y))
})
canvas.addEventListener("dblclick", (e) => {
  if (walk.on) return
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
  stickId = e.pointerId
  stick.setPointerCapture(e.pointerId)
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
  close: ["Escape"],
  pause: [" "]
})
const repeat = keyRepeat<"panLeft" | "panRight" | "panUp" | "panDown" | "turnLeft" | "turnRight" | "zoomIn" | "zoomOut">()
function readKeys(seconds: number) {
  const { actions } = keys.snapshot()
  if (actions.close.pressed) {
    if (dialogOpen()) closeDialogs()
    else if (selectedBuilding || selectedPerson) select(null)
    else if (walk.on) stopWalk()
  }
  if (dialogOpen()) return
  if (actions.pause.pressed) setSpeed(speed === 0 ? (walk.on ? 1 : 60) : 0)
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
  const seconds = previous ? Math.min(0.25, (now - previous) / 1000) : 0
  if (seconds > 0) fps = fps * 0.95 + (1 / seconds) * 0.05
  previous = now
  readKeys(seconds)
  if (speed > 0) sim.step(seconds * speed)
  if (walk.on) {
    if (walk.rider) stepWalk(seconds, 0, 0, 0)
    aimWalk()
    if (frameNo % 12 === 0) {
      const f = facing()
      const who = walk.rider ? `Melihat dari mata ${walk.rider.name} · ${walk.rider.doing}` : walk.run ? "Berlari" : "Berjalan"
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
    } else if (following && selectedPerson) {
      const p = selectedPerson
      const [x, y] = p.state === "di" && p.at !== null ? campus.byId.get(p.at)!.centre : [p.x, p.y]
      const [tx, ty] = targetMetres()
      moveTarget(lerp(tx, x, Math.min(1, seconds * 4)), lerp(ty, y, Math.min(1, seconds * 4)))
    }
    controls.update()
  }
  for (const a of built) a.updateEffects(now / 1000)
  renderSky()
  drawPeople()
  drawLabels()
  renderClock()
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
renderHint()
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
  if (params.get("arah")) walk.yaw = radians(Number(params.get("arah")))
}
const quiet = ["x", "y", "gedung", "mode", "zoom", "arah"].some((k) => params.has(k)) || params.get("menu") === "0"
$("#menu-status").textContent = `${dayText(sim.time)} ${clockText(sim.time)} · ${fmt(sim.counts().kampus)} orang sedang di kampus`
if (!quiet) openDialog("menu")
frameId = requestAnimationFrame(tick)
loading?.classList.add("done")

// for checks and screenshots
Object.assign(window, {
  kampus: {
    sim, campus, graph, walk, viewer, select, flyTo, zoomBy, rotateBy, setTilt, setSpeed, reset, startWalk, stopWalk, walkTo, walkFromGate,
    setQuality: (id: QualityId) => root.querySelector<HTMLInputElement>(`input[name=quality][value=${id}]`)?.click(),
    stats: () => ({
      buildings: campus.buildings.length, trees: trees.length, tiles: built.length, people: sim.people.length, counts: sim.counts(),
      shown3d: [...handles.values()].filter((h) => h.handle.root.visible).length, pool: pool.stats(), zoom: camera.zoom, heading: heading(),
      elevation: elevation(), quality: quality.id, resolution: viewer.app.renderer.resolution, fps: Math.round(fps), walking: walk.on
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
    pool.dispose()
    viewer.dispose()
  })
