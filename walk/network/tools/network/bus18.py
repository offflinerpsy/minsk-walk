"""Derive straight bus runs in local coordinates. Run from network with pyosmium, numpy, shapely 2."""
from pathlib import Path
from collections import defaultdict
from hashlib import sha256
from math import hypot
import json,base64
import numpy as np
import osmium as osm
import shapely as sh

pbf='Minsk.osm.pbf'
def read(name):
    return json.loads(Path('data',name+'.json').read_bytes())

def xy(x,z):
    return (x-27.557)*65700,(53.907-z)*111300

def routes(selection=None):
    calls,ids,roadids=[],set(),set()
    for r in osm.FileProcessor(pbf,osm.osm.RELATION).with_filter(osm.filter.TagFilter(('route','bus'))):
        if selection and r.id not in selection:continue
        t=r.tags
        if t.get('type')!='route' or t.get('public_transport:version')!='2' or 'Сталічны' not in t.get('operator',''):continue
        ref=t.get('ref','')
        if not ref.isdigit() or int(ref)>199:continue
        roads=[m.ref for m in r.members if m.type=='w' and m.role=='']
        stops=[m.ref for m in r.members if m.type=='n' and m.role.startswith('stop')]
        if not roads or len(stops)<3:continue
        ids.add(stops[-1]);roadids.update(roads)
        for a,b in zip(r.members,list(r.members)[1:]):
            if a.type==b.type=='n' and a.role=='stop' and b.role=='platform' and a.ref not in (stops[0],stops[-1]):
                if selection and a.ref!=selection[r.id]:continue
                ids.update([a.ref,b.ref])
                calls.append((r.id,ref,a.ref,b.ref,stops[-1],roads))
    nodes,ways={},{}
    matches=defaultdict(list)
    for obj in osm.FileProcessor(pbf,osm.osm.NODE|osm.osm.WAY).with_filter(osm.filter.IdFilter(ids|roadids)):
        if obj.is_node() and obj.id in ids:
            nodes[obj.id]=(xy(obj.location.lon,obj.location.lat),dict(obj.tags))
        elif obj.is_way() and obj.id in roadids:
            ns=[n.ref for n in obj.nodes]
            ways[obj.id]=(ns,dict(obj.tags))
            for n in ids.intersection(ns):matches[n].append(obj.id)
    result={}
    for relation,ref,stop,platform,last,roads in calls:
        if any(k not in nodes for k in [last,stop,platform]):continue
        (x,z),t=nodes[stop]; (px,pz),p=nodes[platform]
        if t.get('public_transport')!='stop_position' or p.get('public_transport')!='platform':continue
        if max(abs(x),abs(z))<3400:continue
        for wid in matches[stop]:
            if wid not in roads:continue
            ns,w=ways[wid]
            if w.get('highway') not in ('primary','secondary','tertiary') or w.get('bridge') or w.get('tunnel'):continue
            i=roads.index(wid)
            if not 0<i<len(roads)-1 or roads[i-1] not in ways or roads[i+1] not in ways:continue
            before=ways[roads[i-1]][0];after=ways[roads[i+1]][0]
            direction=1 if ns[0] in before and ns[-1] in after else -1 if ns[-1] in before and ns[0] in after else 0
            if not direction or (w.get('oneway')=='yes' and direction<0):continue
            if not p.get('name:ru') or not nodes[last][1].get('name:ru'):continue
            if selection:
                assert w.get('surface')=='asphalt' and w.get('lanes')=='2' and w.get('oneway')=='no'
                assert all(p.get(key)=='yes' for key in ('shelter','bin','bench'))
                assert t.get('bus')=='yes' and t.get('ref:minsktrans')==p.get('ref:minsktrans')
            result.setdefault((wid,stop),dict(ref=ref,relation=relation,stop=stop,platform='n'+str(platform),way=wid,
                name=p['name:ru'],to=nodes[last][1]['name:ru'],street=w.get('name:ru'),shelter=p.get('shelter'),oneway=w.get('oneway'),
                direction=direction,ox=round(x,3),oz=round(z,3),px=round(px,3),pz=round(pz,3)))
    return result

def ribbons(calls,display):
    byid=defaultdict(list)
    for (wid,_),r in calls.items():byid[wid].append(r)
    # Only use single, unclipped segments present verbatim in the rendered road layer.
    segments=set()
    for k in ('road','main'):
        for line in display['base'][k]:
            segments.update((*a,*b) for a,b in zip(line,line[1:]))
    for k,wid,coords in read('basemap')['objects']:
        if wid not in byid:continue
        line=[tuple(round(v,1) for v in xy(*pt)) for pt in coords]
        width={'road':7.2,'main':13}[k]
        for (x,z),(a,b) in zip(line,line[1:]):
            if (x,z,a,b) not in segments:continue
            length=hypot(a-x,b-z)
            if length<100:continue
            for r in byid[wid]:
                sign=r['direction']
                u,v=(a-x)*sign/length,(b-z)*sign/length
                dx,dz=r['ox']-x,r['oz']-z
                at=(dx*u+dz*v)+(length if sign<0 else 0)
                if min(at,length-at)<40 or abs(dz*u-dx*v)>1.5:continue
                dx,dz=r['px']-r['ox'],r['pz']-r['oz']
                cross=dz*u-dx*v
                if not width/2-.6<cross<width/2+7 or abs(dx*u+dz*v)>10:continue
                yield dict(r,width=width,at=at,length=length,u=u,v=v,cross=cross,shift=dx*u+dz*v,ax=x if sign>0 else a,az=z if sign>0 else b)

def obstacles(display):
    green=read('green11')
    woods=[]
    for key,blob in green['tiles'].items():
        verts=np.frombuffer(base64.b64decode(blob),dtype='u1').reshape(-1,3)
        woods.append(np.array(list(map(int,key.split(','))))*green['cell']+verts[:,:2]*.5)
    woods.append(np.array([(x*.1,z*.1) for tile in read('outer-trees')['tiles'].values() for _,x,z in tile]))
    graph=np.fromfile('data/outdoor.bin',dtype='<i4').reshape(-1,2)
    n,m=graph[0]
    foot=sh.linestrings(graph[1:n+1][graph[1+n:]]*.01)
    buildings=[sh.Polygon(np.reshape(ring,(-1,2))*.1) for tile in read('city-shell')['tiles'].values() for *_,ring in tile]
    roads=[]
    for layer,width in (('road',7.2),('main',13),('lane',4.5)):
        roads.extend(sh.LineString([a,b]).buffer(width/2+.6) for line in display['base'][layer] for a,b in zip(line,line[1:]) if a!=b)
    crossings=[sh.LineString(c) for c in display['crossWays']+display['bike']]
    crossings.extend(sh.points(display['signals']+display['crossings']))
    return {k:sh.STRtree(v) for k,v in dict(walk=foot,trees=sh.points(np.concatenate(woods)),buildings=buildings,roads=roads,crossings=crossings).items()}

curb=1.55
def local(r,t,d=0):
    a=r['at']+t
    b=r['width']/2-curb+d
    return r['ax']+r['u']*a-r['v']*b,r['az']+r['v']*a+r['u']*b

def rectangle(r,lo,hi,left,right):
    return sh.Polygon([local(r,t,d) for t,d in [(lo,left),(hi,left),(hi,right),(lo,right)]])

def gap(index,shape):
    return float(sh.distance(index.geometries[index.nearest(shape)],shape))

def run(r,obs):
    if r['shelter']!='yes':return
    anchor=sh.Point(local(r,0))
    roads=obs['roads']
    matches=roads.query(anchor,predicate='intersects')
    if len(matches)!=1:return
    host=matches[0]
    def check(start,end):
        shape=rectangle(r,start-6,end+6,-1.25,1.25)
        for key,pad in [('crossings',5),('walk',1.15),('buildings',2),('trees',2.4),('roads',2)]:
            hit=obs[key].query(shape,predicate='dwithin',distance=pad)
            if key=='roads':hit=hit[hit!=host]
            if len(hit):return False
        return True
    if not check(-32,32):return
    ext=[]
    for sign,d in [(-1,r['at']),(1,r['length']-r['at'])]:
        a,b=32,min(int(d)-10,116)
        if b<a:return
        while b>a:
            t=(a+b+1)//2
            if check(min(sign*t,0),max(sign*t,0)):a=t
            else:b=t-1
        ext.append(a)
    if sum(ext)<=80:return
    start,end=ext
    swept=rectangle(r,-start-6,end+6,-1.25,1.25)
    gaps={k:round(gap(obs[k],swept),2) for k in ('walk','trees','buildings','crossings')}
    for shift in [0,-.8,.8,-1.6,1.6,-2.4,2.4]:
        pad=rectangle(r,shift-2.4,shift+2.4,curb+.55,curb+2.15)
        safe={k:round(gap(obs[k],pad),2) for k in ('walk','trees','buildings')}
        if safe['trees']<2.3 or safe['buildings']<2 or safe['walk']<.7:continue
        x,z=local(r,-start)
        sx,sz=local(r,shift,curb+1.35)
        out={k:r[k] for k in ('ref','name','to','street','relation','stop','platform','way','width','ox','oz','px','pz')}
        return dict(out,x=round(x,4),z=round(z,4),u=round(r['u'],9),v=round(r['v'],9),length=start+end,at=start,curb=curb,sx=round(sx,4),sz=round(sz,4),gaps=gaps,shelterGaps=safe)

# Keep the same public camera names and ordering across rebuilds. Every
# selected candidate must still pass the spatial and transport checks.
requested=[('grekova',9322214,6276155809),('parnikovaya',3779572,2870368653)]
def generate(rows,index):
    out=[]
    for id,relation,stop in requested:
        r,=[q for q in rows if q['relation']==relation and q['stop']==stop]
        data=run(r,index)
        assert data and data['length']>80 and data['shelterGaps']['walk']>1.1
        # Keep the actual terminal name but omit boarding instructions on the destination board.
        data['to']=data['to'].removesuffix(' (высадка пассажиров)')
        graph=index['walk']
        site=sh.Point(data['sx'],data['sz'])
        k=int(graph.nearest(site))
        path=graph.geometries[k]
        foot=path.interpolate(path.project(site))
        right=(foot.y-site.y)*data['u']-(foot.x-site.x)*data['v']
        data['walk']={'segment':k,'x':round(foot.x,3),'z':round(foot.y,3),
                      'distance':round(path.distance(site),2),'behindShelter':bool(right>0)}
        out.append(dict(id=id,**data,shelter=True))
    digest=sha256(Path(pbf).read_bytes()).hexdigest()
    assert digest==read('transit')['source']['sha256']
    return dict(sha256=digest,credit='© OpenStreetMap contributors · ODbL 1.0',runs=out)

if __name__=='__main__':
    display=read('map-display')
    selection={r:n for _,r,n in requested}
    selected=generate(list(ribbons(routes(selection),display)),obstacles(display))
    Path('data/bus18.json').write_text(json.dumps(selected,ensure_ascii=False,indent=2)+'\n')
    print([(r['name'],r['length']) for r in selected['runs']])
