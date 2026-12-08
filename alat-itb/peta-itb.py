#!/usr/bin/env python3
"""Peta kampus ITB Ganesha untuk game, dari data OpenStreetMap.

    python3 alat-itb/peta-itb.py [referensi/osm/itb.osm]

Menulis src/game/world/itb-land-data.ts: peta karakter 128x128 (satu petak = 7 m, skala yang sama dengan
orang dan gedung di game; utara ke
atas pada peta teks; di game utara ada di kanan atas layar) dan posisi balai kota (Aula Barat).

Karakter:  .  tanah kosong     r  jalan (sudah jadi)     w  air
           F  hutan rapat      p  taman (pohon jarang)   k  lereng berbatu (calon batu/bijih, berpohon)
Data peta (c) kontributor OpenStreetMap, ODbL.
"""
import math, sys, xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OSM = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "referensi/osm/itb.osm"
OUT = ROOT / "src/game/world/itb-land-data.ts"

GRID, CELL = 64, 14.0
HALL = 3                                # balai kota game kota: 3x3 petak
S = 14.0 / CELL                         # dari ukuran lama (14 m/petak) ke yang baru
LAT0, LON0 = -6.8912, 107.6104          # titik acuan (tengah kampus)
XMIN, YMAX = -500.0, 546.0              # meter dari titik acuan: tepi barat dan utara peta

t = ET.parse(OSM).getroot()
nodes = {n.get("id"): (float(n.get("lat")), float(n.get("lon"))) for n in t.iter("node")}
def xy(ll): return ((ll[1] - LON0) * 111320 * math.cos(math.radians(LAT0)), (ll[0] - LAT0) * 110540)
ways = []
for w in t.iter("way"):
    tags = {x.get("k"): x.get("v") for x in w.iter("tag")}
    pts = [xy(nodes[n.get("ref")]) for n in w.iter("nd") if n.get("ref") in nodes]
    if len(pts) >= 2: ways.append((tags, pts))

def cell(p): return ((p[0] - XMIN) / CELL, (YMAX - p[1]) / CELL)   # (x ke timur, y ke selatan), kontinu
def inside(x, y): return 0 <= x < GRID and 0 <= y < GRID
grid = [["."] * GRID for _ in range(GRID)]
def put(x, y, ch, over=".pkF"):
    if inside(x, y) and grid[y][x] in over: grid[y][x] = ch

def polygon_cells(pts, min_cover=0.5):
    """Petak yang titik tengahnya (dan cukup banyak sampelnya) di dalam poligon."""
    poly = [cell(p) for p in pts]
    def pip(x, y):
        c = False
        for i in range(len(poly)):
            (x1, y1), (x2, y2) = poly[i], poly[i - 1]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
        return c
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]
    for y in range(max(0, int(min(ys))), min(GRID, int(max(ys)) + 1)):
        for x in range(max(0, int(min(xs))), min(GRID, int(max(xs)) + 1)):
            hits = sum(pip(x + a, y + b) for a in (0.25, 0.75) for b in (0.25, 0.75))
            if hits / 4 >= min_cover: yield x, y

def line_cells(pts, width=0):
    """Petak yang dilalui garis, tersambung 4 arah (tanpa loncatan diagonal)."""
    out = []
    for a, b in zip(pts, pts[1:]):
        (x0, y0), (x1, y1) = cell(a), cell(b)
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) * 4))
        prev = None
        for i in range(n + 1):
            c = (int(x0 + (x1 - x0) * i / n), int(y0 + (y1 - y0) * i / n))
            if prev and c[0] != prev[0] and c[1] != prev[1]: out.append((c[0], prev[1]))
            out.append(c); prev = c
    if width:
        out = [(x + dx, y + dy) for x, y in out for dx in range(-width, width + 1) for dy in range(-width, width + 1) if abs(dx) + abs(dy) <= width]
    return out

# 1) hijau: hutan rapat, lalu taman
FOREST = lambda tg: tg.get("landuse") == "forest" or tg.get("natural") == "wood"
PARK = lambda tg: tg.get("leisure") in ("park", "garden") or tg.get("landuse") in ("grass", "greenfield", "meadow", "allotments")
for tg, p in ways:
    if p[0] == p[-1] and PARK(tg) and not FOREST(tg):
        for x, y in polygon_cells(p): put(x, y, "p", ".")
for tg, p in ways:
    if p[0] == p[-1] and FOREST(tg):
        for x, y in polygon_cells(p): put(x, y, "F", ".p")

# 2) air: sungai (poligon + garis tengahnya selebar 1 petak ke kiri-kanan), kolam
for tg, p in ways:
    if p[0] == p[-1] and (tg.get("natural") == "water" or tg.get("water")):
        for x, y in polygon_cells(p, 0.25): put(x, y, "w", ".pkF")
    if tg.get("waterway") == "river":
        for x, y in line_cells(p, 1): put(x, y, "w", ".pkF")
# Kolam-kolam kampus digambar paling kecil seukuran aslinya, dan cukup lebar untuk perikanan
# (dia memancing di air sejauh 2 petak, dan butuh 4 petak air atau lebih):
#   Kolam Indonesia Tenggelam (di OSM tercatat sebagai taman), kolam memanjang ±60 m di sumbu kampus: 3x8 petak
#   kolam Taman Ganesha (1.500 m² di OSM, ±30 petak): 5x6 petak
def block(cx, cy, w, h):
    x0, y0 = cell((cx, cy)); x0, y0 = int(round(x0 - w / 2)), int(round(y0 - h / 2))
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w): put(x, y, "w", ".pkF")
block(-8, 87, 2, 4)
block(9, -332, 3, 3)

# 3) jalan: jalan kota dan jalan internal kampus (Jalan C … X ITB)
CITY = ("primary", "secondary", "tertiary")
def is_road(tg):
    h, n = tg.get("highway"), tg.get("name") or ""
    if h in CITY: return True
    if h in ("service", "pedestrian", "unclassified") and n.endswith("ITB"): return True
    return n in ("Jalan Gelap Nyawang", "Jalan Skanda")
for tg, p in ways:
    if is_road(tg) and p[0] != p[-1]:
        for x, y in line_cells(p): put(x, y, "r", ".pkFw")   # jembatan: jalan menang atas air

# 3b) Boulevard ITB: sumbu utama dari gerbang di Jl. Ganesha lurus ke utara sampai Campus Center
#     (jalur pejalan kaki, di OSM tidak bernama), selebar 1 petak di x = 0 m.
bx = int(cell((0, 0))[0])
for Y in range(-215, -10, 7):
    x, y = cell((0, Y)); put(bx, int(y), "r", ".pkF")

# 4) balai kota = Aula Barat (HALL x HALL), dikelilingi jalan
hx, hy = cell((-67, -140)); hx, hy = int(round(hx)) - HALL // 2, int(round(hy)) - HALL // 2
for y in range(hy - 1, hy + HALL + 1):
    for x in range(hx - 1, hx + HALL + 1):
        ring = x in (hx - 1, hx + HALL) or y in (hy - 1, hy + HALL)
        grid[y][x] = "r" if ring else "."
x = hx + HALL                            # jalan dari cincin Aula Barat ke Boulevard ITB, lewat sisi timurnya
while x <= bx and grid[hy + HALL // 2][x] != "r" or x == hx + HALL:
    grid[hy + HALL // 2][x] = "r"; x += 1
for y in range(hy - 4, hy + HALL + 4):   # tanah lapang di sekitarnya
    for x in range(hx - 4, hx + HALL + 4):
        if inside(x, y) and grid[y][x] in "pkF": grid[y][x] = "."

# 5) calon batu/bijih: lereng lembah Cikapundung, antara Jl. Tamansari dan sungai (kebun binatang turun ke
#    sungai; Cikapundung terkenal dengan batu kalinya). Pohon tetap tumbuh di sela batu (lihat itb-map.ts).
for y in range(28, GRID):
    tam = next((x for x in range(10, 24) if grid[y][x] == "r"), None)   # Jl. Tamansari di baris ini
    if tam is None: continue
    for x in range(max(0, tam - 8), tam - 1):
        if grid[y][x] in ".pF": grid[y][x] = "k"
for y in range(GRID):                    # dan tebing sungai itu sendiri
    for x in range(14):
        if grid[y][x] in ".pF" and any(inside(x + dx, y + dy) and grid[y + dy][x + dx] == "w" for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
            grid[y][x] = "k"

# 6) semua jalan harus tersambung ke cincin balai kota: potongan yang terpisah disambung ke jaringan
#    utama lewat jalur terpendek di atas tanah (bukan air)
from collections import deque
def component(start):
    seen = {start}; q = deque([start])
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (x + dx, y + dy)
            if inside(*n) and n not in seen and grid[n[1]][n[0]] == "r": seen.add(n); q.append(n)
    return seen
main = component((hx - 1, hy - 1))
for y in range(GRID):
    for x in range(GRID):
        if grid[y][x] != "r" or (x, y) in main: continue
        piece = component((x, y))
        prev = {p: None for p in piece}; q = deque(piece); end = None
        while q and end is None:
            c = q.popleft()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (c[0] + dx, c[1] + dy)
                if not inside(*n) or n in prev or grid[n[1]][n[0]] == "w": continue
                prev[n] = c
                if n in main: end = n; break
                q.append(n)
        while end is not None and end not in piece:
            if grid[end[1]][end[0]] != "r": grid[end[1]][end[0]] = "r"
            end = prev[end]
        main = component((hx - 1, hy - 1))
print("jalan tersambung:", len(main))

rows = ["".join(r) for r in grid]
counts = {c: sum(r.count(c) for r in rows) for c in ".rwFpk"}
OUT.write_text(f"""/**
 * Kampus ITB Ganesha sebagai peta {GRID}×{GRID} (satu petak ≈ {int(CELL)} m, skala orang dan gedung), dibuat oleh `alat-itb/peta-itb.py`
 * dari data OpenStreetMap (© kontributor OpenStreetMap, ODbL). Jangan diedit tangan: jalankan ulang skripnya.
 *
 * Baris = y (ke selatan), kolom = x (ke timur); di layar game utara ada di kanan atas.
 *   .  tanah kosong   r  jalan   w  air   F  hutan rapat   p  taman   k  calon batu/bijih
 * Isi: {counts}
 */
export const ITB_ROWS: ReadonlyArray<string> = [
{chr(10).join(f'  "{r}",' for r in rows)}
]
/** Pojok kiri-atas balai kota (Aula Barat), {HALL}×{HALL} petak, dikelilingi jalan. */
export const ITB_HALL = {{ x: {hx}, y: {hy} }}
""")
print("\n".join(rows)); print(counts, "hall", (hx, hy), "->", OUT)
