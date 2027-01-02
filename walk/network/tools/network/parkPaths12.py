"""Match OSM surface tags to complete, already drawn park footway segments."""
from collections import Counter, defaultdict
from hashlib import sha256
import json
import math
from pathlib import Path

import numpy as np
import osmium
import shapely as sh

from walks_osm import pedestrian

root = Path(__file__).resolve().parents[2]
data = root / "data"
pbf = root / "Minsk.osm.pbf"
graph = data / "outdoor.bin"
stripes = json.loads((data / "crossing-stripes.json").read_bytes())
digest = sha256(pbf.read_bytes()).hexdigest()
assert stripes["source"]["sha256"] == digest
protected = {r["id"] for k in ("bikePaths", "bikeCrossings", "bikeDesignatedCrossings",
                                  "bikeTracks", "bikeLanes", "zebra", "unmarked")
             for r in stripes[k]}

# Retain the original tag, including synonyms grouped by finish at render time.
allowed = {"asphalt", "compacted", "gravel", "fine_gravel", "pebblestone",
           "ground", "dirt", "earth", "unpaved", "sand"}
g = np.fromfile(graph, dtype="<i4").reshape(-1, 2)
n, m = map(int, g[0])
xy = g[1:1+n]
pairs = g[1+n:]
assert len(pairs) == m
nodes = {}
for idx, point in enumerate(xy.tolist()):
    key = tuple(point)
    nodes[key] = None if key in nodes else idx
edges = {(a, b) for a, b in pairs.tolist()}
assert all(a < b for a, b in edges)


def ring(coords):
    return [((q.lon-27.557)*65700, (53.907-q.lat)*111300) for q in coords]


parks = []
matches = defaultdict(list)
source = (osmium.FileProcessor(str(pbf)).with_areas()
          .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY | osmium.osm.AREA))
          .with_filter(osmium.filter.KeyFilter("leisure", "surface")))
for obj in source:
    t = obj.tags
    if obj.is_area() and t.get("leisure") in ("park", "garden"):
        for outer in obj.outer_rings():
            poly = sh.Polygon(ring(outer), [ring(h) for h in obj.inner_rings(outer)])
            if poly.is_valid:
                parks.append(poly)
        continue
    if not obj.is_way() or t.get("surface") not in allowed or obj.id in protected:
        continue
    if t.get("highway") not in ("path", "footway", "pedestrian") or not pedestrian(t):
        continue
    if (t.get("footway") == "crossing" or t.get("bicycle") in ("designated", "official")
            or t.get("layer", "0") != "0"
            or any(t.get(k, "no") != "no" for k in ("bridge", "tunnel", "covered"))):
        continue
    # Match both endpoints at graph precision. Never colour a parallel path
    # from a nearest-neighbour guess or join through an omitted OSM node.
    seq = [nodes.get((round((q.lon-27.557)*6570000), round((53.907-q.lat)*11130000)))
           if q.location.valid() else None for q in obj.nodes]
    for a, b in zip(seq, seq[1:]):
        if a is None or b is None:
            continue
        pair = (min(a, b), max(a, b))
        if pair in edges:
            matches[pair].append((t["surface"], obj.id))

tree = sh.STRtree(parks)
centre = sh.box(-2400, -2400, 2400, 2400)
groups = defaultdict(lambda: defaultdict(list))
length = Counter()
inset = {}
# Rendered half-width 1.05 m, octagonal end cap radius 1.056 m. Keep the
# expanded strip inside park boundaries. Clip a crossing way longitudinally.
for (a, b), rows in sorted(matches.items()):
    if len(rows) != 1:
        continue
    line = sh.LineString(xy[[a, b]]*.01)
    if line.length < .01 or centre.distance(line) <= 1.1:
        continue
    surface, osm_id = rows[0]
    candidates = tree.query(line, predicate="intersects")
    if any(parks[i].contains(line) and parks[i].boundary.distance(line) > 1.1
           for i in candidates):
        groups[surface][osm_id].append(a*n+b)
        length[surface] += line.length
        continue
    spans = []
    for i in candidates:
        if i not in inset:
            inset[i] = parks[i].buffer(-1.12)
        for part in sh.get_parts(inset[i].intersection(line)):
            if part.length < .25 or part.geom_type != "LineString":
                continue
            lo, hi = sorted(line.project(sh.Point(point)) for point in
                            (part.coords[0], part.coords[-1]))
            spans.append((math.ceil(lo*100), math.floor(hi*100)))
    intervals = []
    for lo, hi in sorted(spans):
        if intervals and lo <= intervals[-1]:
            intervals[-1] = max(hi, intervals[-1])
        else:
            intervals.extend([lo, hi])
    if intervals:
        length[surface] += sum(hi-lo for lo, hi in zip(intervals[::2], intervals[1::2]))/100
        if intervals[-1] == math.floor(line.length*100):
            intervals[-1] = -1
        groups[surface][osm_id].append([a*n+b, *intervals])

result = dict(source="© OpenStreetMap contributors · ODbL 1.0", sha256=digest,
              graph=sha256(graph.read_bytes()).hexdigest(), nodes=n, edges=m,
              metres={s: round(length[s], 2) for s in sorted(groups)},
              ways={s: [[way, *ids] for way, ids in sorted(groups[s].items())] for s in sorted(groups)})
(data / "parkPaths12.json").write_text(json.dumps(result, separators=(",", ":"))+"\n")
for name, rows in result["ways"].items():
    print(name, len(rows), sum(len(row)-1 for row in rows), result["metres"][name])
