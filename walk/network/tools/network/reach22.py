"""Regenerate the reviewed gate approaches. Python 3.11 and pyosmium 4."""
import os
for k in ('MAX_WORK_QUEUE_SIZE', 'MAX_INPUT_QUEUE_SIZE', 'MAX_OUTPUT_QUEUE_SIZE', 'POOL_THREADS'):
    os.environ.setdefault('OSMIUM_'+k,'1')
import argparse, hashlib, json, math, struct
from pathlib import Path
import osmium as osm
from walks_osm import pedestrian, permitted

# OSM identity proofs, not coordinates. Each row identifies the site, the
# pedestrian way and one adjacent pair in outdoor.bin, then the *unrouted*
# continuation, segment by segment from the final graph vertex to the gate.
CASES = [
    ('r14620332',942088719,8724076150,8724076149,[(529627553,5144603647),(533578602,5176353587)]),
    ('w23586637',691076157,6482311343,6521987842,[]),
    ('w25868073',85063468,986940666,986940680,[(85063468,3668287566)]),
    ('w380239364',143974540,839760211,8863033212,[(957856124,8863033213)]),
    ('w1427208360',669555226,838386858,6270054347,[]),
    ('w341667987',86957074,1011598476,4090618321,[(407025855,4090618322)]),
]
ZOO = [135798765,1097682587,1097682589]
DATA = Path(__file__).resolve().parents[2]/'data'

def project(p):
    return (round((p.lon-27.557)*65700,5),round((53.907-p.lat)*111300,5))

def inside(poly,p):
    x,y=p
    return sum((b>y)!=(d>y) and x<(c-a)*(y-b)/(d-b)+a for (a,b),(c,d) in zip(poly,poly[1:]))%2==1

def read_osm(pbf,rows):
    ids={int(r['key'][1:]) for r in rows if r['key'][0]=='n'}
    ids.update(ZOO)
    for site,way,adj,node,legs in CASES:
        ids.update((int(site[1:]),way,adj,node))
        for pair in legs:
            ids.update(pair)
    xy,tags,ways={},{},{}
    # A two-pass filtered stream avoids a city-wide coordinate cache and
    # a native ID bitmap spanning billions of sparse node identifiers.
    pool=osm.io.ThreadPool(1)
    for obj in osm.FileProcessor(str(pbf),osm.osm.WAY|osm.osm.RELATION,thread_pool=pool):
        if obj.id not in ids:continue
        tags[obj.type_str()+str(obj.id)]=dict(obj.tags)
        if obj.is_way():
            ways[obj.id]=[v.ref for v in obj.nodes]
        elif obj.id==14620332:
            assert obj.tags.get('type')=='multipolygon'
            assert sorted((m.type,m.role,m.ref) for m in obj.members)==sorted(('w','outer',w) for w in ZOO)
    for refs in ways.values():
        ids.update(refs)
    for obj in osm.FileProcessor(str(pbf),osm.osm.NODE,thread_pool=pool):
        if obj.id not in ids:continue
        tags['n'+str(obj.id)]=dict(obj.tags)
        xy[obj.id]=project(obj.location)
    return xy,tags,ways

def generate(pbf):
    register=json.loads((DATA/'district-register.json').read_text())
    rows=[r for r in register['rows'] if r['route'] is None]
    with pbf.open('rb') as stream:
        digest=hashlib.file_digest(stream,'sha256').hexdigest()
    shell=DATA/'city-shell.json'
    assert hashlib.sha256(shell.read_bytes()).hexdigest()==register['sha256']['city-shell.json']
    assert digest==json.loads(shell.read_text())['meta']['sha256']
    xy,tags,ways=read_osm(pbf,rows)
    raw=(DATA/'outdoor.bin').read_bytes()
    n,m=struct.unpack_from('<II',raw)
    assert hashlib.sha256(raw).hexdigest()==register['sha256']['outdoor.bin']
    coords=memoryview(raw)[8:8+n*8]
    pairs=memoryview(raw)[8+n*8:]
    ids={}
    def graph_id(v):
        if v not in ids:
            key=tuple(round(k*100) for k in xy[v])
            hits=[i for i,p in enumerate(struct.iter_unpack('<ii',coords)) if p==key]
            assert len(hits)==1,(v,key,hits)
            ids[v]=hits[0]
        return ids[v]
    sites=[]
    for ref,way,adj,node,legs in CASES:
        t=tags[ref]
        outer=ZOO if ref.startswith('r') else [int(ref[1:])]
        ring=ways[outer[0]][:]
        for w in outer[1:]:
            part=ways[w]
            if part[-1]==ring[-1]:
                part=part[::-1]
            assert part[0]==ring[-1]
            ring.extend(part[1:])
        assert ring[0]==ring[-1]
        polygon=[xy[k] for k in ring]
        gate=legs[-1][1] if legs else node
        entrance=tags['n'+str(gate)]
        assert gate in ring
        assert entrance.get('entrance') in ('yes','main') or entrance.get('barrier')=='gate'
        assert entrance.get('access','yes')=='yes' and entrance.get('foot','yes')=='yes' and entrance.get('locked','no')=='no'
        assert all(permitted(tags['n'+str(k)]) for k in [adj,node])
        assert pedestrian(tags['w'+str(way)])
        a,b=graph_id(adj),graph_id(node)
        assert any((i==a and j==b) or (i==b and j==a) for i,j in struct.iter_unpack('<II',pairs))
        proof=[]
        length=0
        prev=adj
        for w,v in [(way,node),*legs]:
            line=ways[w]
            assert abs(line.index(v)-line.index(prev))==1
            road=tags['w'+str(w)]
            assert pedestrian(road) or (w==529627553 and road['highway']=='track' and permitted(road))
            assert v==gate or permitted(tags['n'+str(v)])
            if prev!=adj:
                length+=math.dist(xy[prev],xy[v])
            x,z=xy[prev]
            X,Z=xy[v]
            # No boundary crossing between samples, including concave outlines.
            for start,end in zip(polygon,polygon[1:]):
                def turn(p,q,r):
                    return (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
                assert not (turn(start,end,xy[prev])*turn(start,end,xy[v])<0 and
                            turn(xy[prev],xy[v],start)*turn(xy[prev],xy[v],end)<0)
            for k in range(101):
                if k==100 and v==gate:continue
                assert not inside(polygon,(x+(X-x)*k/100,z+(Z-z)*k/100)),(ref,w,k)
            proof.append([w,road['highway'],prev,v,xy[prev],xy[v]])
            prev=v
        assert length<=60
        matches=[]
        for r in rows:
            key=r['key']
            if key.startswith('n'):
                pt=xy[int(key[1:])]
                assert math.dist(pt,((r['lon']-27.557)*65700,(53.907-r['lat'])*111300))<.2
                if not inside(polygon,pt):continue
            elif key==ref:
                pt=None
            else:continue
            matches.append([key,r['title'],r['kind'],r['area'],pt])
        assert matches
        sites.append(dict(site=ref,name=t['name:ru'],outer=outer,ring=polygon,gate=gate,
            entrance={k:entrance[k] for k in ('entrance','barrier','foot','opening_hours') if k in entrance},
            fee=t.get('fee'),node=b,neighbor=a,meters=round(length,4),proof=proof,matches=matches))
    return dict(source=register['source'],date=register['date'],graph=register['sha256']['outdoor.bin'],
        pbf=digest,sites=sites)

if __name__=='__main__':
    if not __debug__:raise RuntimeError('Validation requires enabled assertions')
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path,nargs='?',default=Path('Minsk.osm.pbf'))
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    data=generate(args.pbf)
    dest=DATA/'reach22.json'
    s=json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n'
    if args.check:assert s==dest.read_text()
    else:dest.write_text(s)
    for r in data['sites']:print(r['site'],r['name'],r['meters'],len(r['matches']))
