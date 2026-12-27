// Reading the entry boulder against the two mapped paths, not surveyed dimensions.
export const entryStone = { x: -131.0, z: -305.9, rx: 0.82, rz: 0.57, h: 1.4 }
export function meetsEntryStone(x, z) {
  return ((x - entryStone.x) / (entryStone.rx + .19)) ** 2 +
    ((z - entryStone.z) / (entryStone.rz + .19)) ** 2 < 1
}

// Approximate turf in the gap between the OSM fork arms, not a survey or route edit.
export const entranceLawn = [-127.7,-310.9, -129.1,-306.1, -132.6,-299.8,
  -137.3,-302.5, -133.3,-305.4, -129.4,-309.0]
export function plantedInMemorialApproach(x,z) {
  if(x < -156 || x > -64 || z < -333 || z > -286) return false
  // Whole water crossing and landing: a random, unsurveyed tree cannot be
  // planted into an elevated deck just because its coarse terrain texel is green.
  const t=Math.max(0,Math.min(1,((-82)*(x+70)-26*(z+296))/(82**2+26**2)))
  return Math.hypot(x+70+82*t,z+296+26*t)<7.3
}
