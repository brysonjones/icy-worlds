import { initReplays } from './replays.js'
import './themes.css'
import './library.css'
import './replays.css'
import { initGlobe } from './globe.js'

initGlobe(document.getElementById('globe'))
initReplays()

async function chart(){
  const csv=await (await fetch('/flybys.csv')).text()
  const rows=csv.trim().split('\n').slice(1).map(line=>line.split(','))
  const graph=document.querySelector('.graph')
  const points=graph.querySelector('.points')
  const output=document.querySelector('.readout output')
  const [prev,next]=document.querySelectorAll('.readout button')
  const position=km=>((Math.log10(km)-1)/3*100)+'%'
  for(const km of [10,100,1000,10000]){
    const tick=document.createElement('div')
    tick.textContent=km.toLocaleString('en-US')
    tick.style.bottom=position(km)
    tick.className='tick'
    graph.append(tick)
  }
  let selected
  function show(i){
    selected=(i+rows.length)%rows.length
    Array.from(points.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===selected)))
    const [id,iso,range,speed]=rows[selected]
    const link=document.querySelector('#chart-orbit')
    link.dataset.encounter=id
    link.textContent='See '+id+' orbit ↑'
    const date=new Date(iso).toLocaleDateString('en-US',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
    output.innerHTML='<strong>'+id+' · '+range+' km</strong><span>'+date+' &nbsp; / &nbsp; '+speed+' km/s</span>'
  }
  rows.forEach(([id,date,range],i)=>{
    const b=document.createElement('button')
    b.setAttribute('aria-label',id+', '+date+', '+range+' km')
    b.style.setProperty('--alt',position(range))
    b.innerHTML='<span>'+id+'</span>'
    b.addEventListener('click',()=>show(i))
    b.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return
      e.preventDefault()
      show(i+(e.key==='ArrowLeft'?-1:1))
      points.children[selected].focus()
    })
    points.append(b)
  })
  prev.onclick=()=>show(selected-1)
  next.onclick=()=>show(selected+1)
  show(5)
}
chart().catch(()=>document.querySelector('#chart').textContent='Chart unavailable. See the reference trajectory below.')
