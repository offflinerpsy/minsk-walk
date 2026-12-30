"""Verify a built Upper Town preview via public controls; writes local evidence only."""
import argparse, ast, base64, hashlib, json, os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('html',type=Path);p.add_argument('chrome',type=Path);p.add_argument('output',type=Path)
p.add_argument('width',type=int,choices=[390,1350]);p.add_argument('mode',choices=['static','webgl'])
p.add_argument('--reproduce-old',action='store_true')
a=p.parse_args();html=a.html.resolve();out=a.output;out.mkdir(exist_ok=True,parents=True)
live=a.mode=='webgl';height=844 if a.width==390 else 875;name=f"{a.width}-{a.mode}"
class Silent(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Silent,directory=str(html.parent)))
Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}/'
report={'source':html.name,'sha256':hashlib.sha256(html.read_bytes()).hexdigest(),'viewport':[a.width,height],
        'mode':a.mode,'status':'incomplete','cases':[],'pageErrors':[]}
# Reuse the existing test harness's frame and real camera-matrix probes.
tree=ast.parse(Path(__file__).with_name('live.py').read_text())
hook=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign)
          and any(getattr(t,'id',None)=='hook' for t in n.targets))
try:
 with sync_playwright() as pw:
    args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking']
    args+=['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--disable-vulkan','--disable-gpu-watchdog'] if live else ['--disable-gpu','--disable-webgl']
    b=pw.chromium.launch(executable_path=a.chrome,args=args,env={**os.environ,'LIBGL_ALWAYS_SOFTWARE':'1','GALLIUM_DRIVER':'llvmpipe','EGL_PLATFORM':'surfaceless','LP_NUM_THREADS':'2'})
    page=b.new_page(viewport={'width':a.width,'height':height},device_scale_factor=1,has_touch=a.width==390,reduced_motion='reduce')
    page.add_init_script(hook);page.on('pageerror',lambda err:report['pageErrors'].append(str(err)))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
    cdp=page.context.new_cdp_session(page);report['chromium']=b.version
    def click(s):
        el=page.locator(s);el.wait_for(state='visible');el.scroll_into_view_if_needed()
        x,y=el.evaluate("""e=>{const b=e.getBoundingClientRect();const x=b.x+b.width/2,y=b.y+b.height/2;
          if(!e.contains(document.elementFromPoint(x,y)))throw Error('control covered: '+e.id);return[x,y]}""")
        if a.width==390:page.touchscreen.tap(x,y)
        else:page.mouse.click(x,y)
    def frames(n=2):
        for _ in range(n):page.evaluate('qaFrame(100)')
    def state():
        return page.evaluate("""()=>{const e=id=>document.getElementById(id);return {
          d:Number(e('trailBar').value),max:Number(e('trailBar').max),reverse:e('trailPanel').classList.contains('inReverse'),
          marker:[...e('trailMarks').children].findIndex(e=>e.classList.contains('selected'))+1,
          stage:e('trailStage').textContent,prevDisabled:e('trailPrev').disabled,nextDisabled:e('trailNext').disabled,
          camera:window.qaView??null}}""")
    for direction in ([1] if a.reproduce_old else [1,-1]):
        page.goto(origin+html.name+'?walk=preview-upper-town'+('#town-hall' if direction==1 else '&back=1#freedom'),wait_until='domcontentloaded',timeout=90000)
        page.locator('#loading').wait_for(state='hidden',timeout=90000)
        page.locator('#trailPanel').wait_for(state='visible')
        assert page.locator('body').evaluate("e=>e.classList.contains('live')")==live
        if live:
            page.evaluate('qaHold()')
        for marker in ([8] if a.reproduce_old else [8,1]):
            click(f'#trailMarks button:nth-child({marker})');frames()
            before=state(); assert before['marker']==marker and before['reverse']==(direction<0),before
            assert before['d']==(0 if marker==1 else before['max'])
            click('#trailPhoto');click('#openVisit');frames(8)
            click('#vPair');page.locator('#vImage').evaluate('e=>e.decode()')
            click('#vReturn');frames(8);click('#vClose');frames(8)
            after=state();slug=f'{name}-{marker}-{direction}'
            picture=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':70})['data'])
            (out/(slug+'.jpg')).write_bytes(picture)
            item={'before':before,'after':after,'screenshot':slug+'.jpg','imageSha256':hashlib.sha256(picture).hexdigest()}
            report['cases'].append(item)
            if a.reproduce_old:
                assert not live and before['marker']==8 and after['marker']==1 and after['d']==0
                continue
            assert {k:v for k,v in before.items() if k!='camera'}=={k:v for k,v in after.items() if k!='camera'},item
            if live:
                assert before['camera'] is not None and after['camera'] is not None
                item['maxCameraDelta']=max(abs(i-j) for i,j in zip(before['camera'],after['camera']))
                assert item['maxCameraDelta']<1e-4
            next_id='trailNext' if (marker==1)==(direction==1) else 'trailPrev'
            assert not page.locator('#'+next_id).is_disabled()
            click('#'+next_id);frames();item['next']=state();item['control']=next_id
            assert item['next']['marker']==(2 if marker==1 else 7)
            assert item['next']['reverse']==before['reverse']
    assert not report['pageErrors'];report['status']='old-defect-reproduced' if a.reproduce_old else 'passed';b.close()
except Exception as err:
 report['error']=str(err);raise
finally:
 server.shutdown();(out/(name+'.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
