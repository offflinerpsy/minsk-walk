"""Audit crossing20.js against a local PBF without changing rendering data."""
from hashlib import sha256
import json
import osmium as osm
from pathlib import Path
from subprocess import check_output
import sys

source = Path(sys.argv[1])
folder = Path(__file__).resolve().parent
inventory = json.loads((folder.parents[1] / 'data/crossing-stripes.json').read_bytes())
assert sha256(source.read_bytes()).hexdigest() == inventory['source']['sha256']
model = json.loads(check_output(['node', '--input-type=module', '-e',
    "import {radial20} from './crossing20.js';console.log(JSON.stringify(radial20))"], cwd=folder))
roads = model['carriageways']
wanted = [model['id'], 3542203717, 8187023185]
for road in roads:
    wanted.extend(road[k] for k in ['node', 'approach', 'exit'])
tags, ways, coords = {}, {}, {}
for item in osm.FileProcessor(str(source), osm.osm.NODE | osm.osm.WAY).with_filter(osm.filter.IdFilter(wanted)):
    tags[item.id] = dict(item.tags)
    if item.is_node():
        coords[item.id] = [round((item.location.lon - 27.557) * 65700, 2),
                           round((53.907 - item.location.lat) * 111300, 2)]
    else:
        ways[item.id] = [n.ref for n in item.nodes]

t = tags[model['id']]
assert t['crossing:island'] == 'yes' and t['surface'] == model['surface']
assert ways[model['id']][1:-1] == [r['node'] for r in roads]
for road in roads:
    node = road['node']
    n = tags[node]
    assert coords[node] == [road['x'], road['z']]
    assert n['highway'] == 'crossing' and n['crossing:island'] == 'no' and n['kerb'] == model['kerb']
    for key in ('crossing', 'bicycle'):
        assert n[key] == t[key] == model[key]
    assert n['crossing:markings'] == t['crossing:markings'] == model['markings']
    assert n.get('tactile_paving') == t.get('tactile_paving') == model['tactile']
    for k in ('approach', 'exit'):
        wid = road[k]
        w = tags[wid]
        assert int(w['lanes']) == road['lanes'] and w['oneway'] == 'yes'
        assert (w.get('parking:lane:right', w.get('parking:right:orientation')) == 'parallel') == road['parkingRight']
        if k == 'approach':
            assert ways[wid][-1] == node and coords[ways[wid][-2]] == road['from']
        else:
            assert ways[wid][0] == node
print('OSM OK', model)
