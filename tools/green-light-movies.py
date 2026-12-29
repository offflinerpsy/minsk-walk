#!/usr/bin/env python3
"""Encode paired, continuous camera passes from native Chromium bitmaps; offline."""
import hashlib,json,subprocess,sys
from pathlib import Path
root=Path(sys.argv[1] if len(sys.argv)>1 else 'docs/minsk-green-light/qa')
destination=root/'motion-films';destination.mkdir(exist_ok=True)
metadata={'format':'Side by side, left main / right candidate. 10 recorded viewpoints per second of playback (not a measured frame rate); no AI, tweening, stabilization, time warp or audio. No UI in frames.','shots':[]}
for name,count in [('trinity-edge-dusk',25)]:
 listfiles=[[root/('film-'+v)/(name+'-%03d.webp'%n) for n in range(count)] for v in ['before','after']]
 assert all(p.exists() for group in listfiles for p in group)
 # One real pair per output frame, no duplicate-to-fill.
 dest=destination/(name+'.mp4')
 command=['ffmpeg','-hide_banner','-loglevel','error','-y']
 for side in ('before','after'):command+=['-framerate','10','-start_number','0','-i',str(root/('film-'+side)/(name+'-%03d.webp'))]
 command+=['-filter_complex','[0:v][1:v]hstack=inputs=2:shortest=1','-frames:v',str(count),'-an','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-crf','19','-preset','veryfast','-movflags','+faststart',str(dest)]
 subprocess.run(command,check=True)
 probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-select_streams','v:0','-show_entries','stream=width,height,r_frame_rate,nb_read_frames','-of','json',str(dest)]))['streams'][0]
 assert (int(probe['nb_read_frames']),probe['width'],probe['height'])==(count,780,844)
 metadata['shots'].append({'id':name,'geometry':probe,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),'inputs':[[hashlib.sha256(p.read_bytes()).hexdigest() for p in group] for group in listfiles]})
(destination/'manifest.json').write_text(json.dumps(metadata,indent=2)+'\n')
