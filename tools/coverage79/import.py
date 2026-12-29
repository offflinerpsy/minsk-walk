"""Rebuild offline city index from pinned local files only. See docs/coverage79/README.md."""
import sys,json,hashlib,gzip,base64,datetime,os,math,re,collections,unicodedata,pathlib
import osmium as o
from shapely import from_wkb,union_all
from shapely.geometry import Point,LineString,Polygon,box,mapping
from shapely.ops import transform
from shapely.prepared import prep
from pyproj import Transformer
from shapely.strtree import STRtree
p=pathlib.Path(sys.argv[1]); out=pathlib.Path('data/coverage79'); out.mkdir(exist_ok=True)
load=lambda f:json.loads(pathlib.Path(f).read_text())
dump=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'),sort_keys=True)
h=lambda f:hashlib.file_digest(open(f,'rb'),'sha256').hexdigest()
expected='2351e2bed65faa41172ec2b5fd6db6a0dfba67ad56aeb6a3d21ea871125f0413'
if h(p/'belarus.osm.pbf') != expected:
 raise ValueError('National source SHA-256 differs from pinned 2026-12-26 input; replace or re-audit it')
ids=[59199,59202,59208,59209,59246,59249,59250,59252,59257]
def quant(x,y):return [round((x-27.35)*100000),round((y-53.77)*100000)]
def simpleline(line,tol=.000013):
 a=list(line.simplify(tol,preserve_topology=True).coords)
 return [n for xx,yy in a for n in quant(xx,yy)]
def aslines(g):
 if g.geom_type in ('LineString','LinearRing'):return [g]
 elif hasattr(g,'geoms'):return [c for s in g.geoms for c in aslines(s)]
 return []
f=o.geom.WKBFactory();bounds={};bt={}; city=None
for x in o.FileProcessor(str(p/'admin.osm.pbf')).with_locations().with_areas().with_filter(o.filter.EntityFilter(o.osm.AREA)):
 if x.from_way() or x.orig_id() not in ids+[59195]:continue
 g=from_wkb(bytes.fromhex(f.create_multipolygon(x)))
 if x.orig_id()==59195:city=g
 else: bounds[x.orig_id()]=g;bt[x.orig_id()]=dict(x.tags)
assert city is not None and set(bounds)==set(ids)
D=[bounds[i] for i in ids];T=STRtree(D);c=prep(city)
metric=Transformer.from_crs('EPSG:4326','EPSG:32635',always_xy=True).transform
area=lambda geom:transform(metric,geom).area
length=lambda geom:transform(metric,geom).length if not geom.is_empty else 0
assert city.geom_type=='MultiPolygon' and len(city.geoms)==3 and box(27.29,53.73,28.13,54.06).covers(city)
assert area(city.symmetric_difference(union_all(D)))<.01, 'District union differs from city; stop and re-audit'
def lineowners(g):
 remaining=g;own={}
 for d in sorted(map(int,T.query(g,predicate='intersects'))):
  piece=remaining if D[d].covers(remaining) else remaining.intersection(D[d])
  ls=aslines(piece)
  if ls:
   own[d]=union_all(ls); remaining=remaining.difference(own[d])
  if remaining.is_empty:break
 return own
def pointowner(g):return sorted(map(int,T.query(g,predicate='intersects')))
def rings(g):
 return [[[simpleline(q.exterior,.00007)]+[simpleline(k,.00007) for k in q.interiors]][0] for q in g.geoms]
stats=[dict(osmFeatures=[0]*6,streets=set(),footM=0.,walkM=0.,crossProof=0,walkIDs=set(),accepted=[],open=[]) for d in D]
sourceIds=set();herit=collections.defaultdict(list);records=[]; nameSet=set(); regs=[];sites=[]
stypes=set('motorway trunk primary secondary tertiary unclassified residential living_street pedestrian service road'.split())
ptypes=set('footway pedestrian path steps corridor'.split())
def kind(t):
 name=t.get('name') or t.get('name:ru') or t.get('name:be')
 hw=t.get('highway')
 if hw=='crossing' or t.get('footway')=='crossing' or t.get('cycleway')=='crossing':return 2
 if hw and hw in stypes and name:return 0
 if hw and hw in ptypes:return 1
 if t.get('leisure') in ('park','garden','nature_reserve') or t.get('place')=='square':
  if 'сквер' in (name or '').lower() or t.get('place')=='square' or t.get('leisure')=='garden':return 3
  return 4
 if (t.get('historic') or t.get('heritage') or t.get('ref:BY:heritage') or t.get('ref:by:heritage') or t.get('tourism') in ('museum','attraction','artwork','gallery','viewpoint') or t.get('amenity') in ('theatre','place_of_worship','arts_centre') or t.get('aeroway')=='aerodrome' or t.get('man_made')=='tower' and name or t.get('building') in ('cathedral','church','synagogue','mosque')):return 5
 return None
def put(i,t,g,typ,src,areaobj=False):
 key=kind(t)
 if key is None or g.is_empty or not c.intersects(g):return
 if i in sourceIds:return
 if g.geom_type=='LineString' and not c.covers(g):
  g=g.intersection(city)
  if g.is_empty:return
 similar=g.geom_type.endswith('LineString') or key in (0,1) and g.geom_type=='MultiLineString'
 if similar:
  own=lineowners(g); mask=sum(1<<j for j in own)
  if not mask:return
  parts=[a for a in aslines(g) if a.length>0]
  if not parts:return
  cpt=max(parts,key=lambda a:a.length).interpolate(.5,normalized=True)
 else:
  cover=g if c.covers(g) else city.intersection(g)
  if cover.is_empty:return
  cpt=cover.representative_point(); owners=pointowner(cpt)
  if not owners:return
  mask=1<<owners[0]
 name=t.get('name',''); ru=t.get('name:ru',''); be=t.get('name:be','')
 al=list(dict.fromkeys(a.strip() for k,v in t.items() if k in ('alt_name','old_name','short_name','loc_name','official_name','name:en','alt_name:ru','alt_name:be','short_name:ru','short_name:be','old_name:ru','old_name:be') for a in v.split(';') if a.strip() not in ('',name,ru,be)))
 label=ru or be or name
 # preserve all three raw source name keys, not fabricated translations
 code=t.get('ref:BY:heritage') or t.get('ref:by:heritage') or t.get('ref:BY') or t.get('ref:BY-HCV') or t.get('ref:belarus:heritage') or ''
 if not code:
  code=next((v for k,v in t.items() if ('heritage' in k.lower() or k.lower().startswith('ref')) and any(a.isdigit() for a in v) and len(v)>=8 and any(a in v for a in 'АБВГДЕЖ')),'')
 closed=next((k+'='+t[k] for k in ('access','foot') if t.get(k) in ('no','private')),'')
 paths=[simpleline(l) for l in parts] if similar else ([simpleline(max(g.geoms,key=lambda q:q.area).exterior,.00005)] if g.geom_type=='MultiPolygon' and key in (3,4) else [])
 if key==0 and not paths:return
 sourceIds.add(i)
 records.append([i,key,mask,*quant(cpt.x,cpt.y),name,ru,be,al,closed,code,paths])
 if key==5 and code:
  for r in code.split(';'):herit[r.strip()].append(i)
 if key==5 and label:sites.append((i,label,cpt))
 for j in range(len(ids)):
  if mask>>j&1:
   s=stats[j];s['osmFeatures'][key]+=1
   if key==0:
    nm=unicodedata.normalize('NFC',label.casefold().replace('ё','е')).strip();s['streets'].add(nm); nameSet.add(nm)
   if key==1 and similar:s['footM']+=length(own[j])
 if key==2:regs.append((i,cpt,min(j for j in range(9) if mask>>j&1)))
fp=o.FileProcessor(str(p/'expanded.osm.pbf')).with_locations().with_areas().with_filter(o.filter.KeyFilter('highway','footway','cycleway','tourism','heritage','historic','place','leisure','amenity','aeroway','man_made','building','ref:BY:heritage','ref:by:heritage'))
for x in fp:
 t=dict(x.tags);k=kind(t)
 if k is None:continue
 if x.is_node(): put('n'+str(x.id),t,Point(x.location.lon,x.location.lat),'point',x)
 elif x.is_way():
  # Areas use a representative interior point; open paths stay linear. Closed highways still have geometry.
  if x.is_closed() and k in (3,4,5):continue
  try:ps=[(n.lon,n.lat) for n in x.nodes]
  except o.InvalidLocationError:continue
  if len(ps)>1:put('w'+str(x.id),t,LineString(ps),'way',x)
 elif x.is_area() and k in (3,4,5):
  try:g=from_wkb(bytes.fromhex(f.create_multipolygon(x)))
  except (RuntimeError,ValueError):continue
  if not g.is_valid:g=g.buffer(0)
  put(('w' if x.from_way() else 'r')+str(x.orig_id()),t,g,'area',x,True)
records.sort(key=lambda a:(a[0][0],int(a[0][1:])))
walk=load(p/'walks.json');net=union_all([LineString(t['coords']) for t in walk]); owned=lineowners(net)
for j,g in owned.items():stats[j]['walkM']=round(length(g),2)
for t in walk:
 for j in lineowners(LineString(t['coords'])):stats[j]['walkIDs'].add(t['id'])
# Crossing ID is counted only if BOTH baseline city crossing and tested bidirectional route agree within 1m.
from shapely.geometry import MultiPoint
cross=load('data/city.json')['crossings']
st=STRtree([Point(x,z) for x,z in cross]); screened=[]
for i,pt,j in regs:
 w=Point((pt.x-27.557)*65700,(53.907-pt.y)*111300)
 if len(st.query(w,predicate='dwithin',distance=1)) and length(LineString([pt,net.interpolate(net.project(pt))]))<=1:
  stats[j]['crossProof']+=1;screened.append(i)
places=load('data/places.json')+load('tools/coverage79/accepted-extra.json')
# Historical acceptance evidenced by coordinator receipts. Not the same as live availability.
ledger=load('tools/coverage79/acceptance-ledger.json')
approvals={key:entry['pr'] for key,entry in ledger.items()}
acceptedHeads={key:entry['head'] for key,entry in ledger.items()}
visits=['station','gates','town-hall','opera','red-church']
assert not (set(approvals)&set(visits)), 'Published and draft snapshots must be disjoint'
assert set(approvals)|set(visits) <= {v['id'] for v in places}
assert all(re.fullmatch('[0-9a-f]{40}', sha) for sha in acceptedHeads.values())
for v in places:
 pt=Point(v['lon'],v['lat']); ds=pointowner(pt);district=ds[0] if ds else None
 if district is None:continue
 if v['id'] in approvals:stats[district]['accepted'].append(v['id'])
 if v['id'] in visits:stats[district]['open'].append(v['id'])
 records.append(['visit:'+v['id'],5,1<<district,*quant(pt.x,pt.y),v['title'],v['title'],'',v.get('aliases',[]),'','',[]])
# Stream deterministic gzip chunks. No HTTP fetch in the app; build embeds all parts.
files=[]
for a in range(0,len(records),2400):
 raw=dump(records[a:a+2400]).encode(); gz=gzip.compress(raw,compresslevel=9,mtime=0)
 name='part-%03d.json'%(a//2400);(out/name).write_text(dump(base64.b64encode(gz).decode())+'\n')
 files.append([name,len(raw),len(gz),hashlib.sha256(raw).hexdigest()])
assert len(ids)==9 and not any(s['osmFeatures'][0]==0 or s['osmFeatures'][3]+s['osmFeatures'][4]==0 or s['osmFeatures'][5]==0 for s in stats)
districts=[]
for j,(i,s) in enumerate(zip(ids,stats)):
 s['streets']=len(s['streets']);s['walkIDs']=sorted(s['walkIDs']);s['footM']=round(s['footM'],2)
 districts.append(dict(id='r'+str(i),ru=bt[i].get('name:ru',''),be=bt[i].get('name:be',''),native=bt[i]['name'],rings=rings(D[j]),stats=s))
meta=dict(version=1,date='2026-12-26T21:21:21Z',sourceSHA256=expected,districts=districts,sourceCity='r59195',cityRings=rings(city),extent=city.bounds,fullCover=box(27.29,53.73,28.13,54.06).covers(city),bbbikeMissingKm2=round(area(city.difference(box(27.28,53.74,27.93,54.05)))/1e6,4),areaKm2=round(area(city)/1e6,4),districtSymmetricDifferenceM2=round(area(city.symmetric_difference(union_all(D))),2),totalStreetKeys=len(nameSet),rowCount=len(records),files=files,visits=visits,accepted=approvals,acceptedHeads=acceptedHeads,crossingIDs=screened,walks=[{k:v for k,v in t.items() if k!='coords'} for t in walk],heritageRefs=herit)
(pathlib.Path('src/coverage79Chunks.js')).write_text('// Generated by tools/coverage79/import.py.\n'+''.join('import p%d from "../data/coverage79/%s" with {type:"json"}\n'%(i,row[0]) for i,row in enumerate(files))+'export default ['+','.join('p%d'%i for i in range(len(files)))+']\n')
(out/'manifest.json').write_text(dump(meta)+'\n');print('DONE',len(records),len(files),len(herit),meta['bbbikeMissingKm2'],meta['districtSymmetricDifferenceM2'],[d['stats']['streets'] for d in districts], flush=True)
