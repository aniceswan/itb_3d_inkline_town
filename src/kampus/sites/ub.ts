/** Universitas Brawijaya, Malang. */
import { buildingInfo, campusStory } from "../data/ub/info.ts"
import { campusLook, looks } from "../data/ub/looks.ts"
import { OSM_CAMPUS } from "../data/ub/osm.ts"
import type { Site } from "../site.ts"

export const site: Site = {
  id: "ub",
  brand: "Tinta Brawijaya",
  tagline: "Kampus UB · skala asli",
  short: "Kampus UB",
  city: "Kota Malang",
  lede: "Kampus Universitas Brawijaya, Malang, dalam skala asli: gedung, jalan dan taman dari OpenStreetMap.",
  walkNote: "Masuk dari gerbang Jl. Veteran, setinggi mata",
  aboutNote: "Sejarah sejak 1957, Rektorat, Samantha Krida, Masjid Raden Patah",
  osm: OSM_CAMPUS,
  looks,
  campusLook,
  story: campusStory,
  info: buildingInfo,
  // from the south-east over Jl. Veteran, the Rektorat and its lawn in the middle
  home: { x: -60, y: -90, heading: 160, elevation: 40, zoom: 0.8 },
  // the main gate on Jl. Veteran, facing north into the campus
  gate: { x: -128, y: -420, heading: 10 },
  avenues: /Veteran|Soekarno|Hatta|MT\.? Haryono|Mayjend|Panjaitan|Bendungan|Sumbersari/i,
  // round Malang: Arjuno–Welirang to the north-west, Panderman and Kawi–Butak to the west,
  // the Tengger caldera (Bromo) to the east and Semeru, Java's highest, far to the south-east
  peaks: [
    [-28, 20, 2800, 8], [-10, 24, 2500, 6], [-75, 17, 1600, 5], [-110, 22, 2100, 9], [-140, 28, 1200, 8],
    [70, 32, 1900, 9], [95, 36, 2000, 10], [125, 48, 3200, 8], [170, 30, 500, 12], [30, 22, 800, 8]
  ],
  // the Rektorat tower: a roof in tiers and a spire over the lawn
  emblem: `<svg class="emblem" viewBox="0 0 120 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
  <path d="M60 3v8"/><path d="M52 18l8-7 8 7"/><path d="M54 18v5h12v-5"/><path d="M44 30l16-8 16 8"/><path d="M47 30v26h26V30"/>
  <path d="M53 36h4M63 36h4M53 43h4M63 43h4M53 50h4M63 50h4"/>
  <path d="M6 56h108" opacity=".6"/><path d="M20 56c0-6 4-9 8-9s8 3 8 9M84 56c0-6 4-9 8-9s8 3 8 9" opacity=".5"/>
</svg>`
}
