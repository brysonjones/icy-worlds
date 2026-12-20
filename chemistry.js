import { spray } from './spray.js'
// Plume mixing ratios by volume from Waite et al. (2017), Table 1.
// Geometry illustrates molecular structure. Bond lengths and atom sizes are illustrative.
const rad=Math.PI/180
const tetrahedron = [[0,-1,0],...[0,120,240].map(a=>[
  Math.sqrt(8)/3*Math.cos(a*rad),1/3,Math.sqrt(8)/3*Math.sin(a*rad)
])]
const height=Math.sqrt((Math.cos(107*rad)+.5)/1.5)
const pyramid=[0,120,240].map(a=>[
  Math.sqrt(1-height**2)*Math.cos(a*rad),height,Math.sqrt(1-height**2)*Math.sin(a*rad)
])
const substances=[
  ['Water vapor','96–99%','O','H',[-1,1].map(s=>[s*Math.sin(52.25*rad),Math.cos(52.25*rad),0]),
    'Cassini’s cameras saw the ice grains. Its mass spectrometer sampled the invisible gas traveling with them. Nearly all of it was water vapor.'],
  ['Hydrogen','0.4–1.4%','H','H',[[1,0,0]],
    'Hot water reacting with rock beneath the ocean may produce hydrogen. On Earth, some microbes use it for energy.'],
  ['Carbon dioxide','0.3–0.8%','C','O',[[-1,0,0],[1,0,0]],
    'On Earth, some microbes combine carbon dioxide with hydrogen to make methane. Cassini detected all three gases in the plume.'],
  ['Methane','0.1–0.3%','C','H',tetrahedron,
    'Both microbes and geological processes can produce methane. Cassini couldn’t tell what made it here.'],
  ['Ammonia','0.4–1.3%','N','H',pyramid,
    'Ammonia acts like antifreeze. When it dissolves in water, it lowers the temperature at which the water freezes.'],
  // Postberg et al. (2023) inferred 0.8–21 mmol phosphate per liter.
  // Each phosphate carries one P. Multiply by 30.974 mg/mmol and divide
  // by 10,000 to convert mg P/L into grams P per 100 mL (% mass/volume).
  ['Phosphorus','0.0025–0.065%','P','O',tetrahedron,
    'Phosphates in ice grains from Saturn’s E ring suggest 25–650 mg of phosphorus per liter of ocean water. Freezing can change the mix of salts in each grain, adding uncertainty.']
]

const palette=getComputedStyle(document.documentElement)
const color=token=>palette.getPropertyValue('--'+token).trim()
const ink=color('ink'), paper=color('paper')
const atomStyle={
  H:[color('highlight'),.275,ink], O:[color('accent'),.43,paper],
  P:[color('highlight'),.46,ink], C:[ink,.41,paper], N:[color('overlay'),.42,ink]
}

function drawAtom(ctx,{x,y,r,element}) {
  const [fill,,letter]=atomStyle[element]
  ctx.save()
  ctx.translate(x,y)
  ctx.beginPath()
  ctx.arc(0,0,r,0,2*Math.PI)
  ctx.fillStyle=fill
  ctx.fill()
  ctx.strokeStyle=ink
  ctx.lineWidth=2
  ctx.stroke()
  ctx.clip()
  ctx.fillStyle=ink+'40'
  ctx.beginPath()
  ctx.arc(-r*.42,-r*.42,r*1.14,0,2*Math.PI)
  ctx.rect(-r,-r,2*r,2*r)
  ctx.fill('evenodd')
  ctx.beginPath()
  ctx.arc(0,0,r*.8,Math.PI*1.14,Math.PI*1.38)
  ctx.strokeStyle=paper+'9c'
  ctx.lineWidth=r*.07
  ctx.lineCap='round'
  ctx.stroke()
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillStyle=letter
  ctx.font='800 '+r*.64+'px '+color('body')
  ctx.fillText(element,0,r*.04)
  ctx.restore()
}

export function chemistry() {
  const canvas=document.querySelector('#molecule'), ctx=canvas.getContext('2d')
  const buttons=document.querySelectorAll('.gases button')
  let index=0, yaw, pitch, drag, frame, active=false
  function draw() {
    frame=0
    const w=canvas.clientWidth, h=canvas.clientHeight
    const ratio=Math.min(2,devicePixelRatio)
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(h*ratio)
    ctx.setTransform(ratio,0,0,ratio,w*ratio/2,h*ratio/2)
    const [,,center,outer,neighbors]=substances[index]
    const points=[[0,0,0],...neighbors]
    const offset=[0,1,2].map(i=>(Math.max(...points.map(p=>p[i]))+Math.min(...points.map(p=>p[i])))/2)
    const scale=Math.min(w*.39,h*.46)
    const a=Math.cos(yaw), b=Math.sin(yaw), c=Math.cos(pitch), d=Math.sin(pitch)
    const atoms=points.map((p,i)=>{
      const [x,y,z]=p.map((v,k)=>v-offset[k])
      const side=x*a+z*b, depth=z*a-x*b
      const element=i?outer:center
      const perspective=scale*6/(6-(depth*c+y*d))
      return {x:side*perspective, y:(y*c-depth*d)*perspective, z:depth*c+y*d,
        element,r:atomStyle[element][1]*perspective}
    })
    // Fit the loose bounding sphere of every orientation, including a vertical CO₂.
    const fit = Math.min(1, ...atoms.map(atom => (.475*Math.min(w,h))/(Math.hypot(atom.x,atom.y)+atom.r)))
    ctx.scale(fit,fit)
    ctx.rotate(-.24)
    const middle=atoms[0]
    function bond(atom) {
      const angle=Math.atan2(atom.y-middle.y,atom.x-middle.x)
      const length=Math.hypot(atom.x-middle.x,atom.y-middle.y)
      ctx.save()
      ctx.translate(middle.x,middle.y)
      ctx.rotate(angle)
      for(const k of index===2?[-.065,.065]:[0]){
        const thickness=index===2?.06:.115
        ctx.fillStyle=ink
        ctx.fillRect(0,(k-thickness/2)*scale,length,thickness*scale)
        ctx.fillStyle=paper+'90'
        ctx.fillRect(0,(k-thickness*.32)*scale,length,thickness*.25*scale)
      }
      ctx.restore()
    }
    // Draw the bonds behind the atoms, then paint each atom in depth order.
    for(const atom of atoms.slice(1)) bond(atom)
    for (const atom of atoms.sort((a,b)=>a.z-b.z)) drawAtom(ctx,atom)
    canvas.dataset.ready='true'
  }
  function update() {
    if (!frame && active) frame=requestAnimationFrame(draw)
  }
  function select(i) {
    index=i
    yaw=[.32,.4,.26,.43,.35,.6][index]
    pitch=[-.33,.3,.25,-.34,-.58,-.38][index]
    const [name,amount,center,,,fact]=substances[i]
    const ice=center==='P'
    document.querySelector('#sample-type').textContent=ice?'estimated in ocean water (mass/volume)':'of plume gas by volume'
    const source=document.querySelector('#sample-source')
    source.href=ice?'#ref-15':'#ref-17'
    source.textContent=ice?'[15]':'[17]'
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))
    document.querySelector('#gas-name').textContent=name
    document.querySelector('#amount').textContent=amount
    document.querySelector('#gas-fact').textContent=fact
    if(ice || name==='Hydrogen') {
      const link=document.createElement('a')
      link.href=ice?'#ref-18':'#ref-16'
      link.className='cite'
      link.textContent=ice?'[18]':'[16]'
      document.querySelector('#gas-fact').append(' ',link)
    }
    canvas.setAttribute('aria-label',(ice?'Phosphate group':name+' molecule')+'. Drag or use arrow keys to rotate. Home resets.')
    update()
  }
  const highlight=spray(buttons,select,substances.map(([,,center,,shape])=>center==='P'?null:shape))
  buttons.forEach((b,i)=>b.onclick=()=>highlight(i))
  canvas.onpointerdown=e=>{
    if(!e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    drag=e
  }
  canvas.onlostpointercapture=()=>{drag=null}
  canvas.onpointermove=e=>{
    if(drag?.pointerId!==e.pointerId)return
    yaw+=(e.clientX-drag.clientX)*5/canvas.clientWidth
    pitch-=(e.clientY-drag.clientY)*5/canvas.clientHeight
    drag=e
    update()
  }
  canvas.onkeydown=e=>{
    const delta={ArrowLeft:[-.22,0],ArrowRight:[.22,0],ArrowUp:[0,.22],ArrowDown:[0,-.22]}[e.key]
    if(e.key==='Home')select(index)
    else if(delta){ yaw+=delta[0];pitch+=delta[1];update() }
    else return
    e.preventDefault()
  }
  new ResizeObserver(update).observe(canvas)
  new IntersectionObserver(([entry])=>{active=entry.isIntersecting;update()}).observe(canvas)
  document.fonts.ready.then(update)
  select(0)
}
