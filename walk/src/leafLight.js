import { ground } from './geo.js'

// Metres in the local frames used by landmark() and extra(). The fixtures are
// an artistic approximation. Keep their spill and facade beams in registration.
const hall = [-58.54, 382.75, -2.66965],
  cathedral = [-52.27, 220.69, -1.87368],
  chapel = [-151.79, -321.57, 1.264]
function pool([x, z, a], u, v, r, level) {
  return [x + u * Math.cos(a) + v * Math.sin(a), z - u * Math.sin(a) + v * Math.cos(a), r, level]
}
export const spill = []
for (const s of [-1, 1]) {
  for (const x of [2.65, 5.54]) spill.push(pool(hall, s * x, 12.4, 4, 0.49))
  for (const z of [-4.48, -1.65, 1.65, 4.48]) spill.push(pool(hall, 19.4 * s, z - 0.34, 4.1, 0.42))
  for (const x of [3.94, 10.01]) spill.push(pool(cathedral, s * x, 17.4, 5.2, 0.6))
  for (const t of [-1, 1]) spill.push(pool(chapel, s * 3.45, t * 3.45, 4.3, 0.51))
}
const local = ([x, z, a]) => {
  const c = Math.cos(a).toFixed(6),
    s = Math.sin(a).toFixed(6)
  return `mat2(${c},${s},${(-Math.sin(a)).toFixed(6)},${c})*(metre.xz-vec2(${x},${z}))`
}
const base = ([x, z]) => ground(x, z).toFixed(4)
// A few masked beams instead of dozens of real-time spotlights.
export const oldTownWash = `
if(phase>.5 && surfaceType<.5 && abs(metre.x+100.)<88. && abs(metre.z-40.)<380.){
  float power=0.;
  vec3 lamp=vec3(1.,.61,.30);
  if(abs(metre.z-382.75)<23. && abs(metre.x+58.54)<25.){
    vec2 q=${local(hall)};
    float h=max(0.,metre.y-${base(hall)});
    float axis=abs(q.x)>15.6 ? abs(q.y+.34) : abs(q.x);
    float gap=min(abs(axis-2.65),abs(axis-5.54));
    if(abs(q.x)>15.6)gap=min(abs(axis-4.48),abs(axis-1.65));
    else if(abs(q.x)>6.4)gap=abs(mod(axis-4.4,4.9)-2.45);
    float tower=smoothstep(12.,15.7,h);
    gap=mix(gap,abs(min(abs(q.y-4.72),abs(q.x))-2.77),tower);
    float rise=h-tower*15.4;
    float cone=1.-smoothstep(.08,.66+.172*rise,gap);
    float trim=1.-smoothstep(.05,.75,min(abs(h-10.62),abs(h-22.1)));
    power=.116+(.34+cone*1.24)*exp(-.114*rise)+.24*trim+.26*tower;
    if(h>22.6)lamp=vec3(1.,.82,.56);
  }
  else if(abs(metre.z-220.69)<21. && abs(metre.x+52.27)<23.){
    vec2 q=${local(cathedral)};
    float h=max(0.,metre.y-${base(cathedral)});
    vec2 f=abs(vec2(abs(q.x)-7.28,q.y-13.));
    bool top=h>13.2 && abs(q.x)>4.45;
    float gap=top?abs(min(f.x,f.y)-(h>19.29?1.65:2.24)):min(abs(abs(q.x)-3.94),abs(abs(q.x)-10.01));
    if(q.y<9. && !top)gap=abs(mod(q.y+2.,5.6)-2.8);
    float rise=top?(h>19.29?h-19.29:h-13.2):h;
    float cone=1.-smoothstep(.25,.92+.18*rise,gap);
    float cornice=1.-smoothstep(.0,.62,min(abs(h-8.17),abs(h-12.95)));
    power=.119+(.48+1.09*cone)*exp(-.12*rise)+.29*cornice;
    lamp=top?vec3(.98,.66,.36):vec3(1.,.83,.61);
  }
  else if(abs(metre.x+151.79)<6. && abs(metre.z+321.57)<6.){
    vec2 q=abs(${local(chapel)});
    float h=max(0.,metre.y-${base(chapel)});
    float side=min(q.x,q.y);
    float rim=1.-smoothstep(.12,.42+.068*h,abs(side-1.03));
    power=h>4.4?.24+.5*rim:.28+.94*exp(-.35*h);
    lamp=vec3(.92,.76,.57);
  }
  float angle=mix(1.,.22,max(0.,n.y))+.32*max(0.,-n.y);
  totalEmissiveRadiance+=angle*diffuseColor.rgb*power*lamp*(phase>1.5?.91:.33);
}`

// Estimated kerbside positions, separate from mapped OSM fixtures. These avoid
// open water, walls, the walking line and the centre of the main sight lines.
export const promenade = [
  [-72, -301],
  [-124.7, -317.6],
  [-138.7, -309.6],
  [92.1, 119.8],
  [111.1, 128.5],
  [187.1, 163.4],
  [207.1, 172.6],
  [225.1, 180.9],
  [103.9, 115.2],
  [122.9, 123.9],
  [141.9, 132.6],
  [160.9, 141.4],
  [179.9, 150.1],
  [198.9, 158.8],
  [219.9, 168.5],
  [236.9, 176.3],
  [255.9, 185],
  [274.9, 193.8],
  [293.9, 202.5],
  [-51, 98.5],
  [-30, 99.4],
  [-9, 100.4],
  [14, 101.4],
  [33, 102.3],
  [54, 103.2],
  [75, 104.1],
  [-141, -91],
  [-131.4, -114],
  [-121.8, -137],
  [-112.2, -160],
  [-102.6, -183],
  [-93, -206],
  [-83.4, -229],
  [-73.8, -252],
  [-91.8, 358.3],
  [-102.7, 337.6],
  [-113.6, 316.9],
  [-124.6, 296.6],
  [-137.5, 280.4],
  [-137.1, 264.5],
  [-123.3, 248.1],
  [-110.3, 237.9],
  [-98.3, 249.1],
  [-86.5, 235.9],
  [-96.7, 221],
  [-111.1, 203.8],
  [-126.8, 192.8],
  [-124, 171.5],
  [-110, 158.4],
  [-113, 136.9],
  [-107.4, 114.5],
  [-87.4, 103.3],
  [-64.2, 108.3],
  [83.1, 96.6],
  [80.3, 72.7],
  [79.6, 53.7],
  [81.5, 30.4],
  [83.3, 7.9],
  [86.7, -36.4],
  [70.3, -36.3],
  [48.4, -32.1],
  [27.5, -25.4],
  [6.8, -14.5],
  [-13.9, -3.6],
  [-35.3, 6.9],
  [-57.7, 7.6],
  [-82.7, -3.9],
  [-103.1, -10.9],
  [-119.5, -27.5],
  [-133.2, -44.3],
  [-145.2, -64.2],
  [-155.4, -84.7],
  [-162.5, -107],
  [-161.6, -130.3],
  [-155.4, -152.4],
  [-145.6, -173.4],
  [-134.9, -194.3],
  [-125.6, -214.9],
  [-116.1, -236.3],
  [-106.6, -257.7],
  [-97.1, -279.1],
]

// The hump-backed bridge has its own elevated deck. Project the same light field
// on the planks, kerbs and instanced panels so the bank lights reach both ramps.
export function deckSpill(bridge, wash) {
  const materials = new Set(bridge.children.map((m) => m.material))
  for (const mat of materials) {
    mat.customProgramCacheKey = () => 'lit-deck'
    mat.onBeforeCompile = (s) => {
      s.uniforms.lanternMap = { value: wash.map }
      s.uniforms.lanternCentre = { value: wash.anchor }
      s.uniforms.lanternLevel = wash.night
      s.vertexShader =
        'varying vec2 deck;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
        vec4 segment=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          segment=instanceMatrix*segment;
        #endif
        deck=(modelMatrix*segment).xz;
        #include <project_vertex>
      `,
        )
      s.fragmentShader =
        `
        uniform sampler2D lanternMap;
        uniform vec2 lanternCentre;
        uniform float lanternLevel;
        varying vec2 deck;
      ` +
        s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        if(lanternLevel>0.){
          vec2 offset=(vec2(deck.x,-deck.y)-lanternCentre)/256.;
          float fade=1.-smoothstep(.409,.5,max(abs(offset.x),abs(offset.y)));
          float halo=texture2D(lanternMap,offset+.5).r;
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.60,.25)*halo*fade*lanternLevel;
        }
      `,
        )
    }
  }
  return bridge
}
