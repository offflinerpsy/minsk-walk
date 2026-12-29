"""Record genuine continuous playback in the assembled offline game, not static postcards.
Arguments: chromium and optional dist HTML. The only page mutation hides HUD elements for capture.
Mesa software WebGL still requires the assigned rendering slot.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import hashlib,base64,json,subprocess,sys,tempfile,os,time
root=Path(__file__).resolve().parents[1]
build=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'dist/index.html'
output=root/'docs/evidence/kupala-museum/motion';output.mkdir(exist_ok=True,parents=True)
url=build.as_uri()+'?walk=kupala-museum&metres=4.3#kupala-museum'
frames=[];positions=[];errors=[]
flags=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu-watchdog','--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--disable-vulkan']
env={**os.environ,'LIBGL_ALWAYS_SOFTWARE':'1','GALLIUM_DRIVER':'llvmpipe','EGL_PLATFORM':'surfaceless','LP_NUM_THREADS':'3'}
with tempfile.TemporaryDirectory(prefix='mw78-r3-playback-') as tmp, sync_playwright() as pw:
    tmp=Path(tmp)
    b=pw.chromium.launch(executable_path=sys.argv[1],args=flags,env=env)
    page=b.new_page(viewport={'width':1024,'height':640},device_scale_factor=1,reduced_motion='reduce')
    page.route('http**://**/*',lambda r:r.abort())
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url,wait_until='domcontentloaded',timeout=180000)
    page.locator('#loading').wait_for(state='hidden',timeout=270000)
    page.locator('#trailPanel').wait_for()
    assert page.evaluate("document.body.classList.contains('live')")
    renderer=page.evaluate("""()=>{let g=document.getElementById('world').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'WebGL2'}""")
    m=page.locator('#trailBar');a=float(m.input_value());assert 4.0<=a<=4.6
    page.locator('#trailSpeed').click()
    assert '2×' in page.locator('#trailSpeed').inner_text()
    # Freeze no view or camera; UI is invisible only, to keep actual walking controls functional.
    page.add_style_tag(content='#app, body {background:#111} main > :not(#world) {visibility:hidden!important} #world{visibility:visible!important}')
    cd=page.context.new_cdp_session(page)
    def capture(ev):
        t=ev.get('metadata',{}).get('timestamp',time.time())
        if not frames or t>frames[-1]['time']:
            f=tmp/f'{len(frames):04}.jpg';raw=base64.b64decode(ev['data']);f.write_bytes(raw)
            frames.append({'file':str(f),'time':t,'sha256':hashlib.sha256(raw).hexdigest()})
        cd.send('Page.screencastFrameAck',{'sessionId':ev['sessionId']})
    cd.on('Page.screencastFrame',capture)
    cd.send('Page.startScreencast',{'format':'jpeg','quality':84,'maxWidth':1024,'maxHeight':640,'everyNthFrame':1})
    page.wait_for_timeout(350)
    page.locator('#trailPlay').evaluate('e=>e.click()')
    for _ in range(370):
        d=float(m.input_value())
        if not positions or d!=positions[-1]:positions.append(d)
        if d>=17.75:break
        page.wait_for_timeout(140)
    page.locator('#trailPlay').evaluate("e=>{if(e.textContent.includes('Пауза'))e.click()}")
    page.wait_for_timeout(330)
    cd.send('Page.stopScreencast')
    b.close()
    assert len(frames)>=10 and len(positions)>=7 and positions[-1]>=17.75 and not errors,(len(frames),positions,errors)
    assert all(i<=j for i,j in zip(positions,positions[1:]))
    assert len({f['sha256'] for f in frames})>=10
    dur=lambda i:min(.42,max(.032,frames[i+1]['time']-frames[i]['time']))
    concat=tmp/'concat.txt';concat.write_text(''.join(f"file '{f['file']}'\nduration {dur(i):.4f}\n" for i,f in enumerate(frames[:-1]))+f"file '{frames[-1]['file']}'\n")
    outfile=output/'walk-toward-museum-r3.mp4'
    p=subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-threads','2','-f','concat','-safe','0','-i',str(concat),'-vf','fps=24,scale=960:600:flags=lanczos','-an','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-crf','21','-movflags','+faststart',str(outfile)],check=True)
    encoded=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(outfile)]).strip())
    source=frames[len(frames)//2];(output/'walk-continuous-middle.jpg').write_bytes(Path(source['file']).read_bytes())
    receipt={'method':'Continuous native walkPanel playback, 2×, live WebGL, elapsed CDP screencast intervals (clamped only for stalled capture gaps); HUD hidden with local CSS. No interpolation of camera, supplied generated views or overlays. Software renderer is not phone performance.','renderer':renderer,'buildSHA256':hashlib.sha256(build.read_bytes()).hexdigest(),'recordingSourceViewport':[1024,640],'distanceReadings':positions,'durationCaptureSeconds':frames[-1]['time']-frames[0]['time'],'encodedDurationSeconds':encoded,'observedFrames':len(frames),'uniqueFrameHashes':len({f['sha256'] for f in frames}),'clipSHA256':hashlib.sha256(outfile.read_bytes()).hexdigest(),'errors':errors}
    (output/'walk-continuous-r3.json').write_text(json.dumps(receipt,indent=2)+'\n')
    print(json.dumps(receipt,indent=2))
