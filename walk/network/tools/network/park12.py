"""Bake park furniture in network/. Requires pyosmium, NumPy and Shapely 2."""
import base64
from collections import Counter, defaultdict
import hashlib
import json
import math
from pathlib import Path

import numpy as np
import osmium
import shapely as sh


def read(name):
    return json.loads(Path("data", name + ".json").read_bytes())


def xy(nodes):
    return [((p.lon - 27.557)*65700, (53.907 - p.lat)*111300) for p in nodes]


def category(tags):
    if tags.get("amenity") == "bench":
        return 0
    if tags.get("amenity") == "waste_basket":
        return 1
    if tags.get("landuse") == "flowerbed" or tags.get("natural") == "flowerbed":
        return 2


def extract(pbf):
    marks, parks, paths, water = [], [], [], []
    features = osmium.FileProcessor(str(pbf)).with_areas()
    features = features.with_filter(osmium.filter.KeyFilter(
        "amenity", "natural", "landuse", "leisure", "highway", "water"))
    for obj in features:
        tags = obj.tags
        if tags.get("access") in ("no", "private") or tags.get("indoor") == "yes":
            continue
        kind = category(tags)
        if obj.is_node():
            if kind is not None:
                marks.append((kind, "n"+str(obj.id), sh.Point(xy([obj.location])[0])))
        elif obj.is_way() and len(obj.nodes) > 1:
            if (tags.get("highway") in ("footway", "path", "pedestrian") and
                    tags.get("footway") != "crossing" and tags.get("area") != "yes" and
                    not any(tags.get(k) in ("yes", "building_passage") for k in ("bridge", "tunnel"))):
                paths.append((obj.id, sh.LineString(xy(obj.nodes))))
        elif obj.is_area():
            park = tags.get("leisure") in ("park", "garden") or tags.get("landuse") in (
                "village_green", "recreation_ground")
            wet = tags.get("natural") == "water" or tags.get("water")
            if not (park or wet or kind is not None):
                continue
            for ring in obj.outer_rings():
                poly = sh.Polygon(xy(ring), [xy(h) for h in obj.inner_rings(ring)])
                if not poly.is_valid:
                    continue
                if wet:
                    water.append(poly)
                elif park:
                    parks.append((tags.get("name:ru", tags.get("name", "")), poly))
                elif kind is not None:
                    ref = ("w" if obj.from_way() else "r") + str(obj.orig_id())
                    marks.append((kind, ref, poly.representative_point()))
    return marks, parks, paths, water


pbf = Path("Minsk.osm.pbf")
shell = read("city-shell")
digest = hashlib.sha256(pbf.read_bytes()).hexdigest()
assert digest == shell["meta"]["sha256"]
marks, parks, paths, water = extract(pbf)
print("OSM", Counter(k for k, *_ in marks), len(parks), len(paths), len(water), flush=True)

city = read("../../data/city")
display = read("map-display")
border = sh.Polygon(display["outline"][0])
sh.prepare(border)
grid = defaultdict(list)
green = read("green11")
woods = []
for key, blob in green["tiles"].items():
    offsets = np.frombuffer(base64.b64decode(blob), dtype="u1").reshape(-1, 3)
    woods.append(np.array(list(map(int, key.split(","))))*green["cell"] + offsets[:, :2]*.5)
plants = sh.STRtree(sh.points(np.concatenate(woods)))

# Each value is the gap outside an object's bounding disc, in metres.
masks = defaultdict(list)
masks[.85].extend(water)
for coords in display["base"]["lake"]:
    masks[.85].append(sh.Polygon(coords).buffer(0))
for layer, radius in (("main", 9), ("road", 6.1), ("lane", 4.75), ("river", 4)):
    masks[radius].extend(sh.LineString(c) for c in display["base"][layer])
masks[1.65].extend(sh.LineString(c) for c in display["bike"] + display["crossWays"])
masks[4].extend(sh.points(display["crossings"] + display["signals"]))
for rows in shell["tiles"].values():
    for *_, coords in rows:
        masks[.85].append(sh.Polygon(np.reshape(coords, (-1, 2))*.1))
for _, rings, *_ in city["buildings"]:
    masks[.85].append(sh.Polygon(np.reshape(rings[0], (-1, 2))))
for _, width, _, c, *_ in city["roads"]:
    masks[0].append(sh.LineString(np.reshape(c, (-1, 2))).buffer(width/2+.42, quad_segs=4))
for trees in read("outer-trees")["tiles"].values():
    masks[.85].extend(sh.Point(x/10, z/10) for _, x, z in trees)
masks[.85].extend(sh.points(city["trees"] + city["lamps"]))
masks[1.5].extend(sh.points(city["benches"]))
masks[4].extend(sh.Point(p[3], p[4]) for p in shell["places"])
# Hand-authored gardens in garden11.js, Kupala museum walk and central flock.
masks[42].extend([sh.Point(5740, -2892), sh.Point(-58.54, 382.75)])
masks[0].append(sh.box(-320, -215, 790, 560))
exclusions = [(w, sh.STRtree(features)) for w, features in masks.items()]

g = np.fromfile("data/outdoor.bin", dtype="<i4").reshape(-1, 2)
n, m = g[0]
walks = sh.linestrings(g[1:n+1][g[1+n:]]*.01)
assert len(walks) == m
walk = sh.STRtree(walks)
areas = sh.STRtree([p for _, p in parks])
tiles = defaultdict(list)
counts = Counter()
coverage = set()
radii = (1.03, .25, 1.04, 0)
kinds = ("bench", "bin", "bed", "flock")


def place(kind, x, z, yaw, ref, mode, separation=0):
    x = round(x, 2)
    z = round(z, 2)
    point = sh.Point(x, z)
    radius = radii[kind]
    if not sh.contains(border, point):
        return False
    matches = areas.query(point, predicate="within")
    if mode == 2 and not len(matches):
        return False
    i, j = math.floor(x/20), math.floor(z/20)
    reach = math.ceil(max(4, separation)/20)
    for a in range(i-reach, i+reach+1):
        for b in range(j-reach, j+reach+1):
            for k, u, v in grid.get((a, b), ()):
                gap = max(2 if 3 in (kind, k) else .18 + radius + radii[k],
                          separation if kind == k else 0)
                if (u-x)**2 + (v-z)**2 < gap*gap:
                    return False
    if kind != 3 and walk.query(point, predicate="dwithin", distance=radius+1.48).size:
        return False
    if plants.query(point, predicate="dwithin", distance=radius+.83).size:
        return False
    for w, index in exclusions:
        if index.query(point, predicate="dwithin", distance=w+radius).size:
            return False
    grid[i, j].append((kind, x, z))
    coverage.update(matches)
    key = f"{math.floor(x/100)},{math.floor(z/100)}"
    tiles[key].append([kind, x, z, round(yaw, 3), ref, mode])
    counts[kinds[kind]+str(mode)] += 1
    return True


# First preserve mapped positions, then attempt small lateral safety offsets.
# A mapped point lying right on the axis gives no reliable side. Skip it.
offsets = []
for kind, ref, point in sorted(marks, key=lambda f: (f[0], f[1])):
    if kind == 0 and max(abs(point.x), abs(point.y)) <= city["r"] + 2:
        continue
    line = walks[walk.nearest(point)]
    foot = line.interpolate(line.project(point))
    d = point.distance(foot)
    if d < .24 or d > (40 if kind == 2 else 14):
        continue
    yaw = math.atan2(foot.x-point.x, foot.y-point.y)
    if not place(kind, point.x, point.y, yaw, ref, 0) and kind != 2:
        margin = radii[kind]+1.58
        if 0 < margin-d <= 1.55:
            offsets.append((kind, foot.x-margin*math.sin(yaw), foot.y-margin*math.cos(yaw), yaw, ref, 1))
for item in offsets:
    place(*item)
print("mapped", counts, flush=True)

# Seed gaps only on park paths that coincide with the outdoor navigation graph.
# Retain the supporting way, never pretend that it maps a piece of furniture.
indices = areas.query([p for _, p in paths], predicate="intersects")[0]
anchors = []
for index in np.unique(indices):
    osm_id, path = paths[index]
    if path.length < 8:
        continue
    steps = max(1, round(path.length/21))
    for j in range(steps):
        f = (j+.5)*path.length/steps
        p = path.interpolate(f)
        if not areas.query(p, predicate="within").size or not walk.query(
                p, predicate="dwithin", distance=.45).size:
            continue
        a, b = path.interpolate(f-2), path.interpolate(f+2)
        d = a.distance(b)
        if d < 3.7:
            continue
        anchors.append((p.x, p.y, (b.x-a.x)/d, (b.y-a.y)/d, "w"+str(osm_id), osm_id+j))

for x, z, u, v, ref, seed in anchors:
    for side in (1, -1):
        s = side if seed % 2 else -side
        yaw = math.atan2(-s*v, s*u)
        if max(abs(x), abs(z)) > city["r"]+4:
            place(0, x+s*2.93*v, z-s*2.93*u, yaw, ref, 2, 47)
        place(1, x+1.65*u+s*2.74*v, z+1.65*v-s*2.74*u, yaw, ref, 2, 68)
        place(2, x-2.56*u+s*3.08*v, z-2.56*v-s*3.08*u, yaw, ref, 2, 56)
    place(3, x, z, math.atan2(u, v), ref, 2, 51)


# Reach the edge of a rendered 2.10 m footpath, leaving its surface intact.
# Round yaw first. Reject oblique junctions, plazas, neighbouring furniture,
# and overlap with any earlier apron. The renderer tests slope separately.
plazas = sh.STRtree([sh.Polygon(triangle) for coords in read("plazas11")["tiles"].values()
                     for triangle in np.reshape(coords, (-1, 3, 2))*.01])
surfaces = defaultdict(list)
pads = 0
for tile in tiles.values():
    for row in tile:
        kind, x, z, yaw, ref, mode = row
        if kind != 0 or max(abs(x), abs(z)) < city["r"]+6:
            continue
        origin = sh.Point(x, z)
        length = round(walks[walk.nearest(origin)].distance(origin) - 1.075, 2)
        if not 1.4 <= length <= 3.8:
            continue
        c, s = math.cos(yaw), math.sin(yaw)
        corners = [(x+c*a+s*b, z-s*a+c*b) for a, b in (
            (-1.12, -.53), (1.12, -.53), (1.12, .62), (.66, .62),
            (.66, length), (-.66, length), (-.66, .62), (-1.12, .62))]
        pad = sh.Polygon(corners)
        if walk.query(pad, predicate="dwithin", distance=1.055).size or plazas.query(
                pad, predicate="intersects").size:
            continue
        if plants.query(pad, predicate="dwithin", distance=.38).size:
            continue
        if any(index.query(pad, predicate="dwithin", distance=w).size for w, index in exclusions):
            continue
        i, j = math.floor(x/20), math.floor(z/20)
        nearby = [(a, b) for a in range(i-1, i+2) for b in range(j-1, j+2)]
        if any(pad.distance(sh.Point(u, v)) < radii[k]+.04 for key in nearby
               for k, u, v in grid.get(key, ()) if k != 3 and (x, z) != (u, v)):
            continue
        if any(pad.distance(other) < .04 for key in nearby for other in surfaces.get(key, ())):
            continue
        surfaces[i, j].append(pad)
        row.append(length)
        pads += 1

result = dict(pads=pads, source=shell["meta"]["source"], sha256=digest, cell=100, counts=counts,
              coveredPolygons=len(coverage), tiles=dict(sorted(tiles.items())))
Path("data/park12.json").write_text(json.dumps(result, separators=(",", ":"))+"\n")
print("park paths", len(anchors), "polygons", len(coverage), "tiles", len(tiles), counts)
