import sys,base64,subprocess,hashlib,json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('docs/evidence/kupala-crossing/cycles/two-cycles.mp4')
with sync_playwright() as q:
 b=q.chromium.launch(executable_path=sys.argv[1],args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-watchdog','--disable-background-networking'])
 p=b.new_page();p.goto(Path(sys.argv[2]).as_uri(),timeout=120000);p.wait_for_function('window.ready === true',timeout=60000)
 enc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','20','-i','pipe:0','-an','-vcodec','libx264','-threads','2','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',str(out)],stdin=subprocess.PIPE)
 for i in range(321):
  data=p.evaluate('t=>capture(t)',i/2);enc.stdin.write(base64.b64decode(data))
 enc.stdin.close();assert enc.wait()==0; b.close()
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,nb_frames,width,height,duration','-of','json',str(out)]))['streams'][0]
assert int(probe['nb_frames'])==321
out.with_suffix('.json').write_text(json.dumps({'actualWebGL':True,'kind':'isolated original objects and phase function, not the full city','modelSeconds':[0,160],'stepSeconds':.5,'speedup':10,'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),**probe},indent=2)+'\n')
print(probe)
