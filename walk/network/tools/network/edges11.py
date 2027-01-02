"""Build outer Minsk street surfaces from the same metric axes as the raster."""
import json, re, base64, struct
from pathlib import Path
from collections import defaultdict
import shapely as sh

root = Path(__file__).resolve().parents[2]
base = json.loads((root/'data/map-display.json').read_text())['base']
widths = re.findall(r"\['(\w+)',([\d.]+)\]", (root/'tools/network/stripe-mesh.js').read_text().split('streetWidths=')[1].split('\n')[0])
assert len(widths) == 3
core = json.loads((root.parent/'data/city.json').read_text())['r']
tiles = defaultdict(list)
for k,w in widths:
    for line in base[k]:
        axis = sh.LineString(line)
        if axis.length < .1: continue
        shape = axis.buffer(float(w)/2, quad_segs=5).simplify(.025)
        x,z,u,v = shape.bounds
        for i in range(int((x-3)//300),int((u+3)//300)+1):
            for j in range(int((z-3)//300),int((v+3)//300)+1):
                if max(abs(i*300+150),abs(j*300+150)) > core:
                    tiles[i,j].append(shape)

def polygons(g):
    if g.geom_type == 'Polygon':
        if g.area > .0005: yield g
    elif hasattr(g,'geoms'):
        for part in g.geoms: yield from polygons(part)

def encode(data, geometry, x, z):
    for poly in polygons(geometry):
        data.append(1+len(poly.interiors))
        for ring in [poly.exterior,*poly.interiors]:
            data.append(len(ring.coords)-1)
            for a,b in ring.coords[:-1]:
                data.extend((round((a-x)*100),round((b-z)*100)))
    data.append(0)

result = {}
for (i,j), roads in sorted(tiles.items()):
    x,z = i*300,j*300
    box = sh.box(x,z,x+300,z+300)
    # The halo is wider than the final sidewalk. No edge is added on a tile cut.
    asphalt = sh.union_all(roads).intersection(sh.box(x-3,z-3,x+303,z+303))
    if asphalt.is_empty: continue
    curb = asphalt.buffer(.18,quad_segs=2)
    outer = asphalt.buffer(2.38,quad_segs=3)
    a,b,c = [sh.intersection(sh.set_precision(g,.01),box,grid_size=.01) for g in [asphalt,curb,outer]]
    a,b,c = [sh.MultiPolygon(list(polygons(g))) for g in [a,b,c]]
    if c.is_empty:continue
    data = []
    for g in [a,sh.difference(b,a,grid_size=.01),sh.difference(c,b,grid_size=.01)]: encode(data,g,x,z)
    result[f'{i},{j}'] = base64.b64encode(struct.pack('<%dH'%len(data),*data)).decode()
target = root/'data/edges11.json'
target.write_text(json.dumps(result,separators=(',',':'))+'\n')
print(len(result),'tiles',target.stat().st_size,'bytes')
