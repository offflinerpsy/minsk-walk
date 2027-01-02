// Offline graph contract
// nodes: {id, name?}[] includes objects, pedestrian junctions and platforms.
// walk: {from, to, meters, oneWay?}[] is the complete walkable network.
// lines: {id, name?, mode, direction, stops: nodeId[], seconds: number[], roles?}[].
// Optional OSM roles align with stops: stop, stop_entry_only, stop_exit_only.
// Each record describes an ordered pattern. List the return pattern explicitly.
// seconds[i] is the supplied estimate for stops[i] -> stops[i+1], not a
// timetable. There are no synthetic links between objects or nearby platforms.
//
// createRouter(data) returns route(fromId, toId, options). Times are seconds.
// transferSeconds is a planning allowance on every boarding after the first,
// even if there was a walk in between. Actual waiting time is unknown.
// Build once for many object searches. There is no network or file access.
const modes = new Set(['metro','bus','tram','trolleybus'])
const labels = { metro:'Метро', bus:'Автобус', tram:'Трамвай', trolleybus:'Троллейбус' }
const validId = id => (typeof id === 'string' && id.trim().length > 0) || Number.isSafeInteger(id)
const nonnegative = n => Number.isFinite(n) && n >= 0
const check = (ok, message) => { if (!ok) throw new TypeError(message) }

// Among equally quick journeys prefer fewer boardings, then less walking.
const better = (a,b) => a.time < b.time || (a.time === b.time &&
  (a.boardings < b.boardings || (a.boardings === b.boardings && a.walked < b.walked)))

class Queue {
  items = []
  push(entry) {
    const heap = this.items
    let i = heap.length
    while (i > 0) {
      const parent = (i-1) >> 1
      if (!better(entry,heap[parent])) break
      heap[i] = heap[parent]
      i = parent
    }
    heap[i] = entry
  }
  pop() {
    const heap = this.items, first = heap[0], last = heap.pop()
    if (heap.length) {
      let i = 0
      while (2*i+1 < heap.length) {
        let child = 2*i+1
        if (child+1 < heap.length && better(heap[child+1],heap[child])) child++
        if (!better(heap[child],last)) break
        heap[i] = heap[child]
        i = child
      }
      heap[i] = last
    }
    return first
  }
}

export function createRouter({nodes, walk = [], lines = []}) {
  check(Array.isArray(nodes) && Array.isArray(walk) && Array.isArray(lines),
    'Expected arrays for nodes, walk and lines')
  const places = new Map()
  function place(id) {
    const p = places.get(id)
    if (!p) throw new RangeError('Unknown node '+String(id))
    return p
  }
  for (const {id,name} of nodes) {
    check(validId(id) && !places.has(id), 'Invalid or duplicate node id '+String(id))
    check(name === undefined || typeof name === 'string', 'Invalid node name')
    // A previously boarded passenger retains that history across all footpaths.
    const p = {id,name:name?.trim() || String(id),paths:[],departures:[]}
    p.initial = {p,transfer:false}
    p.afterRide = {p,transfer:true}
    places.set(id,p)
  }
  for (const {from,to,meters,oneWay = false} of walk) {
    check(nonnegative(meters) && typeof oneWay === 'boolean', 'Invalid walking link')
    const a = place(from), b = place(to)
    a.paths.push({next:b,meters})
    if (!oneWay) b.paths.push({next:a,meters})
  }
  for (const {id,name,mode,direction,stops,seconds,roles} of lines) {
    check(validId(id) && modes.has(mode), 'Invalid line id or mode')
    check(typeof direction === 'string' && direction.trim(), 'Missing direction on '+id)
    check(name === undefined || typeof name === 'string', 'Invalid line name')
    check(Array.isArray(stops) && stops.length >= 2 && Array.isArray(seconds) &&
      seconds.length === stops.length-1, 'Supply one duration per segment on '+id)
    check(roles === undefined || (Array.isArray(roles) && roles.length===stops.length),
      'Supply one role per stop on '+id)
    const line = {lineId:id,lineName:name?.trim() || String(id),mode,direction:direction.trim()}
    // A distinct on-board state for each occurrence also handles loops and
    // branches. Sharing a line number never authorizes changing direction.
    let next = null
    for (let i = stops.length-1; i >= 0; i--) {
      const p = place(stops[i])
      const role = roles === undefined ? 'stop' : roles[i]
      check(['stop','stop_entry_only','stop_exit_only'].includes(role),'Invalid stop role on '+id)
      const aboard = {p,line,next,seconds:next ? seconds[i] : 0,alight:role!=='stop_entry_only'}
      if (next) {
        check(nonnegative(seconds[i]) && seconds[i] > 0, 'Invalid travel seconds on '+id)
        if (role!=='stop_exit_only') p.departures.push(aboard)
      }
      next = aboard
    }
  }

  return function route(from,to,{walkMetersPerSecond = 1.35,transferSeconds = 180,
                                  modes:allowed = [...modes]} = {}) {
    const origin = place(from), destination = place(to)
    check(Number.isFinite(walkMetersPerSecond) && walkMetersPerSecond > 0,
      'Walking speed must be positive')
    check(nonnegative(transferSeconds), 'Invalid transfer allowance')
    check(Array.isArray(allowed) && allowed.every(m=>modes.has(m)), 'Invalid modes')
    const enabled = new Set(allowed)
    const best = new Map(), queue = new Queue()
    const base = {from,to,estimated:true,timetable:false,waitSeconds:null}
    const start = {state:origin.initial,time:0,boardings:0,walked:0,prev:null}
    best.set(start.state,start)
    queue.push(start)
    while (queue.items.length) {
      const cur = queue.pop(), state = cur.state
      if (best.get(state) !== cur) continue
      const p = state.p
      if (!state.line && p === destination) return describe(base,cur)
      function relax(next,kind,seconds,meters = 0) {
        const item = {state:next,prev:cur,kind,seconds,meters,time:cur.time+seconds,
          boardings:cur.boardings+(kind==='board' ? 1 : 0),walked:cur.walked+meters}
        const old = best.get(next)
        if (old && !better(item,old)) return
        best.set(next,item)
        queue.push(item)
      }
      if (state.line) {
        if (state.alight) relax(p.afterRide,'alight',0)
        if (state.next) relax(state.next,'ride',state.seconds)
      } else {
        for (const {next,meters} of p.paths) {
          relax(state.transfer ? next.afterRide : next.initial,'walk',meters/walkMetersPerSecond,meters)
        }
        for (const departure of p.departures) {
          if (enabled.has(departure.line.mode)) {
            relax(departure,'board',state.transfer ? transferSeconds : 0)
          }
        }
      }
    }
    return {...base,found:false,reason:'NO_PATH',totalSeconds:null,legs:[]}
  }
}

function describe(base,last) {
  const path = [], legs = []
  for (let p = last; p.prev; p = p.prev) path.push(p)
  let previousLine, leg, boardName, walkSeconds = 0, rideSeconds = 0, transferSeconds = 0
  for (const step of path.reverse()) {
    const {kind,state,seconds,meters} = step, a = step.prev.state.p, b = state.p
    if (kind === 'board') {
      if (previousLine) {
        transferSeconds += seconds
        legs.push({type:'transfer',at:b.id,fromLineId:previousLine.lineId,
          toLineId:state.line.lineId,seconds,instruction:'Пересадка на остановке «'+b.name+'»'})
      }
      previousLine = state.line
      boardName = b.name
      leg = {type:'ride',...state.line,from:b.id,stops:[b.id],seconds:0}
      legs.push(leg)
    } else if (kind === 'ride') {
      rideSeconds += seconds
      leg.to = b.id
      leg.stops.push(b.id)
      leg.seconds += seconds
      leg.instruction = labels[leg.mode]+' '+leg.lineName+' в сторону «'+leg.direction+
        '» от «'+boardName+'» до «'+b.name+'»'
    } else if (kind === 'walk') {
      if (leg?.type !== 'walk') {
        leg = {type:'walk',from:a.id,nodes:[a.id],meters:0,seconds:0}
        legs.push(leg)
      }
      walkSeconds += seconds
      leg.nodes.push(b.id)
      leg.to = b.id
      leg.meters += meters
      leg.seconds += seconds
      leg.instruction = 'Пешком до «'+b.name+'», '+Math.round(leg.meters)+' м'
    }
  }
  return {...base,found:true,totalSeconds:last.time,walkMeters:last.walked,walkSeconds,
    rideSeconds,transferSeconds,transfers:Math.max(0,last.boardings-1),legs}
}
