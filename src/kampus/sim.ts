/**
 * Simulasi sehari-hari kampus ITB Ganesha. Tiap orang punya rencana harian (datang lewat jalan kota, kuliah di
 * Labtek/GKU/gedung prodinya, makan siang di kantin, salat di Masjid Salman, ke perpustakaan, kegiatan himpunan,
 * lalu pulang) dan berjalan di jaringan jalan setapak OSM dengan kecepatan jalan kaki yang sebenarnya.
 * Waktu dalam detik sejak Senin 00:00; semua acak berbenih, jadi simulasi yang sama selalu berjalan sama.
 */
import type { PersonDress } from "../render/art.ts"
import type { Building, Campus } from "./campus.ts"
import { inside, seeded } from "./geo.ts"
import { dressOf, nameOf, prodis, type Prodi, type Role } from "./people.ts"
import type { Xy } from "./types.ts"
import type { WalkGraph } from "./walk.ts"

export const DAY = 86400
export const dayNames = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
export const clockText = (time: number) => {
  const t = ((time % DAY) + DAY) % DAY, h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60)
  return `${String(h).padStart(2, "0")}.${String(m).padStart(2, "0")}`
}
export const dayText = (time: number) => dayNames[Math.floor(time / DAY) % 7]!

/** Satu kegiatan dalam rencana harian: tiba di `place` pada menit `at` (dari tengah malam). */
export interface Plan {
  readonly at: number
  /** Gedung tujuan, atau null untuk pulang (atau ke tempat terbuka `spot`). */
  readonly place: number | null
  readonly label: string
  /** Tempat terbuka (taman, lapangan): titiknya dan titik jaringan terdekat. */
  readonly spot?: Spot
}
export interface Spot {
  readonly at: Xy
  readonly node: number
  readonly name: string
}

export interface Person {
  readonly id: number
  readonly name: string
  readonly role: Role
  readonly prodi: Prodi | null
  /** Gedung asal: kantor dosen/tendik, gedung prodi mahasiswa. */
  readonly home: number | null
  readonly dress: PersonDress
  /** Kecepatan jalan (m/s) dan geser ke samping di jalan (m), supaya tak berjalan berimpitan. */
  readonly speed: number
  readonly lane: number
  /** Dari jalan mana ia datang dan pulang (indeks `WalkGraph.sources`). */
  readonly source: number
  plan: Array<Plan>
  step: number
  state: "luar" | "jalan" | "di" | "jaga" | "santai"
  x: number
  y: number
  heading: number
  /** Gedung tempatnya berada (di) atau yang dituju (jalan). */
  at: number | null
  doing: string
  path: Array<Xy>
  leg: number
  travelled: number
  /** Jarak yang ditempuh hari ini (m). */
  walked: number
}

export interface Places {
  readonly classrooms: ReadonlyArray<Building>
  readonly canteens: ReadonlyArray<Building>
  readonly mosque: Building | null
  readonly prayer: ReadonlyArray<Building>
  readonly library: Building | null
  readonly clubs: ReadonlyArray<Building>
  readonly sport: ReadonlyArray<Building>
  readonly offices: ReadonlyArray<Building>
  readonly visits: ReadonlyArray<Building>
  /** Tempat bersantai di taman dan lapangan kampus. */
  readonly spots: ReadonlyArray<Spot>
}

export function findPlaces(campus: Campus, graph: WalkGraph): Places {
  const usable = campus.buildings.filter((b) => graph.doors.has(b.id))
  const named = (re: RegExp) => usable.filter((b) => re.test(b.name))
  const onCampus = usable.filter((b) => b.campus)
  const classrooms = onCampus.filter((b) => b.style === "labtek" || /GKU|Oktagon|TVST|Gedung kuliah|Basic Science|Kuliah/i.test(b.name) || (b.kind === "kuliah" && b.area > 900 && b.levels >= 2))
  const canteens = usable.filter((b) => (b.kind === "kantin" && (b.campus || b.area > 60)) || /Campus Center|Salman Business/i.test(b.name))
  const mosque = named(/Masjid Salman/)[0] ?? null
  const prayer = usable.filter((b) => b.kind === "masjid")
  const library = named(/Perpustakaan Pusat/)[0] ?? null
  const clubs = onCampus.filter((b) => /HMS|Campus Center|Student Corner|Sekretariat|KMPN|Amphi|Bioskop|Selasar|Ruang Inspirasi|Galeri/i.test(b.name))
  const sport = usable.filter((b) => b.kind === "olahraga" || /Sasana Budaya/i.test(b.name))
  const offices = onCampus.filter((b) => b.kind === "kantor" || (b.kind === "kampus" && b.area > 300) || /Information Centre|Administration|LPIK|CADL|LAPI/i.test(b.name))
  const visits = [...named(/Aula (Barat|Timur)|Sasana Budaya|Galeri Soemardja|Information Centre/), ...(mosque ? [mosque] : []), ...(library ? [library] : [])]
  const spots: Array<Spot> = []
  const random = seeded(77)
  for (const a of campus.data.areas) {
    if (a.k !== "taman" && a.k !== "lapangan") continue
    const xs = a.p.map((q) => q[0]), ys = a.p.map((q) => q[1])
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2
    const named = a.n && !/^Taman$|Parkir|Lapangan (Tennis|Basket)/i.test(a.n)
    if (!inside(cx, cy, campus.data.campus) && !/Taman Ganesha|Taman Masjid Salman|Saraga/i.test(a.n ?? "")) continue
    const size = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))
    const count = Math.min(6, Math.max(1, Math.round(size / 1500)))
    for (let k = 0, tries = 0; k < count && tries < 60; tries++) {
      const x = Math.min(...xs) + random() * (Math.max(...xs) - Math.min(...xs)), y = Math.min(...ys) + random() * (Math.max(...ys) - Math.min(...ys))
      if (!inside(x, y, a.p) || campus.buildings.some((b) => inside(x, y, b.footprint)) || campus.data.areas.some((w) => w.k === "air" && inside(x, y, w.p))) continue
      const node = graph.nearestNode(x, y, 80)
      if (node === null || Math.hypot(graph.points[node]![0] - x, graph.points[node]![1] - y) > 30) continue
      spots.push({ at: [x, y], node, name: named ? a.n! : a.k === "lapangan" ? "lapangan kampus" : "taman kampus" })
      k++
    }
  }
  return { classrooms, canteens, mosque, prayer, library, clubs, sport, offices, visits, spots }
}

const nearishSpot = (random: () => number, list: ReadonlyArray<Spot>, x: number, y: number) => {
  let best = list[Math.floor(random() * list.length)]!
  for (let i = 1; i < 3; i++) {
    const c = list[Math.floor(random() * list.length)]!
    if (Math.hypot(c.at[0] - x, c.at[1] - y) < Math.hypot(best.at[0] - x, best.at[1] - y)) best = c
  }
  return best
}
const pick = <T>(random: () => number, list: ReadonlyArray<T>): T => list[Math.floor(random() * list.length)]!
/** Yang terdekat ke (x, y) di antara `count` pilihan acak: orang cenderung ke kantin atau musala yang dekat. */
const nearish = (random: () => number, list: ReadonlyArray<Building>, x: number, y: number, count = 3) => {
  let best = pick(random, list)
  for (let i = 1; i < count; i++) {
    const c = pick(random, list)
    if (Math.hypot(c.centre[0] - x, c.centre[1] - y) < Math.hypot(best.centre[0] - x, best.centre[1] - y)) best = c
  }
  return best
}

export interface SimOptions {
  readonly people?: number
  readonly seed?: number
  /** Mulai (detik sejak Senin 00:00). */
  readonly start?: number
}

export class CampusSim {
  readonly people: Array<Person> = []
  readonly places: Places
  readonly occupancy = new Map<number, number>()
  time: number
  private day: number
  private readonly seed: number
  readonly campus: Campus
  readonly graph: WalkGraph
  private readonly homes: Map<string, Array<Building>> = new Map()

  constructor(campus: Campus, graph: WalkGraph, options: SimOptions = {}) {
    this.campus = campus
    this.graph = graph
    this.seed = options.seed ?? 1920
    this.time = options.start ?? 6.5 * 3600
    this.day = Math.floor(this.time / DAY)
    this.places = findPlaces(campus, graph)
    const random = seeded(this.seed)
    const count = options.people ?? 2400
    for (const p of prodis) {
      const found = p.home ? this.places.classrooms.concat(campus.buildings.filter((b) => b.campus && graph.doors.has(b.id))).filter((b) => p.home!.test(b.name)) : []
      this.homes.set(p.name, [...new Set(found)])
    }
    const totalWeight = graph.sources.reduce((s, x) => s + x.weight, 0)
    const sourceOf = () => {
      let r = random() * totalWeight
      for (let i = 0; i < graph.sources.length; i++) if ((r -= graph.sources[i]!.weight) <= 0) return i
      return 0
    }
    const gates = this.guardPosts()
    for (let id = 0; id < count; id++) {
      const r = random()
      const role: Role = id < gates.length ? "satpam" : r < 0.8 ? "mahasiswa" : r < 0.88 ? "dosen" : r < 0.95 ? "tendik" : "pengunjung"
      const prodi = role === "mahasiswa" || role === "dosen" ? pick(random, prodis) : null
      const homes = prodi ? this.homes.get(prodi.name)! : []
      const home = role === "satpam" || role === "pengunjung" ? null
        : homes.length && random() < 0.85 ? pick(random, homes).id
        : role === "tendik" && this.places.offices.length ? pick(random, this.places.offices).id
        : pick(random, this.places.classrooms).id
      const person: Person = {
        id, name: nameOf(random, role), role, prodi, home, dress: dressOf(random, role, prodi?.faculty),
        speed: role === "pengunjung" ? 1.05 + random() * 0.2 : 1.2 + random() * 0.35, lane: (random() - 0.5) * 2.2, source: sourceOf(),
        plan: [], step: 0, state: "luar", x: 0, y: 0, heading: 0, at: null, doing: "Di luar kampus", path: [], leg: 0, travelled: 0, walked: 0
      }
      if (role === "satpam") {
        const g = gates[id]!
        person.state = "jaga"
        person.x = g[0]
        person.y = g[1]
        person.heading = random() * Math.PI * 2
        person.doing = "Berjaga di gerbang"
      }
      this.people.push(person)
    }
    this.planAll()
    // the morning before the start: let it play out quickly so the campus is as it would be
    const from = this.day * DAY + 5 * 3600
    if (this.time > from) {
      const end = this.time
      this.time = from
      while (this.time < end) this.step(Math.min(20, end - this.time))
    }
  }

  /** Gerbang di tepi kampus (tempat satpam berjaga). */
  private guardPosts(): Array<Xy> {
    const out: Array<Xy> = []
    for (const g of this.campus.data.gates) {
      if (!inside(g.x, g.y, this.campus.data.campus)) continue
      if (out.some((p) => Math.hypot(p[0] - g.x, p[1] - g.y) < 40)) continue
      out.push([g.x + 2, g.y + 1.5])
    }
    return out.slice(0, 14)
  }

  private planAll() {
    for (const p of this.people) {
      if (p.state === "jaga") continue
      p.plan = this.planDay(p, this.day)
      p.step = 0
      p.walked = 0
    }
  }

  /** Rencana satu hari seseorang (menit sejak tengah malam). */
  planDay(p: Person, day: number): Array<Plan> {
    const random = seeded(this.seed * 7919 + day * 104729 + p.id * 31)
    const weekday = day % 7, friday = weekday === 4, weekend = weekday >= 5
    const P = this.places
    const out: Array<Plan> = []
    const home = p.home !== null ? this.campus.byId.get(p.home)! : null
    const near = home ? home.centre : ([0, 0] as Xy)
    const muslim = random() < 0.85
    const go = (at: number, b: Building | null | undefined, label: string) => {
      if (!b) return
      out.push({ at: Math.round(at), place: b.id, label })
    }
    const outside = (at: number, label: (name: string) => string) => {
      if (!P.spots.length) return
      const spot = nearishSpot(random, P.spots, near[0], near[1])
      out.push({ at: Math.round(at), place: null, label: label(spot.name), spot })
    }
    const lunch = (at: number) => {
      if (muslim && P.mosque && random() < (friday ? 0.9 : 0.45)) {
        go(friday ? 11 * 60 + 45 : at, friday ? P.mosque : random() < 0.75 ? P.mosque : nearish(random, P.prayer, near[0], near[1]), friday ? "Salat Jumat" : "Salat Zuhur")
        at = friday ? 12 * 60 + 40 : at + 20 + random() * 10
      }
      go(at, nearish(random, P.canteens, near[0], near[1]), "Makan siang")
      if (random() < 0.3) {
        outside(at + 35 + random() * 10, (n) => `Mengobrol di ${n}`)
        return at + 60 + random() * 20
      }
      return at + 30 + random() * 25
    }
    switch (p.role) {
      case "mahasiswa": {
        if (random() > (weekend ? (weekday === 5 ? 0.22 : 0.08) : 0.93)) return []
        if (weekend) {
          const arrive = 8 * 60 + random() * 300
          go(arrive, random() < 0.4 ? pick(random, P.clubs.length ? P.clubs : P.classrooms) : random() < 0.5 ? P.library : pick(random, P.sport.length ? P.sport : P.clubs), random() < 0.5 ? "Kegiatan unit & himpunan" : "Belajar bersama")
          if (random() < 0.3) outside(arrive + 100, (n) => `Mengobrol di ${n}`)
          if (arrive < 11 * 60) lunch(12 * 60 + random() * 30)
          out.push({ at: Math.round(Math.max(arrive + 90, 13 * 60 + random() * 300)), place: null, label: "Pulang" })
          break
        }
        // class slots (ITB: one credit 50 minutes; most classes 2 credits)
        const slots = friday ? [7 * 60, 9 * 60, 13 * 60 + 30, 15 * 60 + 30] : [7 * 60, 9 * 60, 11 * 60, 13 * 60, 15 * 60]
        const chosen = slots.filter(() => random() < 0.5)
        if (chosen.length === 0) chosen.push(pick(random, slots))
        let t = chosen[0]! - 15 - random() * 50
        let lunched = false
        for (const s of chosen) {
          if (!lunched && s >= 12 * 60 + 30 && t < 12 * 60 + 30) {
            t = lunch(Math.max(t, 11 * 60 + 50))
            lunched = true
          } else if (s - t > 75) {
            // a gap: the library, the canteen, the student centre or the faculty
            const g = random()
            if (g < 0.25) go(t + 5, P.library, "Belajar di perpustakaan")
            else if (g < 0.45) outside(t + 5, (n) => `Bersantai di ${n}`)
            else if (g < 0.6) go(t + 5, nearish(random, P.canteens, near[0], near[1]), "Ngopi & mengerjakan tugas")
            else if (g < 0.7 && P.clubs.length) go(t + 5, pick(random, P.clubs), "Di sekretariat himpunan")
            else go(t + 5, home, "Di gedung prodi")
          }
          const room = random() < 0.5 && home ? home : nearish(random, P.classrooms, near[0], near[1], 2)
          go(s, room, s >= 11 * 60 && s < 12 * 60 ? "Kuliah (1 SKS)" : random() < 0.25 ? "Praktikum" : "Kuliah")
          t = s + (s === 11 * 60 ? 50 : 100)
        }
        if (!lunched && t < 13 * 60 + 30 && t > 11 * 60 + 20) t = lunch(t + 5)
        if (muslim && P.mosque && t > 15 * 60 && t < 16 * 60 + 30 && random() < 0.3) {
          go(t + 5, P.mosque, "Salat Asar")
          t += 25
        }
        const after = random()
        if (after < 0.3) t += 5
        else if (after < 0.45) {
          outside(t + 5, (n) => (random() < 0.5 ? `Diskusi kelompok di ${n}` : `Mengobrol di ${n}`))
          t += 40 + random() * 60
        } else if (after < 0.7) {
          go(t + 5, random() < 0.5 && P.clubs.length ? pick(random, P.clubs) : P.library, random() < 0.5 ? "Rapat himpunan" : "Mengerjakan tugas")
          t += 60 + random() * 90
        } else {
          go(t + 5, random() < 0.45 && P.sport.length ? pick(random, P.sport) : P.clubs.length ? pick(random, P.clubs) : home, random() < 0.45 ? "Latihan unit kegiatan" : "Kegiatan unit mahasiswa")
          t = Math.max(t + 90, 18 * 60 + random() * 180)
        }
        out.push({ at: Math.round(Math.min(t, 22 * 60)), place: null, label: "Pulang" })
        break
      }
      case "dosen":
      case "tendik": {
        if (weekend && random() > 0.06) return []
        const arrive = (p.role === "tendik" ? 7 * 60 : 7 * 60 + 15) + random() * (p.role === "tendik" ? 45 : 75)
        go(arrive, home, p.role === "dosen" ? "Di ruang dosen" : "Bekerja di kantor")
        let t = arrive + 30
        if (p.role === "dosen") {
          const teaches = [9 * 60, 13 * 60 + (friday ? 30 : 0)].filter(() => random() < 0.55)
          for (const s of teaches) {
            if (s > 12 * 60 && t < 12 * 60) t = lunch(11 * 60 + 55)
            go(s - 5, random() < 0.6 && home ? home : nearish(random, P.classrooms, near[0], near[1], 2), "Mengajar")
            go(s + 100, home, random() < 0.5 ? "Bimbingan mahasiswa" : "Meneliti di laboratorium")
            t = s + 100
          }
        }
        if (t < 12 * 60) t = lunch(11 * 60 + 55 + random() * 10)
        if (home && out[out.length - 1]?.place !== home.id) go(t + 5, home, p.role === "dosen" ? "Di ruang dosen" : "Bekerja di kantor")
        if (muslim && P.mosque && random() < 0.3) go(15 * 60 + 10, P.mosque, "Salat Asar")
        out.push({ at: Math.round((p.role === "tendik" ? 16 * 60 : 15 * 60 + 30) + random() * 120), place: null, label: "Pulang" })
        break
      }
      case "pengunjung": {
        if (random() > (weekend ? 0.75 : 0.35)) return []
        const arrive = 8 * 60 + random() * 7 * 60
        const visit = P.visits.length ? pick(random, P.visits) : P.mosque
        go(arrive, visit, visit && /Masjid/.test(visit.name) ? "Berkunjung ke Masjid Salman" : visit && /Perpustakaan/.test(visit.name) ? "Membaca di perpustakaan" : "Menghadiri acara")
        if (random() < 0.4) go(arrive + 60 + random() * 60, pick(random, P.canteens), "Jajan")
        else if (random() < 0.5) outside(arrive + 60 + random() * 40, (n) => `Jalan-jalan di ${n}`)
        out.push({ at: Math.round(arrive + 90 + random() * 120), place: null, label: "Pulang" })
        break
      }
      case "satpam":
        break
    }
    // in order, each at least a minute after the one before
    for (let i = 1; i < out.length; i++) if (out[i]!.at <= out[i - 1]!.at) out[i] = { ...out[i]!, at: out[i - 1]!.at + 1 }
    return out
  }

  /** Detik yang perlu untuk berjalan dari posisinya ke tujuan, kira-kira. */
  private estimate(p: Person, place: number | null, spot?: Spot) {
    const [x, y] = this.origin(p)
    const [tx, ty] = spot ? spot.at : place === null ? this.graph.points[this.graph.sources[p.source]!.node]! : this.graph.doors.get(place)!.at
    return (Math.hypot(tx - x, ty - y) * 1.35) / p.speed + 30
  }
  private origin(p: Person): Xy {
    if (p.state === "di" && p.at !== null) return this.graph.doors.get(p.at)!.at
    if (p.state === "luar") return this.graph.points[this.graph.sources[p.source]!.node]!
    return [p.x, p.y]
  }

  private depart(p: Person, plan: Plan) {
    const g = this.graph
    const from = p.state === "di" && p.at !== null ? g.doors.get(p.at)! : null
    const start: Xy = from ? from.at : this.origin(p)
    const fromNode = from ? from.node : p.state === "luar" ? g.sources[p.source]!.node : g.nearestNode(p.x, p.y) ?? g.sources[p.source]!.node
    const door = plan.place === null ? null : g.doors.get(plan.place)!
    const toNode = door ? door.node : plan.spot ? plan.spot.node : g.sources[p.source]!.node
    if (p.state === "di" && p.at !== null) this.occupancy.set(p.at, (this.occupancy.get(p.at) ?? 1) - 1)
    const nodes = g.path(fromNode, toNode)
    const path: Array<Xy> = [start, ...nodes.map((i) => g.points[i]!)]
    if (door) path.push(door.at)
    else if (plan.spot) {
      // a place in a circle round the spot, to stand and talk facing its middle
      const a = (p.id * 2.399) % (Math.PI * 2), r = 1.1 + (p.id % 3) * 0.5
      path.push([plan.spot.at[0] + Math.cos(a) * r, plan.spot.at[1] + Math.sin(a) * r])
    }
    p.path = path.filter((q, i) => i === 0 || Math.hypot(q[0] - path[i - 1]![0], q[1] - path[i - 1]![1]) > 0.01)
    p.leg = 0
    p.travelled = 0
    p.state = "jalan"
    p.at = plan.place
    p.doing = plan.spot ? `Menuju ${plan.spot.name}` : plan.place === null ? "Pulang" : `Menuju ${this.campus.byId.get(plan.place)!.label}`
    p.x = start[0]
    p.y = start[1]
  }

  private arrive(p: Person, plan: Plan) {
    if (plan.spot) {
      p.state = "santai"
      p.at = null
      p.doing = plan.label
      p.heading = Math.atan2(plan.spot.at[1] - p.y, plan.spot.at[0] - p.x)
    } else if (plan.place === null) {
      p.state = "luar"
      p.at = null
      p.doing = "Di luar kampus"
    } else {
      p.state = "di"
      p.at = plan.place
      p.doing = plan.label
      this.occupancy.set(plan.place, (this.occupancy.get(plan.place) ?? 0) + 1)
    }
    p.path = []
  }

  /** Majukan simulasi `dt` detik. */
  step(dt: number) {
    this.time += dt
    const day = Math.floor(this.time / DAY)
    if (day !== this.day) {
      this.day = day
      this.planAll()
    }
    const minute = (this.time - day * DAY) / 60
    for (const p of this.people) {
      if (p.state === "jaga") continue
      let budget = dt
      for (let guard = 0; guard < 8; guard++) {
        if (p.state === "jalan") {
          budget = this.walk(p, budget)
          if (p.state === "jalan") break
          continue
        }
        const next = p.plan[p.step]
        if (!next) break
        if (next.place !== null && next.place === p.at && p.state === "di") {
          // already there: the next thing happens in the same building
          if (minute >= next.at - 1) {
            p.doing = next.label
            p.step++
            continue
          }
          break
        }
        if (minute * 60 < next.at * 60 - this.estimate(p, next.place, next.spot)) break
        if (p.state === "luar" && next.place === null && !next.spot) {
          p.step++
          continue
        }
        this.depart(p, next)
        p.step++
      }
    }
  }

  /** Berjalan sejauh waktu `budget` detik; sisa waktunya kalau sampai. */
  private walk(p: Person, budget: number): number {
    let d = budget * p.speed
    while (d > 0 && p.leg + 1 < p.path.length) {
      const a = p.path[p.leg]!, b = p.path[p.leg + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1])
      const left = l - p.travelled
      if (d < left) {
        p.travelled += d
        p.walked += d
        d = 0
        const t = p.travelled / l, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l
        p.x = a[0] + (b[0] - a[0]) * t + nx * p.lane
        p.y = a[1] + (b[1] - a[1]) * t + ny * p.lane
        p.heading = Math.atan2(b[1] - a[1], b[0] - a[0])
        return 0
      }
      d -= left
      p.walked += left
      p.leg++
      p.travelled = 0
    }
    const end = p.path[p.path.length - 1]
    if (end) {
      p.x = end[0]
      p.y = end[1]
    }
    const plan = p.plan[p.step - 1]
    this.arrive(p, plan ?? { at: 0, place: null, label: "Pulang" })
    return d / p.speed
  }

  /** Hitungan untuk papan informasi. */
  counts() {
    const out = { kampus: 0, jalan: 0, santai: 0, gedung: 0, mahasiswa: 0, dosen: 0, tendik: 0, pengunjung: 0, satpam: 0 }
    for (const p of this.people) {
      if (p.state === "luar") continue
      out.kampus++
      out[p.role]++
      if (p.state === "jalan") out.jalan++
      else if (p.state === "santai") out.santai++
      else if (p.state === "di") out.gedung++
    }
    return out
  }

  /** Yang sedang di dalam gedung `id`. */
  inside(id: number) {
    return this.people.filter((p) => p.state === "di" && p.at === id)
  }
}
