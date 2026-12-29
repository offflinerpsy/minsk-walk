"""Compare the stage's expected camera with the exact isolated source surface."""
import argparse,hashlib,json,re,subprocess,tempfile,zipfile
from pathlib import Path
a=argparse.ArgumentParser(description=__doc__)
for s in ('archive','oracle','scratch'):a.add_argument(s,type=Path)
q=a.parse_args()
if hashlib.file_digest(q.archive.open('rb'),'sha256').hexdigest()!='76d839132c8415026556dde6a62dda2df37cfef2e2b94dabb28a717cd680400f':
 raise ValueError('not the approved archive')
z=zipfile.ZipFile(q.archive)
index=json.loads(z.read('manifest.json'))
catalog={'music':'44','zybitskaya':'47','bridge':'48','trinity':'26','bogdanovich':'43','island':'27'}
probe="""import fs from 'node:fs';import {surface} from './src/geo.js';
const v=JSON.parse(fs.readFileSync(process.argv[2]));
console.log(JSON.stringify(v.views.map(q=>{const p=q.pose; return {head:[p[0],surface(p[0],p[1])+p[2],p[1]],target:[p[3],surface(p[3],p[4])+p[5],p[4]]}})));
"""
def read(meta,path):
 p,h,o=meta[path];raw=z.read(p)
 if hashlib.sha256(raw).hexdigest()!=h or hashlib.sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest()!=o:raise ValueError(path)
 return raw
records=[]
for item in json.loads(q.oracle.read_text()):
 id=item['id']; i=catalog[id]; M=index['inputs'][i]['files']
 with tempfile.TemporaryDirectory(dir=q.scratch) as d:
  Q=Path(d)
  (Q/'package.json').write_text('{"type":"module"}')
  (Q/'probe.mjs').write_text(probe)
  def copy(path):
   target=Q/path
   if target.exists():return
   raw=read(M,path);target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(raw)
   if path.endswith('.js'):
    for spec in re.findall(rb"(?:\bfrom\s*|^\s*import\s*)['\"](\.{1,2}/[^'\"]+)['\"]",raw,re.M):
     f=(target.parent/spec.decode()).resolve()
     copy(str(f.relative_to(Q)))
  visit='data/visit-'+id+'.json';copy(visit);copy('src/geo.js')
  got=subprocess.run(['node','probe.mjs',visit],cwd=Q,check=True,text=True,capture_output=True)
  values=json.loads(got.stdout)
  if len(values)!=len(item['views']):raise ValueError('missing camera '+id)
  for v,u in zip(item['views'],values):
   e=v['eyes'];expected=v['viewMatrix']
   facing=[-expected[2],-expected[6],-expected[10]]
   line=[t-c for t,c in zip(u['target'],u['head'])]
   s=sum(x*x for x in line)**.5
   l=[x/s for x in line]
   facing_delta=sum((x-y)**2 for x,y in zip(facing,l))**.5
   eye_delta=sum((x-y)**2 for x,y in zip(e,u['head']))**.5
   records.append({'id':id,'angle':v['ordinal'],'acceptedHead':index['inputs'][i]['head'],'isolatedEye':u['head'],
     'composedEye':e,'eyeDeltaM':eye_delta,'isolatedLookUnit':l,'composedLookUnit':facing,'directionVectorDelta':facing_delta})
print(json.dumps({'scope':'CPU analytical comparison from the exact isolated input modules, distinct from browser pixel comparison',
 'views':len(records),'maxEyeDeltaM':max(r['eyeDeltaM'] for r in records),'maxDirectionVectorDelta':max(r['directionVectorDelta'] for r in records),
 'differentViews':[r for r in records if r['eyeDeltaM']>.001 or r['directionVectorDelta']>.0001],'records':records},indent=2))
