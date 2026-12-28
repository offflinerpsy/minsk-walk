// World X/Z, glass radius, rise, radial panes. The outer plinth extends 0.52 m;
// the fountain has a separate 16.54 m stone rim. Keep collision and drawing aligned.
export const fountainCentre = [-587.83,1264.32]
export const skylights = [
 [-707.95,1353.81,7.53,1.79,20],
 ...[[-489.4,1192.6],[-524.9,1235.2],[-542.9,1199.9],[-665,1272.5],[-761.6,1309],[-720.1,1285.7]].map(([x,z])=>[x,z,5.44,1.16,16]),
 ...[[-530.2,1215.6],[-622.9,1293],[-509.9,1204.2],[-516.7,1207.7],[-543.6,1222.6],[-536.9,1219],[-629.55,1296.6],[-648.9,1307.3],[-642,1303.2],[-655.7,1311.3]].map(([x,z])=>[x,z,2.74,0.94,12])
]
export const plazaObstacles = [[...fountainCentre,16.54],...skylights.map(([x,z,r])=>[x,z,r+(r<3 || (r===5.44 && x < -700) ? 0.76 : 0.52)])]
export function inPlazaFixture(x,z) {
 if(x < -770 || x > -482 || z < 1185 || z > 1364)return false
 return plazaObstacles.some(([a,b,r])=>(x-a)**2+(z-b)**2<(r+0.18)**2)
}
