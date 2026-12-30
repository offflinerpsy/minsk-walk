"""Count verified live captures and validate all evidence bytes for independent handoff."""
import argparse,hashlib,json,collections
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('reports',nargs='+',type=Path)
p.add_argument('--merge-slices',action='store_true',help='combine disjoint evidence from same HTML and profile')
a=p.parse_args()
r=[]; chosen=set();reference=None
for f in a.reports:
 s=json.loads(f.read_text())
 x=[q for q in s['results'] if not q['docOnly']]
 if a.merge_slices:
  current=(s['size'],s['htmlSha256'])
  if reference is not None and current!=reference: raise ValueError('cannot merge evidence from different HTML or viewport')
  if s.get('errors'):raise ValueError('source evidence reports a browser error')
  reference=current
  for q in x:
   k=(q['id'],q['view'])
   if k in chosen:raise ValueError('duplicate covered view: '+str(k))
   chosen.add(k)
 n=0
 for q in x:
  for kind in ('day','night'):
   photo=f.parent/(f"{q['id']}-{q['view']:02d}-{kind}.jpg")
   h=hashlib.sha256(photo.read_bytes()).hexdigest()
   if h!=q[kind+'Sha256']:raise ValueError('capture changed '+str(photo))
   n+=1
  if not q['returnedExactCamera']:raise ValueError('no matching return')
 r.append({'size':s['size'],'archiveSha256':s['htmlSha256'],'bytes':s['htmlBytes'],'liveViews':len(x),'processed':len(s['results']),
     'frames':n,'countsByVisit':dict(sorted(collections.Counter(q['id'] for q in x).items())),
     'maxNativeToExpectedMatrixElement':max((q['cameraToIsolatedPoseMaxMatrixElement'] for q in x),default=None),
     'minCentralDayNightChangeOnStrongestChannel':min((max(q['meanCentralDayNightAbsRGB']) for q in x),default=None),
     'errors':s['errors'],'result':s.get('status','running'),'failure':s.get('failure'),'measurements':s['measurements']})
if a.merge_slices:
 goals={'music':8,'zybitskaya':7,'bridge':8,'trinity':6,'bogdanovich':7,'island':6}
 wanted={(id,i) for id,n in goals.items() for i in range(1,n+1)}
 if not chosen or not chosen<=wanted:raise ValueError('unexpected view in report')
 print(json.dumps({'size':reference[0],'htmlSha256':reference[1],'combinedViews':len(chosen),'remaining':sorted(wanted-chosen),'slices':r},indent=2))
else:
 print(json.dumps(r,indent=2))
