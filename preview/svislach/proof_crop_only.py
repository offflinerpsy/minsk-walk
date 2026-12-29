"""Make an ISOLATED PROOF ONLY from the exact retained R12/R13 binary, not an npm build or publication."""
import json,base64,zipfile,sys
from pathlib import Path
from compare_crop_oracle import source,sha
z,html,out=map(Path,sys.argv[1:]); baseline=html.read_bytes()
assert sha(baseline)=='7d4f6b63e3dfb82e30648dcdd65db8244df1fb0460b8802e5de1a580554e09f2' and len(baseline)==57907793
assert not out.exists() and out!=html
cases=source(z);before,sep,rest=baseline.partition(b'const ASSETS={');assert sep and rest.count(sep)==0
def rep(s,a,b):
 a,b=a.encode(),b.encode();assert s.count(a)==1,a
 return s.replace(a,b)
with zipfile.ZipFile(z) as pack:
 f=json.loads(pack.read('manifest.json'))['inputs']
 additions={}
 for q in cases:
  n={'music':'44','zybitskaya':'47','bridge':'48'}[q['id']]
  data=pack.read(f[n]['files']['public/'+q['asset']][0]);assert sha(data)==q['sha256']
  additions[q['asset']]='data:image/jpeg;base64,'+base64.b64encode(data).decode()
rest=rep(rest,'j=b()?F.photos[X]:F.views[V],d1=b()?X:V','j=b()?F.photos[X]:F.views[V],crop=b()&&F.views[V].match===j.photo&&F.views[V].compareCrop,d1=b()?X:V')
rest=rep(rest,'(b()?"Фото":T()?"Документальное фото"','(b()?(crop?"Фрагмент фото":"Фото"):T()?"Документальное фото"')
rest=rep(rest,'${o(j.caption)}</p>','${crop?o(F.views[V].compareAlt)+" Фрагмент оригинала, не другая точка съёмки. ":""}${o(j.caption)}</p>')
rest=rep(rest,'S1.alt=j.alt??j.title,S1.src=b()?ASSETS[j.photo]:B(V)','S1.alt=crop?F.views[V].compareAlt:(j.alt??j.title),S1.src=b()?ASSETS[crop||j.photo]:B(V)')
table=json.dumps(additions,separators=(',',':')).encode()[1:-1]
out.write_bytes(before+sep+table+b','+rest)
print('proof-only; patched retained binary; never a substitute for npm run build:',sha(out.read_bytes()),out.stat().st_size)
