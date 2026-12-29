"""Read-only offline UI confirmation of circus path mark 2 (source path index 8)."""
import base64,hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
html=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]);w=int(sys.argv[3]);mode=sys.argv[4];h=844 if w==390 else 875
with sync_playwright() as pw:
 a=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog']
 a+=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if mode=='webgl' else ['--disable-webgl']
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=a)
 ctx=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=1,reduced_motion='reduce')
 ctx.route('http**://**/*',lambda r:r.abort());p=ctx.new_page()
 p.goto(html.as_uri()+'?walk=circus-gates#circus',wait_until='domcontentloaded',timeout=280000)
 p.wait_for_function("document.getElementById('loading').hidden",timeout=280000)
 p.locator('#trailMarks button').nth(2).evaluate('e=>e.click()')
 assert p.evaluate("document.body.classList.contains('live')")==(mode=='webgl')
 d=p.evaluate("+trailBar.value");assert abs(d-54.835807453)<.001,d
 proof={'sourceSHA256':hashlib.sha256(html.read_bytes()).hexdigest(),'pathIndex':8,'cameraIndex':7,'routeMetres':d,'renders':[]}
 c=ctx.new_cdp_session(p)
 def snap(id):
  frame=c.send('Page.captureScreenshot',{'format':'jpeg','quality':74,'captureBeyondViewport':False})
  fp=out/(str(w)+'-'+mode+'-door-'+id+'.jpg');fp.write_bytes(base64.b64decode(frame['data']));return fp.name
 for label,phase in [('day','День'),('night','Ночь'),('reset','День')]:
  p.evaluate("""phase=>{const e=document.getElementById('time');for(let i=0;i<4&&!e.getAttribute('aria-label').includes(phase);++i)e.click();if(!e.getAttribute('aria-label').includes(phase))throw Error('phase')}""",phase)
  if mode=='static':p.evaluate("document.getElementById('still').decode()")
  p.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  if label!='reset':proof['renders'].append(snap(label))
 p.evaluate("document.getElementById('trailPhoto').click()")
 assert p.evaluate("new URL(location.href).searchParams.get('angle')")=='4',p.url
 p.evaluate("document.getElementById('vPair').click()");proof['dataset']=p.evaluate("async()=>{const i=document.getElementById('vImage');await i.decode();return {naturalWidth:i.naturalWidth,naturalHeight:i.naturalHeight,title:vTitle.textContent,credit:vCredit.innerText,href:vCredit.querySelector('a').href}}")
 proof['renders'].append(snap('reference'));p.evaluate("document.getElementById('vReturn').click();document.getElementById('vClose').click()")
 d2=p.evaluate("+trailBar.value");assert d2==d and p.evaluate("new URL(location.href).searchParams.get('walk')")=='circus-gates';proof['returnedToMetres']=d2
 (out/(str(w)+'-'+mode+'-door-proof.json')).write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n');ctx.close();b.close()
