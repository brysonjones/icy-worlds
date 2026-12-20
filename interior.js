import { scene } from './models.js'

// One representative Čadek et al. model. Layer radii stay in the same
// moon-centered coordinate system even when the exterior is removed.
const layers={
  ice: {name:'Ice shell', outer:252, inner:232,
    fact:'The ice thins near the south pole, where the jets erupt. In this model, the shell there is just 1.5–5 km thick.'},
  ocean: {name:'Ocean', outer:232, inner:182,
    fact:'The ocean wraps all the way around the rocky core. At the depth shown here, it holds about 25 million cubic kilometers of water.'},
  rock: {name:'Rocky core', outer:182, inner:0,
    fact:'Tiny grains of silica gave scientists a clue to conditions at the seafloor. They suggest water there interacts with rock at temperatures above 90 °C.'}
}
const palette=getComputedStyle(document.documentElement)
const ink=palette.getPropertyValue('--ink').trim()
const paper=palette.getPropertyValue('--paper').trim()
const body=palette.getPropertyValue('--body').trim()
const radius=layers.ice.outer
const angle=49*Math.PI/180
const sin=Math.sin(angle), cos=Math.cos(angle)

// A single, fixed wedge through the selected shell. Intersect each camera
// ray with the nearer of its two cut faces or the intact sphere underneath.
function section(ctx,size,rotate,active) {
  const {outer,inner}=layers[active]
  const a=rotate([sin,cos,0]), b=rotate([sin,-cos,0])
  const image=ctx.createImageData(size,size)
  const pixels=image.data
  const scale=2*radius/size
  for(let row=0;row<size;row++) {
    const y=(row+.5)*scale-radius
    for(let col=0;col<size;col++) {
      const x=(col+.5)*scale-radius
      const d=x*x+y*y
      if(d>=outer*outer) continue
      const z=Math.sqrt(outer*outer-d)
      const face=Math.max(-(a[0]*x+a[1]*y)/a[2],-(b[0]*x+b[1]*y)/b[2])
      const open=inner>0 && face<z
      if(!open && active==='ice') continue // Keep the mapped ice mosaic.
      const i=(row*size+col)*4
      const front=d<inner*inner ? Math.sqrt(inner*inner-d) : -Infinity
      let red,green,blue
      if(open && front<=face) {
        const r=Math.sqrt(d+face*face)
        const depth=(r-inner)/(outer-inner)
        const side=a[0]*x+a[1]*y+face*a[2]<.001
        const f=(side?1:.78)*(.78+.22*depth)
        if(active==='ice') {
          red=136*f
          green=252*f
          blue=228*f
        } else {
          red=24*f
          green=(107+88*depth)*f
          blue=(198+51*depth)*f
        }
        if(depth>.97 || depth<.03) {red=170;green=245;blue=233}
      } else {
        const surface=open?front:z
        const r=open?inner:outer
        const light=Math.max(0,(-.58*x-.67*y+.45*surface)/r)
        const rim=(1-surface/r)**3
        const shade=open ? .63+.37*Math.min(1,(front-face)/50) : 1
        if(r===layers.ocean.outer) {
          // Smooth cobalt water contrasts with the mapped ice and stippled rock.
          red=(10+23*light+55*rim)*shade
          green=(51+75*light+100*rim)*shade
          blue=(115+130*light+84*rim)*shade
        } else {
          const grain=((Math.imul(col,374761393)^Math.imul(row,668265263))>>>24)/255
          const f=(.08+.92*light)*shade*(.62+.72*grain)
          red=6+85*f+25*rim
          green=32+120*f+53*rim
          blue=59+118*f+65*rim
        }
      }
      pixels[i]=red
      pixels[i+1]=green
      pixels[i+2]=blue
      pixels[i+3]=255
    }
  }
  ctx.putImageData(image,0,0)
}

// A faint rotating graticule gives the unphotographed core a readable
// orientation without inventing mountains, vents or other surface features.
function graticule(ctx,rotate,scale) {
  const r=layers.rock.outer
  ctx.beginPath()
  function curve(lat,lon,dLat,dLon,n) {
    let visible=false
    for(let i=0;i<=n;i++) {
      const a=(lat+i*dLat)*Math.PI/180,b=(lon+i*dLon)*Math.PI/180
      const [x,y,z]=rotate([r*Math.cos(a)*Math.cos(b),r*Math.cos(a)*Math.sin(b),r*Math.sin(a)])
      if(z>=0) {
        if(visible) ctx.lineTo(scale*x,scale*y)
        else ctx.moveTo(scale*x,scale*y)
      }
      visible=z>=0
    }
  }
  for(let lat=-60;lat<=60;lat+=30) curve(lat,0,0,2,180)
  for(let lon=0;lon<360;lon+=30) curve(-90,lon,2,0,90)
  ctx.strokeStyle=paper+'44'
  ctx.lineWidth=1
  ctx.stroke()
}

// Dimensions are radial in the sky plane, independent of the camera.
// Dashed circles retain the original positions of removed layers.
function dimension(ctx,w,scale,active) {
  const layer=layers[active]
  ctx.save()
  ctx.setLineDash([3,5])
  ctx.strokeStyle=ink+'66'
  ctx.lineWidth=1
  for(const {outer} of Object.values(layers)) {
    if(outer<=layer.outer) continue
    ctx.beginPath()
    ctx.arc(0,0,outer*scale,0,2*Math.PI)
    ctx.stroke()
  }
  ctx.setLineDash([])
  const r0=layer.inner*scale,r1=layer.outer*scale, end=.49*w
  ctx.save()
  ctx.rotate(-Math.PI/4)
  ctx.beginPath()
  ctx.moveTo(r0,0)
  ctx.lineTo(r1,0)
  for(const r of [r0,r1]){
    ctx.moveTo(r,-5)
    ctx.lineTo(r,5)
  }
  ctx.strokeStyle=ink
  ctx.lineWidth=4
  ctx.stroke()
  ctx.strokeStyle=paper
  ctx.lineWidth=1.75
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(r1+2,0)
  ctx.lineTo(end,0)
  ctx.strokeStyle=ink
  ctx.lineWidth=1.2
  ctx.stroke()
  ctx.restore()
  ctx.textAlign='right'
  ctx.fillStyle=ink
  ctx.font='800 '+Math.max(14,w*.038)+'px '+body
  ctx.fillText((layer.outer-layer.inner)+' km',w*.485,-.405*w)
  ctx.font='650 '+Math.max(11,w*.024)+'px '+body
  ctx.fillText(active==='rock'?'radius':active==='ice'?'thickness':'depth',w*.485,-.354*w)
  ctx.restore()
}

export function interior() {
  const canvas=document.querySelector('#cutaway')
  const slice=document.createElement('canvas')
  const surface=slice.getContext('2d')
  const buttons=document.querySelectorAll('[data-depth]')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  let active='ice', cacheKey=''
  const model=scene(canvas,{yaw:-.46,pitch:.29},({ctx,w,h,moon,rotate,camera})=>{
    const diameter=Math.min(w,h)*.89
    const size=Math.min(820,Math.round(diameter*devicePixelRatio))
    const scale=diameter/(2*radius)
    ctx.save()
    ctx.translate(w/2,h/2)
    ctx.save()
    ctx.rotate(-.22)
    if(active==='ice') moon(0,0,scale)
    const key=[active,size,camera.yaw,camera.pitch].join()
    if(key!==cacheKey) {
      if (slice.width!==size) slice.width=slice.height=size
      section(surface,size,rotate,active)
      cacheKey=key
    }
    ctx.drawImage(slice,-diameter/2,-diameter/2,diameter,diameter)
    if(active==='rock') graticule(ctx,rotate,scale)
    ctx.restore()
    dimension(ctx,w,scale,active)
    ctx.restore()
    canvas.dataset.visibleShell=active
  },.72,-.72,.7)
  for(const button of buttons) button.onclick=()=>{
    if(active===button.dataset.depth) return
    if(!motion.matches && canvas.dataset.ready) {
      // Dissolve just the outgoing layer. Reuse its last frame so the
      // transition never needs to ray-trace two shells per animation tick.
      const previous=document.createElement('canvas')
      previous.width=canvas.width
      previous.height=canvas.height
      previous.setAttribute('aria-hidden','true')
      previous.className='outgoing'
      previous.getContext('2d').drawImage(canvas,0,0)
      canvas.parentElement.querySelector('.outgoing')?.remove()
      canvas.after(previous)
      const fade=previous.animate([{opacity:1},{opacity:0}],{duration:400,easing:'ease-out'})
      fade.onfinish=()=>previous.remove()
    }
    active=button.dataset.depth
    for(const b of buttons) b.setAttribute('aria-pressed',String(button===b))
    const fact=document.querySelector('#depth-fact')
    fact.textContent=layers[active].fact
    canvas.setAttribute('aria-label',layers[active].name+' in 3D. Drag or use arrow keys to turn. Home resets.')
    if (active==='rock') {
      const source=document.createElement('a')
      source.className='cite'
      source.href='#ref-1'
      source.textContent='[1]'
      fact.append('\u00a0',source)
    }
    const rect=canvas.getBoundingClientRect()
    if(rect.top < -rect.height*.25 || rect.bottom > innerHeight+rect.height*.25) {
      canvas.scrollIntoView({block:'center',behavior:motion.matches?'instant':'smooth'})
    }
    model.schedule()
  }
}
