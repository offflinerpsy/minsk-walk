import place from '../data/alexander-shape.json' with { type: 'json' }

// OSM node 456825266 and retaining wall way 33173929. The surviving granite
// section is a photo fit to the plan; its depth/profile are not survey values.
export const fountainCentre = Object.freeze(place.centre)
export const fountainRing = Object.freeze(place.wall.map(Object.freeze))
export const capRadius = 4.33
export const walkClearance = 0.28
export const centrePlinthRadius = 1.29
export const basinDatum = 0.075
export const waterLevel = 0.281
export const rimProfile = Object.freeze([
  [3.965, 0.03], [3.965, 0.373], [3.990, 0.446], [4.052, 0.50],
  [4.187, 0.525], [4.283, 0.495], [4.33, 0.428], [4.31, 0.344],
  [4.275, 0.108], [4.296, -0.27],
].map(Object.freeze))
// The photo/OSM bowl ellipse differs little from a circle. Fit the actual
// north/south extent through this measured plan centre; preserve that fit in
// the collider and the rim transform rather than copy a loose bounding box.
export const northScale = 0.995
export function ovalRadius(x, z) {
  return Math.hypot(x - fountainCentre[0], (z - fountainCentre[1]) / northScale)
}
export const fountainBlocks = (x, z) => ovalRadius(x, z) < capRadius + walkClearance
