"""Inert proof: every isolated camera, linked photo and static day/night asset retains exact bytes."""
from pathlib import Path
import hashlib, json, sys, zipfile
Z,stage=map(Path,sys.argv[1:])
z=zipfile.ZipFile(Z)
m=json.loads(z.read('manifest.json'))
targets={'44':'music','47':'zybitskaya','48':'bridge','26':'trinity','43':'bogdanovich','27':'island'}
result=[]
for n,id in targets.items():
 F=m['inputs'][n]['files']; cardPath=f'data/visit-{id}.json'
 def check(p):
  member,sha,h=F[p];raw=z.read(member)
  if hashlib.sha256(raw).hexdigest()!=sha or raw!=(stage/p).read_bytes():raise ValueError('accepted file differs: '+p)
  return sha
 sig=check(cardPath);c=json.loads((stage/cardPath).read_text())
 if c['id']!=id:raise ValueError('visit ID mismatch')
 for idx,v in enumerate(c['views'],1):
  link=f'?visit={id}&angle={idx}#{id}'
  camera=v['pose'];ref=v['match']
  # Documentary camera intentionally falls back to the same licensed source.
  modes=[ref] if v.get('documentary') else [f'visits/{id}-{idx}.webp', f'visits/{id}-{idx}-night.webp']
  evidence={p:check('public/'+p) for p in sorted(set([ref,v.get('compareCrop',ref),*modes]))}
  W=(53.907-camera[1]/111300,27.557+camera[0]/65700)
  result.append({'id':id,'angle':idx,'href':link,'title':v['title'],'cameraXZH':camera[:3],'targetXZH':camera[3:],
    'WGS84':W,'cardSha256':sig,'comparedAssetsSha256':evidence,'documentary':bool(v.get('documentary'))})
print(json.dumps({'scope':'Isolated source and staged camera data + static poster parity, not live GPU pixel parity','views':len(result),'records':result},ensure_ascii=False,indent=2))
