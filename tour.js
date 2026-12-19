import flights from './flights.json' with { type: 'json' }

const tau = 2 * Math.PI
const clamp = x => Math.min(1, Math.max(0, x))
export const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
export const duration = 16
export const cycle = duration * flights.length
export const start = 5
export const mix = (a, b, t) => a + (b - a) * t

// East longitude and latitude at each encounter, selected for a clear view.
// The camera tours the globe. It does not simulate Enceladus's spin rate.
const views = [[-1.36, -.98], [-2.3, .88], [-5.04, -.98], [-6.98, -.23]]
export function sample(seconds) {
  const phase = (seconds % cycle) / duration
  const i = Math.floor(phase)
  const progress = phase - i
  const flight = flights[i]
  const j = Math.floor(phase + .5) - 1
  const waypoint = n => {
    const [yaw, pitch] = views[(n + views.length) % views.length]
    return [yaw - tau * Math.floor(n / views.length), pitch]
  }
  const u = phase - .5 - j
  const [a,b,c,d] = [j-1,j,j+1,j+2].map(waypoint)
  // Cubic Hermite interpolation. Limit pitch slopes to ease around the poles.
  const yaw = mix(b[0], c[0], smooth(u)) + u*(1-u)*((1-u)*(c[0]-a[0]) - u*(d[0]-b[0]))*.35
  const pitch = mix(b[1], c[1], smooth(u))
  const zoom = .76 + .135 * Math.sin(progress * Math.PI) ** 2
  const t = progress * (flight.km.length-1)
  const k = Math.min(flight.km.length-2,Math.floor(t))
  const position = flight.km[k].map((x,axis) => mix(x,flight.km[k+1][axis],t-k))
  return {flight,progress,position,yaw,pitch,zoom}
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

export function flightOverlay(renderProbe) {
  const craft = document.querySelector('.spacecraft')
  const canvas = document.querySelector('.track')
  const ctx = canvas.getContext('2d')
  const halo = document.querySelector('.halo')
  const scrub = document.querySelector('#scrub')
  const date = document.querySelector('#date')
  const name = document.querySelector('#pass')
  const speed = document.querySelector('#speed')
  let previous, pixels
  const colors = getComputedStyle(document.documentElement)
  const accent = colors.getPropertyValue('--accent')
  const paper = colors.getPropertyValue('--paper')
  return (pass,state,seconds,cssWidth) => {
    const {flight,progress,position} = pass
    if (previous !== flight) {
      name.textContent = 'Cassini · ' + flight.id
      date.textContent = new Date(flight.closestUTC).toLocaleDateString('en-US',
        {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
      speed.textContent = (flight.km.length-1)*flight.stepSeconds/duration + '× replay'
      previous=flight
    }
    scrub.value = Math.round(progress*duration*1000)
    scrub.style.setProperty('--at', progress*100+'%')
    const offset = Math.round((progress-.5)*(flight.km.length-1)*flight.stepSeconds)
    scrub.setAttribute('aria-valuetext', offset ? Math.abs(offset)+' seconds '+(offset<0?'before':'after')+' closest approach' : 'Closest approach')
    halo.setAttribute('transform','translate(400 400) scale('+Math.min(1,state.zoom)+')')

    const project = projection(state)
    const [x,y,z] = project(position)
    const hidden = ([a,b,c]) => c < 0 && Math.hypot(a-.5,b-.5)<.455*state.zoom
    const alpha = smooth(progress*12)*smooth((1-progress)*12)
    const visibility = hidden([x,y,z]) ? 0 : alpha * smooth((.63-Math.abs(x-.5))/.12)*smooth((.52-Math.abs(y-.5))/.14)
    craft.style.opacity=visibility
    craft.style.transform='translate('+((x/.68-.5)*100)+'%,'+((y/.68-.5)*100)+'%)'
    if (visibility > 0) {
      // Keep the dish readable at small sizes while the viewpoint changes.
      renderProbe(.52+.27*Math.sin(state.yaw+seconds*.29),.48+.18*Math.cos(seconds*.32),
        -.62+.3*Math.sin(seconds*.24) + (flight.id==='E12'?2.7:0),11.6)
    }

    const size = Math.min(1250, Math.round(cssWidth*devicePixelRatio))
    if (size!==pixels) {
      canvas.width = Math.round(size*1.26)
      canvas.height = Math.round(size*1.1)
      pixels=size
    }
    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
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
        if (hidden(point) || Math.hypot(a-.5,b-.5)>.66) {
          started=false
          continue
        }
        if (started) ctx.lineTo(a,b)
        else ctx.moveTo(a,b)
        started=true
      }
      ctx.setLineDash(future?[4*px,5*px]:[])
      ctx.lineCap='round'
      ctx.globalAlpha=alpha*.85
      ctx.lineWidth=4*px
      ctx.strokeStyle=paper
      ctx.stroke()
      ctx.lineWidth=2*px
      ctx.strokeStyle=accent
      ctx.stroke()
    }
    line([...points.slice(0,k+1),[x,y,z]],false)
    line([[x,y,z],...points.slice(k+1)],true)
  }
}
