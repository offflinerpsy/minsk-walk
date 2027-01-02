"""Read-only OSM supplement for the street renderer. Pass Minsk.osm.pbf as argv[1]."""
from collections import defaultdict
from hashlib import sha256
import base64
import json
import math
from pathlib import Path
import sys

import numpy as np
import osmium as osm
import shapely as sh
from walks_osm import pedestrian, permitted

root = Path(__file__).resolve().parents[2] / 'data'
pbf = Path(sys.argv[1])
inventory = json.loads((root / 'crossing-stripes.json').read_bytes())
assert sha256(pbf.read_bytes()).hexdigest() == inventory['source']['sha256']
ring = sh.geometry.shape(json.loads((root / 'mkad.geojson').read_bytes())['features'][0]['geometry'])
sh.prepare(ring)
# Only recover disconnected pedestrian components. Never restore edges pruned
# from foot-graph.bin in outdoor.bin for building conflicts or clearance.
graph = np.fromfile(root / 'foot-graph.bin', dtype='<i4').reshape(-1, 2)
routed = {tuple(p) for p in graph[1:1+graph[0,0]]}
ids = {r['id'] for k in ['bikePaths','bikeCrossings','bikeDesignatedCrossings','zebra','unmarked']
       for r in inventory[k]}
islands = {r['id']:r for r in inventory['zebra'] if r['tags'].get('crossing:island')=='yes'}
island_nodes, roads, crossings = {}, defaultdict(list), set()
anchors = defaultdict(list)
widths, ways, blocked = {}, [], set()
objects = (osm.FileProcessor(str(pbf), osm.osm.NODE | osm.osm.WAY)
           .with_locations().with_filter(osm.filter.EmptyTagFilter()))
for obj in objects:
    t = obj.tags
    if obj.is_node():
        if t.get('highway')=='crossing' and t.get('crossing:markings')!='no' and t.get('crossing')!='unmarked':
            crossings.add(obj.id)
        if not permitted(t):
            blocked.add(obj.id)
        continue
    if obj.id in islands:
        island_nodes[obj.id] = [n.ref for n in obj.nodes]
    if (t.get('highway') in ('primary','secondary','tertiary','trunk','residential','unclassified')
        and t.get('oneway') in ('yes','1','-1') and t.get('layer','0')=='0'
        and t.get('bridge','no')==t.get('tunnel','no')=='no'):
        for n in obj.nodes:
            if n.ref in crossings:
                roads[n.ref].append(obj.id)
    if obj.id in ids:
        if t.get('cycleway:width'):
            widths[obj.id] = t.get('cycleway:width')
        if all(t.get(k,'no')=='no' for k in ['bridge','tunnel','indoor']) and t.get('layer','0')=='0':
            for n in obj.nodes:
                anchors[n.ref].append(obj.id)
    if t.get('highway') not in ('footway','path','pedestrian') or not pedestrian(t):
        continue
    if any(t.get(k,'no')!='no' for k in ('bridge','tunnel','indoor','covered')) or t.get('layer','0')!='0':
        continue
    if t.get('surface') not in ('asphalt','paving_stones','paved','concrete','concrete:plates'):
        continue
    if len(obj.nodes)<2 or any(n.ref in blocked or not n.location.valid() for n in obj.nodes):
        continue
    nodes = [(n.ref,n.lon,n.lat) for n in obj.nodes]
    xy = [(round((x-27.557)*6570000),round((53.907-z)*11130000)) for _,x,z in nodes]
    if any(p in routed for p in xy) or not sh.contains_properly(ring, sh.LineString([p[1:] for p in nodes])):
        continue
    ways.append(dict(id=obj.id, nodes=[n for n,_,_ in nodes], points=[[x/100,z/100] for x,z in xy],
                     highway=t.get('highway'), surface=t.get('surface')))
# Require actual shared OSM node IDs. Centimetre coordinates are for display only.
links = {}
for w in ways:
    hits = {n:sorted(i for i in anchors.get(n,[]) if i!=w['id']) for n in w['nodes']}
    hits = {k:v for k,v in hits.items() if v}
    if hits:
        links[w['id']] = dict(w,shared=hits)
# A default 2.1 m footway can intrude into the district shell even when
# the OSM centreline is clear. Check actual shell footprints in a tile halo.
shell = json.loads((root/'city-shell.json').read_bytes())['tiles']
for w in links.values():
    path = sh.LineString(w['points'])
    x,z,u,v = path.bounds
    for i in range(int(x//300)-1,int(u//300)+2):
        for j in range(int(z//300)-1,int(v//300)+2):
            for bid,_,_,_,xy in shell.get(f'{i},{j}',[]):
                wall = sh.Polygon([(a/10,b/10) for a,b in zip(xy[::2],xy[1::2])])
                clearance = path.distance(wall)
                if clearance<1.1:
                    assert clearance>.5, (w['id'],bid)
                    w['halfWidth'] = min(w.get('halfWidth',1.05),math.floor(100*clearance-5)/100)
# A way-level island tag alone is insufficient. Verify two separate crossing
# nodes on different carriageways AND two asphalt intervals in the model.
tiles = json.loads((root/'edges11.json').read_bytes())
def asphalt(key):
    i,j = map(int,key.split(','))
    data = iter(np.frombuffer(base64.b64decode(tiles[key]),dtype='<u2').tolist())
    while count:=next(data):
        rings = [[(i*300+next(data)/100,j*300+next(data)/100) for _ in range(next(data))] for _ in range(count)]
        yield sh.Polygon(rings[0],rings[1:])

paint = defaultdict(list)
for wid,row in islands.items():
    pts = row['points']
    if len(pts)!=len(island_nodes[wid]) or any(max(abs(x),abs(z))<=2402 for x,z in pts):
        continue
    spans = [(idx,n) for idx,n in enumerate(island_nodes[wid]) if n in roads]
    if len(spans)!=2 or set(roads[spans[0][1]]) & set(roads[spans[1][1]]):
        continue
    line = sh.LineString(pts)
    x,z,u,v = line.bounds
    mask = sh.union_all([g for i in range(int((x-4)//300),int((u+4)//300)+1)
                         for j in range(int((z-4)//300),int((v+4)//300)+1)
                         if (key:=f'{i},{j}') in tiles for g in asphalt(key)])
    sections = sorted(sh.get_parts(line.intersection(mask)),key=lambda g:line.project(g.centroid))
    if len(sections)!=2 or sections[0].distance(sections[1])<.6:
        continue
    if any(g.distance(sh.Point(pts[k]))>.01 for g,(k,_) in zip(sections,spans)):
        continue
    # Follow each half individually. Require every complete bar including its
    # safety margin on asphalt. Leave the median and both pavements untouched.
    half = float(row['tags'].get('width',3.6))/2
    both = row['tags'].get('crossing:markings')=='zebra:bicolour'
    groups = []
    for section in sections:
        bars = []
        count = int((section.length-.2)/1.1)
        for i in range(count*(2 if both else 1)):
            a = (section.length-count*1.1)/2+i*(.55 if both else 1.1)
            p,q = section.interpolate(a),section.interpolate(a+.55)
            if p.distance(q)<.54:
                continue
            dx,dz = (q.x-p.x)/p.distance(q),(q.y-p.y)/p.distance(q)
            ring = [[round(c.x-dz*h,3),round(c.y+dx*h,3)] for c,h in ((p,-half),(p,half),(q,half),(q,-half))]
            if mask.contains(sh.Polygon(ring).buffer(.08)):
                bars.append([int(both and i%2),*ring])
        groups.append(bars)
    if min(map(len,groups))>=2:
        key=f'{int(pts[0][0]//300)},{int(pts[0][1]//300)}'
        paint[key].append(dict(id=wid,shared={n:roads[n] for _,n in spans},groups=groups))
data = dict(source=inventory['source'],widths=widths,footways=list(links.values()),islands=paint)
print('islands',[(w['id'],list(map(len,w['groups']))) for rows in paint.values() for w in rows])
(root/'bike12.json').write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n')
print(len(widths),'widths',len(links),'footways',sum(len(w['nodes'])-1 for w in links.values()),'segments')
