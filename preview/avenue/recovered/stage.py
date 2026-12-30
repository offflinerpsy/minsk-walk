"""Restore #86's own local-stage adapters, without touching main.
Requires verified offline manifest, an exact pinned local Git base, and
offline dependencies from that base. Never runs an entrypoint from the ZIP.
"""
import argparse,json,re,subprocess,tempfile
from pathlib import Path
from intake import P,intake,require,obj,files,git
BASE='e9c43e75ee9b2eb7f4756a231c21072d0e93bb36'
D=Path(__file__).parent
def merge(path,ours,base,theirs):
 with tempfile.TemporaryDirectory() as tmp:
  names=[Path(tmp)/x for x in ('o','b','t')]
  for n,b in zip(names,(ours,base,theirs)):n.write_bytes(b)
  r=subprocess.run(['git','merge-file','-p','-L','existing','-L','main','-L','incoming',*map(str,names)],capture_output=True)
  require(r.returncode<128,'Merge failed '+path)
 if not r.returncode:return r.stdout
 def resolution(m):
  a,b=m[1],m[2]
  if path=='src/main.js' and 'trail.viewState()' in a and 'trail.viewState()' in b:return b
  if path=='src/world.js' and ('p.clock' in a or 'p.phase' in a) and 'finishShot' in b:
   return '          if (p.phase !== undefined) light(p.phase)\n'+ '\n'.join(x for x in b.strip('\n').splitlines() if 'update(' not in x)+'\n          update(p.clock === undefined ? 4200 : p.clock * 1000)\n'
  if path=='src/visitData.js' and '[station, gates, church, hall, opera,' in a and '[station, gates, church, hall, opera,' in b:
   return 'export const visits = [station, gates, church, hall, opera, october, victory].map(prepare)\n'
  if path=='src/walkPanel.js' and any(x in a and x in b for x in ('viewState:','restoreView','getWorld()')):return b
  if path=='src/visitSpots.js' and 'october:' in a and 'victory:' in b:return a+'  },\n'+b
  if path in ('src/visitSpots.js','src/visits.css','src/squares.js','src/life.js','src/visitData.js'):return a+'\n'+b
  if path=='src/visits.js':
   if 'comparisonSource' in a and 'originalDetail' in b:return a+'    }\n'+b
   if 'vHintMobile' in a and 'vExternalDetail' in b:return b.replace('<p id="vHintMobile"></p>',a.strip())
   if 'current.original' in a and 'const detail = pairedDetail()' in b:return a+b[b.index('      const detail = pairedDetail()'):]
  return m[0]
 o=re.sub(r'^<<<<<<< existing\n([\s\S]*?)^=======\n([\s\S]*?)^>>>>>>> incoming\n',resolution,r.stdout.decode(),flags=re.M)
 require('<<<<<<<' not in o and '>>>>>>>' not in o,'Unresolved overlap '+path)
 return o.encode()
def stage(repo,reference,archive,out):
 # Attestation with both exact trees is mandatory here (intake alone can
 # produce a deliberately weaker recovery receipt).
 B=files(repo,BASE)
 require(not out.exists() or not any(out.iterdir()),'New isolated stage required')
 def save(p,b):
  d=out/p;d.parent.mkdir(parents=True,exist_ok=True);d.write_bytes(b)
 def base(p):
  b=git(repo,'cat-file','blob',B[p]);require(obj('blob',b)==B[p],'Pin mismatch '+p);return b
 with tempfile.TemporaryDirectory() as tmp:
  tmp=Path(tmp);receipt=intake(archive,tmp,reference)
  for p in B:
   if p.startswith(('src/','data/','models/','public/','licenses/','tests/')) or p in ('package.json','package-lock.json','tools/build.mjs'):
    save(p,base(p))
  selected={}
  for i in ('9','57','10','30'):
   exact=files(reference,P[i]);ra=tmp/i
   for p,oid in exact.items():
    if oid==B.get(p) or not (p.startswith(('src/','data/','public/')) or i=='10' and p=='models/trade-unions.json'):continue
    resource=ra/p;require(resource.is_file(),'Exact runtime bytes absent '+i+':'+p)
    b=resource.read_bytes();require(obj('blob',b)==oid,'Wrong blob '+p)
    selected.setdefault(p,[]).append(b)
  for p,bodies in selected.items():
   merged=bodies[0]
   for b in bodies[1:]:
    if merged==b:continue
    require(p in B,'Unregistered duplicate resource '+p)
    merged=merge(p,merged,base(p),b)
   save(p,merged)
  save('data/avenue-stage-receipt.json',json.dumps(receipt,indent=2).encode())
 from route_adapter import integrate
 from importlib import import_module
 integrate(out)
 import_module("stop-guard-adapter").install(out)
 import_module("install-readback").install(out)
 for a,b in [('verify-section.mjs','verify-section.mjs'),('measure-sections.mjs','measure-sections.mjs'),('junction-check.mjs','junction-check.mjs')]:
  save(b,(D/a).read_bytes())
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('base',type=Path);a.add_argument('references',type=Path);a.add_argument('archive',type=Path);a.add_argument('out',type=Path);opts=a.parse_args()
 stage(opts.base,opts.references,opts.archive,opts.out)
