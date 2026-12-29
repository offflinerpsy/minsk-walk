"""Make a single report only if all four final browser records and actual captures exist."""
from pathlib import Path
import csv, hashlib, json, sys
from PIL import Image, ImageChops, ImageStat
d=Path(sys.argv[1])
sha=lambda b:hashlib.sha256(b).hexdigest()
allphotos=[];rows=[];hashes=set()
for width,height in [(390,844),(1350,875)]:
 for mode in ['static','webgl']:
  key=f'{width}-{mode}'; record=json.loads((d/(key+'.json')).read_text())
  assert record.get('complete') and record['viewport']==[width,height] and not record['errors'],key
  hashes.add((record['baseline']['sha256'],record['combined']['sha256']))
  assert len(record['routeReachability'])==9 and len(record['pairs'])==2 and record['directLinkReload']
  for pair in record['pairs']:
   assert pair['mapMarkerCount']>1 and pair['search'] and len(pair['visits'])==2,pair
   for visit in pair['visits']:
    assert visit['before']==visit['after'] and visit['poseDelta']<1e-5 and visit['photo']
    files=[d/(key+'-'+visit['slug']+'-'+p+'.jpg') for p in ['day','night']]
    with Image.open(files[0]) as a, Image.open(files[1]) as b:
     assert a.size==b.size==(width,height)
     # Actual pixels of the viewing surface, not only the day/night UI toggle.
     crop=(0,height//12,width,height//3)
     delta=ImageStat.Stat(ImageChops.difference(a.crop(crop),b.crop(crop))).mean
     assert(sum(delta)>3),(key,visit['slug'],delta)
    allphotos.append({'profile':key,'visit':visit['slug'],'topViewRGBMeanDelta':delta,'artifacts':[{'file':f.name,'sha256':sha(f.read_bytes()),'bytes':f.stat().st_size} for f in files]})
  for label in ['baseline','combined']:
   r=record[label]
   rows.append({'profile':key,'version':label,'sha256':r['sha256'],'HTML_bytes':r['offlineBytes'],'timeToControl_ms':r['firstUsable_ms'],'p95_12frames_ms':r['p95_ms'],'meanDraws_perFrame':r['medianLike_drawsMean'],'V8heap_bytes':r['jsHeapUsed_bytes']})
assert len(hashes)==1 and len(allphotos)==16 and len(rows)==8
with (d/'metrics.csv').open('w',newline='') as f:
 w=csv.DictWriter(f,fieldnames=rows[0],lineterminator='\n');w.writeheader();w.writerows(rows)
(d/'capture-checks.json').write_text(json.dumps(allphotos,ensure_ascii=False,indent=2)+'\n')
print('4 profiles covered (desktop WebGL recovered in separate sessions; uninterrupted standalone attempt crashed), 36 route opens, 16 photo/route round trips, 32 day/night screenshots checked, matching final build hashes')
