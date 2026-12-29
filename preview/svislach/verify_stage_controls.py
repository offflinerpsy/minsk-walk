"""Counterfactual check that tightened preview tests reject real changed behavior."""
import argparse,json,shutil,subprocess,tempfile
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('stage',type=Path);p.add_argument('temp_parent',type=Path);opts=p.parse_args()
base=opts.stage.resolve()
checks=[
 ('route-replaced','data/svislach-walk.json','"key": "preview-svislach"','"key": "other-svislach"','avenue-walk','expected keys'),
 ('lost-side-wall','src/musicLane.js','matches(157.1, 186.6, 174.1, 200.5)','matches(1517.1, 186.6, 174.1, 200.5)','city','portal and side both required'),
 ('wrong-dock-action','src/visitSpots.js','        choose(s.to - 1)','        choose(s.to)','visitSpots','accessible dock'),
]
for name,path,old,new,target,mark in checks:
 with tempfile.TemporaryDirectory(dir=opts.temp_parent) as d:
  p=Path(d)
  # Independent staging temp whose source and data dirs are copies; large
  # immutable assets can be read without copying from the exact staging tree.
  for k in ['package.json','src','data','tests','public','node_modules','models']:
   u=base/k
   if k in ['src','data','tests']:shutil.copytree(u,p/k)
   elif u.exists():(p/k).symlink_to(u.resolve())
  f=p/path;s=f.read_text()
  if s.count(old)!=1:raise ValueError('stale mutation anchors '+path)
  f.write_text(s.replace(old,new))
  r=subprocess.run(['node','--test','tests/'+target+'.test.mjs'],cwd=p,capture_output=True,text=True)
  if r.returncode!=1 or (mark!='expected keys' and mark not in r.stdout):raise ValueError('broken guard '+name+' '+r.stdout+r.stderr)
  assert 'ERR_ASSERTION' in r.stdout
  bad=[l.split(' (')[0] for l in r.stdout.splitlines() if l.startswith('✖ ')]
  print(json.dumps({'contradiction':name,'testFile':target,'observedExit':r.returncode,'wanted':'reject','failures':bad},ensure_ascii=False))
