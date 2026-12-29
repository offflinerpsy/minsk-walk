"""Five direct museum comparisons from the walking route. Offline, no site writes. One browser at a time."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from compare_crop_oracle import source,sha
from browser_full import INIT
import os,sys,json,base64,hashlib
z,html,out=map(Path,sys.argv[1:4]);size,mode=sys.argv[4:6];w,h=map(int,size.split('x'));live=mode=='webgl'
assert size in ('390x844','1350x875') and mode in ('webgl','static')
assert not live or os.environ.get('MW84_GL_SLOT')=='1'
cases=source(z);out.mkdir(exist_ok=True,parents=True)
here=Path(__file__).parent
fixed=json.loads((here/'evidence/r8/browser-oracle.json').read_text())
matrices={(g['id'],v['ordinal']):v['viewMatrix'] for g in fixed for v in g['views']}
trail=json.loads((here/'svislach-walk.json').read_text())
routeXZ={v['id']:trail['path'][v['index']] for v in trail['stops']}
report=dict(profile=size,mode=mode,htmlSha256=sha(html.read_bytes()),cases=[],errors=[],network=[],scope='Browser DOM+image decode, same selected view and walking state, software Chromium; no physical devices.')
def save(): (out/'receipt.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking']+(['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if live else ['--disable-webgl']))
 try:
  c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=1,has_touch=w==390,is_mobile=w==390,reduced_motion='reduce')
  def block(r):
   report['network'].append(r.request.url);r.abort()
  c.route('http://**/*',block);c.route('https://**/*',block)
  if live:c.add_init_script(INIT)
  p=c.new_page();p.set_default_timeout(60000);p.on('pageerror',lambda e:report['errors'].append(str(e)))
  p.goto(html.resolve().as_uri()+'?walk=preview-svislach#music',wait_until='domcontentloaded',timeout=90000)
  def click(selector):
   el=p.locator(selector);el.wait_for(state='attached');el.evaluate('b=>b.click()')
  def frame(route):
   if not live:return None
   for _ in range(5):
    sample=p.evaluate('async()=>{let s=evidence.seq,d=evidence.draws;const r=await proofFrame(false);return [r.seq-s,r.draws-d,r.view]}')
    seq,draws,m=sample
    if not seq or not draws or not m:continue
    if route:
     x,z=routeXZ[id]
     eye=[-sum(m[4*i+j]*m[12+j] for j in range(3)) for i in (0,2)]
     if (eye[0]-x)**2+(eye[1]-z)**2 < .007**2:return m
    elif max(abs(a-b) for a,b in zip(m,matrices[id,n],strict=True))<.004:return m
   raise ValueError('no fresh drawn frame at accepted route point or view')
  def snap(route):
   part=p.evaluate("""r=>{let pic=document.querySelector(r?'#still':'#vImage'),b=document.querySelector(r?'#trailBar':'[data-camera][aria-pressed="true"]');return {url:location.search+location.hash,control:r?b?.value:b?.dataset.camera,poster:pic?.src||null}}""",route)
   poster=part.pop('poster')
   if not live:
    assert poster and poster.startswith('data:image/')
    part['posterSha256']=sha(base64.b64decode(poster.split(',',1)[1],validate=True))
   part['camera']=frame(route)
   if live:assert part['camera'] is not None
   return part
  p.locator('#trailPhoto').wait_for(state='visible')
  if live:
   p.wait_for_function("document.body.classList.contains('live') && window.evidence?.seq>0",timeout=90000);p.evaluate('holdProof()')
  assert p.evaluate("document.body.classList.contains('live')")==live
  for case in cases:
   id=case['id'];n=case['ordinal'];mark={'music':0,'zybitskaya':1,'bridge':4}[id]
   click(f'#trailMarks button:nth-child({mark+1})')
   p.wait_for_function("slug=>location.hash==='#'+slug",arg=id)
   walk=snap(True)
   click('#trailPhoto');click(f'[data-camera="{n-1}"]');view=snap(False)
   assert view['control']==str(n-1)
   click('#vPair')
   p.locator('#vImage').wait_for(state='visible')
   im=p.locator('#vImage').evaluate('async e=>{await e.decode();return [e.currentSrc,e.alt,e.naturalWidth,e.naturalHeight]}')
   assert im[0].startswith('data:image/jpeg;base64,') and sha(base64.b64decode(im[0].split(',',1)[1],validate=True))==case['sha256']
   assert im[1]==case['alt'] and im[2:]==case['dimensions']
   credit=p.locator('#vCredit');assert credit.is_visible() and case['alt'] in credit.inner_text() and 'Фрагмент оригинала' in credit.inner_text()
   counter=p.locator('#vCounter');assert counter.is_visible() and 'Фрагмент фото' in counter.inner_text()
   # Ensure the full explanatory caption can actually be read at that viewport, not merely stored in alt.
   credit.locator('p').scroll_into_view_if_needed()
   assert credit.locator('p').evaluate('e=>{let b=e.getBoundingClientRect();return b.bottom>0 && b.top<innerHeight && b.width>0}')
   pic=p.screenshot(path=str(out/f'{id}-{n}-caption.jpg'),type='jpeg',quality=75,timeout=90000)
   click('#vReturn');returned=snap(False)
   assert view==returned,(view,returned)
   click('#vClose');p.locator('#trailPhoto').wait_for(state='visible')
   back=snap(True);assert walk==back,(walk,back)
   rec={k:case[k] for k in ('id','ordinal','asset','sha256','alt','dimensions')}
   rec.update(walkBefore=walk,walkAfter=back,viewBefore=view,viewAfter=returned,captionScreenshotSha256=sha(pic))
   report['cases'].append(rec);save();print(size,mode,id,n,'pass',flush=True)
  if live:report['contextLosses']=p.evaluate('evidence.lost');assert report['contextLosses']==0
  assert not report['errors'] and not report['network'];report['status']='pass';save()
 except Exception as e:
  report['status']='blocked';report['failure']=str(e);save();raise
 finally:b.close()
