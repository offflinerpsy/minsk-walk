"""Rebuild the Minsk ODbL data layer from BBBike PBF and Mapzen heights."""
import gzip, json, sys, random
from pathlib import Path
import osmium as osm
import numpy as np
import shapely as s
from shapely.geometry import LineString,Polygon,box
from scipy.ndimage import gaussian_filter, map_coordinates
from py_straight_skeleton import compute_skeleton
R=2400
extent=box(-R,-R,R,R)
def xy(p): return ((p.lon-27.557)*65700,(53.907-p.lat)*111300)
def chain(nodes): return [xy(n) for n in nodes if n.location.valid()]
def flat(r):return [round(v,1) for pt in r.coords for v in pt]
def number(raw,default=0):
    try:return float(raw.split(';')[0].replace(',','.').split()[0])
    except Exception:return default
def pieces(g,k):
    if g.geom_type==k and not g.is_empty: yield g
    elif hasattr(g,'geoms'):
        for a in g.geoms:yield from pieces(a,k)
def rings(g):
    return [flat(g.exterior)]+[flat(r) for r in g.interiors if Polygon(r).area>3]
def inside(n):
    x,z=xy(n)
    return max(abs(x),abs(z))<R
crossings=[];rails=[];roads=[];houses=[];green=[];rivers=[];paving=[];trees=[];poles=[];benches=[];parts=[]; waterholes=[]
types={'motorway':10,'trunk':10,'primary':9,'secondary':7,'tertiary':7,'residential':6,'unclassified':5,'living_street':5,'service':3.8,'footway':2,'path':1.4,'pedestrian':6,'cycleway':2,'steps':2.5}
class Extract(osm.SimpleHandler):
    def node(self,n):
        if not inside(n):return
        t=n.tags
        pos=[round(a,1) for a in xy(n)]
        if t.get('highway')=='crossing' and number(t.get('layer'))>=0 and t.get('crossing')!='unmarked':
            crossings.append(pos)
        if t.get('natural')=='tree': trees.append(pos)
        if t.get('highway')=='street_lamp': poles.append(pos)
        if t.get('amenity')=='bench': benches.append(pos)
    def way(self,w):
        t=w.tags
        if t.get('railway') in ('rail','tram') and not t.get('tunnel') and any(n.location.valid() and inside(n) for n in w.nodes):
            p=chain(w.nodes)
            if len(p)>=2:
                for l in pieces(LineString(p).intersection(extent),'LineString'):
                    if l.length>1:rails.append(flat(l.simplify(.16)))
        if not t.get('highway') or t.get('area')=='yes' or t.get('tunnel') or t.get('indoor') or t.get('location')=='underground':return
        if not any(n.location.valid() and inside(n) for n in w.nodes): return
        kind=t['highway'].replace('_link','')
        if kind not in types:return
        p=chain(w.nodes)
        if len(p)<2:return
        if t.get('oneway')=='-1': p.reverse()
        k=0 if kind in ('footway','path','steps','cycleway') else (1 if kind=='pedestrian' else (2 if kind in ('service','living_street') else (4 if kind in ('primary','trunk','motorway','secondary') else 3)))
        lanes=number(t.get('lanes'))
        width=number(t.get('width'),lanes*3.35+.4 if lanes and k>=3 else types[kind])
        br=int(t.get('bridge','no')!='no')
        name=t.get('name:ru',t.get('name','')) if k>=1 else ''
        for l in pieces(LineString(p).intersection(extent),'LineString'):
            if l.length<=0.4:continue
            path=[k,round(min(25,width if width>=0.3 else types[kind]),1),br,flat(l.simplify(.18)),name,int(lanes),int(t.get('oneway') in ('yes','1','-1'))]
            if br:path.append(w.id)
            roads.append(path)
    def area(self,a):
        t=a.tags
        if t.get('location')=='underground' or number(t.get('layer'))<0 or t.get('indoor'):return
        if t.get('building') and t.get('building') not in ('roof','ruins','construction','no','underground'):kind='house'
        elif t.get('building:part') and t.get('height'):kind='part'
        elif t.get('natural')=='water' or t.get('waterway')=='riverbank':kind='water'
        elif t.get('landuse') in ('forest','grass','village_green','meadow','allotments') or t.get('natural') in ('grassland','wood','scrub') or t.get('leisure') in ('park','garden','pitch','recreation_ground'):kind='green'
        elif t.get('highway') or t.get('area:highway') or t.get('amenity')=='parking' or t.get('place')=='square':kind='paving'
        else:return
        for outer in a.outer_rings():
            if not any(n.location.valid() and inside(n) for n in outer): continue
            p=chain(outer)
            if len(p)<4:continue
            g=Polygon(p,[chain(r) for r in a.inner_rings(outer)]).buffer(0)
            if kind!='house':g=g.intersection(extent)
            for h in pieces(g,'Polygon'):
                if h.area<4:continue
                if kind=='house' and h.area>12:houses.append((a.orig_id(),s.orient_polygons(h.simplify(.28)),dict(t)))
                elif kind=='part':parts.append((h,number(t['height'])))
                elif kind=='water': (rivers if h.area>1800 else waterholes).append(h)
                elif kind=='green':green.append(h)
                elif kind=='paving':paving.append(h)
Extract().apply_file(sys.argv[1],locations=True)
print(len(houses),'buildings',len(roads),'streets',len(rivers),'water features',len(trees),'trees')
water=s.unary_union(rivers).simplify(.32)
greens=s.unary_union(green).difference(water).simplify(.32)
print('Water:',water.area,water.bounds)
q=np.linspace(-R,R,385)
X,Z=np.meshgrid(q,q)
samples=np.frombuffer(gzip.open(sys.argv[2]).read(),'>i2').astype(float).reshape((3601,3601))
H=map_coordinates(samples,[(54-53.907+Z/111300)*3600,(.557+X/65700)*3600],order=1)
dist=s.distance(s.points(X,Z),water)
ref=np.median(H[dist<1])
heights=np.clip(gaussian_filter(H,4)-ref,0,42)*.8
heights=gaussian_filter(heights*np.clip(dist/65,0,1),1)
print('Terrain:',ref,heights.min(),heights.max())
def roof(g):
    # Indexed straight skeleton. Complex footprints get a flat fallback.
    try:
        f=s.orient_polygons(g.simplify(.65))
        if len(f.exterior.coords)>65 or len(f.interiors):return None
        sk=compute_skeleton(list(f.exterior.coords)[:-1],[])
        verts=[[round(v.position.x,2),round(v.position.y,2),round(v.time,2)] for v in sk.nodes]
        faces=[a[:-1] for a in sk.get_faces() if len(a)>3]
        if not faces or any(v[2]>19 or v[2]<0 for v in verts):return None
        return [verts,faces]
    except Exception:return None
rng=random.Random(2601)
buildings=[]
partIndex=s.STRtree([a for a,b in parts])
manual={25387231:32,538208752:30.7,482601336:35,25327478:36,56144897:15,25327537:16,156144834:15,25327560:27,25327517:6,25327511:11,25387237:10,25387252:7.6}
for i,h,t in houses:
    x,z=h.centroid.coords[0]
    old=(-390<x<225 and 115<z<565) or (-180<x<96 and -249<z<-42) or (-655<x<-323 and 203<z<485)
    levels=number(t.get('building:levels'))
    high=number(t.get('height'),levels*3.2)
    if high<0.3:
        high=levels*3.2
        ph=[(parts[j][0].area,parts[j][1]) for j in partIndex.query(h,predicate='intersects') if h.contains(parts[j][0].representative_point()) and 2<parts[j][1]<120]
        if ph:high=max(ph)[1]
    if not high:high=rng.choice((7.5,8,9,11)) if old else (3.7 if h.area<120 else (15 if h.area<900 else 19))
    high=manual.get(i,high)
    levels=max(1,round(levels or high/(3.7 if old else 3.25)))
    shaped=(old or t.get('roof:shape') in ('hipped','gabled','half-hipped') or (high<19 and h.area<1300 and rng.random()<.66)) and t.get('roof:shape')!='flat' and h.area<4500 and high<25
    sr=roof(h) if shaped else None
    addr=' '.join([t.get('addr:street:ru',t.get('addr:street','')),t.get('addr:housenumber','')]).strip()
    meta={key:t[tag] for key,tag in [('kind','building'),('roof','roof:colour'),('paint','building:colour'),('material','building:material')] if t.get(tag)}
    buildings.append([i,rings(h),round(high,1),levels,int(old),sr,addr,meta])
def polys(src):return [rings(h) for h in pieces(src,'Polygon') if h.area>3]
data={'r':R,'crossings':crossings,'rails':rails,'buildings':buildings,'roads':roads,'grass':polys(greens),'paved':polys(s.unary_union(paving).simplify(.4)),'water':polys(water),'pools':polys(s.unary_union(waterholes).simplify(.32)),'trees':trees,'lamps':poles,'benches':benches}
Path('data/city.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
Path('data/heights.json').write_text(json.dumps(np.round(heights*10).astype(int).ravel().tolist(),separators=(',',':')))
print('Indexed hipped roofs:',sum(1 for b in buildings if b[5]))
