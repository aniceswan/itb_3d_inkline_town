/** Data kampus dari OpenStreetMap (lihat `alat-itb/kampus.py`). Meter; x ke timur, y ke utara. */
export type Xy = readonly [number, number]

/** Jenis gedung, seperti yang dipakai simulasi dan legenda. */
export type BuildingKind =
  | "kuliah" | "kampus" | "kantin" | "masjid" | "perpustakaan" | "kantor" | "aula" | "olahraga"
  | "asrama" | "bank" | "klinik" | "sekolah" | "rumah" | "toko" | "lain"

export interface OsmBuilding {
  readonly id: number
  /** Nama, kalau ada. */
  readonly n?: string
  readonly k: BuildingKind
  /** 1 di kampus ITB (atau milik ITB: Sabuga, Salman). */
  readonly c: 0 | 1
  /** Jumlah lantai dan tinggi (m), kalau tercatat. */
  readonly l?: number
  readonly h?: number
  readonly r?: string
  readonly a?: string
  /** Tapak: cincin berlawanan arah jarum jam, tanpa titik ulang. */
  readonly p: ReadonlyArray<Xy>
}

export type AreaKind = "taman" | "hutan" | "air" | "parkir" | "lapangan" | "proyek"
export interface OsmArea {
  readonly id: number
  readonly k: AreaKind
  readonly n?: string
  readonly p: ReadonlyArray<Xy>
}

export interface OsmRoad {
  readonly id: number
  /** Kelas jalan OSM (highway=*). */
  readonly k: string
  readonly n?: string
  /** Lebar (m). */
  readonly w: number
  readonly p: ReadonlyArray<Xy>
  /** Id titik OSM tiap titiknya: titik yang sama menyambung jalan-jalan menjadi satu jaringan. */
  readonly q: ReadonlyArray<number>
  /** 1 untuk selasar beratap. */
  readonly c?: 1
}

export interface OsmCampus {
  readonly origin: { readonly lat: number; readonly lon: number }
  /** xmin, ymin, xmax, ymax (m). */
  readonly area: readonly [number, number, number, number]
  readonly campus: ReadonlyArray<Xy>
  readonly buildings: ReadonlyArray<OsmBuilding>
  readonly areas: ReadonlyArray<OsmArea>
  readonly roads: ReadonlyArray<OsmRoad>
  readonly rivers: ReadonlyArray<{ readonly n: string; readonly w: number; readonly p: ReadonlyArray<Xy> }>
  readonly trees: ReadonlyArray<Xy>
  readonly gates: ReadonlyArray<{ readonly x: number; readonly y: number; readonly q: number; readonly k: string; readonly n?: string }>
  readonly entrances: ReadonlyArray<{ readonly x: number; readonly y: number; readonly q: number }>
}
