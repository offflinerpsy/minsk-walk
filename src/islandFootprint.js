// OSM node 704604147 v7, 53.9098765 N, 27.5549485 E in the project's metre grid.
// Centre and shape are not a field survey. Confirm the right-hand side with
// Westmark (bridge → chapel) and Herbert wie (island → bridge), not a guess in plan view.
export const entryStone = { x: -134.78355, z: -320.15445, rx: .94, rz: .67, h: 1.54 }
export const chapelCentre = [-151.79, -321.57]
export function meetsEntryStone(x, z) {
  return ((x - entryStone.x) / (entryStone.rx + .19)) ** 2 +
    ((z - entryStone.z) / (entryStone.rz + .19)) ** 2 < 1
}

// Keep the riverside terrace and bridge ends at the original datum. A short
// crown and a smooth roll-off give the chapel a rise instead of a coloured decal.
// These are model parameters chosen from three exterior views, not measured heights.
export function hillWeight(x, z) {
  const r = Math.hypot((x - chapelCentre[0]) / 21.2, (z - chapelCentre[1]) / 18.8)
  const t = Math.min(1, Math.max(0, (1 - r) / .62))
  return t * t * (3 - 2 * t)
}
export const hillRise = 2.45
export const hillPatch = { left: -187.5, right: -112.5, top: -350, bottom: -287.5, step: 1.25 }
export const onHillPatch = (x, z) => x >= hillPatch.left && x < hillPatch.right &&
  z >= hillPatch.top && z < hillPatch.bottom
export function plantedInMemorialApproach(x,z) {
  if(x < -156 || x > -64 || z < -333 || z > -286) return false
  const t=Math.max(0,Math.min(1,((-82)*(x+70)-26*(z+296))/(82**2+26**2)))
  return Math.hypot(x+70+82*t,z+296+26*t)<7.3
}
