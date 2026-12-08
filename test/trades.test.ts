import assert from "node:assert/strict"
import { test } from "node:test"
import { makeBuilding, buildingSmokeOrigin } from "../src/render/pixi3d/assets/buildings.ts"
import { tradeYardIds } from "../src/render/pixi3d/assets/trades.ts"
import { workshopPoint } from "../src/render/pixi3d/assets/workshops.ts"
import { type InkAsset, sides } from "../src/render/pixi3d/assets/primitives.ts"
import { buildingAsset, noDoors } from "../src/render/pixi3d/models.ts"
import { vertex3 } from "../src/render/pixi3d/assets/space.ts"
import { fan, segmentHits } from "../src/render/pixi3d/mesh/ray.ts"
import type { Vec3 } from "../src/render/pixi3d/mesh/vec3.ts"
import { kinds } from "../src/game/content/index.ts"
import { U } from "../src/game/world/iso.ts"

function hits(asset: InkAsset, start: Vec3, end: Vec3) {
  return segmentHits(start, end, asset.faces.flatMap(face => fan(face.points.map(vertex3))))
}

test("trade yards keep open approaches and remain inside their plots through construction and work", () => {
  for (const id of tradeYardIds) for (const side of sides) for (const build of [0.3, 0.6, 0.85, 1]) {
    const doors = { ...noDoors, [side]: true }, asset = buildingAsset(id, build, 0.5, doors, 1)
    const half = (kinds[id].size * 8 - 1) * U
    for (const p of [...asset.faces, ...asset.strokes].flatMap(part => part.points))
      assert.ok(Math.abs(p[0]) <= half && Math.abs(p[1]) <= half, `${id}/${side}/${build}: outside original plot`)
    const v = (id === "warehouse" ? 20 : 12) * U
    assert.equal(hits(asset, vertex3(workshopPoint([0, v, 14], doors)), vertex3(workshopPoint([0, v, 20], doors))).length, 0, `${id}: approach must remain open`)
  }
})

