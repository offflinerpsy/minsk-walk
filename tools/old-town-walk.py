"""Extract walks from BBBike Minsk PBF. Coordinates use the local metres of src/geo.js."""
import heapq
import json
import math
from collections import defaultdict
from pathlib import Path
from argparse import ArgumentParser

import osmium

# Start with the street views. Use the turn on Zybitskaya and continue on
# the island to the chapel approach, avoiding a 180-degree turn at either stop.
stops = [
    ("town-hall", (-98, 365), "На башне Ратуши найдите герб города под часами."),
    ("holy-spirit", (-106, 206), "За белыми башнями Свято-Духова собора видна длинная зелёная крыша."),
    ("zybitskaya", (77.2, 112.96), "Зыбицкая тянется вдоль Свислочи у подножия Верхнего города."),
    ("trinity", (-147, -74), "Вдоль берега видны черепичные крыши домов Троицкого предместья."),
    ("bridge", (-73, -297.3), "С вершины Горбатого моста хорошо видна белая часовня на острове."),
    ("island", (-140.4, -302.4), "Вы на Острове Мужества и Скорби. Дорожка ведёт к мемориалу."),
]


class Network(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.points = {}
        self.edges = defaultdict(dict)

    def way(self, way):
        t = way.tags
        if t.get("highway") not in {"footway", "steps", "pedestrian", "path"}:
            return
        if (t.get("area") == "yes" or t.get("indoor") or t.get("tunnel")
                or t.get("location") == "underground" or t.get("oneway:foot") in {"yes", "-1"}):
            return
        if any(t.get(tag) in {"no", "private"} for tag in ("foot", "access")):
            return
        line = []
        for p in way.nodes:
            if not p.location.valid():
                return
            x, z = (p.lon - 27.557) * 65700, (53.907 - p.lat) * 111300
            if max(abs(x), abs(z)) >= 2400:
                return
            line.append((p.ref, (x, z)))
        for (a, u), (b, v) in zip(line, line[1:]):
            self.points[a], self.points[b] = u, v
            self.edges[a][b] = self.edges[b][a] = (math.dist(u, v), way.id)

    def nearest(self, p):
        return min(self.points, key=lambda n: math.dist(self.points[n], p))

    def between(self, a, b):
        dist, prev = {a: 0}, {}
        queue = [(0, a)]
        while queue:
            d, u = heapq.heappop(queue)
            if u == b:
                line = [b]
                while line[-1] != a:
                    line.append(prev[line[-1]])
                return d, line[::-1]
            if d > dist[u]:
                continue
            for v, (weight, _) in self.edges[u].items():
                if d + weight < dist.get(v, math.inf):
                    dist[v], prev[v] = d + weight, u
                    heapq.heappush(queue, (dist[v], v))
        raise ValueError(f"No walking route from {a} to {b}")


def extract(network):
    stations, nodes = [], []
    for name, camera, hint in stops:
        node = network.nearest(camera)
        if math.dist(network.points[node], camera) > 11:
            raise ValueError(f"Check {name} on the new map before exporting")
        if nodes:
            _, line = network.between(nodes[-1], node)
            nodes.extend(line[1:])
        else:
            nodes.append(node)
        stations.append(dict(id=name, index=len(nodes) - 1, hint=hint))
        print(name, "OSM node", node)
    if len(set(nodes)) != len(nodes):
        raise ValueError("Route doubles back. Review anchors on the new map")
    path = [[round(v, 2) for v in network.points[n]] for n in nodes]
    # Bridge geometry and railings follow city.json, which rounds axes to 0.1 m.
    for i, (a, b) in enumerate(zip(nodes, nodes[1:])):
        if network.edges[a][b][1] in {1428255315, 1428255316, 258255181}:
            path[i] = [round(v, 1) for v in network.points[a]]
            path[i + 1] = [round(v, 1) for v in network.points[b]]
    return dict(path=path, stops=stations)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("pbf", help="Path to the source Minsk.osm.pbf")
    args = parser.parse_args()
    graph = Network()
    graph.apply_file(args.pbf, locations=True)
    result = extract(graph)
    line = result["path"]
    print(f"{len(line)} vertices, {sum(math.dist(a, b) for a, b in zip(line, line[1:])):.2f} m")
    root = Path(__file__).resolve().parents[1]
    with (root / "data/old-town-walk.json").open("w", encoding="utf-8") as out:
        json.dump(result, out, ensure_ascii=False)
        out.write("\n")
