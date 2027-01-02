import * as T from 'three'
import { coverField14, lawnUV14, lawnFinish14 } from './groundCover15.js'
import catalog from '../data/materials.json' with {type:'json'}
const materials=new Map(), sun={value:new T.Vector3(.65,.71,.27)}
const waiting=[]
export function setMaterialSun(s){sun.value.copy(s).normalize()}
export function primeSurfaces(){
 if(!materials.size&&typeof document!=='undefined'&&typeof ASSETS!=='undefined'){
  const loader=new T.TextureLoader()
  for(const item of catalog){
   const textures={}
   for(const role of ['color','normal']){
    const f=item[role].file
    if(!ASSETS[f])throw new Error('Missing surface '+f)
    let loaded,failed
    const done=new Promise((resolve,reject)=>{loaded=resolve;failed=reject})
    waiting.push(done)
    const t=loader.load(ASSETS[f],()=>loaded(),undefined,()=>failed(new Error(f)))
    t.name=item.id+' '+role;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=role==='color'?4:2
    // Bark is sampled directly by MeshLambertMaterial. Other colour
    // maps are divided by their encoded means in the surface shader.
    t.colorSpace=role==='color'&&item.id==='Bark'?T.SRGBColorSpace:T.NoColorSpace
    if(item.id==='Bark')t.repeat.set(1,1.68)
    textures[role]=t
   }
   materials.set(item.id,textures)
  }
 }
 return Promise.all(waiting)
}
export function barkMaps(){
 const b=materials.get('Bark')
 if(!b)return null
 return {map:b.color,normalMap:b.normal,normalScale:new T.Vector2(.85,.85)}
}
const gl=x=>Number(x).toFixed(5)
function bind(s,ids,floor){
 if(s.uniforms.mwsSun)return
 s.uniforms.mwsSun=sun
 let shader='uniform vec3 mwsSun;\n'
 if(ids.includes('Grass')){
  shader+=coverField14
  // Declare the helper above the material functions, define it after the
  // Lambert varying. A bare material probe has no camera or varying.
  const range=s.fragmentShader.includes('#define LAMBERT')?'length(vViewPosition)':'0.'
  s.fragmentShader+='\nfloat mwRange14(){return '+range+';}\n'
 }
 for(const id of ids){
  const rec=catalog.find(x=>x.id===id)
  const tx=materials.get(id)
  const a='mws'+id+'Color',b='mws'+id+'Normal'
  s.uniforms[a]={value:tx?.color||null}
  s.uniforms[b]={value:tx?.normal||null}
  const mean=rec.color.mean.map(gl).join(',')
  shader+=`
    uniform sampler2D ${a},${b};
    vec3 mw${id}(vec2 point){
      ${id==='Grass'?lawnUV14:''}
      vec2 uv=point/${gl(rec.metres)};
      vec3 ink=texture2D(${a},uv).rgb;
      vec3 grain=ink/vec3(${mean})-1.;
      float value=dot(grain,vec3(.27,.58,.15));
      vec3 dyed=mix(vec3(value),grain,${id==='Grass'?'.56':id==='Brick'?'.5':'.32'});
      vec3 relief=texture2D(${b},uv).xyz*2.-1.;
      float ridge=dot(relief.xy,${floor?'vec2(mwsSun.x,mwsSun.z)':'vec2(mwsSun.x,mwsSun.y)'})+.36*(relief.z-1.);
      vec3 result=vec3(1.)+dyed*${gl(rec.contrast)}+ridge*${id==='Grass'?'.65':'.84'};
      ${id==='Grass'?lawnFinish14:''}
      return clamp(result,.24,2.12);
    }
  `
 }
 s.fragmentShader=shader+s.fragmentShader
}
export const bindGround=s=>bind(s,['Asphalt','Grass','Slab'],true)
export const bindWalls=s=>bind(s,['Plaster','Brick','Stone'],false)
export const bindBank=s=>bind(s,['Stone'],true)
