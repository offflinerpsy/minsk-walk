"""Build a bidirectional offline walking diagram on a conservative OSM subset.

From network use python -B tools/network/walks_osm.py Minsk.osm.pbf
Pass --places data/places.json to rebuild from a different local catalogue.
"""
import argparse
from collections import defaultdict
from hashlib import file_digest
from heapq import heappop, heappush
import json
from math import asin, cos, radians, sin, sqrt, inf
from pathlib import Path

import osmium

TYPES = {"footway", "pedestrian", "steps", "path"}
ALLOW = {"yes", "designated", "permissive", "official"}
MAX_OFFSET = 80  # metres from the catalogue point, never a graph edge


def meters(a, b):
    x, y = map(radians, a)
    u, v = map(radians, b)
    return 12742000 * asin(sqrt(sin((v-y)/2)**2 + cos(y)*cos(v)*sin((u-x)/2)**2))


def permitted(tags):
    """Exclude ambiguous, conditional or restricted access on both nodes and ways."""
    if any(tags.get(k) not in {None, "no"} for k in
           ("indoor", "construction", "proposed", "disused", "abandoned", "locked", "conveying")):
        return False
    if any(k in tags for k in ("access:conditional", "foot:conditional", "opening_hours",
                               "oneway:foot:conditional", "foot:forward:conditional",
                               "foot:backward:conditional")):
        return False
    if any(tags.get(k) not in {None, "no", "0", "false"} for k in ("oneway:foot", "foot:oneway", "oneway")):
        return False
    if any(tags.get(k, "yes") not in ALLOW for k in ("foot", "foot:forward", "foot:backward")):
        return False
    if tags.get("access", "yes") not in ALLOW and tags.get("foot") not in ALLOW:
        return False
    if tags.get("barrier") not in (None, "no", "bollard", "cycle_barrier", "kerb", "entrance"):
        return tags.get("barrier") in {"gate", "lift_gate"} and tags.get("foot") in ALLOW
    return True


def pedestrian(tags):
    highway = tags.get("highway")
    if highway not in TYPES or tags.get("area") == "yes" or not permitted(tags):
        return False
    if highway == "path" and tags.get("bicycle") == "designated" and tags.get("foot") not in ALLOW:
        return False
    return True


def graph_from_pbf(path, bounds):
    west, south, east, north = bounds
    def inside(loc):
        return loc.valid() and west <= loc.lon <= east and south <= loc.lat <= north

    coords, adjacent, blocked = {}, defaultdict(list), set()
    # Locations are cached before tag filtering, including all untagged vertices.
    objects = (osmium.FileProcessor(str(path), osmium.osm.NODE | osmium.osm.WAY)
               .with_locations("flex_mem").with_filter(osmium.filter.EmptyTagFilter()))
    for obj in objects:
        if obj.is_node():
            if inside(obj.location) and not permitted(obj.tags):
                blocked.add(obj.id)
            continue
        if obj.tags.get("highway") not in TYPES or not pedestrian(obj.tags):
            continue
        prev = None
        for ref in obj.nodes:
            if not inside(ref.location) or ref.ref in blocked:
                prev = None  # never bridge a missing vertex
                continue
            node = ref.ref
            coords[node] = (ref.lon, ref.lat)
            if prev is not None and prev != node:
                length = meters(coords[prev], coords[node])
                if length > 0:
                    adjacent[prev].append((node, length, obj.id))
                    adjacent[node].append((prev, length, obj.id))
            prev = node
    return coords, adjacent


def largest_component(graph):
    unseen, largest = set(graph), set()
    while unseen:
        stack = [unseen.pop()]
        component = set(stack)
        while stack:
            for v, _, _ in graph[stack.pop()]:
                if v in unseen:
                    unseen.remove(v)
                    component.add(v)
                    stack.append(v)
        if len(component) > len(largest):
            largest = component
    return largest


def paths_from(graph, start, targets):
    distance = {start: 0}
    via = {}
    queue = [(0, start)]
    pending = set(targets)
    while queue and pending:
        cost, u = heappop(queue)
        if cost > distance[u]:
            continue
        if u in pending:
            nodes, ways = [u], []
            while nodes[-1] != start:
                prev, way = via[nodes[-1]]
                nodes.append(prev)
                ways.append(way)
            yield u, cost, nodes[::-1], ways[::-1]
            pending.remove(u)
        for v, weight, way in graph[u]:
            candidate = cost + weight
            if candidate < distance.get(v, inf):
                distance[v] = candidate
                via[v] = (u, way)
                heappush(queue, (candidate, v))


def build(path, catalogue):
    with osmium.io.Reader(str(path)) as reader:
        header = reader.header()
        date = header.get("osmosis_replication_timestamp") or header.get("timestamp")
        generator = header.get("generator")
    with path.open("rb") as stream:
        sha = file_digest(stream, "sha256").hexdigest()
    lon = [p["lon"] for p in catalogue]
    lat = [p["lat"] for p in catalogue]
    bounds = [min(lon)-.015, min(lat)-.009, max(lon)+.015, max(lat)+.009]
    coords, graph = graph_from_pbf(path, bounds)
    component = largest_component(graph)
    anchors, places, paths, omitted = {}, [], [], []
    for item in catalogue:
        landmark = [item["lon"], item["lat"]]
        offset, node = min(((meters(landmark, coords[n]), n) for n in component if n not in anchors),
                           default=(inf, None))
        if offset > MAX_OFFSET:
            omitted.append(item["id"])
            continue
        anchors[node] = item["id"]
        x, y = coords[node]
        places.append(dict(id=item["id"], title=item["title"], lon=x, lat=y, landmark=landmark,
                           label=f'Ориентир рядом с объектом «{item["title"]}»',
                           distanceToLandmark=round(offset, 1), nodeId=str(node)))
    if len(anchors) < 3:
        raise ValueError("Fewer than three connected landmarks")
    for i, start in enumerate(anchors):
        for end, length, nodes, ways in paths_from(graph, start, list(anchors)[i+1:]):
            for a, b, ns, ws in ((start, end, nodes, ways), (end, start, nodes[::-1], ways[::-1])):
                paths.append({"from": anchors[a], "to": anchors[b], "meters": round(length, 1),
                              "coordinates": [coords[n] for n in ns],
                              "nodeIds": list(map(str, ns)), "wayIds": list(map(str, ws))})
    if len(paths) != len(anchors) * (len(anchors)-1):
        raise ValueError("Incomplete route matrix")
    return dict(places=places, paths=paths, omitted=omitted,
                source=dict(file=path.name, date=date, generator=generator, sha256=sha,
                            license="© OpenStreetMap contributors · ODbL 1.0",
                            attribution="https://www.openstreetmap.org/copyright"),
                limits=dict(bounds=bounds, maxOffsetMeters=MAX_OFFSET, highways=sorted(TYPES),
                            notice="Схема по данным OSM. Точки рядом с объектами. Возможны ступени, "
                                   "ограничения и закрытые участки. Проходимость на месте не проверена.",
                            method="Shortest distance on selected two-way ways, shared OSM node IDs only. "
                                   "No connectors to landmarks. Relation restrictions are not evaluated."),
                summary=dict(connectedNodes=len(component), places=len(places), paths=len(paths),
                             uniqueWays=len({w for p in paths for w in p["wayIds"]})))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("pbf", type=Path)
    cli.add_argument("--places", type=Path, default=Path("../data/places.json"))
    cli.add_argument("--out", type=Path, default=Path("data/walks.json"))
    args = cli.parse_args()
    result = build(args.pbf, json.loads(args.places.read_text(encoding="utf-8")))
    args.out.parent.mkdir(exist_ok=True, parents=True)
    args.out.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(result["summary"], "bytes", args.out.stat().st_size, "omitted", result["omitted"])
    print([(p["id"], p["distanceToLandmark"]) for p in result["places"]])
