import assert from "node:assert/strict"
import { test } from "node:test"
import { makeBuilding, buildingDimensions } from "../src/render/pixi3d/assets/buildings.ts"
import { ruralDoorIds } from "../src/render/pixi3d/assets/rural.ts"
import { sides, type InkAsset } from "../src/render/pixi3d/assets/primitives.ts"
import { vertex3 } from "../src/render/pixi3d/assets/space.ts"
import { fan, segmentHits } from "../src/render/pixi3d/mesh/ray.ts"
import { noDoors } from "../src/render/pixi3d/models.ts"
import { kinds } from "../src/game/content/index.ts"
import { U } from "../src/game/world/iso.ts"

test("rural timber doors stay within their plots when opened on any road face", () => {
  for (const id of ruralDoorIds) for (const side of sides) for (const open of [0, 0.5, 1]) {
    const asset = makeBuilding(id, { doors: { ...noDoors, [side]: true }, open })
    const half = (kinds[id].size * 8 - 1) * U
    for (const p of [...asset.faces, ...asset.strokes].flatMap(part => part.points))
      assert.ok(Math.abs(p[0]) <= half + 0.0001 && Math.abs(p[1]) <= half + 0.0001, `${id}/${side}/${open}: leaves original plot`)
  }
})
