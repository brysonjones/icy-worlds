import jets from './jets.json' with { type: 'json' }
import { projection } from './tour.js'
import { webgl, software } from './globe.js'

const $ = selector => document.querySelector(selector)
const palette = getComputedStyle(document.documentElement)
const color = key => palette.getPropertyValue('--'+key).trim()
const clamp = (n,min,max) => Math.max(min,Math.min(max,n))
const deg = Math.PI/180
const move = (p,d,t) => p.map((x,i)=>x+t*d[i])

// All positions are moon-centered, east-positive Cartesian km. The mapped sphere
// and the measured geometry share a camera, scale and spherical depth test.
function scene(canvas, initial, paint, maxPitch=Math.PI/2) {
  const ctx = canvas.getContext('2d')
  const sphere = document.createElement('canvas')
  const gl = sphere.getContext('webgl2',{depth:false,antialias:false})
  const draw = gl ? webgl(gl) : software(sphere)
  const visible = new Image()
  const camera = {...initial}
  const bitmap = document.createElement('canvas')
  let frame, drag, active, ready, previous
  function schedule() {
    if (active && ready && !frame && !document.hidden) frame=requestAnimationFrame(render)
  }
  function render() {
    frame=0
    const ratio = Math.min(2,devicePixelRatio)
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h || !active) return
    if (canvas.width!==Math.round(w*ratio) || canvas.height!==Math.round(h*ratio)) {
      canvas.width = Math.round(w*ratio)
      canvas.height = Math.round(h*ratio)
    }
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.clearRect(0,0,w,h)
    const transform = projection({...camera,zoom:252/.455})
    const rotate = point => {
      const [x,y,z] = transform(point)
      return [x-.5,y-.5,z]
    }
    function moon(x,y,scale) {
      const size = Math.min(gl?1400:400,Math.ceil(504*scale*ratio))
      const key = [size,camera.yaw,camera.pitch].join()
      if (previous!==key) {
        if (sphere.width!==size) sphere.width=sphere.height=size
        draw({visible},{...camera,size,zoom:.5/.455,blend:0})
        // A WebGL drawing buffer may be cleared after the frame is presented.
        if (bitmap.width!==size) bitmap.width=bitmap.height=size
        const cache=bitmap.getContext('2d')
        cache.clearRect(0,0,size,size)
        cache.drawImage(sphere,0,0)
        previous=key
      }
      const r=252*scale
      ctx.drawImage(bitmap,x-r,y-r,2*r,2*r)
      return p=>{
        const [a,b,c]=rotate(p)
        return [x+scale*a,y+scale*b,c>=0 || a*a+b*b>252*252]
      }
    }
    paint({ctx,w,h,camera,rotate,moon})
    canvas.dataset.ready='true'
  }
  function turn(dx,dy) {
    camera.yaw-=dx
    camera.pitch=clamp(camera.pitch+dy,-Math.PI/2,maxPitch)
    schedule()
  }
  function reset(view=initial) {
    Object.assign(camera,view)
    schedule()
  }
  canvas.onpointerdown=e=>{
    if (!e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    drag=e
  }
  canvas.onlostpointercapture=()=>{drag=null}
  canvas.onpointermove=e=>{
    if (drag?.pointerId!==e.pointerId) return
    turn((e.clientX-drag.clientX)*4/canvas.clientWidth,(e.clientY-drag.clientY)*3/canvas.clientHeight)
    drag=e
  }
  canvas.onkeydown=e=>{
    const delta = {ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,-.18],ArrowDown:[0,.18]}[e.key]
    if (delta) turn(...delta)
    else if(e.key==='Home') reset()
    else return
    e.preventDefault()
  }
  new ResizeObserver(schedule).observe(canvas)
  new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting
    if(active && !visible.src) {
      visible.src='/visible.webp'
      visible.decode().then(()=>{ready=true;schedule()})
    }
    schedule()
  }).observe(canvas)
  document.addEventListener('visibilitychange',schedule)
  return {schedule,reset}
}

function dot(ctx,x,y,r,fill) {
  ctx.fillStyle=fill
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
  ctx.fill()
}

// Porco et al. Table 2. Rotate Voyager west longitude into the modern
// east-positive frame. Azimuth runs clockwise from local north.
export function jetDirection([lat,west,zenith,azimuth,crack]) {
  const lon=(-3.5-west)*deg, phi=lat*deg, tilt=zenith*deg, bearing=azimuth*deg
  const a=Math.cos(lon), b=Math.sin(lon), c=Math.cos(phi), d=Math.sin(phi)
  const up=[a*c,b*c,d], north=[-a*d,-b*d,c], east=[-b,a,0]
  const ray=up.map((n,i)=>n*Math.cos(tilt)+Math.sin(tilt)*(north[i]*Math.cos(bearing)+east[i]*Math.sin(bearing)))
  return {base:up.map(x=>252*x),ray,crack}
}

export function jetModel() {
  const filter=$('#fracture'), pole=$('#pole')
  const all=jets.map(jetDirection)
  let selected=all
  const mint=color('highlight'), paper=color('paper'), ink=color('ink')
  const model=scene($('#jets'),{yaw:-1.2,pitch:-.36},({ctx,w,h,camera,moon})=>{
    const tilt=Math.max(0,-Math.sin(camera.pitch))
    const scale=w*(.56+.49*tilt**5)/252
    const cy=h*(.47+.04*tilt)-252*scale*Math.cos(camera.pitch)
    const point=moon(w/2,cy,scale)
    const above=camera.pitch< -1.1
    pole.textContent=above?'Side view':'Pole view'
    ctx.lineCap='round'
    // Straight axes mark inferred launch directions. Fade them out before
    // their arbitrary endpoints so the drawing implies no measured height.
    for(const {base,ray} of selected) {
      const end=point(move(base,ray,155))
      let start=point(base)
      if(!start[2]) {
        if(!end[2]) continue
        let lo=0,hi=155
        for(let j=0;j<10;j++) {
          const mid=(lo+hi)/2
          if(point(move(base,ray,mid))[2]) hi=mid
          else lo=mid
        }
        start=point(move(base,ray,hi))
      }
      const gradient=ctx.createLinearGradient(...start.slice(0,2),...end.slice(0,2))
      gradient.addColorStop(0,paper+'db')
      gradient.addColorStop(.28,mint+'a3')
      gradient.addColorStop(1,mint+'00')
      ctx.beginPath()
      ctx.moveTo(start[0],start[1])
      ctx.lineTo(end[0],end[1])
      ctx.strokeStyle=gradient
      ctx.lineWidth=filter.value?2:1.2
      ctx.stroke()
      ctx.globalAlpha=.09
      ctx.lineWidth=6
      ctx.stroke()
      ctx.globalAlpha=1
    }
    for(const {base} of selected) {
      const [x,y,front]=point(base)
      if(!front)continue
      const size=(filter.value?3:2)*Math.min(1,w/420)
      dot(ctx,x,y,size+1,ink)
      dot(ctx,x,y,size,mint)
    }
  },0)
  filter.onchange=()=>{
    selected=all.filter(j=>!filter.value || j.crack===filter.value)
    $('#jet-count').textContent=selected.length+' jets'
    model.schedule()
  }
  pole.onclick=()=>model.reset(pole.textContent==='Pole view'?{yaw:-1.2,pitch:-Math.PI/2}:undefined)
}

export function fieldModel({positions,vectors,values}) {
  const paper=color('paper'), ink=color('ink')
  const shades=values.map(v=>{
    const fraction=clamp((v-323)/14,0,1)
    return 'color-mix(in srgb,'+color('accent')+' '+(100*fraction)+'%,'+color('highlight')+')'
  })
  let sample=117
  const model=scene($('#field'),{yaw:-.89,pitch:-.52},({ctx,w,h,moon,rotate})=>{
    const path=positions.map(rotate)
    const xs=path.map(p=>p[0]), ys=path.map(p=>p[1])
    const left=Math.min(-252,...xs),right=Math.max(252,...xs)
    const top=Math.min(-252,...ys),bottom=Math.max(252,...ys)
    const scale=Math.min((w-40)/(right-left),(h-48)/(bottom-top+195))
    const point=moon(w/2-(left+right)*scale/2,h/2-(top+bottom+110)*scale/2,scale)
    const track=positions.map(point)
    ctx.lineCap='round'
    ctx.lineJoin='round'
    function line(x,y,a,b,width,stroke) {
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(a,b)
      ctx.lineWidth=width
      ctx.strokeStyle=stroke
      ctx.stroke()
    }
    for(let i=1;i<track.length;i++) {
      const [x,y,visible]=track[i]
      const [a,b,prev]=track[i-1]
      if(visible && prev) line(x,y,a,b,w>450?6:4,shades[i])
    }
    function arrow(i,focus) {
      const [x,y,visible]=track[i]
      if(!visible) return
      const [a,b,front]=point(move(positions[i],vectors[i],.49))
      if(!front) return
      const angle=Math.atan2(b-y,a-x)
      const size=focus?9:5
      const stroke=focus?ink:shades[i]
      line(x,y,a,b,focus?3:1.7,stroke)
      for(const sign of [-1,1]) {
        line(a,b,a-size*Math.cos(angle+sign*.55),b-size*Math.sin(angle+sign*.55),focus?3:1.7,stroke)
      }
    }
    for(let i=0;i<=240;i+=12) arrow(i,false)
    arrow(sample,true)
    const [x,y,front]=track[sample]
    if(front) {
      dot(ctx,x,y,11,ink)
      dot(ctx,x,y,8,paper)
      dot(ctx,x,y,5,shades[sample])
    }
  })
  $('#field-reset').onclick=()=>model.reset()
  return i=>{sample=i;model.schedule()}
}
