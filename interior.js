import { scene } from './models.js'

// Representative concentric model inside the Čadek et al. (2016) ranges.
// All radii are km. No local shell thickness or topography is inferred.
const radius=252, ocean=232, rock=182
const paper=getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number)
const layers={
  ice: {width:31, fact:'Near the south pole, the same model puts the ice at just 1.5–5 km thick. That’s where the jets erupt.'},
  ocean: {width:49, fact:'The model puts about 25 million cubic kilometers of liquid water between the ice and the seafloor.'},
  rock: {width:67, fact:'Silica grains caught by Cassini point to water heated above 90 °C where the ocean meets rock.'}
}

// Intersect parallel camera rays with two radial cut planes. The first solid
// surface inside the opening is either the exposed core or a flat cut face.
function section(ctx,diameter,rotate,angle,active) {
  const sin=Math.sin(angle), cos=Math.cos(angle)
  const a=rotate([sin,cos,0]), b=rotate([sin,-cos,0])
  const image=ctx.createImageData(diameter,diameter)
  const pixels=image.data
  const scale=2*radius/diameter
  const light=active==='rock'?1.24:1
  for(let row=0;row<diameter;row++) {
    const y=(row+.5)*scale-radius
    for(let col=0;col<diameter;col++) {
      const x=(col+.5)*scale-radius
      const d=x*x+y*y
      if(d>=radius*radius) continue
      const z=Math.sqrt(radius*radius-d)
      const ax=a[0]*x+a[1]*y, bx=b[0]*x+b[1]*y
      if(ax+a[2]*z<0 || bx+b[2]*z<0) continue
      const za=a[2]>0 ? -ax/a[2] : -Infinity
      const zb=b[2]>0 ? -bx/b[2] : -Infinity
      const face=Math.max(za,zb)
      const edge=d+face*face
      const i=(row*diameter+col)*4
      let red,green,blue
      if(d<rock*rock && Math.sqrt(rock*rock-d)>face) {
        const front=Math.sqrt(rock*rock-d)
        const intensity=Math.max(0,(-.58*x-.67*y+.45*front)/rock)
        const shade=Math.min(1,(front-face)/48)
        // A stipple marks modeled rock, separate from the photographic ice.
        const grain=((Math.imul(col,374761393)^Math.imul(row,668265263))>>>24)/255
        const f=(.09+.91*intensity)*(.65+.35*shade)*light*(.72+.45*grain)
        red=7+91*f
        green=35+112*f
        blue=64+120*f
      } else if(face < -z) {
        // Cut passes right through the far limb.
        red=paper[0]
        green=paper[1]
        blue=paper[2]
      } else {
        const r=Math.sqrt(edge)
        const shadow=(za>zb?1:.72)*(.67+.33*Math.min(1,(z-face)/48))
        if(r>=ocean) {
          const f=shadow*(active==='ice'?1.22:1)
          red=140*f
          green=246*f
          blue=225*f
        } else {
          const depth=(r-rock)/(ocean-rock)
          const f=shadow*(active==='ocean'?1.23:.93)
          red=18*f
          green=(56+72*depth)*f
          blue=(138+63*depth)*f
          if(r>ocean-1.4 || r<rock+1.3) { red=109;green=211;blue=214 }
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

export function interior() {
  const canvas=document.querySelector('#cutaway')
  const slice=document.createElement('canvas')
  const surface=slice.getContext('2d')
  const buttons=document.querySelectorAll('[data-depth]')
  let active='ocean'
  const initial={yaw:-.46,pitch:.29}
  const model=scene(canvas,initial,({ctx,w,h,moon,rotate})=>{
    const diameter=Math.min(w,h)*.96
    const size=Math.min(760,Math.round(diameter*devicePixelRatio))
    if (slice.width!==size) slice.width=slice.height=size
    ctx.save()
    ctx.translate(w/2,h/2)
    ctx.rotate(-.22)
    moon(0,0,diameter/(2*radius))
    section(surface,size,rotate,layers[active].width*Math.PI/180,active)
    ctx.drawImage(slice,-diameter/2,-diameter/2,diameter,diameter)
    ctx.restore()
  },.84,-.84,.72)
  for(const button of buttons) button.onclick=()=>{
    active=button.dataset.depth
    for(const b of buttons) b.setAttribute('aria-pressed',String(button===b))
    const fact=document.querySelector('#depth-fact')
    fact.textContent=layers[active].fact
    if (active==='rock') {
      const source=document.createElement('a')
      source.className='cite'
      source.href='#ref-1'
      source.textContent='[1]'
      fact.append('\u00a0',source)
    }
    model.reset()
  }
}
