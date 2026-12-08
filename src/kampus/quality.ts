/** Pilihan kualitas grafis: resolusi gambar (supersampling), detail pohon, orang 3D, lampu malam. */
export type QualityId = "hemat" | "seimbang" | "tinggi" | "ultra"

export interface Quality {
  readonly id: QualityId
  readonly label: string
  readonly note: string
  /** Piksel gambar per piksel CSS, dari rasio piksel layar. */
  readonly resolution: (dpr: number) => number
  /** Sisi tajuk pohon, dan ragam bentuk pohon. */
  readonly treeSides: number
  readonly treeVariety: boolean
  /** Orang yang paling banyak digambar 3D sekaligus. */
  readonly people3d: number
  /** Jendela menyala di malam hari, kota di sekitar kampus. */
  readonly lights: boolean
  readonly surroundings: boolean
}

export const qualities: Record<QualityId, Quality> = {
  hemat: {
    id: "hemat", label: "Hemat", note: "Tablet atau laptop lama: resolusi layar biasa, pohon sederhana.",
    resolution: (dpr) => Math.min(dpr, 1.25), treeSides: 6, treeVariety: false, people3d: 80, lights: false, surroundings: false
  },
  seimbang: {
    id: "seimbang", label: "Seimbang", note: "Tajam di layar retina, lampu malam, orang 3D secukupnya.",
    resolution: (dpr) => Math.min(dpr, 2), treeSides: 9, treeVariety: true, people3d: 220, lights: true, surroundings: true
  },
  tinggi: {
    id: "tinggi", label: "Tinggi", note: "Supersampling 1,5×: garis dan tepi halus saat di-zoom; pohon beragam, lebih banyak orang 3D.",
    resolution: (dpr) => Math.min(dpr * 1.5, 3), treeSides: 14, treeVariety: true, people3d: 450, lights: true, surroundings: true
  },
  ultra: {
    id: "ultra", label: "Ultra", note: "Supersampling 2× untuk kartu grafis kuat dan tangkapan layar.",
    resolution: (dpr) => Math.min(dpr * 2, 4), treeSides: 18, treeVariety: true, people3d: 800, lights: true, surroundings: true
  }
}

const KEY = "tinta-ganesha/kualitas"
/** Pilihan tersimpan, atau tebakan: Seimbang untuk layar sentuh dan perangkat kecil, Tinggi untuk komputer. */
export function savedQuality(): QualityId {
  const url = new URLSearchParams(location.search).get("kualitas")
  if (url && url in qualities) return url as QualityId
  try {
    const saved = localStorage.getItem(KEY)
    if (saved && saved in qualities) return saved as QualityId
  } catch {
    // storage may be off
  }
  const touch = matchMedia("(pointer: coarse)").matches
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  return touch || memory <= 4 ? "seimbang" : "tinggi"
}
export function saveQuality(id: QualityId) {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // storage may be off
  }
}
