"""Stage the #83 local scene: offline, no input script execution, no write to a source repository."""
import argparse, collections, difflib, hashlib, json, os, pathlib, re, subprocess, tempfile, zipfile
P=pathlib.Path; HERE=P(__file__).resolve().parent
NO_RUN={'tools/build.mjs'}
ORDER=[37,39,25,28,41,29]
META={'src/visitData.js','src/visitSpots.js','src/main.js','src/walkPanel.js','src/guide.js'}
def need(cond,msg):
    if not cond:raise ValueError(msg)
def git(repo,*args):
    env=os.environ.copy()
    for k in ('GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES'):env.pop(k,None)
    env.update(GIT_NO_LAZY_FETCH='1',GIT_ALLOW_PROTOCOL='',GIT_TERMINAL_PROMPT='0',GIT_OPTIONAL_LOCKS='0')
    return subprocess.check_output(['git','-c','protocol.allow=never','-c','core.hooksPath=/dev/null','-C',str(repo),*args],env=env)
def sha(b):return hashlib.sha256(b).hexdigest()
def oid(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def once(s,old,new):
    need(s.count(old)==1,f'anchor not unique: {old[:70]}')
    return s.replace(old,new)
def check_path(path):
    need(re.fullmatch(r'[A-Za-z0-9._/-]+',path) and all(p not in ('','.','..') for p in path.split('/')),f'unsafe path {path}')
def get_tree(repo,sha):
    result={}
    for item in git(repo,'ls-tree','-rz',sha).split(b'\0'):
        if not item:continue
        head,path=item.split(b'\t',1)
        mode,typ,oid=head.decode().split()
        if typ=='blob' and mode in ('100644','100755'):result[path.decode()]=oid
    return result
def verify_identities(lock):
    ids=[pair[0] for pair in lock['routes'].values()]
    need(len(ids)==7 and len(set(ids))==len(ids),'duplicate or missing visit ID')
def register_resource(seen,path,h):
    check_path(path)
    need(seen.get(path,h)==h,f'resource collision at {path}')
    seen[path]=h
def load_input(archive,repo,lock):
    verify_identities(lock)
    need(sha(archive.read_bytes())==lock['archiveSha256'],'archive content SHA-256 differs')
    old=get_tree(repo,lock['base']); cards=set();videos={};known={}
    with zipfile.ZipFile(archive) as z:
        need(len(set(z.namelist()))==len(z.namelist()),'duplicate archive path')
        manifest=json.loads(z.read('manifest.json'));need(manifest['routes']['83']==ORDER,'unexpected route inputs')
        for key,(id,head) in lock['routes'].items():
            a=manifest['inputs'][key];need(a['head']==head,f'{id}: expected SHA {head}, got {a["head"]}')
            tree=get_tree(repo,head); need(id not in cards,f'duplicate visit ID {id}');cards.add(id)
            inputs=a['files']
            for path,(archive_path,expected_sha,obj) in inputs.items():
                check_path(path);check_path(archive_path)
                need(tree.get(path)==obj,f'{key}:{path} tree expected {tree.get(path)} actual {obj}')
            out={}
            target=('[never]' if key!='71' else 'preview/center/')
            if key=='71':
                for path in ('inputs.json','compatibility.md','README.md'): 
                    p=target+path; f,s,h=inputs[p]; b=z.read(f);need(oid(b)==h and sha(b)==s, f'{p}: invalid bytes')
                continue
            for path,obj in tree.items():
                if old.get(path)==obj or path in NO_RUN: continue
                if not(path.startswith(('src/','data/','public/')) or path in ('SOURCES.md','PHOTO-CREDITS.md')):continue
                need(path in inputs,f'{key}:{path} absent; expected blob {obj}')
                f,s,h=inputs[path];need(f.split('/',1)[-1]==path,f'{key}:{path} mislabeled archive object')
                b=z.read(f);need(oid(b)==h and sha(b)==s,f'{key}:{path} expected {h}; got {oid(b)}')
                if path.startswith('public/'):
                    register_resource(videos,path,h)
                out[path]=b
            card=f'data/visit-{id}.json'
            need(json.loads(out[card]).get('id')==id,f'card ID mismatch at {card}')
            known[int(key)]=out
    return known
def converge(name,base,versions):
    a=base.splitlines(keepends=True)
    diff=[]
    for n,text in versions:
        b=text.splitlines(keepends=True)
        for t,i,j,k,l in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
            if t=='equal':continue
            lines=b[k:l]
            if any((i,j,lines)==v[:3] for v in diff):continue
            for u,v,_,src in diff:
                need(not ((u<j and i<v) or (u==v and i<u<j) or (i==j and u<i<v)),f'unreviewed source overlap {name}, lines {i}:{j}, inputs {src} and {n}')
            diff.append((i,j,lines,n))
    for i,j,b,n in sorted(diff,key=lambda c:(c[0],c[1],ORDER.index(c[3])),reverse=True):a[i:j]=b
    return ''.join(a)
def adapt(changes,known,bases,route):
    def base(path):return bases[path].decode()
    def src(path,n):return known[n][path].decode()
    def put(path,s):changes[path]=s.encode()
    def common(path,ns):return converge(path,base(path),[(n,src(path,n)) for n in ns])
    p='src/fronts.js';fronts=changes[p].decode()
    start=fronts.index('  if (id === 25327537) {')
    end=fronts.index('  } else if (id === 25387237) {',start)
    put(p,fronts[:start]+fronts[end:].replace('  } else if (id === 25387237) {','  if (id === 25387237) {',1))
    p='src/visitSpots.js'; pat=r'export const locations = \{(.*?)\n  station:'
    labels=[re.search(pat,src(p,n),re.S).group(1) for n in ORDER]
    s=re.sub(pat,'export const locations = {'+''.join(labels)+'\n  station:',src(p,39),count=1,flags=re.S)
    for old,new in [
      ('stillLens(pose) {','stillLens(pose, zoom = 1) {'),
      ('  c.position.copy(point(pose))','  c.zoom = zoom\n  c.updateProjectionMatrix()\n  c.position.copy(point(pose))'),
      ('stillLens(v.views[index].pose)','stillLens(v.views[index].pose, v.views[index].lens ?? 1)'),
      ('if (used.some','if (!s.side && used.some')]:
        s=once(s,old,new)
    s=once(s,"    b.style.left = x + 'px'","""    if (s.side) {
      const offset = Math.max(14, Math.min(34, s.side < 0 ? x - 41 : width - x - 45))
      b.style.setProperty('--leader', offset + 'px')
      b.dataset.pinSide = s.side < 0 ? 'left' : 'right'
      b.style.left = (x + s.side * offset) + 'px'
    } else b.style.left = x + 'px'""")
    joseph=re.search(r'    // These are links.*?(?=    const pos =)',src(p,41),re.S).group(0)
    put(p,once(s,'    const pos =',joseph+'    const pos ='))
    p='src/visitData.js';ids=[('freedom','freedom'),('gostiny','gostiny-dvor'),('spirit','holy-spirit'),('mary','mary'),('joseph','joseph'),('vankovich','vankovich')]
    s=''.join(f"import {v} from '../data/visit-{id}.json' with {{ type: 'json' }}\n" for v,id in ids)+base(p)
    s=once(s,'    credit,','    credit,\n    ...raw.coverCredit,')
    s=once(s,'  const photos = [hero, ...raw.photos',"  const coverNote = raw.photos.find(f => f.photo === hero.photo && decodeURIComponent(f.source) === decodeURIComponent(hero.source))\n  const photos = [coverNote ? {...hero, ...coverNote} : hero, ...raw.photos")
    put(p,once(s,'[station, gates, church, hall, opera]','[station, gates, church, hall, opera, '+', '.join(v for v,_ in ids)+']'))
    p='src/main.js';s=common(p,[37,41])
    s=once(s,"  openPhoto: story,","""  openPhoto: story,
  openUpperTown: (id, frame) => {
    const visit = visitFor(id === 'square-return' ? 'town-hall' : id)
    const angle = Number(frame?.match(/-(\\d+)$/)?.[1] ?? '1')-1
    if (visit) portal.open(visit, {angle})
  },""")
    # The point ID identifies the building, not its occurrence on this loop.
    # A static return has a valid distance/direction but no WebGL camera.
    s=once(s,'trail.start(origin, dir === -1, d, route, view)',
           "trail.start(origin, dir === -1, d, route, view, route.key === 'preview-upper-town')")
    put(p,s)
    p='src/guide.js';put(p,src(p,37))
    p='src/walkPanel.js';s=src(p,41)
    s=once(s,"      mark.title = stop.point.title","""      // Separate button hit areas without changing chainage or the selected stop.
      if (track.key === 'preview-upper-town') {
        const i = stops.indexOf(stop), last = stops.length - 1
        const gap = count => 'min(' + (24 * count) + 'px, ' + (100 * count / last) + '%)'
        const candidates = stops.slice(0, i + 1).map((s, j) =>
          'calc(' + (100 * s.at / length) + '% + ' + gap(i - j) + ')')
        mark.style.left = 'min(calc(100% - ' + gap(last - i) + '), max(' + candidates.join(', ') + '))'
      }
      mark.title = stop.point.title""")
    s=once(s,"  $('trailPhoto').onclick = seePhoto", """  $('trailPhoto').onclick = seePhoto
  const gallery = $('upperTownVisit')
  gallery.onclick=()=>{ if(!active || track.key!=='preview-upper-town')return; pause(); openUpperTown(topic.id,topic.frame) }""")
    s=once(s,"openPhoto, openJoseph,","openPhoto, openJoseph, openUpperTown,")
    s=once(s,"    const next = atStop ?? ahead(d, dir)","    const next = atStop ?? ahead(d, dir)\n    gallery.hidden = track.key !== 'preview-upper-town'")
    # The normal progress control snaps within three metres; a gallery return
    # must not do that or switch direction at an endpoint it did not leave from.
    s=once(s,'restoreView = null) {','restoreView = null, resumeUpperTown = false) {')
    s=once(s,'if (getWorld() && Number.isFinite(distance)',
           'const restoring = resumeUpperTown || !!restoreView\n    if ((getWorld() || resumeUpperTown) && Number.isFinite(distance)')
    s=once(s,'seek(distance)\n    else visit','seek(distance, !restoring)\n    else visit')
    s=once(s,'if (d === forwardEnd()) dir *= -1\n    if (getWorld() && restoreView)','if (!restoring && d === forwardEnd()) dir *= -1\n    if (getWorld() && restoreView)')
    s=once(s,'function seek(distance) {','function seek(distance, snap = true) {')
    s=once(s,'Math.abs(near.at - d) < 3 || !getWorld()','Math.abs(near.at - d) < (snap ? 3 : 1e-8) || !getWorld()')
    put(p,s)
    p='src/trail.js';s="import upper from '../data/plot-upper-town.json' with { type: 'json' }\n"+base(p)
    s=once(s,"const frame = (s) => 'trail/' + (key === 'plaza' ? 'plaza-' : '') + s.id","const frame = (s) => s.frame ?? ('trail/' + (key === 'plaza' ? 'plaza-' : '') + s.id)")
    s=once(s,"export const tracks = [avenue, plaza, oldTown]","export const upperTown = makeTrail(upper)\nexport const tracks = [avenue, plaza, oldTown, upperTown]")
    s=once(s,'points.find((p) => p.id === s.id)','points.find((p) => p.id === (s.placeId ?? s.id))')
    put(p,s);changes['data/plot-upper-town.json']=route.read_bytes()
    p='tools/build.mjs';s=base(p)
    put(p,once(s,"  ...v.photos.map((p) => p.photo),","  ...v.photos.map((p) => p.photo),\n  ...v.views.map((s)=>s.compareCrop).filter(Boolean),"))
    p='src/index.html';s=changes[p].decode();at=s.rindex('<button',0,s.index('id="trailJoseph"'))
    put(p,s[:at]+'<button id="upperTownVisit" class="trailDetour" type="button" hidden>Ракурсы и сравнение с фото</button>'+s[at:])
    p='tests/avenue-walk.test.mjs';s=base(p)
    put(p,once(s,'assert.equal(new Set(tracks.map((t) => t.key)).size, 3)',"assert.deepEqual(tracks.map(t=>t.key), ['avenue','plaza','old-town','preview-upper-town'])"))
    changes['tests/upper-town-scene.test.mjs']=(HERE/'scene.test.mjs').read_bytes()
def stage(args):
    lock=json.loads((HERE/'pins.json').read_text());base=lock['base']
    known=load_input(args.archive,args.repo,lock);out=args.output.resolve();repo=args.repo.resolve()
    need(not out.exists() and not out.is_relative_to(repo) and not repo.is_relative_to(out),'output overlaps source')
    basepaths=get_tree(repo,base)
    def basis(path):return git(repo,'cat-file','blob',basepaths[path])
    versions=collections.defaultdict(list);changes={}
    for n,files in known.items():
        for path,data in files.items():
            if path in {'SOURCES.md','PHOTO-CREDITS.md'}:changes[f'credits/{n}/{path}']=data
            elif path not in META:versions[path].append((n,data))
    for path,v in versions.items():
        if path=='src/fronts.js':v=[(n,b) for n,b in v if n in (39,29)]
        if all(b==v[0][1] for _,b in v):changes[path]=v[0][1];continue
        need(path in basepaths and path.startswith('src/'),f'not a shared source: {path}')
        changes[path]=converge(path,basis(path).decode(),[(n,b.decode()) for n,b in v]).encode()
    adapt(changes,known,{p:basis(p) for p in META|{'src/trail.js','tools/build.mjs','tests/avenue-walk.test.mjs'}},args.route)
    native=git(repo,'archive','--format=tar',base)
    out.mkdir()
    subprocess.run(['tar','-xf','-','-C',str(out)],input=native,check=True)
    for path,b in changes.items():
        f=out/path;f.parent.mkdir(exist_ok=True,parents=True);f.write_bytes(b)
    dependencies=args.dependencies.resolve()
    need(dependencies.is_dir(),'preinstalled local dependencies required')
    (out/'node_modules').symlink_to(dependencies,target_is_directory=True)
    print(json.dumps({'base':base,'stagedFiles':len(changes),'status':'isolated'}))
if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('output',type=P)
    for flag in ('repo','archive','route','dependencies'):a.add_argument('--'+flag,type=P,required=True)
    stage(a.parse_args())
