import flights from './flights.json' with { type: 'json' }

const clamp = x => Math.min(1, Math.max(0, x))
export const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const duration = 16
export const midpoint = duration/2
export const interval = duration + 5
export const cycle = interval * flights.length
export const start = 21*interval+5.8
export const mix = (a, b, t) => a + (b - a) * t

// Fixed views keep each reconstructed crossing legible. The map only turns
// between encounters, when the track is hidden. Angles are east longitude
// and latitude in radians, selected to show closest approach on the near side.
// For distant passes, look nearly along the closest radius, with the velocity
// across the screen. This keeps the whole moon at one scale for every flyby.
function view({km,id}) {
  if (id==='E21') return [2.13,-1.01]
  const r = km[(km.length-1)/2]
  const v = km.at(-1).map((x,i)=>x-km[0][i])
  const axis = [r[1]*v[2]-r[2]*v[1],r[2]*v[0]-r[0]*v[2],r[0]*v[1]-r[1]*v[0]]
  const d = Math.hypot(...r), n = Math.hypot(...axis)
  const angle = Math.asin(203/d)
  const [x,y,z] = r.map((a,i)=>a/d*Math.cos(angle)+axis[i]/n*Math.sin(angle))
  return [Math.atan2(y,x),Math.asin(z)]
}
const views = Object.fromEntries(flights.map(f=>[f.id,view(f)]))
export function sample(seconds) {
  const phase = seconds % cycle
  const index = Math.floor(phase / interval)
  const elapsed = phase - interval * index
  const flight = flights[index]
  const next = flights[(index+1) % flights.length]
  const progress = clamp(elapsed / duration)
  const turn = smooth((elapsed-duration)/(interval-duration))
  const [fromYaw,fromPitch] = views[flight.id]
  const [toYaw,toPitch] = views[next.id]
  const delta = toYaw-fromYaw
  const yaw = fromYaw+Math.atan2(Math.sin(delta),Math.cos(delta))*turn
  const pitch = mix(fromPitch,toPitch,turn)
  const t = progress * (flight.km.length-1)
  const k = Math.min(flight.km.length-2,Math.floor(t))
  const position = flight.km[k].map((x,axis) => mix(x,flight.km[k+1][axis],t-k))
  return {flight,progress,position,yaw,pitch,turn,next}
}

// Orthographic camera basis, inverse of the texture shader's map lookup.
export function projection({yaw,pitch,zoom}) {
  const c=Math.cos(yaw), s=Math.sin(yaw), a=Math.cos(pitch), b=Math.sin(pitch)
  const scale=.455*zoom/252
  return ([x,y,z]) => {
    const r=c*x+s*y
    return [.5+scale*(c*y-s*x), .5-scale*(a*z-b*r), scale*(b*z+a*r)]
  }
}

// Rotate the illustrated marker's upper edge toward the projected moon center.
// This reading aid does not encode the historical antenna pointing.
export function bearing(x,y) {
  return Math.atan2(.5-x,y-.5)
}

export function flightOverlay() {
  const craft = document.querySelector('.spacecraft')
  const canvas = document.querySelector('.track')
  const ctx = canvas.getContext('2d')
  const saturn = document.querySelector('#sky-saturn')
  const globe = document.querySelector('#globe')
  let pixels
  const colors = getComputedStyle(document.documentElement)
  const accent = colors.getPropertyValue('--accent')
  const ink = colors.getPropertyValue('--ink')
  const mint = colors.getPropertyValue('--highlight')
  const paper = colors.getPropertyValue('--paper')

  return (pass,state,cssWidth) => {
    const {flight,progress,position,turn,next} = pass
    if (globe.dataset.encounter!==flight.id) globe.dataset.encounter=flight.id
    // Project Saturn's SPICE direction in the same basis as the moon. Compress
    // distance for the poster and hide it when the camera faces away from it.
    const direction = flight.saturn.map((v,i)=>mix(v,next.saturn[i],turn))
    const [sx,sy,depth] = projection({...state,zoom:252/.455})(direction)
    const dx=sx-.5, dy=sy-.5
    // Preserve bearing while fitting the illustrated rings on small screens.
    const room=400*innerWidth/cssWidth-112
    const radius=Math.min(545,room/Math.max(.01,Math.abs(dx)))
    saturn.setAttribute('transform','translate('+(400+dx*radius)+' '+(400+dy*radius)+') rotate(-24)')
    saturn.setAttribute('opacity',smooth(-depth/.20)*smooth((.985-Math.abs(dy))/.19))
    const project = projection(state)
    const [x,y,z] = project(position)
    const hidden = ([a,b,c]) => c < 0 && Math.hypot(a-.5,b-.5)<.455*state.zoom
    const alpha = turn ? 0 : smooth(progress*22)*smooth((1-progress)*22)
    const visibility = hidden([x,y,z]) ? 0 : alpha * smooth((.58-Math.abs(x-.5))/.10)*smooth((.49-Math.abs(y-.5))/.09)
    craft.style.opacity=visibility
    craft.style.transform='translate('+(x*cssWidth)+'px,'+(y*cssWidth)+'px) rotate('+bearing(x,y)+'rad)'

    const size = Math.min(1250, Math.round(cssWidth*devicePixelRatio))
    if (size!==pixels) {
      canvas.width = Math.round(size*1.26)
      canvas.height = Math.round(size*1.1)
      pixels=size
    }
    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
    if (!alpha) return
    ctx.translate(.13*size,.05*size)
    ctx.scale(size,size)
    const points = flight.km.map(project)
    const k=Math.floor(progress*(points.length-1))
    const px=1/cssWidth
    // Only a short wake belongs in the close-up. The full orbit is Saturn-centered.
    const tail = Math.max(0,k-Math.ceil(points.length*.17))
    const trail = [...points.slice(tail,k+1),[x,y,z]]
    ctx.lineCap='round'
    for (let i=1;i<trail.length;i++) {
      if (hidden(trail[i-1]) || hidden(trail[i])) continue
      ctx.beginPath()
      ctx.moveTo(trail[i-1][0],trail[i-1][1])
      ctx.lineTo(trail[i][0],trail[i][1])
      ctx.globalAlpha=alpha*(i/trail.length)**1.5
      ctx.lineWidth=5*px
      ctx.strokeStyle=paper
      ctx.stroke()
      ctx.lineWidth=3*px
      ctx.strokeStyle=accent
      ctx.stroke()
    }
    ctx.globalAlpha=alpha
    const middle=points[(points.length-1)/2]
    if (!hidden(middle)) {
      ctx.save()
      ctx.translate(middle[0],middle[1])
      ctx.rotate(Math.PI/4)
      ctx.fillStyle=mint
      ctx.strokeStyle=ink
      ctx.lineWidth=2*px
      ctx.fillRect(-5*px,-5*px,10*px,10*px)
      ctx.strokeRect(-5*px,-5*px,10*px,10*px)
      ctx.restore()
    }
  }
}
