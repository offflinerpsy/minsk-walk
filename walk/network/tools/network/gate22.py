"""Validate the three OSM references used by the exterior zoo gate model."""
import sys
import json
import math
import hashlib
from pathlib import Path
from reach22 import DATA, read_osm, ZOO

def validate(pbf):
    if not __debug__:
        raise RuntimeError('Gate checks need assertions')
    data=json.loads((DATA/'reach22.json').read_text())
    with pbf.open('rb') as stream:
        assert hashlib.file_digest(stream,'sha256').hexdigest()==data['pbf']
    xy,tags,ways=read_osm(pbf,[])
    site=next(s for s in data['sites'] if s['site']=='r14620332')
    assert site['outer']==ZOO
    boundary=tags['r14620332']
    assert boundary['tourism']=='zoo' and boundary['barrier']=='fence'
    assert boundary['fee']=='yes' and boundary['fee']==site['fee']
    gate=5176353587
    assert gate==site['gate']
    props=tags['n'+str(gate)]
    assert all(props.get(k)==v for k,v in dict(barrier='gate',material='steel',foot='yes',motor_vehicle='no').items())
    ids=ways[135798765]
    i=ids.index(gate)
    j=site['ring'].index(list(xy[gate]))
    assert [list(xy[v]) for v in ids[i-2:i+2]]==site['ring'][j-2:j+2]
    p=site['proof'][-1]
    assert p[:4]==[533578602,'footway',5144603647,gate]
    assert ways[533578602][-2:]==[gate,5144603647]
    assert tags['w533578602']['surface']=='paving_stones'
    assert p[4:]==[list(xy[k]) for k in p[2:4]]
    print(json.dumps(dict(gate=props,walk=tags['w533578602'],length=math.dist(*p[4:]),
                          contour=ids[i-2:i+2],fence=boundary.get('fence_type')),ensure_ascii=False))

if __name__=='__main__':
    validate(Path(sys.argv[1] if len(sys.argv)>1 else 'Minsk.osm.pbf'))
