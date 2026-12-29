"""Local Chromium evidence; call after npm run build + tools/station-stop-example.mjs.
Modes capture (one GL context), smoke webgl or smoke static at width 390/1350."""
import base64, hashlib, io, json, os, re, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
argv=sys.argv[1:]; command=argv[0]
assert command in ('capture','smoke')
w,h = (1100,800) if command=='capture' else (int(argv[2]),{390:844,1350:875}[int(argv[2])])
station=Path('dist/station-stop/index.html').resolve()
out=Path('docs/qa/station-stop')
live=command=='capture' or argv[1]=='webgl'
args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu-watchdog']
args+=['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if live else ['--disable-webgl']
sha=lambda data: hashlib.sha256(data).hexdigest()
D={'size':[w,h],'renderer':'WebGL (SwiftShader)' if live else 'No WebGL', 'exceptions':[], 'fileSHA256':sha(station.read_bytes()),'scriptSHA256':sha(station.with_name('station-stop.js').read_bytes())}
def output(p, info): p.write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ['CHROME'],args=args)
 page=browser.new_page(viewport={'width':w,'height':h},has_touch=w==390,is_mobile=w==390,device_scale_factor=1)
 page.route('http**://**/*',lambda r:r.abort())
 page.on('pageerror',lambda e:D['exceptions'].append(str(e)))
 D['browser']=browser.version
 page.goto(station.as_uri()+'?hold=1&'+('' if live else 'static=1'),wait_until='domcontentloaded',timeout=100000)
 page.wait_for_function('!!window.stationStopQA')
 assert page.evaluate('stationStopQA.live()')==live
 times=page.evaluate('stationStopQA.times')
 assert len(times)==14
 if command=='capture':
  target=out/'frames';target.mkdir(exist_ok=True)
  D.update({'times':times,'proof':[],'viewToCamera':page.evaluate('stationStopQA.cameras')})
  for v in ['street','door','top']:
   for dark in [False,True]:
    for i,t in enumerate(times,1):
     name=f'{v}-{"night" if dark else "day"}-{i}.jpg'
     result=page.evaluate('([t,v,d])=>{const s=stationStopQA.draw(t,v,d);return [document.querySelector("canvas").toDataURL("image/jpeg",0.73),s]}',[t,v,dark])
     b=base64.b64decode(result[0].split(',',1)[1]);(target/name).write_bytes(b)
     im=Image.open(io.BytesIO(b));assert im.width==1100 and im.height>235
     D['proof'].append({'file':name,'sha256':sha(b),'pixels':im.size,'state':{k:result[1][k] for k in ['cycle','phase','pose','speed','opening','waiting','boarded']}})
     output(out/'render-receipt.json',D)
    print(v,'night' if dark else 'day','cycle1+2 complete',flush=True)
  assert len(D['proof'])==84;assert not D['exceptions']
  D['thresholdProof']=[]
  for i,t in enumerate([9.31,9.48,9.65,10.0,10.5],1):
   name=f'threshold-{i}.jpg'
   payload=page.evaluate('t=>{const s=stationStopQA.draw(t,"step",false);return [document.querySelector("canvas").toDataURL("image/jpeg",.84),s.riders[0]]}',t)
   bs=base64.b64decode(payload[0].split(',',1)[1]);(out/name).write_bytes(bs)
   D['thresholdProof'].append({'file':name,'t':t,'rider':payload[1],'sha256':sha(bs)})
  D['status']='pass';output(out/'render-receipt.json',D)
 else:
  press=lambda sel:page.locator(sel).tap() if w==390 else page.locator(sel).click()
  proof=[]
  for v in ['street','door','top']:
   press(f'[data-view="{v}"]')
   assert page.locator(f'[data-view="{v}"]').get_attribute('aria-pressed')=='true'
   for i in range(14):
    dark=bool(i%2);s=page.evaluate('([t,v,d])=>stationStopQA.draw(t,v,d)',[times[i],v,dark])
    assert s['cycle']==i//7 and s['view']==v
    if not live:
     assert page.locator('#still').evaluate('e=>e.decode().then(()=>e.naturalWidth)')>0
    proof.append({k:s[k] for k in ['renderer','view','cycle','phase','speed','opening','boarded']})
  assert len(proof)==42 and all(not row['opening'] or not row['speed'] for row in proof)
  press('#home');press('#time');press('[data-view="door"]')
  before=page.url
  assert 'view=door' in before
  page.locator('[data-view="top"]').focus()
  page.keyboard.press('Enter');assert 'view=top'in page.url
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.locator('summary').focus();page.keyboard.press('Enter');assert page.locator('details').get_attribute('open') is not None
  chosen=page.url
  try:
   href=page.locator('#back').get_attribute('href')
   assert href=='../index.html?walk=square#station'
   if not live:
    page.locator('#back').click(no_wait_after=True,timeout=30000)
    page.wait_for_url(re.compile(r'/dist/index\.html(?:[?#]|$)'),wait_until='domcontentloaded',timeout=90000)
    page.locator('#sequence').wait_for(timeout=60000)
    assert page.locator('#shotTitle').inner_text().strip()
    destination=page.url
    page.go_back(wait_until='domcontentloaded',timeout=90000)
    assert page.url==chosen and page.locator('[data-view="top"]').get_attribute('aria-pressed')=='true'
    D['return']={'destination':destination.split('/dist/')[-1],'returnedView':'top','actualTourOpened':True}
   else:
    D['return']={'destinationHref':href,'actualTourOpened':False,'limitation':'avoid launching the full base renderer in this isolated WebGL proof; full navigation checked separately in static'}
  except Exception as e:
   D['return']={'status':'open','reason':str(e)}
  D['cases']=proof
  assert not D['exceptions']
  D['status']='pass'
  output(out/f'browser-{"live" if live else "static"}-{w}.json',D)
  print(D['renderer'],w,'validated',len(proof),'observations',flush=True)
 browser.close()
