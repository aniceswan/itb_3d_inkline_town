import { buildingDimensions, makeBuilding } from "./buildings.ts"
import { dressedBuilding, scaffoldAsset } from "./upgrade-dress.ts"
import type { InkAsset } from "./primitives.ts"
import { civicEave } from "./civic.ts"

export function upgradeCatalogue(): InkAsset[] {
  const upgrades = ([
    ["townhall", 1, "guildhall", "Sabuga", "Sasana Budaya Ganesha: a fan-shaped hall behind a colonnade under one great tiled roof, a vault along its axis."],
    ["townhall", 2, "cityhall", "Rectorate", "Three storeys of white walls and blue glass between fins, a columned portico and a stepped shingle crown."],
    ["warehouse", 1, "depot", "Labtek loading dock", "A loading dock beside the Labtek: a canopy on steel posts over pallets of crates and a pallet truck."],
    ["bakery", 1, "ovenworks", "Bakery with a second oven", "A second brick oven and its chimney beside the first, and racks of bread."],
    ["quarry", 1, "masonry", "Masonry", "A solid timber derrick and dressed blocks in an open stonecutting yard."],
    ["farm", 1, "estate", "Farm with a saung", "A saung, the bamboo shelter where farmers rest, and more sheaves of rice."],
    ["firewatch", 1, "fire-brigade", "Fire post with a pump", "A motor pump on a red cart and a hose reel beside the fire post."]
  ] as const).map(([kind, level, id, title, note]) => ({
    ...dressedBuilding(kind, level, makeBuilding(kind), buildingDimensions(kind).height),
    id, title, note, reference: { type: "none" } as const
  }))
  const stages = [0.15, 0.5, 0.9].map(share => {
    const base = makeBuilding("townhall"), frame = scaffoldAsset(3, buildingDimensions("townhall").height, share)
    return { ...base, id: `upgrade-works-${Math.round(share * 100)}`, title: `Materials delivered · ${Math.round(share * 100)}%`,
      note: "Reusable scaffold bays, working platforms, ladders, canvas screens and incoming supplies.", reference: { type: "none" } as const,
      faces: [...base.faces, ...frame.faces], strokes: [...base.strokes, ...frame.strokes] }
  })
  const examples = ([
    ["carpenter",0,.5], ["warehouse",0,.65], ["quarry",0,.5],
    ["farm",0,.75], ["townhall",1,.5], ["townhall",2,.9]
  ] as const).map(([kind,level,share]) => {
    const base=level?upgrades.find(a=>a.id===(level===1?"guildhall":"cityhall"))!:makeBuilding(kind)
    const height=kind==="townhall"&&level>0?civicEave(level):buildingDimensions(kind).height
    const frame=scaffoldAsset(base.footprint!,height,share)
    return {...base,id:`works-${kind}-${level}`,title:`${base.title} · works`,
      note:"The same construction generator, using only plot size, height and delivered share.",reference:{type:"none"} as const,
      faces:[...base.faces,...frame.faces],strokes:[...base.strokes,...frame.strokes]}
  })
  return [...upgrades, ...stages, ...examples]
}
