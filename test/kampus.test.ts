import type { TreeKind } from "../src/kampus/trees.ts"
import assert from "node:assert/strict"
import { test } from "node:test"
import { loadCampus } from "../src/kampus/campus.ts"
import { WalkGraph } from "../src/kampus/walk.ts"
import { CampusSim, DAY } from "../src/kampus/sim.ts"
import { drawBuilding } from "../src/kampus/models.ts"
import { drawGround, plantTrees } from "../src/kampus/ground.ts"
import { P } from "../src/kampus/ink.ts"
import { inside } from "../src/kampus/geo.ts"
import { buildingInfo, infoOf } from "../src/kampus/data/info.ts"
import { drawSurroundings } from "../src/kampus/ground.ts"
import { Drawing } from "../src/render/pixi3d/assets/primitives.ts"
import { vertex3 } from "../src/render/pixi3d/assets/space.ts"
import { makePerson } from "../src/render/pixi3d/assets/people.ts"

const campus = loadCampus()
const graph = new WalkGraph(campus)
const named = (re: RegExp) => campus.buildings.find((b) => re.test(b.name))

test("the campus's landmarks are on the map, on campus, at their surveyed size", () => {
  const sizes: Array<[RegExp, number, number]> = [
    [/^Aula Barat/, 62, 38.3],
    [/^Aula Timur/, 66.3, 33.3],
    [/^Labtek V$/, 102.6, 28.1],
    [/^Labtek VIII$/, 99.2, 30.1],
    [/^Masjid Salman ITB$/, 38.1, 31.5],
    [/^Sasana Budaya Ganesha$/, 158.6, 141.1],
    [/^Perpustakaan Pusat ITB$/, 54.2, 50.8],
    [/^Campus Center Timur$/, 57, 23],
    [/^GKU Timur$/, 66.5, 29]
  ]
  const [x0, y0, x1, y1] = campus.data.area
  for (const [re, length, width] of sizes) {
    const b = named(re)
    assert.ok(b, `${re} is on the map`)
    assert.ok(b.campus, `${b.name} belongs to the campus`)
    assert.ok(b.centre[0] > x0 && b.centre[0] < x1 && b.centre[1] > y0 && b.centre[1] < y1, `${b.name} is inside the area`)
    assert.ok(Math.abs(b.rect.length - length) < 2.5 && Math.abs(b.rect.width - width) < 2.5, `${b.name} is ${b.rect.length.toFixed(1)} × ${b.rect.width.toFixed(1)} m, surveyed ${length} × ${width}`)
  }
  assert.equal(named(/^Aula Barat/)!.style, "aula")
  assert.equal(named(/^Labtek V$/)!.style, "labtek")
  assert.equal(named(/^Masjid Salman ITB$/)!.style, "salman")
  assert.equal(named(/^Sasana Budaya Ganesha$/)!.style, "sabuga")
  // the Aulas face each other across the Boulevard: west and east of it
  assert.ok(named(/^Aula Barat/)!.centre[0] < 0 && named(/^Aula Timur/)!.centre[0] > 0)
})

test("one scale everywhere: a person is 1.7 m, a metre is as long across as up", () => {
  const across = vertex3(P(1, 0, 0)), up = vertex3(P(0, 0, 1)), north = vertex3(P(0, 1, 0))
  assert.ok(Math.abs(across[0] - up[1]) < 1e-9 && Math.abs(-north[2] - up[1]) < 1e-9, "x, y and z metres are equal in the world")
  const figure = makePerson("t", "t", { coat: 0x888888, trim: 0x444444, skin: 0xd6a47c, hat: "none", long: false })
  const top = Math.max(...figure.faces.flatMap((f) => f.points.map((p) => p[2])))
  assert.ok(top / 10 > 1.5 && top / 10 < 1.8, `a person stands ${(top / 10).toFixed(2)} m`)
  const labtek = named(/^Labtek V$/)!
  assert.equal(labtek.storey, 4)
  assert.ok(labtek.eave > 15 && labtek.eave < 18 && labtek.top < 35, `Labtek V: eave ${labtek.eave} m, top ${labtek.top} m`)
  for (const b of campus.buildings) {
    assert.ok(b.top > b.eave && b.eave > 2, `${b.label} ${b.id} has walls and a roof`)
    assert.ok(b.top < 80, `${b.label} ${b.id} is not a tower of ${b.top} m`)
  }
})

test("every building is drawn, with finite points, and its outline stays its own", () => {
  for (const b of campus.buildings) {
    const d = new Drawing(`g${b.id}`, b.label, "")
    drawBuilding(d, b, graph.doors.get(b.id))
    assert.ok(d.asset.faces.length > 4, `${b.label} has faces`)
    for (const f of d.asset.faces) for (const p of f.points) assert.ok(p.every(Number.isFinite), `${b.label} ${b.id} has a finite drawing`)
  }
  const trees = plantTrees(campus)
  assert.ok(trees.length > 1000, "a green campus")
  for (const t of trees.slice(0, 400)) assert.ok(!campus.buildings.some((b) => inside(t.x, t.y, b.footprint)), "no tree grows inside a building")
  const tiles = drawGround(campus, trees)
  assert.ok(tiles.length > 10 && tiles.every((t) => t.drawing.asset.faces.length > 0))
})

test("the walkers' network reaches every building's door from every street", () => {
  assert.equal(graph.doors.size, campus.buildings.length)
  assert.ok(graph.sources.length >= 4, "people come from several streets")
  assert.ok(graph.sources.some((s) => /Ganesha/.test(s.label)) || graph.sources.some((s) => /Tamansari/.test(s.label)))
  for (const s of graph.sources)
    for (const b of campus.buildings) {
      if (!b.campus) continue
      const path = graph.path(s.node, graph.doors.get(b.id)!.node)
      assert.ok(path.length > 0, `${b.label} is reachable from ${s.label}`)
    }
  // a walk across campus is about as long as it should be: Aula Barat to the central library, ±550 m
  const a = graph.doors.get(named(/^Aula Barat/)!.id)!, l = graph.doors.get(named(/^Perpustakaan Pusat/)!.id)!
  const route = graph.path(a.node, l.node)
  let length = 0
  for (let i = 1; i < route.length; i++) length += Math.hypot(graph.points[route[i]!]![0] - graph.points[route[i - 1]!]![0], graph.points[route[i]!]![1] - graph.points[route[i - 1]!]![1])
  assert.ok(length > 450 && length < 800, `${Math.round(length)} m`)
})

test("a day on campus: people arrive, attend class, eat, pray and go home, the same every time", () => {
  const run = () => {
    const sim = new CampusSim(campus, graph, { people: 900, seed: 7, start: 5 * 3600 })
    const at = new Map<number, ReturnType<CampusSim["counts"]> & { canteens: number; mosque: number; classes: number }>()
    for (let t = 5 * 3600; t < 23.5 * 3600; t += 30) {
      sim.step(30)
      for (const n of sim.occupancy.values()) assert.ok(n >= 0, "no building holds fewer than nobody")
      const hour = sim.time / 3600
      if (Math.abs(hour - Math.round(hour)) < 1e-9 || Math.abs(hour - 12.5) < 1e-9) {
        const occupied = (list: ReadonlyArray<{ id: number }>) => list.reduce((n, b) => n + (sim.occupancy.get(b.id) ?? 0), 0)
        at.set(hour, {
          ...sim.counts(),
          canteens: occupied(sim.places.canteens),
          mosque: sim.places.mosque ? sim.occupancy.get(sim.places.mosque.id) ?? 0 : 0,
          classes: sim.people.filter((p) => p.state === "di" && /Kuliah|Praktikum|Mengajar/.test(p.doing)).length
        })
      }
    }
    return at
  }
  const day = run()
  assert.deepEqual(run(), day, "the same seed, the same day")
  const guards = day.get(6)!.satpam
  assert.ok(day.get(6)!.kampus === guards, "before dawn only the guards are on campus")
  assert.ok(day.get(10)!.kampus > 500 && day.get(10)!.classes > 200, `mid-morning: ${JSON.stringify(day.get(10))}`)
  assert.ok(day.get(12.5)!.canteens > day.get(10)!.canteens * 2, "lunch fills the canteens")
  assert.ok(day.get(23)!.kampus === guards, "at night only the guards are left")
  assert.ok(day.get(19)!.kampus > guards && day.get(19)!.kampus < day.get(15)!.kampus, "evening activities, fewer than in the afternoon")
})

test("on Friday the men and many others go to Salman for the Friday prayer", () => {
  const sim = new CampusSim(campus, graph, { people: 900, seed: 3, start: 4 * DAY + 10 * 3600 })
  while (sim.time < 4 * DAY + 12 * 3600 + 15 * 60) sim.step(30)
  const mosque = sim.occupancy.get(sim.places.mosque!.id) ?? 0
  assert.ok(mosque > 150, `${mosque} at Salman`)
})

test("every plan is in order and goes somewhere with a door", () => {
  const sim = new CampusSim(campus, graph, { people: 600, seed: 11, start: 5 * 3600 })
  for (const p of sim.people) {
    for (let i = 0; i < p.plan.length; i++) {
      const s = p.plan[i]!
      if (i) assert.ok(s.at > p.plan[i - 1]!.at, `${p.name}'s plan runs forward`)
      if (s.place !== null) assert.ok(graph.doors.has(s.place))
      assert.ok(s.at < 23 * 60)
    }
    if (p.plan.length) assert.equal(p.plan[p.plan.length - 1]!.place, null, "everyone goes home")
  }
})

test("every building history entry finds its building and cites https sources", () => {
  const campus = loadCampus()
  for (const [re, info] of buildingInfo) {
    assert.ok(campus.buildings.some((b) => re.test(b.name)), `no building for ${re}`)
    assert.ok(info.sources.length > 0 && info.history.length > 0, `${re} needs history and sources`)
    for (const s of info.sources) assert.match(s.url, /^https:\/\//)
  }
  const named = (n: string) => campus.buildings.find((b) => b.name.startsWith(n))!
  assert.match(infoOf(named("Aula Barat"))!.architect!, /Maclaine Pont/)
  assert.match(infoOf(named("Masjid Salman"))!.architect!, /Noe'man/)
  // Labtek I's entry is not Labtek II's, IV's or IX's
  for (const b of campus.buildings.filter((b) => /^Labtek (II|IV|IX)/.test(b.name))) assert.notEqual(infoOf(b)?.official, "Labtek I")
})

test("the surroundings draw finite and the mountains stand far off", () => {
  const s = drawSurroundings(loadCampus())
  for (const d of [s.plain, s.town, s.mountains]) assert.ok(JSON.stringify(d.asset).match(/null|NaN/) === null)
  assert.ok(s.mountains.asset.faces.length > 100 && s.town.asset.faces.length > 1000)
})

test("trees of their kinds, at their sizes, and every one drawn finite with its shadow", () => {
  const trees = plantTrees(campus)
  const kinds = new Set(trees.map((t) => t.kind))
  const all: ReadonlyArray<TreeKind> = ["peneduh", "trembesi", "cemara", "palem", "bunga"]
  for (const k of all) assert.ok(kinds.has(k), `some ${k}`)
  for (const t of trees) {
    assert.ok(t.height >= 7 && t.height < 34, `a tree of ${t.height} m`)
    assert.ok(t.crown > 1.5 && t.crown < 13, `a crown of ${t.crown} m`)
  }
  for (const variety of [false, true]) {
    const tiles = drawGround(campus, trees.slice(0, 300), { sides: 8, variety })
    for (const t of tiles) for (const f of t.drawing.asset.faces) assert.ok(f.points.every((p) => p.every(Number.isFinite)))
  }
  // the Boulevard is lined closely, as in the photos
  const boulevard = campus.data.roads.find((r) => r.n === "Boulevard ITB")!
  const near = trees.filter((t) => boulevard.p.some((p) => Math.hypot(p[0] - t.x, p[1] - t.y) < 40) && Math.abs(t.x) < 12)
  assert.ok(near.length >= 6, `${near.length} trees along the Boulevard`)
})

test("the older buildings in L and U shapes get a roof over every wing", () => {
  const fisika = campus.buildings.find((b) => b.id === 119418836)!
  assert.equal(fisika.style, "tumpang")
  assert.equal(fisika.wings.length, 2)
  const area = fisika.wings.reduce((s, w) => s + w.length * w.width, 0)
  assert.ok(Math.abs(area - fisika.area) / fisika.area < 0.12, `wings ${Math.round(area)} m² for ${Math.round(fisika.area)} m²`)
})

test("the front gate on Jl. Ganesha: the bronze drum under its flagpole, the lanes open under the pergola", async () => {
  const { flagpole, inGate } = await import("../src/kampus/gate.ts")
  // the flagpole where OSM has it, between the two lanes
  assert.deepEqual(flagpole, [3.3, -207.2])
  const lanes = campus.data.roads.filter((r) => r.k === "service" && r.p.some((p) => Math.abs(p[1] + 212) < 1) && r.p.some((p) => Math.abs(p[0] - flagpole[0]) < 7))
  assert.equal(lanes.length, 2)
  // no tree grows in the gate, and every tile's faces have a real colour
  const trees = plantTrees(campus)
  assert.ok(!trees.some((t) => inGate(t.x, t.y)))
  const tiles = drawGround(campus, trees, { sides: 8, variety: true })
  for (const t of tiles) for (const f of t.drawing.asset.faces) assert.ok(Number.isInteger(f.color) && f.color >= 0, `a face of ${t.key} without a colour`)
})
