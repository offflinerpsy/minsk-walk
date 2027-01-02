"""Paved pedestrian areas. Work in projected metres and preserve interior rings."""
from pathlib import Path
import json,math,osmium
import shapely as sh
from collections import defaultdict
out=defaultdict(list)
ids=set()
def ring(nodes):
    return [((p.lon-27.557)*65700,(53.907-p.lat)*111300) for p in nodes]
for a in osmium.FileProcessor('Minsk.osm.pbf').with_areas().with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)):
    t=a.tags
    if t.get('highway') not in ('pedestrian','footway') or t.get('area')!='yes' or t.get('surface') not in ('paving_stones','sett','concrete','concrete:plates','paved','tile','cobblestone'):continue
    if t.get('tunnel') or t.get('bridge') or t.get('indoor') or t.get('building') or str(t.get('layer','0')).startswith('-'):continue
    for r in a.outer_rings():
        p=sh.Polygon(ring(r),[ring(q) for q in a.inner_rings(r)])
        if not p.is_valid or p.area<2:continue
        x,z,X,Z=p.bounds
        for i in range(math.floor(x/300),math.floor(X/300)+1):
            for j in range(math.floor(z/300),math.floor(Z/300)+1):
                if max(abs(i+.5),abs(j+.5))<8:continue
                piece=sh.clip_by_rect(p,i*300,j*300,(i+1)*300,(j+1)*300)
                if piece.area<.1:continue
                ids.add(a.orig_id())
                for tri in sh.get_parts(sh.constrained_delaunay_triangles(sh.make_valid(piece))):
                    for u,v in list(tri.exterior.coords)[:3]:
                        out[f'{i},{j}'].extend([round(u*100),round(v*100)])
print(len(ids),55582268 in ids,len(out))
assert 55582268 in ids
Path('data/plazas11.json').write_text(json.dumps(dict(ways=sorted(ids),tiles=out),separators=(',',':'))+'\n')
