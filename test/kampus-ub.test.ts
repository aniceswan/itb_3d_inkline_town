import assert from "node:assert/strict"
import { test } from "node:test"
import { loadCampus } from "../src/kampus/campus.ts"
import { site } from "../src/kampus/sites/ub.ts"
import { infoIn } from "../src/kampus/site.ts"
import { WalkGraph } from "../src/kampus/walk.ts"
import { drawBuilding } from "../src/kampus/models.ts"
import { drawGround, drawSurroundings, plantTrees } from "../src/kampus/ground.ts"
import { inside } from "../src/kampus/geo.ts"
import { Drawing } from "../src/render/pixi3d/assets/primitives.ts"

const campus = loadCampus(site)
const graph = new WalkGraph(campus)
const named = (re: RegExp) => campus.buildings.find((b) => re.test(b.name))

test("Universitas Brawijaya: the landmarks are on campus, the Rektorat a tower of 8 floors in tiers", () => {
  for (const re of [/^Gedung Rektorat$/, /^Samantha Krida/, /^Masjid Raden Patah/, /^Perpustakaan Brawijaya$/, /^FILKOM F$/]) {
    const b = named(re)
    assert.ok(b, `${re} is on the map`)
    assert.ok(b.campus, `${re} is on campus`)
  }
  const rektorat = named(/^Gedung Rektorat$/)!
  assert.equal(rektorat.levels, 8)
  assert.equal(rektorat.look?.tiers, 2)
  assert.ok(rektorat.top > 30 && rektorat.top < 45, `${rektorat.top} m`)
  // the multipolygon buildings come through, and the campus's own look replaces the ITB roofs
  assert.ok(campus.buildings.filter((b) => b.campus).length > 200)
  assert.ok(!campus.buildings.some((b) => b.campus && (b.style === "tumpang" || b.style === "labtek" || b.style === "aula")))
})

test("Universitas Brawijaya: every building draws finite, every story finds its building", () => {
  for (const b of campus.buildings) {
    const d = new Drawing(`g${b.id}`, b.label, "")
    drawBuilding(d, b, graph.doors.get(b.id))
    assert.ok(d.asset.faces.length > 4, `${b.label} has faces`)
    for (const f of d.asset.faces) for (const p of f.points) assert.ok(p.every(Number.isFinite), `${b.label} ${b.id} has a finite drawing`)
  }
  for (const [re, info] of site.info) {
    const b = campus.buildings.find((x) => re.test(x.name))
    assert.ok(b, `${re} finds a building`)
    assert.equal(infoIn(site, b), info)
    for (const s of info.sources) assert.match(s.url, /^https:\/\//)
  }
  const trees = plantTrees(campus)
  assert.ok(trees.length > 800)
  assert.ok(drawGround(campus, trees).length > 10)
  const { mountains } = drawSurroundings(campus)
  assert.ok(mountains.asset.faces.length > 50)
})

test("Universitas Brawijaya: the walk starts inside the Veteran gate, clear of buildings, and reaches the Rektorat", () => {
  const { x, y } = site.gate
  assert.ok(inside(x, y, campus.data.campus) || Math.hypot(x + 128, y + 436) < 40, "at the gate")
  assert.ok(!campus.buildings.some((b) => inside(x, y, b.footprint)))
  const rektorat = graph.doors.get(named(/^Gedung Rektorat$/)!.id)!
  assert.ok(graph.sources.length >= 2)
  assert.ok(graph.path(graph.sources[0]!.node, rektorat.node).length > 0)
})
