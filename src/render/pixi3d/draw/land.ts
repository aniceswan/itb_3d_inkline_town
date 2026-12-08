import { seasonAt, elapsed, termTicks } from "../../../game/schedule.ts"
import { Building, Charter, Fate, Game, Land, Tile, Time } from "../../../game/schema.ts"
import { StageService } from "../services.ts"

/** The land, redrawn when a new town is founded (or one loaded), and frosted through winter; the camera's home is the town hall. */
export const DrawLand = Game.System(
  "Town/DrawLand",
  {
    resources: { land: Game.System.readResource(Land), time: Game.System.readResource(Time), charter: Game.System.readResource(Charter), fate: Game.System.readResource(Fate) },
    queries: { buildings: Game.Query({ selection: { tile: Game.Query.read(Tile), building: Game.Query.read(Building) } }) },
    services: { stage: Game.System.service(StageService) }
  },
  ({ resources, queries, services }) => {
    const { tile, building } = queries.buildings.data
    const hall = queries.buildings.each().find((e) => building.get(e).kind === "townhall")
    if (hall) services.stage.setHome(tile.get(hall).x + tile.get(hall).size / 2, tile.get(hall).y + tile.get(hall).size / 2)
    const mask = resources.land.get().mask
    const charter = resources.charter.get()
    const t = elapsed(resources.time.get(), charter)
    services.stage.setLand(mask, t > 0 && seasonAt(Math.min(t, resources.fate.get().began + termTicks(charter) - 1), charter).winter)
  }
)
