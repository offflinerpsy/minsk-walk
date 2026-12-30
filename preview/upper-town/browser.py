"""Browser evidence on the assembled standalone output only. One Chromium process per profile."""
import argparse,hashlib,json,math,pathlib,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path
a=argparse.ArgumentParser(description=__doc__)
for f in ('source','chrome','output'):a.add_argument(f,type=P)
a.add_argument('width',type=int,choices=[390,1350]);a.add_argument('mode',choices=['static','webgl'])
a.add_argument('--baseline',action='store_true');a.add_argument('--limited',action='store_true')
q=a.parse_args();q.output.mkdir(exist_ok=True,parents=True)
w,h=q.width,844 if q.width==390 else 875
stem=f'{w}-{q.mode}'+('-base' if q.baseline else '');html=q.source.resolve().as_uri()
visits={'freedom':5,'gostiny-dvor':5,'holy-spirit':5,'mary':5,'joseph':7,'vankovich':6}
logs=[];crashes=[]; result=dict(limited=q.limited,profile=stem,size=[w,h],sha256=hashlib.sha256(q.source.read_bytes()).hexdigest(),
    fileBytes=q.source.stat().st_size,comparisons=[],transitions=[],screens=[],errors=crashes)
draws="""window.__drawCalls=0; for(const type of [globalThis.WebGLRenderingContext,globalThis.WebGL2RenderingContext])if(type)for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements']){if(!Object.hasOwn(type.prototype,n))continue; const f=type.prototype[n];type.prototype[n]=function (...args){window.__drawCalls++;return f.apply(this,args)}}"""
def loc(s):return page.locator(s)
def ready(s):loc(s).wait_for(state='visible',timeout=20000)
def image(s):page.wait_for_function("(s)=>{const i=document.querySelector(s);return i?.complete&&i.naturalWidth>0}",arg=s,timeout=16000)
def frame_stats():
    return page.evaluate("""(limited)=>new Promise(resolve=>{let last=performance.now(),all=[],start=__drawCalls,done=false;
      function finish(){if(done)return;done=true;const n=all.length;all.shift();all.sort((a,b)=>a-b);
        resolve({frameP95Ms:all.length>=3?all[Math.ceil(all.length*.95)-1]:null,drawCallsPerFrame:n?(__drawCalls-start)/n:null,frameSamples:n})}
      function tick(t){if(done)return;all.push(t-last);last=t;if(all.length<(limited?12:80))requestAnimationFrame(tick);else finish()}
      if(limited)setTimeout(finish,12000);requestAnimationFrame(tick)})""", q.limited)
def phase(label):
    for i in range(3):
        if label in loc('#vTime').get_attribute('title'): return
        click('#vTime')
    assert label in loc('#vTime').get_attribute('title')
def banner():return loc('#vCounter').inner_text().split(' · ')[0]
def timing(selector):
    ready(selector)
    x=page.evaluate('performance.now()')
    return {**frame_stats(),'firstVisibleControlMs':x,'v8HeapBytes': next(m['value'] for m in cdp.send('Performance.getMetrics')['metrics'] if m['name']=='JSHeapUsedSize')}
def click(s):
    ready(s);loc(s).click(timeout=8000)
def snap(name):
    path=q.output/(stem+'-'+name+'.jpg')
    page.screenshot(path=path,type='jpeg',quality=80,timeout=20000)
    result['screens'].append(path.name)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=q.chrome,args=['--disable-dev-shm-usage','--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']+(['--disable-webgl','--disable-gpu'] if q.mode=='static' else []))
    ctx=browser.new_context(viewport=dict(width=w,height=h),device_scale_factor=1,has_touch=w==390,reduced_motion='reduce')
    ctx.route('http://**/*',lambda r:r.abort());ctx.route('https://**/*',lambda r:r.abort())
    ctx.add_init_script(draws);page=ctx.new_page();cdp=ctx.new_cdp_session(page);cdp.send('Performance.enable')
    page.on('pageerror',lambda err:crashes.append(str(err)))
    def load(url):page.goto(html+url,wait_until='domcontentloaded',timeout=35000)
    try:
        load('?walk='+('old-town' if q.baseline else 'preview-upper-town')+'#town-hall');ready('#trailPanel')
        print(stem,'walk start',flush=True)
        result['walkMetrics']=timing('#trailNext' if q.mode=='static' else '#trailPlay')
        result['firstStop']=loc('#trailTitle').inner_text()
        if q.baseline:
            result['status']='passed';raise SystemExit(0)
        if q.mode=='static':image('#still')
        snap('walk');print(stem,'walk rendered',flush=True)
        click('#trailMap');ready('#atlas');snap('map');click('#closeMap')
        click('#upperTownVisit');ready('#vStage')
        if q.mode=='static':image('#vImage')
        click('#vPair');image('#vImage');click('#vReturn')
        click('#vClose');ready('#trailPanel')
        result['transitions'].append(dict(path='walk→visit→photo→same visit→walk',url=page.url,title=loc('#trailTitle').inner_text(),metres=loc('#trailBar').input_value()))
        if w==390:click('#mobileSearch')
        else:page.keyboard.press('/')
        ready('#query');loc('#query').fill('Гостиный двор');ready('#results')
        result['search']=loc('#results').inner_text()[:500]
        for name,n in visits.items():
            print(stem,name,flush=True)
            load(f'?visit={name}&angle=1');ready('#vStage')
            assert ('3D' in banner())==(q.mode=='webgl'),(name,banner())
            for j in ([0] if q.limited else range(n)):
                loc(f'[data-camera="{j}"]').click(timeout=8000)
                if q.mode=='static':image('#vImage')
                counter=loc('#vCounter').inner_text()
                assert f'{j+1:02d} / {n:02d}' in counter,(name,j,counter)
                if j in (0,n-1):
                    phase('День')
                    if q.mode=='static':image('#vImage')
                    snap(f'{name}-{j+1}-day')
                    sheet=page.add_style_tag(content='#vSpots,.vSpotDocked{visibility:hidden!important}')
                    snap(f'{name}-{j+1}-day-no-labels')
                    phase('Ночь')
                    if q.mode=='static':image('#vImage')
                    snap(f'{name}-{j+1}-night-no-labels')
                    sheet.evaluate('(e)=>e.remove()')
                    snap(f'{name}-{j+1}-night')
                    phase('День')
                click('#vPair');image('#vImage')
                author=loc('#vCredit').inner_text()
                click('#vReturn');ready('#vStage')
                assert loc('#vCounter').inner_text()==counter,(name,j,counter,loc('#vCounter').inner_text())
                result['comparisons'].append(dict(visit=name,angle=j+1,credit=author.splitlines()[0]))
        result['status']='passed-limited' if q.limited else 'passed'
    except Exception as e:
        result['status']='blocked';result['failedAt']=f'{page.url}: {e}'
        try:snap('last-state')
        except Exception as capture_err:result['captureError']=str(capture_err)
        raise
    finally:
        (q.output/(stem+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
        browser.close()
