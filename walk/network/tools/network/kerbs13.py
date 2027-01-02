"""Find straight, paired kerb faces in the same centimetre masks used by edges11.js."""
from collections import defaultdict
from hashlib import sha256
import base64, json, math, sys
from functools import lru_cache
from pathlib import Path

import numpy as np
import osmium as osm
import shapely as sh

root = Path(__file__).resolve().parents[2] / 'data'
inventory = json.loads((root/'crossing-stripes.json').read_bytes())
bike = json.loads((root/'bike12.json').read_bytes())
tiles = json.loads((root/'edges11.json').read_bytes())
islands = {w['id'] for group in bike['islands'].values() for w in group}
pbf = Path(sys.argv[1])
assert sha256(pbf.read_bytes()).hexdigest() == inventory['source']['sha256']
rows = {r['id']:r for k in ['bikeCrossings','zebra'] for r in inventory[k]}
zebras = {r['id'] for r in inventory['zebra']}
# Respect negative survey data even if the display subset omits node tags.
blocked, no_pad, tagged = set(), set(), set()
for obj in (osm.FileProcessor(str(pbf), osm.osm.NODE | osm.osm.WAY)
            .with_filter(osm.filter.EmptyTagFilter())):
    t = obj.tags
    no = t.get('tactile_paving')=='no'
    if obj.is_node():
        if no: tagged.add(obj.id)
        continue
    if obj.id not in rows: continue
    if no or any(n.ref in tagged for n in obj.nodes): no_pad.add(obj.id)
    if (t.get('layer','0')!='0' or any(t.get(k,'no')!='no' for k in ('bridge','tunnel','indoor'))
        or t.get('kerb')=='raised' or t.get('access')=='private'):
        blocked.add(obj.id)

@lru_cache(maxsize=100)
def masks(i,j):
    key = f'{i},{j}'
    if key not in tiles: return [sh.Polygon()]*3
    data = iter(np.frombuffer(base64.b64decode(tiles[key]),dtype='<u2').tolist())
    layers = []
    for _ in range(3):
        rings = []
        while n:=next(data):
            p = [[(i*300+next(data)/100,j*300+next(data)/100) for _ in range(next(data))] for _ in range(n)]
            rings.append(sh.Polygon(p[0],p[1:]))
        layers.append(sh.union_all(rings))
    return layers

# Exclude other crossing cuts and cycle ribbons from the landing, even
# when they have different OSM ids. Shared strip ends are outside the apron.
others,ids = [],[]
for layer in ['bikeCrossings','bikeDesignatedCrossings','bikePaths','unmarked','zebra']:
    for way in inventory[layer]:
        wid = way['id']
        if layer.startswith('bike') and wid in zebras: continue
        value = way['tags'].get('width',3.6 if layer=='zebra' else 3 if layer=='unmarked' else 2.4)
        if layer.startswith('bike'): value = bike['widths'].get(str(wid),value)
        try: width = min(8,max(1,float(value)))
        except ValueError: width = 3.6
        ids.append(wid)
        others.append(sh.LineString(way['points']).buffer(width/2+(.06 if layer=='bikePaths' else 1.12)))
tree = sh.STRtree(others)
core = json.loads((root.parent.parent/'data/city.json').read_bytes())['r']
levels = np.asarray(json.loads((root.parent.parent/'data/heights.json').read_bytes()))
n = math.isqrt(levels.size)
levels = levels.reshape(n,n)
def grade_change(m,n,t):
    for edge in range(math.floor(m/12.5)+1,math.ceil(n/12.5)):
        if abs(edge*12.5)>=core: continue
        idx = int(edge+core/12.5)
        if abs(t[idx-1]+t[idx+1]-2*t[idx])>1e-4: return True
    return False

claimed = []
out = defaultdict(list)
for wid,r in rows.items():
    if wid in blocked: continue
    ped = wid in zebras
    tags,points = r['tags'],r['points']
    if not ped and (tags.get('segregated')!='yes' or tags.get('crossing:markings')=='no'): continue
    if tags.get('crossing:island')=='yes' and wid not in islands: continue
    a,b = np.array([points[0],points[-1]])
    length = np.linalg.norm(b-a)
    if length<4 or length>75: continue
    u = (b-a)/length
    v = np.array([-u[1],u[0]])
    width = tags.get('width',3.6 if ped else 2.4)
    try: half = float(width if ped else bike['widths'].get(str(wid),width))/2+.12
    except ValueError: continue
    if not .8<half<3.5: continue
    line = sh.LineString([a,b])
    if max(map(line.distance,map(sh.Point,points)))>.32: continue
    x,z,X,Z = line.bounds
    layers = [masks(i,j) for i in range(int((x-7)//300),int((X+7)//300)+1)
              for j in range(int((z-7)//300),int((Z+7)//300)+1)]
    road,curb,walk = map(sh.union_all,zip(*layers))
    edges = sorted(sh.get_parts(road.intersection(line)),key=lambda g:line.project(g.centroid))
    if len(edges)!=(2 if wid in islands else 1): continue
    banks,footprints = [],[]
    for index,g in enumerate(edges):
        if g.length<2: break
        for side in [-1,1]:
            p = np.array(g.coords[0 if side<0 else -1])
            # Measure the skew of the actual curb against the crossing axis.
            other = road.boundary.intersection(sh.LineString([p+v-u,p+v+u]))
            if other.geom_type!='Point' or other.is_empty: break
            k = (np.array(other.coords[0])-p)@u
            if abs(k)>.42: break
            slope = math.hypot(1,k)
            def box(x,y,t,h):
                return sh.Polygon([p+(v+k*u)*d+side*u*l*slope for d,l in [(x,t),(x,h),(y,h),(y,t)]])
            extent = half+1.36
            inset = next((d for d in (.016,.035,.055) if curb.covers(box(-extent,extent,d,.18-d))),None)
            if not inset: break
            median = len(edges)==2 and ((index==0 and side==1) or (index==1 and side==-1))
            depth = min(2.29,edges[0].distance(edges[1])/2-.07) if median else 2.29
            if depth<1.18 or not walk.covers(box(-extent,extent,.20+inset,depth)): break
            rect = box(-extent,extent,.01,depth)
            if any(rect.intersects(q) for q in claimed+footprints): break
            if any(ids[idx]!=wid for idx in tree.query(rect,predicate='intersects')): break
            # No second ramp axis or terrain knot through the blocks.
            if any(not -3<((c-a)@u)<length+3 for c in rect.exterior.coords): break
            xmin,zmin,xmax,zmax = rect.bounds
            if grade_change(xmin,xmax,levels[0] if z<0 else levels[-1]): break
            if grade_change(zmin,zmax,levels[:,0] if x<0 else levels[:,-1]): break
            footprints.append(rect)
            banks.append([*np.round(p,4),round(float(k),6),side,round(depth,3),inset])
    if len(banks)!=2*len(edges): continue
    claimed.extend(footprints)
    pad = ped and wid not in no_pad and tags.get('foot')!='no'
    key = f'{int(a[0]//300)},{int(a[1]//300)}'
    out[key].append([wid,int(pad),banks])
    if wid in [1356596412,132442661,204146145]: print(wid,pad,banks)
print('ways',sum(map(len,out.values())),'banks',sum(len(b) for rows in out.values() for _,_,b in rows),
      'pads',sum(len(b) for rows in out.values() for _,p,b in rows if p))
(root/'kerbs13.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
