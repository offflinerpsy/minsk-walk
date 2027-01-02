"""Recreate the guided walk from the local Minsk extract and existing scene."""
from pathlib import Path
import hashlib
import json
import math
import subprocess
import sys

import numpy as np
import osmium as osm
import shapely as sh

root = Path(__file__).resolve().parents[2]
data = root / 'data'
pbf = Path(sys.argv[1])
sha = hashlib.sha256(pbf.read_bytes()).hexdigest()
assert sha == json.loads((data/'crossing-stripes.json').read_bytes())['source']['sha256']
cameras = json.loads(subprocess.check_output([
    'node','--input-type=module','-e',
    "import {circuit} from './stops11.js'; console.log(JSON.stringify(circuit))"
], cwd=Path(__file__).parent))
eyes = {key:pose[:2] for key,_,pose,_ in cameras}
ring = lambda p: list(zip(p[::2],p[1::2]))
city = json.loads((root.parent/'data/city.json').read_bytes())
# The production route graph and the 3D layer remain byte-for-byte unchanged.
graph = np.fromfile(data/'outdoor.bin',dtype='<i4').reshape(-1,2)
n,m = graph[0]
vertices = graph[1:1+n]
edges = set(map(tuple,graph[1+n:].tolist()))
assert len(edges)==m
def xy(o):
    return [round((o.lon-27.557)*65700,5),round((53.907-o.lat)*111300,5)]

rel = 190920
for r in osm.FileProcessor(str(pbf),osm.osm.RELATION).with_filter(osm.filter.IdFilter({rel})):
    assert r.tags.get('highway')=='pedestrian' and r.tags.get('area')=='yes'
    assert r.tags.get('surface')=='paving_stones'
    outside = [m.ref for m in r.members if m.role=='outer']
    holes = [m.ref for m in r.members if m.role=='inner']
assert len(outside)==1 and 25387231 in holes
ways = [689427282,1448201430,689427281,689427689]
excluded = [669490951,669490950,527125791,689427279]
ids = set(outside+holes+ways+excluded)
polys,links,nodes = {},{},{}
for w in osm.FileProcessor(str(pbf)).with_locations().with_filter(osm.filter.IdFilter(ids)):
    if not w.is_way():
        continue
    pts = [xy(q) for q in w.nodes]
    if w.id in ways:
        assert w.tags.get('highway')=='pedestrian' and w.tags.get('surface')=='paving_stones'
        assert w.tags.get('access','yes')=='yes'
        links[w.id] = [q.ref for q in w.nodes]
        nodes.update(zip(links[w.id],pts))
    else:
        assert pts[0]==pts[-1]
        polys[w.id] = pts
square = sh.Polygon(polys[outside[0]],[polys[h] for h in holes])
assert square.is_valid
plaza = next(p for p in city['paved'] if sh.Polygon(ring(p[0])).contains(sh.Point(eyes['hall-front'])))
drawn = sh.Polygon(ring(plaza[0]),list(map(ring,plaza[1:])))
assert drawn.is_valid
def vertex(i):
    return (vertices[i]/100).tolist()

# On the west end and at the park, the old lens positions lie on grass.
# Keep the view targets, walk to the closest suitable *corner* of the alley.
sequence = [
    ('hall-front',None), ('hall-entry',None), ('hall-side',None),
    ('hall-end',107638), (None,107639), (None,107643), ('hall-rear',None),
    (None,107646), ('hall-east',107640), (None,107651), (None,107641),
    (None,107642), (None,107633), (None,107637), ('hall-spire',None)
]
path = [vertex(i) if i is not None else eyes[k] for k,i in sequence]
refs = {}
for ref,p in nodes.items():
    # Centimetres are the display precision, never a licence to join ways.
    for _,i in sequence:
        if i is not None and math.dist(vertex(i),p)<.008:
            assert i not in refs or refs[i]==ref
            refs[i] = ref
legs = []
for j,((ka,a),(kb,b)) in enumerate(zip(sequence,sequence[1:])):
    if a is None or b is None:
        legs.append({'area':rel})
        continue
    assert tuple(sorted((a,b))) in edges
    way, = [w for w,seq in links.items() if any({u,v}=={refs[a],refs[b]} for u,v in zip(seq,seq[1:]))]
    legs.append({'way':way,'edge':[a,b],'nodes':[refs[a],refs[b]]})
route = sh.LineString(path)
clear = route.buffer(.6)
for geom in (square,drawn):
    assert geom.contains(clear), sh.shortest_line(route,geom.boundary)
for wid in excluded:
    assert sh.Polygon(polys[wid]).disjoint(clear)
for kind,w,_,points,*_ in city['roads']:
    if kind>=2:
        assert route.distance(sh.LineString(ring(points)))>w/2+1
for _,rings,*_ in city['buildings']:
    assert route.distance(sh.Polygon(ring(rings[0])).buffer(0))>.6
for _,p in enumerate(city['grass']):
    assert route.distance(sh.Polygon(ring(p[0])).buffer(0))>.6
for p in [eyes['hall-east'],eyes['hall-end']]:
    assert not square.covers(sh.Point(p))
    assert any(sh.Polygon(ring(g[0])).covers(sh.Point(p)) for g in city['grass'])
result = dict(source='© OpenStreetMap contributors · ODbL 1.0',sha256=sha,relation=rel,
              path=path,legs=legs,stops={key:i for i,(key,_) in enumerate(sequence) if key},
              minBoundary=round(route.distance(square.boundary),4))
(data/'hallWalk13.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
print('length',route.length,'min boundary',result['minBoundary'])
for (k,_),p in zip(sequence,path):
    if k:print(k,p,'shift',round(math.dist(p,eyes[k]),3))
