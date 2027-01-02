// SPDX-License-Identifier: MIT
// Refine the analytic stride only in the foreground. Heights are measured at
// each foot instead of reusing the centreline grade for both sides of a step.
export function seatFoot(leg,ground,hip,x,z,u,v,scale,grade,clearance=.025){
  const heel=ground(x-.072*scale*u,z-.072*scale*v)
  const toe=ground(x+.164*scale*u,z+.164*scale*v)
  const slope=(toe-heel)/(.236*scale)
  const support=heel+.072*scale*slope+clearance
  // Across a vertical step no single plane represents a rigid sole.
  if(Math.abs(slope)>.24||Math.abs(support-clearance-ground(x,z))>.012)return false
  const swing=leg.foot+Math.atan(grade)
  const lift=Math.max(0,leg.h-.083-leg.z*grade)
  const pitch=swing-Math.atan(slope)
  const h=hip-(leg.length*scale)*(Math.cos(leg.upper)+Math.cos(leg.lower))
  const ankle=support+scale*(.083*Math.hypot(1,slope)+lift)
  if(Math.abs(ankle-h)>.06)return false
  const reach=Math.hypot(hip-ankle,leg.z*scale)
  const length=Math.max(.394*scale,reach*.5)
  const bend=Math.acos(Math.min(1,reach/(2*length)))
  const direction=Math.atan2(-leg.z*scale,hip-ankle)
  leg.upper=direction-bend
  leg.lower=direction+bend
  leg.length=length/scale
  leg.foot=pitch
  leg.h+=(ankle-h)/scale
  leg.support=support
  leg.lift=lift
  leg.slope=slope
  return true
}
