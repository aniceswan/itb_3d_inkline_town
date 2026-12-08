import assert from "node:assert/strict"
import { test } from "node:test"
import { kinds, kindIds, type KindId } from "../src/game/content/index.ts"
import { U } from "../src/game/world/iso.ts"
import { makeBuilding, makeSails, buildingSmokeOrigin, buildingDimensions } from "../src/render/pixi3d/assets/buildings.ts"
import { itbMakers, itbMotion } from "../src/render/pixi3d/assets/itb-campus.ts"
import { person } from "../src/render/pixi3d/assets/itb-kit.ts"
import { sides, type InkAsset } from "../src/render/pixi3d/assets/primitives.ts"
import { vertex3 } from "../src/render/pixi3d/assets/space.ts"
import { workshopPoint } from "../src/render/pixi3d/assets/workshops.ts"
import { fan, segmentHits } from "../src/render/pixi3d/mesh/ray.ts"
import { buildingAsset, noDoors } from "../src/render/pixi3d/models.ts"

const shadow = 0x68726c
const campus = Object.keys(itbMakers) as Array<KindId>
/** Open-fronted buildings: a kandang, a pendopo, a canteen hall, the leuit and an open workshop. */
const open = new Set<KindId>(["sheep", "weaver", "market", "granary", "carpenter"])
const zs = (face: { points: ReadonlyArray<readonly [number, number, number]> }) => face.points.map(p => p[2])
const tris = (asset: InkAsset) => asset.faces.flatMap(face => fan(face.points.map(vertex3)))
const doorsOf = (asset: InkAsset) => asset.faces.filter(face => face.color === shadow && Math.max(...zs(face)) - Math.min(...zs(face)) >= person.height + 2)

test("every campus building fits inside its plot on any road face, at every stage of its finish", () => {
  for (const id of kindIds) for (const side of sides) for (const fit of [0.05, 0.5, 1]) {
    const asset = makeBuilding(id, { plate: false, fit, doors: { ...noDoors, [side]: true } })
    const plot = kinds[id].size * 8 * U + 1e-9
    for (const p of [...asset.faces, ...asset.strokes].flatMap(part => part.points)) {
      assert.ok(p.every(Number.isFinite), `${id}: a broken point`)
      assert.ok(Math.abs(p[0]) <= plot && Math.abs(p[1]) <= plot, `${id}/${side}/${fit}: outside its plot`)
    }
  }
})

test("campus doors are tall enough to walk through and open onto a clear approach from the road", () => {
  for (const id of campus) {
    const local = makeBuilding(id, { plate: false, doors: { ...noDoors, left: true } })
    const doors = doorsOf(local)
    if (open.has(id)) continue
    assert.ok(doors.length > 0, `${id}: needs a door a person can walk through`)
    for (const side of sides) {
      const turned = { ...noDoors, [side]: true }, asset = makeBuilding(id, { plate: false, doors: turned }), solid = tris(asset)
      for (const face of doors) {
        const u = face.points.reduce((s, p) => s + p[0], 0) / face.points.length
        const v = Math.max(...face.points.map(p => p[1])), z = Math.min(...zs(face))
        for (const h of [4, 10, person.height - 1]) {
          const from = workshopPoint([u, v + 0.02, z + h], turned), to = workshopPoint([u, kinds[id].size * 8 * U, z + h], turned)
          assert.equal(segmentHits(vertex3(from), vertex3(to), solid).length, 0, `${id}/${side}: something stands in front of the door at ${h}`)
        }
      }
    }
  }
})

test("campus buildings keep a clear forecourt on the road side through construction and work", () => {
  for (const id of campus) for (const side of sides) for (const build of [0.3, 0.85, 1]) {
    const doors = { ...noDoors, [side]: true }, asset = buildingAsset(id, build, 0.5, doors, 1)
    const edge = (kinds[id].size * 8 - 1) * U
    assert.equal(segmentHits(vertex3(workshopPoint([0, edge, 6], doors)), vertex3(workshopPoint([0, edge - 3 * U, 6], doors)), tris(asset)).length, 0, `${id}/${side}/${build}: the road edge is blocked`)
  }
})

test("working smoke rises from the mouth of a real flue", () => {
  for (const id of ["bakery", "smokehouse"] as const) for (const side of sides) {
    const doors = { ...noDoors, [side]: true }, asset = makeBuilding(id, { plate: false, doors })
    const origin = buildingSmokeOrigin(id, doors)
    assert.ok(origin, `${id}: no smoke`)
    const mouth = asset.faces.find(face => face.color === shadow && Math.abs(Math.max(...zs(face)) - Math.min(...zs(face))) < 0.05 &&
      Math.abs(face.points.reduce((s, p) => s + p[0], 0) / face.points.length - origin[0]) < 1e-6 &&
      Math.abs(face.points.reduce((s, p) => s + p[1], 0) / face.points.length - origin[1]) < 1e-6)
    assert.ok(mouth, `${id}/${side}: the smoke does not leave a flue mouth`)
    assert.ok(origin[2] > Math.max(...zs(mouth)) && origin[2] - Math.max(...zs(mouth)) < 1, `${id}/${side}: the smoke floats away from its flue`)
  }
  for (const id of campus.filter(id => id !== "bakery" && id !== "smokehouse")) assert.equal(buildingSmokeOrigin(id), null, `${id}: smoke with no flue`)
})

test("flags and the turbine rotor hang from the top of a drawn pole or mast", () => {
  for (const id of ["watchhouse", "townhall", "mill"] as const) for (const side of sides) {
    const doors = { ...noDoors, [side]: true }, asset = makeBuilding(id, { plate: false, doors }), mount = itbMotion(id, doors)
    assert.ok(mount, `${id}: no moving part`)
    const near = [...asset.faces, ...asset.strokes].flatMap(part => part.points).filter(p => Math.hypot(p[0] - mount.at[0], p[1] - mount.at[1]) < 1.5 * U)
    assert.ok(near.some(p => Math.abs(p[2] - mount.at[2]) < 3), `${id}/${side}: ${mount.part} is not mounted on anything`)
  }
  for (const id of campus.filter(id => id !== "watchhouse" && id !== "mill")) assert.equal(itbMotion(id), null)
})

test("everything is to the scale of a 1.7 m person: doors, storeys and roofs", () => {
  for (const id of campus) {
    const asset = makeBuilding(id, { plate: false })
    for (const face of doorsOf(asset)) assert.ok(Math.max(...zs(face)) - Math.min(...zs(face)) <= 32, `${id}: a door over 3.2 m`)
    let top = Math.max(...[...asset.faces, ...asset.strokes].flatMap(part => part.points.map(p => p[2])))
    // the turbine's blades sweep a circle about its hub (its v is in cells, its z in px)
    if (id === "mill") top = Math.max(top, itbMotion(id)!.at[2] + Math.max(...makeSails().faces.flatMap(f => f.points.map(p => Math.hypot(p[1] * 39.2, p[2])))))
    const { height, top: declared } = buildingDimensions(id)
    assert.ok(height >= 20, `${id}: an eave a person cannot stand under`)
    assert.ok(declared + 0.1 >= top, `${id}: its declared top (${declared}) is under its drawing (${top.toFixed(1)})`)
    assert.ok(declared - top < 12, `${id}: its declared top (${declared}) floats far above its drawing (${top.toFixed(1)})`)
  }
})
