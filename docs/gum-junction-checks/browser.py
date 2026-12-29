"""Run real built index: CHROME=... python browser.py <dist/index.html> <out> fallback|webgl 390|1350."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64, hashlib, json, os, sys
file = Path(sys.argv[1]).absolute()
out = Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=True)
mode=sys.argv[3]; width=int(sys.argv[4]); height={390:844,1350:875}[width]
live=mode=='webgl'; fmt=lambda b:hashlib.sha256(b).hexdigest()
report=dict(buildSHA256=fmt(file.read_bytes()),screen=[width,height],mode=mode,shots=[],exceptions=[])
args=['--disable-dev-shm-usage','--disable-background-networking','--no-sandbox']
args+=['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if live else ['--disable-webgl']
probe="""(()=>{const P=WebGL2RenderingContext.prototype,O=P.getUniformLocation,F=P.uniformMatrix4fv,M=new WeakMap();
 P.getUniformLocation=function(p,n){const a=O.call(this,p,n);if(a&&n==='viewMatrix')M.set(a,1);return a}
 P.uniformMatrix4fv=function(q,b,m){if(M.has(q)&&this.canvas.id==='world'&&Math.abs(m[12])+Math.abs(m[14])>1){let z=this.canvas;
 if(this.drawingBufferWidth/this.drawingBufferHeight>.35)window.__proof=[...m]}
 return F.apply(this,arguments)}})()"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROME'],args=args)
 q=b.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
 q.route('http**://**/*',lambda route:route.abort())
 q.on('pageerror',lambda err:report['exceptions'].append(str(err)))
 if live:q.add_init_script(probe)
 q.goto(file.as_uri()+'#gum',wait_until='domcontentloaded')
 q.locator('#loading').wait_for(state='hidden',timeout=85000)
 assert q.locator('#name').inner_text()=='ГУМ'
 assert q.evaluate("document.body.classList.contains('live')")==live
 c=q.context.new_cdp_session(q)
 for aspect,control in [('top','fly'),('street','walk')]:
  for phase in ('День','Ночь'):
   q.evaluate("(id)=>document.getElementById(id).click()",control)
   q.evaluate("""phase=>{const b=document.getElementById('time');for(let i=0;i<4&&!b.ariaLabel.includes(phase);i++)b.click();if(!b.ariaLabel.includes(phase))throw Error('light')}""",phase)
   if live:
    q.wait_for_function('()=>window.__proof?.length===16',timeout=60000)
    q.wait_for_timeout(550)
   else:q.evaluate("async()=>{await document.getElementById('still').decode()}")
   row=q.evaluate("""async live=>{const e=document.getElementById('still'),w=document.getElementById('world');
    const a=document.activeElement;return {location:location.hash,phase:document.getElementById('time').ariaLabel,
    street:document.getElementById('walk').ariaPressed==='true',top:document.getElementById('fly').ariaPressed==='true',
    mode:document.body.classList.contains('live'),focus:a.id,
    ...(live?{matrix:window.__proof,canvas:[w.width,w.height]}:{raw:e.src.split(',')[1],poster:[e.naturalWidth,e.naturalHeight]})}}""",live)
   assert row['location']=='#gum' and (row['street'] if aspect=='street' else row['top'])
   if not live:
    row['posterSHA256']=fmt(base64.b64decode(row.pop('raw')))
    assert row['poster'][0]>0
   image=base64.b64decode(c.send('Page.captureScreenshot',dict(format='jpeg',quality=77,fromSurface=True,captureBeyondViewport=False))['data'])
   name=f"{mode}-{width}-{aspect}-{'night' if phase=='Ночь' else 'day'}.jpg"
   (out/name).write_bytes(image)
   row.update(dict(file=name,screenshotSHA256=fmt(image))); report['shots'].append(row)
   print('verified',name,flush=True)
 if live:
  a,bm=(report['shots'][i]['matrix'] for i in (0,2));assert max(abs(x-y) for x,y in zip(a,bm))>1
 else: assert len({v['posterSHA256'] for v in report['shots']})==4
 assert not report['exceptions']
 b.close()
(out/f'{mode}-{width}.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
