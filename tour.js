import flights from './flights.json' with { type: 'json' }

const clamp = x => Math.min(1, Math.max(0, x))
export const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const duration = 16
export const interval = duration + 3
export const cycle = interval * flights.length
export const start = 5
export const mix = (a, b, t) => a + (b - a) * t

// Fixed views keep each reconstructed crossing legible. The map only turns
// between encounters, when the track is hidden. Angles are east longitude
// and latitude in radians, selected to show closest approach on the near side.
const views = { E21:[-1.19,-.83], E12:[-1.36,.44], E17:[-2.25,-.92], E5:[-2.69,-.61] }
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
  const yaw = mix(fromYaw,toYaw,turn)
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
  const scrub = document.querySelector('#scrub')
  const date = document.querySelector('#date')
  const name = document.querySelector('#pass')
  const speed = document.querySelector('#speed')
  const phase = document.querySelector('#phase')
  let previous, pixels
  const colors = getComputedStyle(document.documentElement)
  const accent = colors.getPropertyValue('--accent')
  const ink = colors.getPropertyValue('--ink')
  const mint = colors.getPropertyValue('--highlight')
  const paper = colors.getPropertyValue('--paper')

  return (pass,state,cssWidth) => {
    const {flight,progress,position,turn,next} = pass
    if (previous !== flight) {
      name.textContent = 'Cassini · ' + flight.id
      date.textContent = new Date(flight.closestUTC).toLocaleDateString('en-US',
        {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
      speed.textContent = (flight.km.length-1)*flight.stepSeconds/duration + '× replay'
      previous=flight
    }
    const offset = Math.round((progress-.5)*(flight.km.length-1)*flight.stepSeconds)
    const timing = turn ? 'Next flyby · '+next.id : offset ?
      Math.abs(offset)+(offset<0?' s to closest pass':' s past closest pass') : 'Closest approach'
    if (phase.textContent!==timing) {
      phase.textContent=timing
      scrub.setAttribute('aria-valuetext',timing)
    }
    scrub.value = Math.round(progress*duration*1000)
    scrub.style.setProperty('--at', progress*100+'%')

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
    function line(segment,future) {
      ctx.beginPath()
      let started=false
      for (const point of segment) {
        const [a,b] = point
        if (hidden(point)) {
          started=false
          continue
        }
        if (started) ctx.lineTo(a,b)
        else ctx.moveTo(a,b)
        started=true
      }
      ctx.setLineDash(future?[5*px,6*px]:[])
      ctx.lineCap='round'
      ctx.globalAlpha=alpha*.92
      ctx.lineWidth=4*px
      ctx.strokeStyle=paper
      ctx.stroke()
      ctx.lineWidth=2*px
      ctx.strokeStyle=accent
      ctx.stroke()
    }
    // Anchor dash spacing to the fixed end so the dashes never scroll.
    line([...points.slice(0,k+1),[x,y,z]],false)
    line([...points.slice(k+1).reverse(),[x,y,z]],true)
    ctx.setLineDash([])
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
    // Direction of travel is independent of where the probe faces.
    const i=Math.round((points.length-1)*.79)
    const [a,b]=points[i]
    if (!hidden(points[i])) {
      ctx.translate(a,b)
      ctx.rotate(Math.atan2(b-points[i-1][1],a-points[i-1][0]))
      ctx.beginPath()
      ctx.moveTo(7*px,0)
      ctx.lineTo(-6*px,6*px)
      ctx.lineTo(-6*px,-6*px)
      ctx.closePath()
      ctx.fillStyle=accent
      ctx.strokeStyle=paper
      ctx.lineWidth=1.5*px
      ctx.stroke()
      ctx.fill()
    }
  }
}
