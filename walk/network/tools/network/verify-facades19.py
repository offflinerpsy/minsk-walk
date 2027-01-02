"""Compare both JS inventories to the source OSM ways and shared doorway nodes.
Run from network with Python 3, pyosmium and the same Node.js used to build the map.
"""
from pathlib import Path
from hashlib import sha256
import json
import sys
import subprocess
import osmium

pbf = Path(sys.argv[1] if len(sys.argv)>1 else 'Minsk.osm.pbf')
tiles = json.loads(Path('data/city-shell.json').read_bytes())
digest = sha256(pbf.read_bytes()).hexdigest()
assert digest == tiles['meta']['sha256']
# OSM ways are fetched by the IDs in the displayed shell, never nearest-centroid joins.
candidate = {id:(height,source) for tile in tiles['tiles'].values()
             for id,height,source,kind,_ in tile if kind==1 and height>=6}
maps = [{}, {}, {}]
walls = {}
for way in osmium.FileProcessor(str(pbf),osmium.osm.WAY).with_filter(osmium.filter.IdFilter(candidate.keys())):
    if way.tags.get('building') not in ('residential','apartments'):
        continue
    height,source = candidate[way.id]
    for i,key in enumerate(('building:material','building:colour','roof:shape')):
        value = way.tags.get(key)
        if value and (i!=2 or (height<=9.5 and source==1)):
            maps[i][str(way.id)] = value
    if height<=9.5:
        walls[str(way.id)] = list(dict.fromkeys(p.ref for p in way.nodes))

allowed = {'main','staircase','yes','home'}
node_ids = {k for ring in walls.values() for k in ring}
coords = {}
for n in osmium.FileProcessor(str(pbf),osmium.osm.NODE).with_filter(osmium.filter.IdFilter(node_ids)):
    if n.tags.get('entrance') in allowed:
        coords[n.id] = [n.id,round((n.location.lon-27.557)*6570000),round((53.907-n.location.lat)*11130000)]
entries = {key:sorted(coords[k] for k in ring if k in coords) for key,ring in walls.items()}
code = """
import {masonry19,colours19,roofs19} from './tools/network/facadeTraits19.js'
import {entrances19} from './tools/network/facadeEntrances19.js'
console.log(JSON.stringify([... [masonry19,colours19,roofs19].map(m=>Object.fromEntries(m)),entrances19]))
"""
built = json.loads(subprocess.check_output(['node','--input-type=module','-e',code]))
for row in built[-1].values():
    row.sort()
for key,actual,expected in zip(('building:material','building:colour','roof:shape','entrance'),built,[*maps,entries]):
    bad = sorted(k for k in set(actual)|set(expected) if actual.get(k)!=expected.get(k))
    assert not bad,(key,len(bad),[(k,actual.get(k),expected.get(k)) for k in bad[:3]])
print(json.dumps(dict(sha256=digest,materials=len(maps[0]),colours=len(maps[1]),roofs=len(maps[2]),
                     outlines=len(entries),empty=sum(not r for r in entries.values()),
                     entrances=sum(map(len,entries.values())),grekova={k:entries[k] for k in ('25428140','25428177')}), indent=2))
