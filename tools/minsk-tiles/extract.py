"""Rebuild the offline avenue corridor using public data, never downloads at runtime.
Usage: python tools/minsk-tiles/extract.py Minsk.osm.pbf N53E027.hgt.gz
Install osmium, shapely, networkx, numpy only for re-import.
"""
import gzip, hashlib, json, math, sys
from pathlib import Path
import osmium, networkx as nx, numpy as np
from shapely.geometry import Polygon, LineString, box
ROOT=Path(__file__).resolve().parents[2]; OUT=ROOT/'data/minsk-tiles'
def write(name,obj): (OUT/name).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def proj(loc): return [round((loc.lon-27.557)*65700,3),round((53.907-loc.lat)*111300,3)]
def ll(x,z):return [round(53.907-z/111300,7),round(27.557+x/65700,7)]
xmin,xmax=2000,3080; zmin,zmax=-2110,-1130
bounds=box(xmin-100,zmin-100,xmax+100,zmax+100)
features=[]; graph=nx.Graph(); positions={};ids={}
def val(s,fallback):
 try:return float(s.split(';')[0].rstrip('m').strip())
 except:return fallback
def cat(t):
 if t.get('building') and t.get('building') not in ('no','underground','construction','roof') and not t.get('building:part'):return 'building'
 if t.get('area:highway') and t.get('area')!='no':return 'paving'
 if t.get('landuse') in ('grass','forest','meadow','village_green') or t.get('leisure') in ('garden','park') or t.get('natural') in ('wood','grassland','scrub'):return 'green'
 if t.get('natural')=='water':return 'water'
 if t.get('highway') in ('footway','path','steps','pedestrian','cycleway'):return 'path'
 if t.get('highway') in ('primary','secondary','tertiary','residential','living_street','service','unclassified','trunk','primary_link','secondary_link'):return 'road'
 return None
class Read(osmium.SimpleHandler):
 def node(self,n):
  p=proj(n.location)
  if not xmin-30<=p[0]<=xmax+30 or not zmin<=p[1]<=zmax:return
  t=n.tags;k='lamp' if t.get('highway')=='street_lamp' else 'tree' if t.get('natural')=='tree' else 'bench' if t.get('amenity')=='bench' else None
  if k:features.append(dict(id='n'+str(n.id),k=k,p=p))
 def way(self,w):
  t=w.tags; kind=cat(t)
  if not kind or t.get('tunnel')=='yes' or t.get('location')=='underground' or t.get('indoor')=='yes' or val(t.get('layer'),0)<0:return
  nodes=[(n.ref,proj(n.location)) for n in w.nodes if n.location.valid()]
  if len(nodes)<2:return
  minx=min(p[0] for _,p in nodes); maxx=max(p[0] for _,p in nodes)
  if minx>xmax+100 or maxx<xmin-100:return
  pts=[p for _,p in nodes]; line=LineString(pts)
  if not bounds.intersects(line):return
  t=dict(t); d=dict(id='w'+str(w.id),k=kind,p=pts)
  if kind in ('road','path'):
   if t.get('area')=='yes':return
   default= (3.3*val(t.get('lanes'),2) if kind=='road' else 2)
   d['w']=round(max(.5,min(32,val(t.get('width'),default))),2)
   if kind=='path' and t.get('access') not in ('private','no') and t.get('highway') not in ('cycleway','steps') and t.get('foot')!='no':
    for (a,pa),(b,pb) in zip(nodes,nodes[1:]):
     if a==b:continue
     positions[a]=pa;positions[b]=pb
     x,z=[(pa[i]+pb[i])/2 for i in (0,1)]; dev=abs(z-(144-.672*x))
     graph.add_edge(a,b,cost=math.dist(pa,pb)*(1+min(3,dev/35)**2),way=w.id,width=d['w'])
  else:
   if len(pts)<4 or pts[0]!=pts[-1]:return
   if kind=='building':
    levels=val(t.get('building:levels'),None);h=val(t.get('height'),None)
    d.update(kind=t.get('building'),levels=levels,minH=val(t.get('min_height'),val(t.get('building:min_level'),0)*3.2),paint=t.get('building:colour'),roof=t.get('roof:colour'),h=round(h or ((levels or 3)*3.2),2), heightBasis='tag:height' if h else 'tag:levels' if levels else 'model:3-storey')
  nm=t.get('name:ru',t.get('name')) or t.get('addr:housenumber')
  if nm:d['name']=nm
  features.append(d)
if __name__=='__main__':
 pbf,dem=sys.argv[1:3]
 if sha(pbf)!='dee3e2a9a807107de687ad6da082e864aae2726a03d56f060822fa058cfd443d':raise SystemExit('unreviewed PBF')
 Read().apply_file(pbf,locations=True)
 def nearest(x,z):return min(positions,key=lambda n:math.dist(positions[n],(x,z)))
 anchor=nearest(2307,-1407.6)
 component=nx.node_connected_component(graph,anchor)
 print('component',len(component),'range',min(positions[n][0] for n in component),max(positions[n][0] for n in component),flush=True)
 start=min(component,key=lambda n:math.dist(positions[n],(2140,144-.672*2140)))
 end=min(component,key=lambda n:math.dist(positions[n],(2880.288,-1725.506)))
 assert positions[start][0]<2260 and positions[end][0]>2680, 'incomplete connected sidewalk'
 route=nx.shortest_path(graph,start,end,weight='cost')
 routeinfo=[dict(id=a,p=positions[a],way=graph[a][b]['way'],w=graph[a][b]['width']) for a,b in zip(route,route[1:])]
 routeinfo.append(dict(id=end,p=positions[end],w=routeinfo[-1]['w']))
 print('route',[(r['id'],r['p'],r.get('way')) for r in routeinfo])
 # Existing terrain is quantized, river-datum-adjusted and smoothed; match the exact old edge by
 # continuing the signed raw DEM change east from its corresponding z on the old boundary.
 levels=np.array(json.load(open(ROOT/'data/heights.json'))).reshape(385,385)/10
 raw=np.frombuffer(gzip.open(dem).read(),'>i2').reshape((3601,3601))
 def bil(a,i,j):
  i=float(np.clip(i,0,a.shape[1]-1.001));j=float(np.clip(j,0,a.shape[0]-1.001));I,J=int(i),int(j);u,v=i-I,j-J
  return (a[J,I]*(1-u)+a[J,I+1]*u)*(1-v)+(a[J+1,I]*(1-u)+a[J+1,I+1]*u)*v
 def hgt(x,z):
  lat,lon=ll(x,z);return bil(raw,(lon-27)*3600,(54-lat)*3600)
 def height(x,z):
  c=bil(levels,(min(x,2400)+2400)/12.5,(z+2400)/12.5)
  return round(c+(0 if x<=2400 else .8*(hgt(x,z)-hgt(2400,z))),3)
 # Pin all strips to the same global 10 m lattice; sample every mesh and both seams identically.
 cases=[(2000,2400),(2400,2680),(2680,3080)]
 for f in features:
  pts=f['p'];xs=[pts[0]] if isinstance(pts[0],float) else [p[0] for p in pts]
  if f['k']=='building':
   mi,ma=min(xs),max(xs)
   if any(mi<x<ma for x in (2400,2680)): print('seam building',f['id'],mi,ma)
 cache={}
 native_height=height
 def height(x,z):
  key=(x,z)
  if key not in cache:cache[key]=native_height(x,z)
  return cache[key]
 sky=[]
 for f in features:
  if f['k']!='building':continue
  pts=f['p'];cx=sum(p[0] for p in pts)/len(pts);cz=sum(p[1] for p in pts)/len(pts)
  if xmin<=cx<=xmax and zmin<=cz<=zmax:f['base']=height(cx,cz)
  if f['id'] in ('w25528665','w89831250') or (f['h']>=24 and 'base' in f):
   sky.append({**f,'p':[[round(x,1),round(z,1)] for x,z in Polygon(pts).simplify(3).exterior.coords]})
 # The freestanding curved entablature is tagged 5 storeys / min_level 4. Its 28 mapped
 # columns share the same soffit; if elevations differ slightly, their bottoms still meet their footprint.
 ent=next(f for f in features if f['id']=='w89831250');arc=Polygon(ent['p']).buffer(2)
 for f in features:
  if f.get('kind')=='column' and arc.intersects(Polygon(f['p'])):f['top']=round(ent['base']+ent['minH'],3)
 overview=[]
 for left,right in cases:
  xs=list(range(left,right,40))+[right];zs=list(range(zmin,zmax,40))+[zmax];
  overview.append({'xs':xs,'zs':zs,'h':[height(x,z) for z in zs for x in xs]})
 manifest=[]
 for i,(left,right) in enumerate(cases):
  local=[]
  for f in features:
   pts=f['p'];xs=[pts[0]] if isinstance(pts[0],float) else [p[0] for p in pts]
   # A feature retains the same geometry + OSM id in each intersected tile; renderer
   # draws one instance under reference count, including seam-straddling building/lamps.
   if min(xs)<=right and max(xs)>=left:local.append(f)
  obj=dict(id=i,v='2026-12-26.1',box=[left,zmin,right,zmax],step=10,z0=zmin,nz=(zmax-zmin)//10+1,nx=(right-left)//10+1,
   heights=[round(height(x,z)*1000) for z in range(zmin,zmax+1,10) for x in range(left,right+1,10)],features=sorted(local,key=lambda f:f['id']))
  file=f'tile-{i}.json';write(file,obj);manifest.append(dict(id=i,file=file,sha256=sha(OUT/file),box=obj['box'],bytes=(OUT/file).stat().st_size,objects=len(local)))
 write('manifest.json',dict(version='2026-12-26.1',origin=[53.907,27.557],controlX=2260,dataX=2400,tiles=manifest,skyline=sky,overview=overview,route=routeinfo,pbfSha=sha(pbf),demSha=sha(dem)))
