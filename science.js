import {ridge} from './ridge.js'

const tau=2*Math.PI
const {sin,cos,abs,max,min,sqrt}=Math
const ink='#082f49',paper='#def2ef',sea='#006f73',mint='#78d6be',blue='#1949ae',lilac='#6773cf'
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=v=>max(0,min(1,v))
const sample=(array,t)=>array[min(array.length-1,Math.floor(t*array.length))]
function clock(root,seconds,draw,initial=0){
  const bar=root.querySelector('.player')
  const range=bar.querySelector('input')
  const button=document.createElement('button')
  button.className='toggle'
  button.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path class="stop" d="M4 3h4v14H4zm8 0h4v14h-4z"/><path class="go" d="M5 2 18 10 5 18Z"/></svg>'
  bar.prepend(button)
  let playing=!motion.matches,active=false,frame=0,last=0,phase=motion.matches?initial:0
  function refresh(){
    if(!frame&&active&&!document.hidden)frame=requestAnimationFrame(tick)
  }
  function tick(now){
    frame=0
    if(!active||document.hidden)return
    if(playing && last && now-last<32){refresh();return}
    const dt=last&&playing?min(.15,(now-last)/1000):0
    last=now
    if(playing){
      phase=(phase+dt/seconds)%1
      refresh()
    }
    if(range)range.value=phase*1000
    draw(phase,dt,playing)
    root.dataset.drawn='true'
  }
  function play(flag){
    last=0
    playing=flag
    button.toggleAttribute('data-paused',!playing)
    button.setAttribute('aria-label',(playing?'Pause ':'Play ')+bar.dataset.name)
    refresh()
  }
  button.onclick=()=>play(!playing)
  if(range)range.oninput=()=>{phase=Number(range.value)/1000;play(false)}
  new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting
    last=0
    refresh()
  }).observe(root.querySelector('figure'))
  new ResizeObserver(refresh).observe(root.querySelector('figure'))
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)root.querySelector('audio')?.pause()
    last=0
    refresh()
  })
  document.fonts.ready.then(refresh)
  motion.addEventListener('change',()=>play(!motion.matches))
  play(playing)
  function drag(canvas,rotate){
    let prev
    canvas.onpointerdown=e=>{
      if(!e.isPrimary)return
      prev=e
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove=e=>{
      if(prev?.pointerId!==e.pointerId)return
      play(false)
      rotate((e.clientX-prev.clientX)*3.8/canvas.clientWidth)
      prev=e
    }
    canvas.onlostpointercapture=()=>{prev=null}
    canvas.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return
      e.preventDefault()
      if(e.key==='Home')phase=initial
      rotate(e.key==='Home'?null:e.key==='ArrowRight'?.22:-.22)
      play(false)
    }
  }
  return {refresh,drag}
}

function surface(canvas,width){
  const w=canvas.clientWidth,h=canvas.clientHeight,d=min(2,devicePixelRatio)
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d)
    canvas.height=Math.round(h*d)
  }
  const ctx=canvas.getContext('2d')
  const size=width||w,k=w/size
  ctx.setTransform(k*d,0,0,k*d,0,0)
  ctx.clearRect(0,0,size,h/k)
  return [ctx,size,h/k]
}
function oval(ctx,x,y,r,color,ry=r){
  ctx.beginPath()
  ctx.ellipse(x,y,r,ry,0,0,tau)
  ctx.fillStyle=color
  ctx.fill()
}
function line(ctx,points,stroke,width=1){
  ctx.beginPath()
  for(const p of points)ctx.lineTo(...p)
  ctx.strokeStyle=stroke
  ctx.lineWidth=width
  ctx.stroke()
}
function sparkle(ctx,x,y,r,color){
  ctx.beginPath()
  ctx.moveTo(x,y-r)
  for(const [a,b] of [[.72,0],[0,1],[-.72,0],[0,-1]])ctx.quadraticCurveTo(x,y,x+r*a,y+r*b)
  ctx.fillStyle=color
  ctx.fill()
}
function text(ctx,value,x,y,color,size=15,align='center'){
  ctx.fillStyle=color
  ctx.textAlign=align
  ctx.font='700 '+size+'px "DM Sans Variable",sans-serif'
  ctx.fillText(value,x,y)
}
function saturn(ctx,x,y,r,tilt=.26){
  ctx.save()
  ctx.translate(x,y)
  const rings=(front)=>{
    for(const [radius,stroke,width] of [[1.19,lilac,.1],[1.41,ink,.28],[1.45,mint,.05],[1.71,blue,.21],[1.87,ink,.026]]){
      ctx.save()
      ctx.scale(1,tilt)
      ctx.beginPath()
      ctx.arc(0,0,r*radius,front?0:Math.PI,front?Math.PI:tau)
      ctx.strokeStyle=stroke
      ctx.lineWidth=r*width
      ctx.stroke()
      ctx.restore()
    }
  }
  rings(false)
  oval(ctx,0,0,r,mint,.91*r)
  ctx.save()
  ctx.clip()
  for(const [a,b,color] of [[-.64,.11,'#fff7dc'],[-.46,.18,paper],[-.21,.06,sea],[-.1,.18,'#fff7dc'],[.17,.08,sea],[.32,.31,blue],[.72,.16,lilac]]){
    ctx.beginPath()
    ctx.moveTo(-r,r*a)
    ctx.quadraticCurveTo(0,r*(a+tilt*1.7),r,r*a)
    ctx.lineWidth=b*r
    ctx.strokeStyle=color
    ctx.stroke()
  }
  ctx.fillStyle=ink+'64'
  ctx.beginPath()
  ctx.rect(-r,-r,2*r,2*r)
  ctx.arc(-r*.45,-r*.3,r*1.05,0,tau)
  ctx.fill('evenodd')
  ctx.restore()
  rings(true)
  ctx.restore()
}
function moon(ctx,x,y,r){
  oval(ctx,x,y,r,ink)
  oval(ctx,x,y,r*.91,paper)
  ctx.save()
  ctx.clip()
  oval(ctx,x+r*.6,y+r*.32,r*.77,mint)
  for(let i=0;i<4;i++){
    const p=r*(.48+i*.15)
    line(ctx,[[x-r*.33,y+p],[x+r*.17,y+p-r*.11],[x+r*.45,y+p-r*.32]],sea,max(1,r*.055))
  }
  oval(ctx,x-r*.22,y-r*.39,.17*r,'#90cabf')
  ctx.restore()
}

function graph(canvas,phase,data,star=false){
  const [ctx,w,h]=surface(canvas)
  const left=60, right=w-8
  const at=t=>left+t*(right-left)
  const y=v=>star?10+(102-v)/14*(h-22):7+(1-v)*(h-14)
  for(const v of star?[100,95,90]:[.12,.5,.88]){
    line(ctx,[[left,y(v)],[right,y(v)]],star?'#def2ef44':'#082f493d')
    const note=star?v+'%':v===.12?'Dim':v===.88?'Bright':''
    text(ctx,note,48,y(v)+4,star?paper:ink,12,'right')
  }
  const pos=at(phase)
  if(star){
    const points=data.star.map((v,i)=>[at((i+.5)/data.star.length),y(v)])
    ctx.save()
    ctx.beginPath()
    ctx.rect(0,0,pos,h)
    ctx.clip()
    line(ctx,points,mint,2.5)
    ctx.lineTo(right,y(100));ctx.lineTo(left,y(100));ctx.fillStyle=mint+'25';ctx.fill()
    ctx.restore()
    line(ctx,points,paper+'b3',1.4)
  }else{
    for(const channel of ['vims','iss']){
      const size=w>480?3.3:2.3
      for(const [t,v] of data[channel]){
        if(channel==='iss')oval(ctx,at(t),y(v),size,blue+'d0')
        else{
          ctx.beginPath();ctx.arc(at(t),y(v),size,0,tau)
          ctx.strokeStyle=sea+'bf';ctx.lineWidth=1.2;ctx.stroke()
        }
      }
    }
  }
  line(ctx,[[pos,0],[pos,h]],star?mint:ink,1.6)
  if(star){
    oval(ctx,pos,y(sample(data.star,phase)),6,ink)
    oval(ctx,pos,y(sample(data.star,phase)),4,mint)
  }
}

function tides(root,data){
  const diagram=root.querySelector('#tide-model')
  const chart=root.querySelector('#tide-graph')
  const slider=root.querySelector('input')
  clock(root,24,phase=>{
    const [ctx,w,h]=surface(diagram,720)
    const t=phase*tau, open=(1-cos(t))*.5
    const y=h*.485
    ctx.save()
    ctx.translate(178,y)
    ctx.rotate(-.29)
    ctx.setLineDash([5,6])
    ctx.strokeStyle=sea
    ctx.lineWidth=2
    ctx.beginPath();ctx.ellipse(0,0,154,111,0,0,tau);ctx.stroke()
    ctx.setLineDash([])
    const x=154*cos(t), z=111*sin(t)
    line(ctx,[[40,0],[x,z]],sea,1.5)
    saturn(ctx,40,0,43)
    moon(ctx,x,z,20)
    ctx.restore()
    for(const [x,y] of [[65,58],[307,65],[302,263],[86,281]])sparkle(ctx,x,y,8,sea)
    const f=diagram.clientWidth<460?23:17
    text(ctx,'Saturn',215,y+54,ink,f)
    // Schematic section, with an exaggerated opening and particle flow.
    ctx.save()
    ctx.translate(548,y)
    const r=151
    oval(ctx,0,0,r,ink)
    ctx.clip()
    const gap=2+open*12
    const top=8+open*8
    ctx.fillStyle=blue;ctx.fillRect(-r,96,2*r,110)
    for(let j=0;j<3;j++){
      const wave=[]
      for(let i=-r;i<=r;i+=5)wave.push([i,107+16*j+sin(i*.055+t*2)*4])
      line(ctx,wave,mint+'90',2)
    }
    for(const dir of [-1,1]){
      ctx.save();ctx.scale(dir,1)
      ctx.beginPath()
      for(const [a,b] of [[gap,top],[gap+15,top-14],[gap+35,top-5],[92,0],[164,-10],[165,96],[gap,96],[gap+5,74],[gap,58],[gap+8,35]])ctx.lineTo(a,b)
      ctx.fillStyle=mint;ctx.fill();ctx.clip()
      for(let k=0;k<5;k++)line(ctx,[[0,top+k*13],[80,12+k*10],[155,5+k*9]],paper+'ae',k===0?16:3)
      ctx.restore()
    }
    for(let i=0;i<230;i++){
      const age=(phase*9+i*.618)%1, drift=sin(i*17.4)
      const reach=40+open*135
      const height=age*reach
      ctx.globalAlpha=clamp((1-age)*2)*(.4+.6*open)
      oval(ctx,(gap*.72+max(0,height-24)*.47)*drift,top+18-height,1.1+(i%4)*.55,paper)
    }
    ctx.globalAlpha=1
    text(ctx,'Ice',-82,60,ink,f)
    text(ctx,'Ocean',0,127,paper,f)
    ctx.restore()
    text(ctx,'Orbit',179,h-7,ink,f)
    text(ctx,'Fracture model',548,h-7,ink,f)
    graph(chart,phase,data)
    slider.setAttribute('aria-valuetext',Math.round(phase*100)+'% of an orbit')
  },.47)
}

function starlight(root,data){
  const diagram=root.querySelector('#occultation')
  const chart=root.querySelector('#light-curve')
  const label=root.querySelector('output')
  const slider=root.querySelector('input')
  clock(root,16,phase=>{
    const [ctx,w,h]=surface(diagram,720)
    const start=60*720/diagram.clientWidth,end=w-8*720/diagram.clientWidth
    const center=(start+end)/2, y=h*.36
    const x=start+phase*(end-start)
    const count=sample(data.star,phase)
    for(let i=0;i<60;i++)oval(ctx,(i*287.29)%w,(i*i*11.425)%h,.6+i%3*.38,i%2?mint:paper)
    // Broad diffuse plume and four illustrative streams. The time series,
    // not a reconstruction of individual sight lines, drives the marker.
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    for(const [dx,spread] of [[0,202],[-72,28],[-28,24],[8,29],[40,28]]){
      const grad=ctx.createLinearGradient(0,y-28,0,h)
      grad.addColorStop(0,mint+'7d')
      grad.addColorStop(.6,mint+(dx?'43':'24'))
      grad.addColorStop(1,mint+'00')
      ctx.beginPath()
      ctx.moveTo(center+dx*.45-10,y-35)
      ctx.lineTo(center+dx*1.55-spread,h)
      ctx.lineTo(center+dx*1.55+spread,h)
      ctx.lineTo(center+dx*.45+10,y-35)
      ctx.fillStyle=grad;ctx.fill()
    }
    for(let i=0;i<285;i++){
      const t=(phase*2+i*.735)%1
      ctx.globalAlpha=.67*(1-t)
      oval(ctx,center+sin(i*34)*(56+t*130),y-10+t*h*.65,1.1,paper)
    }
    ctx.restore()
    // Globe limb, south pole pointing down.
    ctx.save()
    oval(ctx,center,y-293,293,'#061f37')
    ctx.clip()
    oval(ctx,center+29,y-326,310,'#0e405d')
    oval(ctx,center+58,y-355,324,'#092c45')
    for(let i=0;i<4;i++){
      line(ctx,[[center-75,y-14-i*9],[center-31,y-7-i*9],[center+8,y-11-i*9],[center+53,y-6-i*9],[center+80,y-12-i*9]],mint+'9d',2)
    }
    ctx.restore()
    const cy=h*.725
    ctx.setLineDash([5,8])
    line(ctx,[[start,cy],[end,cy]],paper+'90',1.5)
    line(ctx,[[x,cy],[x,h]],mint+'80',1.5)
    ctx.setLineDash([])
    const glow=ctx.createRadialGradient(x,cy,0,x,cy,50)
    glow.addColorStop(0,paper+'ae');glow.addColorStop(1,mint+'00')
    ctx.globalAlpha=clamp(count/100)
    oval(ctx,x,cy,50,glow)
    sparkle(ctx,x,cy,24,paper)
    ctx.globalAlpha=1
    const size=diagram.clientWidth<460?24:17
    text(ctx,'ζ Orionis',x<560?x+25:x-25,cy-20,paper,size,x<560?'left':'right')
    text(ctx,'South pole',center,y-60,paper,size)
    graph(chart,phase,data,true)
    label.textContent=count.toFixed(1)+'%'
    slider.setAttribute('aria-valuetext',(phase*16).toFixed(1)+' seconds, '+label.textContent+' of baseline')
  },.51)
}

function connection(root,data){
  const view=root.querySelector('#connection')
  let turn=0
  const player=clock(root,28,(phase)=>{
    const [ctx,w,h]=surface(view,720)
    const angle=phase*tau+turn+.5
    const r=77, radius=303, tilt=.255
    const tip=Math.acos(sqrt(r/radius))
    const center=h*.52
    ctx.save()
    ctx.translate(w/2,center)
    ctx.rotate(-.21)
    // Ideal dipole, r=L cos²(latitude). Phase is a schematic rotation.
    function point(a,lat){
      const distance=radius*cos(lat)**2
      const d=distance*cos(lat)
      const height=distance*sin(lat)
      return [d*cos(a),d*sin(a)*sin(tilt)-height*cos(tilt),d*sin(a)*cos(tilt)+height*sin(tilt)]
    }
    function orbit(front){
      const points=[]
      for(let i=0;i<=100;i++)points.push(point((i/100+(front?0:1))*Math.PI,0))
      ctx.setLineDash([5,6])
      line(ctx,points,sea+'9f',1.6)
      ctx.setLineDash([])
    }
    function flux(front){
      for(const offset of [-.14,0,.14]){
        for(const hemisphere of [-1,1]){
          const curve=[]
          for(let i=0;i<=80;i++){
            const p=point(angle+offset,hemisphere*tip*i/80)
            if((p[2]>=0)===front)curve.push(p)
          }
          line(ctx,curve,offset?sea+'72':blue,offset?1.5:3)
        }
      }
      for(let i=0;i<9;i++){
        const frac=(i/9+phase*5)%1
        const p=point(angle,tip*frac)
        if((p[2]>=0)===front){
          oval(ctx,p[0],p[1],4.7,ink)
          oval(ctx,p[0],p[1],3.3,mint)
        }
      }
    }
    const pos=point(angle,0), footprint=point(angle,tip)
    orbit(false)
    flux(false)
    if(pos[2]<0)moon(ctx,pos[0],pos[1],21)
    saturn(ctx,0,0,r,sin(tilt))
    orbit(true)
    flux(true)
    if(pos[2]>=0)moon(ctx,pos[0],pos[1],21)
    if(footprint[2]>0){
      oval(ctx,footprint[0],footprint[1],13,paper+'a5',6)
      sparkle(ctx,footprint[0],footprint[1],13,blue)
    }
    ctx.restore()
    const size=view.clientWidth<475?24:17
    text(ctx,'Saturn',w/2,center+126,ink,size)
    for(const [x,y,z] of [[93,77,8],[195,53,4],[562,283,9],[66,265,6],[659,138,4]])sparkle(ctx,x,y,z,sea)
    if(abs(pos[0])>150){
      const x=w/2+pos[0]*cos(.21)+pos[1]*sin(.21), y=center-pos[0]*sin(.21)+pos[1]*cos(.21)
      const lx=max(78,min(642,x)),ly=y>h-62?y-36:y+52
      ctx.save()
      ctx.strokeStyle=paper
      ctx.lineWidth=6
      ctx.lineJoin='round'
      ctx.strokeText('Enceladus',lx,ly)
      text(ctx,'Enceladus',lx,ly,ink,size)
      ctx.restore()
    }
  })
  player.drag(view,v=>{turn=v===null?0:turn+v})
  const audio=root.querySelector('audio')
  new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)audio.pause()}).observe(root)
  const listen=root.querySelector('#listen'), label=listen.querySelector('span')
  function wave(){
    const [ctx,w,h]=surface(root.querySelector('#wave'))
    const steps=min(data.wave.length,Math.floor(w/3))
    for(let i=0;i<steps;i++){
      const u=i/steps
      const v=sample(data.wave,u)
      const length=max(2,sqrt(v/100)*(h-3))
      ctx.fillStyle=u<audio.currentTime/audio.duration?blue:sea+'95'
      ctx.fillRect(i*w/steps,(h-length)/2,max(1,w/steps-1),length)
    }
  }
  new ResizeObserver(wave).observe(root.querySelector('#wave'))
  audio.ontimeupdate=wave
  audio.onplay=()=>label.textContent='Pause signal'
  audio.onpause=()=>label.textContent='Listen to the signal'
  listen.onclick=async()=>{
    if(!audio.paused){audio.pause();return}
    try {await audio.play()} catch {label.textContent='Retry audio'}
  }
}

export async function exhibits(){
  const data=await fetch('/science/signals.json').then(r=>{
    if(!r.ok)throw Error('Missing science time series')
    return r.json()
  })
  for(const [id,create] of Object.entries({terrain:ridge,tides,starlight,aurora:connection})){
    const root=document.getElementById(id)
    const observe=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return
      observe.disconnect()
      Promise.resolve(create(root,data,clock)).catch(err=>{
        console.error(err)
        root.querySelector('figure').textContent='This view could not load. Reload to try again.'
      })
    },{rootMargin:'500px'})
    observe.observe(root)
  }
}
