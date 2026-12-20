import jets from './jets.json' with {type:'json'}
import {jetDirection} from './models.js'

// South up. A fixed camera elevation keeps every source on the near side.
// Units are km in the source data and 600 design pixels across the view.
const tau=Math.PI*2, radius=650, scale=radius/252
const tilt=.57, c=Math.cos(tilt), s=Math.sin(tilt), center=409+c*radius
const initial=-1.35

// At fixed tilt the inverse projection only changes by a longitude offset.
// Cache the lookup for the visible strip of the Cassini/Voyager map. This
// avoids redrawing or reading back an entire WebGL globe for each frame.
function terrain(image) {
  const map=document.createElement('canvas')
  const size=2048
  map.width=size
  map.height=size/2
  const source=map.getContext('2d')
  source.drawImage(image,0,0,size,size/2)
  const tex=source.getImageData(0,0,size,size/2).data
  const strip=document.createElement('canvas')
  strip.width=800
  strip.height=400
  const ctx=strip.getContext('2d')
  const frame=ctx.createImageData(800,400)
  const lookup=new Int32Array(800*400)
  const light=new Float32Array(lookup.length)
  for(let i=0;i<lookup.length;i++) {
    const x=((i%800+.5)*.75-300)/radius
    const y=((Math.floor(i/800)+.5)*.75+300-center)/radius
    const depth=Math.sqrt(1-x*x-y*y)
    if(!depth)continue
    const u=.5+Math.atan2(-x,s*y+c*depth)/tau
    const v=.5-Math.asin(Math.max(-1,c*y-s*depth))/Math.PI
    lookup[i]=Math.min(size/2-1,Math.floor(v*size/2))*size+Math.floor(u*size)
    light[i]=Math.max(.1,.84-x*.83-depth*.73)
    frame.data[i*4+3]=255
  }
  let previous
  return (out,yaw)=>{
    const offset=Math.round(yaw*size/tau)
    if(previous!==offset) {
      for(let i=0;i<lookup.length;i++){
        if(!light[i])continue
        const uv=lookup[i]
        const shade=tex[((uv & -size)|((uv+offset)&(size-1)))*4]
        const l=Math.max(0,shade*1.7-72)*light[i]
        frame.data[4*i]=5+l*.8
        frame.data[4*i+1]=37+l*1.12
        frame.data[4*i+2]=69+l*1.17
      }
      ctx.putImageData(frame,0,0)
      previous=offset
    }
    out.drawImage(strip,0,300,600,300)
  }
}

function illustration() {
  // Repeatable particle field. Plume chemistry was sampled in aggregate.
  // All six views use the same source coordinates and directions.
  let seed=1089
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const vents=jets.map(jetDirection).map(j=>({...j,
    length:scale*(72+random()*73), phase:random()*tau,
    grains:Array.from({length:30},()=>({
      age:random(), spread:(random()-.5)*.23, speed:.21+random()*.28,
      size:.7+random()**3*2.2
    }))
  }))
  // Short links between nearby detections on the same named fracture
  // trace the stripes schematically, including branches in the catalog.
  // Build a minimum spanning tree for each stripe. Leave gaps where
  // nearby source positions are too far apart to suggest a connection.
  const links=[]
  for(const name of new Set(vents.map(v=>v.crack))){
    const remaining=new Set(vents.filter(v=>v.crack===name))
    const visited=[remaining.values().next().value]
    remaining.delete(visited[0])
    while(remaining.size){
      let best=Infinity, edge
      for(const a of visited)for(const b of remaining){
        const distance=Math.hypot(...a.base.map((x,k)=>x-b.base[k]))
        if(distance<best){best=distance;edge=[a,b]}
      }
      if(best<21)links.push(edge)
      visited.push(edge[1])
      remaining.delete(edge[1])
    }
  }
  const stars=Array.from({length:84},()=>[random()*600,random()*360,random()**3*1.25+.45])
  const sky=document.createElement('canvas')
  sky.width=sky.height=600
  const bg=sky.getContext('2d')
  const wash=bg.createLinearGradient(0,0,0,390)
  wash.addColorStop(0,'#061d38')
  wash.addColorStop(1,'#103f67')
  bg.fillStyle=wash
  bg.fillRect(0,0,600,600)
  bg.fillStyle='#def2ef'
  for(const [x,y,r] of stars)bg.fillRect(x,y,r,r)
  for(const [x,y,r] of [[110,181,8],[426,86,5],[539,221,9],[237,48,4]]){
    bg.beginPath()
    bg.moveTo(x,y-r*1.6)
    for(const [dx,dy] of [[r,0],[0,r*1.6],[-r,0],[0,-r*1.6]])bg.quadraticCurveTo(x,y,x+dx,y+dy)
    bg.fill()
  }
  return (ctx,ground,yaw,time,color,shape)=>{
    const ice=!shape
    ctx.drawImage(sky,0,0)
    ground?.(ctx,yaw)
    const a=Math.sin(yaw), b=Math.cos(yaw)
    for(const v of vents){
      const [x,y,z]=v.base, [u,w,t]=v.ray
      v.x=300+scale*(a*x-b*y)
      v.y=center+scale*(s*(b*x+a*y)+c*z)
      const length=v.length*(.97+.03*Math.sin(time*2+v.phase))
      v.dx=length*(a*u-b*w)
      v.dy=length*(s*(b*u+a*w)+c*t)
    }
    ctx.lineCap='round'
    ctx.beginPath()
    for(const [a,b] of links){
      ctx.moveTo(a.x,a.y)
      ctx.lineTo(b.x,b.y)
    }
    ctx.strokeStyle='#051c37'
    ctx.lineWidth=6
    ctx.stroke()
    ctx.strokeStyle=color
    ctx.lineWidth=1.6
    ctx.stroke()

    // Soft fans and bright cores are drawn in the projected launch frame.
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    const beam=ctx.createLinearGradient(0,0,0,-1)
    beam.addColorStop(0,color)
    beam.addColorStop(.48,color+'66')
    beam.addColorStop(1,color+'00')
    ctx.fillStyle=beam
    for(const {x,y,dx,dy,phase} of vents){
      ctx.save()
      ctx.transform(-dy,dx,-dx,-dy,x,y)
      const intensity=.78+.37*Math.cos(phase+time*1.5)
      for(const width of [.12,.035,.007]){
        ctx.globalAlpha=(ice ? .60 : 1)*intensity*(width>.1 ? .048 : width>.01 ? .12 : .34)
        ctx.beginPath()
        ctx.moveTo(-.004,0)
        ctx.lineTo(-width,-1)
        ctx.lineTo(width,-1)
        ctx.lineTo(.004,0)
        ctx.fill()
      }
      ctx.restore()
    }
    ctx.fillStyle=color
    for(const {x,y,dx,dy,grains} of vents) {
      for(const p of grains){
        const age=(p.age+time*p.speed*(ice ? .68 : 1))%1
        const size=p.size*(1-age*.55)
        const px=x+age*(dx-dy*p.spread), py=y+age*(dy+dx*p.spread)
        ctx.globalAlpha=(1-age*age)*.87
        if(ice && size>1.3){
          ctx.beginPath()
          ctx.moveTo(px,py-size*1.5)
          ctx.lineTo(px+size,py)
          ctx.lineTo(px,py+size*1.5)
          ctx.lineTo(px-size,py)
          ctx.fill()
        } else ctx.fillRect(px,py,size,size)
      }
    }
    ctx.restore()

    // Enlarged molecular symbols drift along a subset of the launch axes.
    // Their projections use the same bond geometry as the rotatable model.
    if(shape){
      ctx.save()
      ctx.strokeStyle=color
      ctx.fillStyle=color
      ctx.lineWidth=1.8
      for(let i=1;i<vents.length;i+=7){
        const {x,y,dx,dy,phase}=vents[i]
        const age=(time*.19+phase/tau)%1
        const px=x+age*dx, py=y+age*dy
        if(py>335 || py<15)continue
        ctx.save()
        ctx.globalAlpha=Math.min(1,(335-py)/45,(1-age)*5)*.92
        ctx.translate(px,py)
        ctx.rotate(phase+time*.58)
        ctx.beginPath()
        for(const [u,v,w] of shape){
          const ex=(u*.89+w*.46)*9, ey=v*9
          ctx.moveTo(0,0)
          ctx.lineTo(ex,ey)
          ctx.moveTo(ex+2.3,ey)
          ctx.arc(ex,ey,2.3,0,tau)
        }
        ctx.stroke()
        ctx.fill()
        ctx.beginPath()
        ctx.arc(0,0,3.7,0,tau)
        ctx.fill()
        ctx.restore()
      }
      ctx.restore()
    }
  }
}

export function spray(buttons,select,shapes){
  const view=document.querySelector('#spray'), ctx=view.getContext('2d')
  const toggle=document.querySelector('#spray-toggle')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const image=new Image()
  const paint=illustration()
  const colors=Array.from(buttons,b=>b.style.getPropertyValue('--dye'))
  let yaw=initial, time=0, elapsed=0, index=0, drag, ground, frame, last, visible
  let playing=!motion.matches
  function request(){
    if(!frame && visible && !document.hidden)frame=requestAnimationFrame(render)
  }
  function highlight(i){
    index=i
    elapsed=0
    last=0
    select(i)
    view.setAttribute('aria-label',buttons[i].ariaLabel+' in the south polar jets. Drag or use arrow keys to rotate. Home resets.')
    request()
  }
  function render(now){
    frame=0
    if(!visible || document.hidden)return
    if(playing){
      if(last && now-last<30 && !drag && ground && view.dataset.ready){
        request()
        return
      }
      const dt=last?Math.min(.15,(now-last)/1000):0
      last=now
      time+=dt
      if(!drag){
        yaw+=dt*.115
        elapsed+=dt
        if(elapsed>=7)highlight((index+1)%buttons.length)
      }
      request()
    }
    const side=Math.min(1100,Math.round(view.clientWidth*devicePixelRatio))
    if(view.width!==side || view.height!==side)view.width=view.height=side
    ctx.setTransform(side/600,0,0,side/600,0,0)
    paint(ctx,ground,yaw,time,colors[index],shapes[index])
    if(ground && !view.dataset.ready)view.dataset.ready='true'
  }
  function start(play){
    playing=play
    last=0
    toggle.toggleAttribute('data-paused',!playing)
    toggle.setAttribute('aria-label',(playing?'Pause':'Play')+' chemistry animation')
    request()
  }
  toggle.onclick=()=>start(!playing)
  view.onpointerdown=e=>{
    if(!e.isPrimary)return
    drag=e
    view.setPointerCapture(e.pointerId)
  }
  view.onpointermove=e=>{
    if(drag?.pointerId!==e.pointerId)return
    yaw+=(e.clientX-drag.clientX)*4/view.clientWidth
    drag=e
    request()
  }
  view.onlostpointercapture=()=>{ drag=null }
  view.onkeydown=e=>{
    if(e.key==='Home')yaw=initial
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=e.key==='ArrowLeft'?-.2:.2
    else return
    e.preventDefault()
    request()
  }
  new ResizeObserver(request).observe(view)
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    last=0
    if(visible && !image.src){
      image.src='/visible.webp'
      image.decode().then(()=>{ground=terrain(image); request()}).catch(()=>{
        view.setAttribute('aria-label','South polar map unavailable. Reload to try again.')
      })
    }
    request()
  }).observe(view)
  motion.addEventListener('change',()=>start(!motion.matches))
  document.addEventListener('visibilitychange',()=>{last=0;request()})
  start(playing)
  return highlight
}
