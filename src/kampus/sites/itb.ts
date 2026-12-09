/** Kampus ITB Ganesha, Bandung. */
import { buildingInfo, campusStory } from "../data/info.ts"
import { looks } from "../data/looks.ts"
import { OSM_CAMPUS } from "../data/osm.ts"
import type { Site } from "../site.ts"

export const site: Site = {
  id: "itb",
  brand: "Tinta Ganesha",
  tagline: "Kampus ITB · skala asli",
  short: "Kampus ITB",
  city: "Kota Bandung",
  lede: "Kampus ITB Ganesha dalam skala asli: gedung, jalan dan taman dari OpenStreetMap, ribuan pohon.",
  walkNote: "Masuk dari gerbang Jl. Ganesha, setinggi mata",
  aboutNote: "Sejarah, sumbu Tangkuban Parahu, Aula, Salman",
  osm: OSM_CAMPUS,
  looks,
  story: campusStory,
  info: buildingInfo,
  // from the south, over Jl. Ganesha, looking up the Boulevard to the north
  home: { x: 0, y: 40, heading: 18, elevation: 42, zoom: 1 },
  // the main gate on Jl. Ganesha, facing north along the campus's axis
  gate: { x: 0, y: -40, heading: 0 },
  avenues: /Ganesha|Tamansari|Djuanda|Siliwangi|Dayang Sumbi|Boulevard/i,
  // the Bandung basin: Tangkuban Parahu to the north on the campus's axis, Burangrang, Bukit Tunggul,
  // Manglayang, and the southern rim (Malabar, Patuha) far off
  peaks: [
    [2, 17, 1330, 9], [-28, 21, 1300, 6], [-48, 26, 900, 7], [28, 17, 1450, 5], [62, 14, 600, 4], [80, 18, 500, 6],
    [178, 32, 1500, 10], [205, 33, 1300, 8], [150, 30, 1100, 9], [230, 30, 900, 9], [-80, 22, 450, 9], [110, 24, 700, 9]
  ],
  // the horned roof of Aula Barat over the campus's axis to Tangkuban Parahu
  emblem: `<svg class="emblem" viewBox="0 0 120 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
  <path d="M4 30c14-2 26-3 34-9" opacity=".5"/><path d="M82 21c8 6 20 7 34 9" opacity=".5"/>
  <path d="M14 40c16-3 28-9 34-17 3-4 8-9 12-12 4 3 9 8 12 12 6 8 18 14 34 17"/>
  <path d="M24 38l-2 4h76l-2-4"/><path d="M30 42v14M90 42v14M44 42v14M76 42v14M60 42v14"/><path d="M22 56h76"/>
  <path d="M60 11V5"/><path d="M48 26l12-9 12 9"/>
</svg>`
}
