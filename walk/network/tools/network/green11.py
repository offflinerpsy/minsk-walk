"""Bake district vegetation from Minsk OSM plus the actual R10 drawing/route masks."""
import base64, hashlib, json, math
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import osmium
import shapely as sh

def read(name):
    return json.loads(Path('data', name).read_bytes())

pbf = Path("Minsk.osm.pbf")
shell = read("city-shell.json")
display = read("map-display.json")
border = sh.Polygon(display["outline"][0])
sh.prepare(border)
assert shell["meta"]["sha256"] == hashlib.sha256(pbf.read_bytes()).hexdigest()
block = defaultdict(list)
zones = defaultdict(list)
rows = defaultdict(list)
rng = np.random.default_rng(1107)
classes = ["row", "hedge", "wood", "scrub", "park", "avenue", "grass", "yard"]

def xy(nodes):
    return [((p.lon-27.557)*65700, (53.907-p.lat)*111300) for p in nodes]

def collect_area(o):
    t = o.tags
    n, l, a, u = (t.get(k) for k in ('natural', 'leisure', 'amenity', 'landuse'))
    key = None
    if n == 'water' or t.get('waterway') == 'riverbank' or t.get('water'):
        dest = block[2.]
    elif t.get('building') or t.get('building:part'):
        dest = block[3.6]
    elif (l in ('playground','pitch','sports_centre','swimming_pool','stadium','track','skate_park')
          or a in ('parking','bicycle_parking','fountain','marketplace','bus_station','parking_space')
          or u in ('construction','railway','cemetery') or t.get('area:highway')
          or t.get('place') == 'square' or t.get('surface') in ('asphalt','paved','paving_stones','concrete')):
        dest = block[1.5]
    else:
        if n == 'wood' or u == 'forest': key = 'wood'
        elif n in ('scrub','shrubbery') or t.get('barrier') == 'hedge': key = 'scrub'
        elif l in ('park','garden') or u in ('recreation_ground','village_green'): key = 'park'
        elif u == 'grass' or t.get('landcover') == 'grass': key = 'grass'
        elif u == 'residential': key = 'yard'
        else: return
        dest = zones[key]
    for ring in o.outer_rings():
        poly = sh.Polygon(xy(ring), [xy(h) for h in o.inner_rings(ring)])
        if poly.is_valid and sh.intersects(border, poly): dest.append(poly)

def collect_line(o):
    t = o.tags
    h = t.get('highway')
    width = 0
    if h:
        width = (8.5 if h in ('motorway','trunk','primary') else
                 5.2 if h in ('secondary','tertiary','unclassified') or h.endswith('_link') else
                 4.2 if h in ('residential','living_street') else
                 3.2 if h in ('service','track','pedestrian') else 2.35)
        try: width = max(width, min(30., float(t.get('width','0'))/2+1.1))
        except ValueError: pass
    elif t.get('railway') in ('rail','tram','light_rail'): width = 4.
    elif t.get('waterway'): width = 4.6
    kind = 'row' if t.get('natural') == 'tree_row' else 'hedge' if t.get('barrier') == 'hedge' else None
    if not (width or kind) or len(o.nodes)<2: return
    line = sh.LineString(xy(o.nodes))
    if not sh.intersects(border,line): return
    if width: block[width].append(line)
    if kind: rows[kind].append(line)

for o in (osmium.FileProcessor(str(pbf)).with_areas()
          .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY|osmium.osm.AREA))):
    try:
        if o.is_area(): collect_area(o)
        else: collect_line(o)
    except osmium.InvalidLocationError: pass

print('areas', {k:len(v) for k,v in zones.items()},'linear', {k:len(v) for k,v in rows.items()},flush=True)
for buildings in shell["tiles"].values():
    for *_, coords in buildings: block[3.6].append(sh.Polygon(np.reshape(coords,(-1,2))*.1))
for ts in read("outer-trees.json")["tiles"].values():
    for _, x, z in ts: block[5.0].append(sh.Point(x*.1,z*.1))
for name,w in [('lane',4.2),('road',5.2),('main',8.5),('river',4.6)]:
    for path in display['base'][name]:
        line = sh.LineString(path)
        block[w].append(line)
        if name != 'river':
            for d in (-w-2.2,w+2.2):
                for piece in sh.get_parts(sh.offset_curve(line,d)):
                    if piece.length>12: rows['avenue'].append(piece)
for path in display['base']['lake']: block[2.].append(sh.Polygon(path).buffer(0))
for path in display['bike']+display['crossWays']: block[2.35].append(sh.LineString(path))
for x,z in display['crossings']+display['signals']: block[5.].append(sh.Point(x,z))
for node in shell["places"]: block[5.].append(sh.Point(node[3],node[4]))
data = np.fromfile("data/outdoor.bin",dtype="<i4")
n,m = data[:2]
points = data[2:2+n*2].reshape(-1,2)*.01
block[2.35].extend(sh.linestrings(points[data[2+n*2:].reshape(-1,2)]))
print('masks',sum(map(len,block.values())),flush=True)

# Check the final quantized centres against all exclusion masks, in metres.
def candidates():
    for name in classes:
        for line in rows[name]:
            step = {'hedge':1.65,'row':8.7,'avenue':12.5}[name]
            count = max(1,round(line.length/step))
            yield name, sh.get_coordinates(sh.line_interpolate_point(line,(np.arange(count)+.5)/count,normalized=True))
        for poly in zones[name]:
            step = {'wood':8.,'scrub':4.3,'park':10.3,'grass':13.,'yard':16.}[name]
            if poly.area < 6: continue
            a,b,c,d = poly.bounds
            i,j = math.ceil((c-a)/step),math.ceil((d-b)/step)
            grid = np.indices((i,j)).reshape(2,-1).T
            coords = np.round(([a,b]+(grid+rng.random((i*j,2)))*step)*2)*.5
            sh.prepare(poly)
            yield name,coords[sh.contains_xy(poly,*coords.T)]

allxy, kinds = [], []
for kind, coords in candidates():
    if len(coords):
        allxy.append(coords)
        kinds.append(np.full(len(coords), classes.index(kind),dtype='u1'))
coords = np.round(np.concatenate(allxy)*2)*.5
labels = np.concatenate(kinds)
del allxy, kinds
ok = (np.max(np.abs(coords),axis=1)>2405)&sh.contains_xy(border,*coords.T)
coords, labels = coords[ok], labels[ok]
print('candidates',len(coords),flush=True)
# One tree search per feature rather than one feature search per density grid point.
index = sh.STRtree(sh.points(coords))
ok = np.ones(len(coords),bool)
for w,features in block.items():
    for a in range(0,len(features),2000):
        _, hit = index.query(features[a:a+2000],predicate='dwithin',distance=w)
        ok[hit] = False
del index
coords, labels = coords[ok], labels[ok]
print('after clearance',len(coords),flush=True)
# Keep surveyed rows first, then woodland, parks, avenues, grass and courtyards.
index = sh.STRtree(sh.points(coords))
ok = np.ones(len(coords),bool)
bush = np.isin(labels,[1,3]) | ((labels>=4)&(rng.random(len(coords))<.18)&(labels!=5))
for a in range(0,len(coords),20000):
    idx,nb = index.query(index.geometries[a:a+20000],predicate='dwithin',distance=4.9)
    idx += a
    pair = (nb>idx)&(np.sum((coords[idx]-coords[nb])**2,axis=1)<np.where(bush[idx]&bush[nb],1.45,np.where(bush[idx]|bush[nb],2.45,4.9))**2)
    for i,j in zip(idx[pair],nb[pair]):
        if ok[i]: ok[j]=False
tiles = defaultdict(bytearray)
counts = Counter()
for (x,z),k,b in zip(coords[ok],labels[ok],bush[ok]):
    i,j = math.floor(x/120),math.floor(z/120)
    tiles[f'{i},{j}'].extend([int(2*(x-i*120)),int(2*(z-j*120)),int(k)+8*int(b)])
    counts[classes[k]]+=1
result = dict(source=shell['meta']['source'],sha256=shell['meta']['sha256'],cell=120,classes=classes,
              counts=counts,shrubs=int(bush[ok].sum()),tiles={k:base64.b64encode(v).decode() for k,v in sorted(tiles.items())})
Path('data/green11.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
print(counts,sum(counts.values()),'shrubs',result['shrubs'],flush=True)
