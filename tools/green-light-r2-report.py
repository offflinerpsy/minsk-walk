"""Assemble real paired stills and reversible, unlabelled sequences, never interpolate or generate input frames."""
from pathlib import Path
import hashlib,json,subprocess
from html import escape
folder=Path('docs/minsk-green-light');q=folder/'qa/r2';known=lambda name:json.loads((q/name).read_text())
hashfile=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def clip(inputdir,dest):
 ff=['ffmpeg','-y','-hide_banner','-loglevel','error','-framerate','4','-i',str(inputdir/'walk-%02d.webp'),'-frames:v','37','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-an','-c:v','libx264','-crf','18','-threads','2','-preset','veryfast','-movflags','+faststart','-pix_fmt','yuv420p',str(dest)]
 subprocess.run(ff,check=True)
 p=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-count_frames','-of','json','-show_entries','stream=width,height,r_frame_rate,nb_read_frames',str(dest)]))['streams'][0]
 assert int(p['nb_read_frames'])==37
 return {'file':dest.name,'sha256':hashfile(dest),'ffprobe':p}
manifest={'note':'Offline sampled whole-city renderer, not hardware FPS. Same eye and 18 forward increments then 18 reverse increments; no cuts, UI, fill, audio or image interpolation, 4 fps playback.','clips':[],'stillPairs':[]}
for ver in ['before','after']:
 p=q/(ver+'-390');m=json.loads((p/'frames.json').read_text());walking=[r for r in m if r['slug'].startswith('walk-')];assert len(walking)==37 and walking[0]['p']==walking[-1]['p']
 for i in range(19):assert walking[i]['p']==walking[-1-i]['p']
 manifest['clips'].append(clip(p,q/(ver+'-out-back.mp4')))
for w in [390,1350]:
 for v in ['before','after']:
  p=q/f'{v}-{w}';raw=json.loads((p/'result.json').read_text());assert raw['rounds']==0 and not raw['logs'];assert raw['width']==w
  # The generic R1 runner prints its parent four-pose/10-lap warmup caption even for a targeted pass.
  # Preserve original raw JSON; this readback identifies the one real warm-up and never invents new p95 laps.
  manifest.setdefault('nativeScenes',[]).append({'version':v,'width':w,'height':raw['height'],'buffer':raw['buffer'],'renderer':raw['renderer'],'firstMs':raw['firstMs'],'first':raw['first'],'warmupPose':raw['poses'][0]['p'],'scope':'targeted R2 real scene; one warmup at the avenue, then the eye poses in frames.json. 0 timed benchmark loops here; ignore legacy warmup caption in parent harness result.json','frames':str((p/'frames.json').relative_to(folder))})
for w in [390,1350]:
 for phase in ['day','dusk','night']:
  for view in ['island','shore','canopy','lit']:
   paired=[];xp=[]
   for ver in ['before','after']:
    p=q/f'{ver}-{w}';k=view+'-'+phase;f=p/(k+'.webp');m=json.loads((p/'frames.json').read_text());r=next(a for a in m if a['slug']==k);xp.append(r['p']);paired.append({'file':str(f.relative_to(folder)),'sha256':hashfile(f)})
   assert xp[0]==xp[1]
   manifest['stillPairs'].append({'w':w,'phase':phase,'view':view,'camera':xp[0],'pair':paired})
(q/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
sections=[]
for row in manifest['stillPairs']:
 k=row['view'];w=row['w'];phase=row['phase'];paths=[a['file'] for a in row['pair']]
 sections.append(f'<article><h3>{k} · {phase} · {w}px</h3><div>'+''.join(f'<figure><a href="{p}"><img loading="lazy" alt="{ver}" src="{p}"></a><figcaption>{ver}</figcaption></figure>' for p,ver in zip(paths,['До · 82fe67c','После · R2']))+'</div><small>Камера/цель: '+escape(str(row['camera']))+'</small></article>')
(folder/'r2-comparison.html').write_text('''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>№82 · Мост и свет на мощении</title><style>*{box-sizing:border-box}body{font:16px/1.5 system-ui;background:#172527;color:#f3f1df;max-width:1160px;margin:auto;padding:18px}a{color:#b8e8d1}article{border-top:1px solid #526560;padding:12px 0}article div,.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}figure{margin:0}img,video{width:100%;height:auto;display:block;object-fit:contain}small{color:#ccdad5}</style><main><h1>Мост без ствола. Из тени к свету</h1><p>Слева исходник, справа R2; одинаковая камера. Оба ролика: девять метров вперёд и обратно, без склеек. Это управляемый офлайн-рендер, не секундомер игры. Нажмите кадр для исходного размера.</p><section class="pair"><video controls preload="metadata" src="qa/r2/before-out-back.mp4"></video><video controls preload="metadata" src="qa/r2/after-out-back.mp4"></video></section><p><a href="references/r2/credits.json">Фото, геометки и лицензии</a> · <a href="qa/r2/manifest.json">Хеши и точные камеры</a> · <a href="qa/r2/light-route-swift.json">Замер тени и света</a></p><section class="pair"><figure><img alt="Дерево, кромка и фасады Троицкого" src="references/r2/promenade-edge.jpg"><figcaption>Чаховіч Уладзіслаў, 13.07.2012, CC BY-SA 3.0. Геометка в 4,5 м от начала; не совпадение направления.</figcaption></figure><figure><img alt="Огни квартала с другого берега" src="references/r2/night-bank.jpg"><figcaption>Sascha Kohlmann, публикация 02.11.2010, CC BY-SA 3.0. Вид с другого берега; не измерение фонаря.</figcaption></figure></section>'''+''.join(sections)+'</main></html>')
print(len(manifest['stillPairs']),'same-camera pairs;',len(manifest['clips']),'continuous, 37-frame recordings')
