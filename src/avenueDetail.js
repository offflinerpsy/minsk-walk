// One byte per vertex, shared with the historic centre. Its seeded windows
// are north of z=500. South of that line these codes describe shop materials.
import * as T from 'three'
import { ground } from './geo.js'

const finish = {
  dressed: 246,
  sign: 247,
  display: 248,
  curtains: 249,
  dark: 250,
  lit: 251,
  cool: 252,
  gilt: 253,
  sandstone: 254,
  flowers: 255,
}
export function surface(m, name) {
  m.userData.avenueFinish = finish[name]
  return m
}
export const avenueLight = `
  if(metre.z>500. && liteSeed>245.5){
    float night=min(1.,phase);
    vec3 amber=vec3(1.,.67,.37);
    if(liteSeed>247.5 && liteSeed<252.5){
      vec3 incident=normalize(metre-cameraPosition);
      vec3 reflected=reflect(incident,n);
      float turn=phase>0.?2.5:1.3;
      reflected.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*reflected.xz;
      vec3 sky=texture2D(panorama,equirectUv(normalize(vec3(reflected.x,max(.015,reflected.y),reflected.z)))).rgb;
      float grazing=1.-abs(dot(n,incident));
      // Break up the reflected skyline with narrow piers on the opposite side.
      float along=wall.x+dot(reflected.xz,vec2(n.z,-n.x))*28.;
      float roofline= .24+.025*floor(grain(floor(vec2(along*.048,1.)))*4.);
      float pane=smoothstep(roofline-.04,roofline+.04,reflected.y);
      float mirror=(.065+grazing*grazing*.38+.19*pane)*(1.-.81*night);
      totalEmissiveRadiance+=mirror*sky;
      if(liteSeed<249.5){
        float pleat=.8+.2*sin(wall.x*23.)*nearFactor;
        float room=liteSeed<248.5?.68:.36*pleat;
        room*=.91+.09*sin(wall.y*2.1);
        diffuseColor.rgb*=pleat;
        totalEmissiveRadiance+=amber*room*(.038+.51*night)+diffuseColor.rgb*room*night;
      }else if(liteSeed>250.5){
        vec3 bulb=liteSeed>251.5?vec3(.81,.71,.57):amber;
        float shade=.84+.09*sin(wall.y*1.67)+.07*sin(wall.x*6.4)*nearFactor;
        totalEmissiveRadiance+=night*bulb*shade*.46;
      }
    }else if(liteSeed>254.5){
      diffuseColor.rgb*=.92+nearFactor*(grain(floor(p*24.))-.5)*.83;
      totalEmissiveRadiance+=diffuseColor.rgb*night*.27;
    }else if((liteSeed>252.5 && liteSeed<253.5) || (liteSeed>246.5 && liteSeed<247.5)){
      totalEmissiveRadiance+=diffuseColor.rgb*(night*1.7+.15);
    }else{
      vec2 blocks=wall*vec2(.88,2.14);
      blocks.x+=mod(floor(blocks.y),2.)*.5;
      vec2 edges=abs(fract(blocks)-.5);
      float joint=smoothstep(.473,.498,max(edges.x,edges.y));
      float textureWeight=liteSeed>253.5?.32:1.;
      diffuseColor.rgb*=1.+textureWeight*nearFactor*(.083*(grain(floor(blocks))-.5)-.23*joint);
      totalEmissiveRadiance+=diffuseColor.rgb*amber*night*.14;
    }
  }`

// Architectural spot lights above the shop windows and on the top parapet.
// Rotating the point into GUM coordinates keeps both rows fixed to their piers.
export const avenueWash = `
  if(phase>.5 && abs(metre.x+290.)<29. && abs(metre.z-1041.)<21.){
    vec2 about=metre.xz-vec2(-304.85,1052.8);
    float along=dot(about,vec2(.7712,-.6366));
    float depth=dot(about,vec2(.6366,.7712));
    float level=metre.y-(${ground(-296, 1015).toFixed(3)});
    if(along>=.0 && along<37.4 && depth>-.1 && depth<1.36 && level<7.25 && (surfaceType<.5||abs(liteSeed-246.)<.5)){
      float dx=abs(mod(along,7.48)-3.74);
      float arch=exp(-.22*abs(level-5.3))*(1.-smoothstep(1.1,3.3,dx));
      float ledge=exp(-1.47*abs(level-6.79));
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.49)*(.09+arch*.92+ledge*.5);
    }
  }
  if(phase>.5 && surfaceType<.5 && abs(metre.z-716.)<65. && abs(metre.x-43.)<67.){
    vec2 q=metre.xz-vec2(43.,716.);
    vec2 loc=mat2(.7694,.6388,-.6388,.7694)*q;
    bool front=loc.y>32.9 && abs(loc.x-12.44)<42.;
    bool side=loc.x>53.35 && abs(loc.y-15.73)<18.;
    if(front||side){
      float h=metre.y-(${ground(43, 716).toFixed(3)});
      float stepX=front?9.5325:6.432;
      float pier=abs(mod((front?loc.x-12.44:loc.y-15.73)+stepX*.5,stepX)-stepX*.5);
      float rise=mod(max(0.,h-1.),6.);
      float cone=(1.-smoothstep(.25,.72+rise*.28,pier))*exp(-.24*rise);
      float ledge=exp(-abs(h-12.86)*1.6)+exp(-abs(h-21.9)*1.6);
      float amount=.18+.76*cone+.74*ledge;
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.79,.55)*amount*(phase>1.5?1.:.67);
    }
  }`

const cube = new T.BoxGeometry(),
  plane = new T.PlaneGeometry(),
  materials = new Map()
export function part(g, c, x, y, z, w, h, d = 0, geometry = d ? cube : plane) {
  if (!materials.has(c)) materials.set(c, new T.MeshLambertMaterial({ color: c }))
  const m = new T.Mesh(geometry, materials.get(c))
  m.scale.set(w, h, d || 1)
  m.position.set(x, y, z)
  g.add(m)
  return m
}
export function line(g, c, x, y, u, v, z, size, depth = 0) {
  const m = part(
    g,
    c,
    (x + u) / 2,
    (y + v) / 2,
    z,
    Math.hypot(u - x, v - y) + size * 0.3,
    size,
    depth,
  )
  m.rotation.z = Math.atan2(v - y, u - x)
  return m
}
// The shop signs use their own strokes, so text survives the colour-only bake.
const letters = {
  H: '0008 0444 4048',
  O: '0118384741301001',
  T: '0848 2820',
  E: '48080040 0434',
  L: '080040',
  У: '0824 482400',
  Н: '0008 0444 4048',
  І: '0008',
  В: '00083847453404 3443413000',
  Е: '48080040 0434',
  Р: '00083847453404',
  М: '0008244840',
  А: '002840 1333',
  Г: '000848',
  Ц: '08004048 4050',
  Э: '073847413000 0444',
  Т: '0848 2820',
  Л: '0011284840',
  Ь: '08000434423100',
  Ы: '08000424322100 4048',
  К: '0008 480440',
  С: '483808013040',
  О: '0130414738180701',
  И: '08004840',
  П: '00084840',
  Я: '40481807051444 2400',
  Й: '07004740 182738',
}
export function lettering(g, text, x, y, z, w, h, c, spacing = 0.76) {
  const step = w / text.length
  for (let i = 0; i < text.length; i++) {
    const letter = text[i],
      path = letters[letter]
    if (!path) continue
    const start =
      x + step * (i + 0.5 - text.length / 2) - (letter === 'І' ? 0 : (step * spacing) / 2)
    for (const curve of path.split(' ')) {
      for (let j = 2; j < curve.length; j += 2) {
        const a = start + (step * spacing * Number(curve[j - 2])) / 4,
          b = y + h * (Number(curve[j - 1]) / 8 - 0.5)
        const u = start + (step * spacing * Number(curve[j])) / 4,
          v = y + h * (Number(curve[j + 1]) / 8 - 0.5)
        if (a !== u || b !== v) surface(line(g, c, a, b, u, v, z, 0.121 * h, 0.08), 'sign')
      }
    }
  }
}
