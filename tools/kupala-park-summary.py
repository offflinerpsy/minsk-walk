"""Summarize four independent live checks. Refuse mixed or partially exercised snapshots."""
from pathlib import Path
import hashlib,json,re,statistics,os
p=Path(__file__).resolve().parents[1];out=p/os.environ.get('KUPALA_EVIDENCE','docs/evidence/kupala-park');b=p/'dist/index.html'
h=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
sha=h(b);read=lambda f:json.loads(f.read_text());profiles=[];files=[]
test=(out/'npm-test.log').read_text();count=int(re.search(r'(?m)^ℹ pass (\d+)',test)[1]);assert re.search(r'(?m)^ℹ fail 0$',test)
assert f'Built offline HTML {b.stat().st_size} bytes' in (out/'npm-build.log').read_text()
load=read(out/'browser-load.json') if (out/'browser-load.json').exists() else {'medians':None}
if load['medians']:assert load['inputs']['park']['sha256']==sha and len(load['trials'])==8
for m in ('fallback','webgl'):
 for w,hgt in ((390,844),(1350,875)):
  jf=out/f'browser/{m}-{w}x{hgt}.json';x=read(jf)
  views=x.get('selectedViews',list(range(1,10)))
  assert views in (list(range(1,10)),list(range(1,11)),[4,6,8],[2,4,6,8,10])
  assert x.get('success') is True and x['buildSha256']==sha and len(x['runs'])==3*len(views) and not x['errors'] and x['rotatedAndReturned']
  assert sorted({v['angle'] for v in x['runs']})==views
  maps=x['atlasAndSearch'];assert len(maps['stops'])==10 and maps['buildSHA256']==sha
  restored=sum(v['exactUserViewRestoration'] for v in x['runs']);assert restored==1
  assert all(v['sameAngle'] and v.get('pin') and v['photo']['w']>0 and v['photo']['h']>0 for v in x['runs'])
  a,c=x['routeBefore'],x['routeAfter'];assert a['d']==c['d'] and a['url']==c['url']
  if x.get('junctionXZ'):
   assert x['junctionXZ']==[564.1,118.5] and abs(a['d']-686.0694790301436)<1e-7
   for name in ('junctionBeforeScreenshot','junctionAfterScreenshot'):
    f=x[name];assert h(out/'browser'/f['file'])==f['sha256']
   detailViews=(4,6,10) if 10 in views else (4,6)
   chain=[v['detailChain'] for v in x['runs'] if v['angle'] in detailViews]
   assert len(chain)==3*len(detailViews) and all(v['separateNext']==(None if v['detail']==10 else v['detail']+1) and len(v['triggers'])==2 for v in chain)
   if 10 in views:
    raw=[v['cleanShot'] for v in x['runs'] if v['angle']==10 and 'cleanShot' in v]
    assert len(raw)==2
    for f in raw:assert h(out/'browser'/f['file'])==f['sha256']
   for row in chain:
    for trigger in row['triggers']:
     assert trigger['returned']==row['detail']
     for name in ('screenshot','returnScreenshot'):
      if name in trigger: f=trigger[name];assert h(out/'browser'/f['file'])==f['sha256']

  if m=='webgl':
   delta=max(abs(i-j) for i,j in zip(a['matrix'],c['matrix']))
   assert delta<1e-5 and x['renderer']
  else:delta=None;assert len(x['staticDuskDirect'])==4 and a['tile']==c['tile']
  for v in x['runs']:
   if 'shot' in v:assert h(out/'browser'/v['shot']['file'])==v['shot']['sha256']
  if 'ordinaryApproachSamples' in x:
   for segment in x['ordinaryApproachSamples']:
    assert len(segment['frames'])==3 and segment['startMetres']<segment['frames'][0]['d']<segment['frames'][1]['d']<segment['frames'][2]['d']
    for f in segment['frames']:assert h(out/'browser'/f['shot']['file'])==f['shot']['sha256']
  profiles.append({'mode':m,'width':w,'height':hgt,'engine':x['engine'],'renderer':x['renderer'],'selectedViews':views,'comparisonCount':len(x['runs']),'linkedDetailComparisons':sum(bool(v.get('detailChain'))for v in x['runs']),'mapPins':len(maps['stops']),'search':maps['searchSelection'],'sameRouteMetres':a['d'],'restoredUserCameraOrZoomChecks':restored,'maxRouteMatrixDelta':delta,'maxPosErrorM':max(v['posErr']for v in x['runs'])if m=='webgl' else None,'maxHeadingErrorRadians':max(v['headingErr']for v in x['runs'])if m=='webgl' else None,'directDusk':len(x.get('staticDuskDirect',[])), 'samplesOfOrdinaryMotion':sum(len(v['frames'])for v in x.get('ordinaryApproachSamples',[]))})
  files.append(jf.relative_to(p).as_posix())
pairCount=10 if 10 in profiles[0]['selectedViews'] else 9
for i in range(1,pairCount+1):assert (out/f'pairs/{i:02d}.jpg').is_file()
summary={'id':'kupala-park','buildBytes':b.stat().st_size,'sha256':sha,'passedUnitTests':count,'profiles':profiles,'logs':files,'newPairPanels':pairCount,'measuredWalk':read(out/'model-walk.json'),'offlineLoadMedians':load['medians'],'physicalDeviceLimitation':'Screen sizes and touch emulated in real Chromium; no physical iOS/Android, no field illuminance/availability.'}
(out/'verification.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
print('verified',sha,count,'tests,',sum(v['comparisonCount'] for v in profiles),'primary photopairs,',sum(v['linkedDetailComparisons']for v in profiles),'follow-up photopairs.')

# Three short sampled passages; inter-segment jumps are not represented as continuous video.
from PIL import Image,ImageDraw,ImageFont
phone=read(out/'browser/webgl-390x844.json').get('ordinaryApproachSamples',[])
canvas=Image.new('RGB',(3*156,3*365),'#1a2224');dr=ImageDraw.Draw(canvas)
for j,segment in enumerate(phone):
 for i,item in enumerate(segment['frames']):
  img=Image.open(out/'browser'/item['shot']['file']).resize((150,325))
  x,y=156*i,365*j;canvas.paste(img,(x+3,y));dr.text((x+5,y+328),segment['name']+'  '+format(item['d'],'.2f')+' m', fill='#ecefe9')
if phone:canvas.save(out/'ordinary-motion-contact-sheet.jpg',quality=86)
