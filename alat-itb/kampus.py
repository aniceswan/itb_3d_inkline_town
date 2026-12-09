#!/usr/bin/env python3
"""Data peta 3D kampus dari OpenStreetMap, untuk peta kampus (src/kampus).

    python3 alat-itb/kampus.py [itb|ub] [berkas.osm]

itb: Kampus ITB Ganesha, Bandung -> src/kampus/data/osm.ts
ub:  Universitas Brawijaya, Malang -> src/kampus/data/ub/osm.ts
(berkas .osm dari https://api.openstreetmap.org/api/0.6/map?bbox=..., lihat CAMPUSES di bawah).
 Satuan meter, sumbu x ke timur dan y ke utara, titik nol di tengah kampus
(LAT0, LON0). Isinya: gedung (tapak, nama, jumlah lantai, jenis), lahan (taman, hutan, air, parkir, lapangan),
jalan dan jalan setapak (untuk digambar dan untuk graf pejalan kaki), sungai, pohon, gerbang dan pintu masuk.
Data peta (c) kontributor OpenStreetMap, ODbL.
"""
import json, math, re, sys, xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CAMPUSES = {
    # the boundary: a closed way by name, or a multipolygon relation by id; `own` names buildings of the campus outside it
    "itb": dict(osm="referensi/osm/itb.osm", out="src/kampus/data/osm.ts", origin=(-6.8912, 107.6104),
                area=(-340.0, -380.0, 340.0, 620.0), boundary="Institut Teknologi Bandung", own=r"ITB|Sasana Budaya Ganesha|Salman",
                title="Kampus ITB Ganesha"),
    # bbox 112.6075,-7.9595,112.6215,-7.9443
    "ub": dict(osm="referensi/osm/ub.osm", out="src/kampus/data/ub/osm.ts", origin=(-7.9519, 112.6145),
               area=(-520.0, -600.0, 520.0, 600.0), boundary=18177367, own=r"\bUB\b|Brawijaya", title="Kampus Universitas Brawijaya, Malang"),
}
KEY = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in CAMPUSES else "itb"
CFG = CAMPUSES[KEY]
args = [a for a in sys.argv[1:] if a not in CAMPUSES]
OSM = Path(args[0]) if args else ROOT / CFG["osm"]
OUT = ROOT / CFG["out"]

LAT0, LON0 = CFG["origin"]
AREA = CFG["area"]      # xmin, ymin, xmax, ymax (m)

t = ET.parse(OSM).getroot()
nodes, node_tags = {}, {}
for n in t.iter("node"):
    lat, lon = float(n.get("lat")), float(n.get("lon"))
    nodes[n.get("id")] = ((lon - LON0) * 111320 * math.cos(math.radians(LAT0)), (lat - LAT0) * 110540)
    tg = {x.get("k"): x.get("v") for x in n.iter("tag")}
    if tg: node_tags[n.get("id")] = tg
ways = []
for w in t.iter("way"):
    tg = {x.get("k"): x.get("v") for x in w.iter("tag")}
    refs = [x.get("ref") for x in w.iter("nd") if x.get("ref") in nodes]
    if len(refs) >= 2: ways.append((w.get("id"), tg, refs))

def inside(p, margin=0.0):
    return AREA[0] - margin <= p[0] <= AREA[2] + margin and AREA[1] - margin <= p[1] <= AREA[3] + margin
def r1(v): return round(v, 1)
def pts(refs): return [nodes[r] for r in refs]
def closed(refs): return len(refs) >= 4 and refs[0] == refs[-1]
def area_of(p):
    return sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2
def centroid(p):
    return (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))
def pip(x, y, poly):
    c = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c
def ring(refs):
    """A closed way as a counter-clockwise ring without its repeated last point."""
    p = pts(refs[:-1])
    return p if area_of(p) > 0 else p[::-1]

# the campus boundary: a named closed way, or a relation's outer ways joined end to end
def joined(parts):
    parts = [list(p) for p in parts]
    out = parts.pop(0)
    while parts:
        for i, p in enumerate(parts):
            if p[0] == out[-1]: out += p[1:]
            elif p[-1] == out[-1]: out += p[::-1][1:]
            else: continue
            parts.pop(i); break
        else: raise SystemExit("batas kampus tidak tersambung")
    return out
if isinstance(CFG["boundary"], int):
    rel = next(r for r in t.iter("relation") if r.get("id") == str(CFG["boundary"]))
    byid = {wid: refs for wid, _, refs in ways}
    outer = [byid[m.get("ref")] for m in rel.iter("member") if m.get("type") == "way" and m.get("role") == "outer"]
    # outer rings each closed on their own (the main campus and small plots): take the largest
    rings = [ring(o) for o in outer if closed(o)] or [ring(joined(outer))]
    campus = max(rings, key=lambda p: abs(area_of(p)))
else:
    campus = next(ring(refs) for _, tg, refs in ways if tg.get("name") == CFG["boundary"] and closed(refs))

def kind_of(tg, name, on_campus):
    b, a = tg.get("building", ""), tg.get("amenity", "")
    n = name.lower()
    if re.search(r"^labtek", n) and not re.search(r"kantin", n): return "kuliah"
    if re.search(r"masjid|mus(h)?[oa]ll?a|surau", n) or a == "place_of_worship" or b == "mosque": return "masjid"
    if re.search(r"perpustakaan|library", n) or a == "library": return "perpustakaan"
    if re.search(r"kantin|food|cafe|kafe|warung|resto|kopi|coffee|makan", n) or a in ("restaurant", "cafe", "fast_food", "food_court"): return "kantin"
    if re.search(r"sasana|sabuga|aula|auditorium|gedung serba guna|gsg|balai", n): return "aula"
    if re.search(r"rektorat|direktorat|kantor|sekretariat|sekre|biro|lppm|wakil rektor|majelis", n) or b == "office": return "kantor"
    if re.search(r"gelanggang|gor\b|olahraga|sport|kolam renang|kolam pemula|lapangan", n) or tg.get("leisure") == "sports_centre": return "olahraga"
    if re.search(r"asrama|kost|kos\b|dorm", n) or b == "dormitory": return "asrama"
    if re.search(r"bank|atm", n) or a in ("bank", "atm") or b == "bank": return "bank"
    if re.search(r"klinik|rumah sakit|puskesmas|poliklinik", n) or a in ("clinic", "hospital", "doctors") or b == "hospital": return "klinik"
    if re.search(r"labtek|gku|oktagon|tvst|kuliah|laborator|lab\b|cas\b|crcs|cibe|annex|teknik|prodi|fakultas|sekolah|fmipa|fitb|ftsl|fti|fsrd|sbm|sith|sf\b|ftmd|fttm|stei|ftmd|program studi|pusat|gedung|comlabs|pau\b", n) or b in ("university", "school", "college"):
        return "kuliah" if on_campus or b in ("university", "college") else "sekolah"
    if b in ("house", "residential", "apartments", "detached", "terrace", "semidetached_house", "dormitory"): return "rumah"
    if b in ("retail", "commercial", "shop", "kiosk") or tg.get("shop"): return "toko"
    if on_campus: return "kampus"
    return "rumah" if b in ("yes", "") else "lain"

# buildings drawn as multipolygon relations (the outline only: courtyards are not cut out)
byid = {wid: refs for wid, _, refs in ways}
shapes = [(wid, tg, refs) for wid, tg, refs in ways if closed(refs)]
for rel in t.iter("relation"):
    tg = {x.get("k"): x.get("v") for x in rel.iter("tag")}
    if "building" not in tg: continue
    outer = [byid[m.get("ref")] for m in rel.iter("member") if m.get("type") == "way" and m.get("role") == "outer" and m.get("ref") in byid]
    if not outer: continue
    rings = [o for o in outer if closed(o)]
    open_parts = [o for o in outer if not closed(o)]
    if open_parts:
        try: rings.append(joined(open_parts))
        except SystemExit: pass
    for k, refs in enumerate(rings):
        shapes.append((rel.get("id") if k == 0 else f"{rel.get('id')}{k}", tg, refs))

buildings = []
for wid, tg, refs in shapes:
    if "building" not in tg or tg.get("building") in ("roof", "construction", "ruins"): continue
    p = ring(refs)
    c = centroid(p)
    if not inside(c) or abs(area_of(p)) < 6: continue
    name = tg.get("name", "")
    on = pip(c[0], c[1], campus) or bool(re.search(CFG["own"], name))
    lv = tg.get("building:levels")
    try: levels = max(1, min(20, int(float(lv)))) if lv else 0
    except ValueError: levels = 0
    h = tg.get("height")
    try: height = float(re.sub(r"[^0-9.]", "", h)) if h else 0
    except ValueError: height = 0
    b = {"id": int(wid), "k": kind_of(tg, name, on), "c": 1 if on else 0, "p": [[r1(x), r1(y)] for x, y in p]}
    if name: b["n"] = name
    if levels: b["l"] = levels
    if height: b["h"] = round(height, 1)
    if tg.get("roof:shape"): b["r"] = tg["roof:shape"]
    if tg.get("amenity"): b["a"] = tg["amenity"]
    buildings.append(b)

# land: parks and lawns, woods, water, parking, pitches (polygons, clipped to those touching the area)
def land_kind(tg):
    if tg.get("natural") == "water" or tg.get("water") or tg.get("landuse") in ("reservoir", "basin"): return "air"
    if tg.get("landuse") == "forest" or tg.get("natural") in ("wood", "scrub"): return "hutan"
    if tg.get("leisure") in ("pitch", "track", "stadium"): return "lapangan"
    if tg.get("leisure") in ("park", "garden", "playground") or tg.get("landuse") in ("grass", "greenfield", "meadow", "village_green", "recreation_ground", "cemetery") or tg.get("natural") == "grassland": return "taman"
    if tg.get("amenity") == "parking" or tg.get("landuse") == "garages": return "parkir"
    if tg.get("landuse") == "construction": return "proyek"
    return None
areas = []
for wid, tg, refs in ways:
    if not closed(refs) or "building" in tg: continue
    k = land_kind(tg)
    if not k: continue
    p = ring(refs)
    if not any(inside(q, 50) for q in p): continue
    a = {"id": int(wid), "k": k, "p": [[r1(x), r1(y)] for x, y in p]}
    if tg.get("name"): a["n"] = tg["name"]
    areas.append(a)

# roads and footpaths: for drawing, and the walkers' graph
WIDTH = {"primary": 12, "primary_link": 8, "secondary": 10, "tertiary": 8, "residential": 6, "unclassified": 6,
         "living_street": 4, "service": 4.5, "pedestrian": 4, "footway": 2.5, "path": 2, "steps": 2.5, "corridor": 2.5,
         "cycleway": 2, "track": 3}
roads = []
for wid, tg, refs in ways:
    hw = tg.get("highway")
    if hw not in WIDTH or tg.get("area") == "yes": continue
    p = pts(refs)
    if not any(inside(q, 30) for q in p): continue
    w = WIDTH[hw]
    if tg.get("width"):
        try: w = float(re.sub(r"[^0-9.]", "", tg["width"]))
        except ValueError: pass
    road = {"id": int(wid), "k": hw, "w": w, "p": [[r1(x), r1(y)] for x, y in p], "q": [int(r) for r in refs]}
    if tg.get("name"): road["n"] = tg["name"]
    if tg.get("covered") == "yes" or hw == "corridor": road["c"] = 1
    roads.append(road)
# Boulevard ITB: the main axis (ITB only) from the gate on Jl. Ganesha north to the Campus Center (a footpath OSM leaves unnamed)
for r in roads if KEY == "itb" else []:
    xs = [q[0] for q in r["p"]]
    if r["k"] in ("footway", "pedestrian") and max(abs(x) for x in xs) < 8 and not r.get("n"): r["n"] = "Boulevard ITB"

rivers = []
for wid, tg, refs in ways:
    if tg.get("waterway") in ("river", "stream", "canal"):
        p = pts(refs)
        if any(inside(q, 30) for q in p):
            rivers.append({"n": tg.get("name", ""), "w": 14 if tg["waterway"] == "river" else 3, "p": [[r1(x), r1(y)] for x, y in p]})

trees = [[r1(nodes[i][0]), r1(nodes[i][1])] for i, tg in node_tags.items() if tg.get("natural") == "tree" and inside(nodes[i])]
gates = []
for i, tg in node_tags.items():
    if not inside(nodes[i]): continue
    if tg.get("barrier") in ("gate", "lift_gate", "entrance") or tg.get("entrance") in ("main", "yes", "service") and tg.get("name"):
        g = {"x": r1(nodes[i][0]), "y": r1(nodes[i][1]), "q": int(i), "k": tg.get("barrier") or "entrance"}
        if tg.get("name"): g["n"] = tg["name"]
        gates.append(g)
entrances = [{"x": r1(nodes[i][0]), "y": r1(nodes[i][1]), "q": int(i)} for i, tg in node_tags.items() if "entrance" in tg and inside(nodes[i])]

data = {
    "origin": {"lat": LAT0, "lon": LON0}, "area": list(AREA),
    "campus": [[r1(x), r1(y)] for x, y in campus],
    "buildings": buildings, "areas": areas, "roads": roads, "rivers": rivers, "trees": trees, "gates": gates, "entrances": entrances,
}
OUT.parent.mkdir(parents=True, exist_ok=True)
text = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
OUT.write_text(f"""/**
 * {CFG["title"]} dan sekitarnya dari OpenStreetMap (c) kontributor OpenStreetMap, ODbL.
 * Dibuat oleh `alat-itb/kampus.py {KEY}`: jangan diedit tangan, jalankan ulang skripnya.
 * Satuan meter; x ke timur, y ke utara; titik nol di tengah kampus.
 */
import type {{ OsmCampus }} from "{'../types.ts' if KEY == 'itb' else '../../types.ts'}"

export const OSM_CAMPUS: OsmCampus = JSON.parse({json.dumps(text, ensure_ascii=False)})
""")
from collections import Counter
print("gedung", len(buildings), Counter(b["k"] for b in buildings).most_common(), "kampus", sum(b["c"] for b in buildings))
print("lahan", len(areas), Counter(a["k"] for a in areas).most_common(), "jalan", len(roads), "sungai", len(rivers),
      "pohon", len(trees), "gerbang", len(gates), "pintu", len(entrances), "->", OUT, round(OUT.stat().st_size / 1024), "KiB")
