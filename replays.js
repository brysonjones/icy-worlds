import { chemistry } from './chemistry.js'
import { interior } from './interior.js'
import { jetModel } from './models.js'
import flights from './flights.json' with { type: 'json' }

const $ = selector => document.querySelector(selector)
const setText = (node, text) => {
  if (node.textContent !== text) node.textContent = text
}

// Accelerate each complete revolution equally and hold the exact SPICE
// encounter sample before continuing through the rest of that orbit.
function orbitClock(render, encounter, advance) {
  const figure = $('#orbit figure')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const button = figure.querySelector('.play')
  const rail = figure.querySelector('.timeline')
  const range = rail.querySelector('input')
  const steps = Number(range.max)
  const revolution = 18000
  let value=0, last=0, frame, hold=0, playing=!motion.matches, visible=false
  function draw(v) {
    value = Math.max(0,Math.min(1,v))
    range.value = value*steps
    rail.style.setProperty('--position',value*100+'%')
    const atPass = Math.abs(value-encounter())<1e-8
    rail.classList.toggle('at-pass',atPass)
    const label = render(value,atPass)
    if(range.getAttribute('aria-valuetext')!==label) range.setAttribute('aria-valuetext',label)
  }
  function tick(now) {
    const dt = last ? Math.min(now-last,150) : 0
    last=now
    if (hold>0) hold-=dt
    else if (value>=1) {
      advance()
      draw(0)
      if(!motion.matches) $('.system').animate([{opacity:.2},{opacity:1}],{duration:420})
    } else {
      const next=value+dt/revolution
      if (value<encounter() && next>=encounter()) {
        draw(encounter())
        hold=2000
      } else draw(next)
    }
    frame=requestAnimationFrame(tick)
  }
  function schedule() {
    cancelAnimationFrame(frame)
    last=0
    if (playing && visible && !document.hidden) frame=requestAnimationFrame(tick)
    button.toggleAttribute('data-paused',!playing)
    button.setAttribute('aria-label',playing?'Pause orbit replay':'Play orbit replay')
  }
  function seek(v, autoplay=false) {
    hold=0
    playing=autoplay && !motion.matches
    draw(v)
    schedule()
  }
  button.onclick=()=>{playing=!playing;schedule()}
  // Snap pointer input near the diamond to the actual instant. Keyboard
  // steps remain fine-grained on either side of the marked encounter.
  let pointer=false
  range.onpointerdown=()=>{pointer=true}
  range.onkeydown=()=>{pointer=false}
  range.oninput=()=>{
    const t=Number(range.value)/steps
    const distance=Math.abs(t-encounter())
    seek(distance<(pointer ? 8/rail.clientWidth : .5/steps) ? encounter() : t)
  }
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    schedule()
  }).observe(figure)
  document.addEventListener('visibilitychange',schedule)
  motion.addEventListener('change',()=>{playing=!motion.matches;schedule()})
  seek(0,true)
  return seek
}

function orbitMap(orbits) {
  const dropdown = $('#encounter')
  for (const flight of flights) {
    const date = new Date(flight.closestUTC).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
    dropdown.add(new Option(flight.id+'  ·  '+date,flight.id))
  }
  const timeline = $('.timeline')
  const shortDate = new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'})
  const ship = $('#ship'), icon = $('#ship image'), moon = $('#little-moon'), track = $('#progress-track')
  const stamp = new Intl.DateTimeFormat('en-US', {
    timeZone:'UTC', month:'short',day:'numeric',year:'numeric'
  })
  let center, current, samples, duration, start, crossing, length
  function prepare(index) {
    current = index
    const orbit = orbits[index]
    dropdown.value = orbit.id
    const flight = flights.find(f=>f.id===orbit.id)
    const altitude = Math.hypot(...flight.km[(flight.km.length-1)/2])-252
    setText($('#altitude'),'about '+Math.round(altitude)+' km')
    start = Date.parse(orbit.start)
    duration = orbit.points.at(-1)[0]
    crossing = orbit.encounter
    timeline.style.setProperty('--crossing',100*crossing/duration+'%')
    timeline.style.setProperty('--day',100*86400/duration+'%')
    setText($('#orbit-start'),shortDate.format(start))
    setText($('#orbit-end'),shortDate.format(start+duration*1000))
    setText($('#flyby-date'),'Flyby · '+shortDate.format(start+crossing*1000))
    // Rotate the whole projected plane together, preserving both scales.
    const tilt = -.16, c = Math.cos(tilt), s = Math.sin(tilt)
    const rotate = (x,y) => [x*c+y*s,x*s-y*c]
    const coords = orbit.points.map(([t,x,y,m,n]) => [t, ...rotate(x,y), ...rotate(m,n)])
    const xs = coords.flatMap(p=>[p[1],p[3]]), ys = coords.flatMap(p=>[p[2],p[4]])
    const left = Math.min(...xs), top = Math.min(...ys)
    const w = Math.max(...xs)-left, h = Math.max(...ys)-top
    const scale = Math.min(710/w, 382/h)
    const project = (x,y) => [400+(x-left-w/2)*scale,230+(y-top-h/2)*scale]
    let distance = 0, last
    samples = coords.map(([t,x,y,m,n]) => {
      const [a,b] = project(x,y)
      if (last) distance += Math.hypot(a-last[0],b-last[1])
      last = [a,b]
      return [t,a,b,...project(m,n),distance]
    })
    length = distance
    const path = (rows,i) => 'M'+rows.map(p=>p[i].toFixed(2)+','+p[i+1].toFixed(2)).join('L')
    const line = path(samples,1)
    $('#full-track').setAttribute('d',line)
    track.setAttribute('d',line)
    track.setAttribute('stroke-dasharray',length)
    // Trace a single sweep of Enceladus near the encounter (~1.37 days).
    const lunar = samples.filter(p=>Math.abs(p[0]-crossing)<60500)
    $('#lunar-track').setAttribute('d',path(lunar,3))
    center = project(0,0)
    $('#saturn').setAttribute('transform','translate('+center+')')
    $('#meeting').setAttribute('transform','translate('+samples.find(p=>p[0]===crossing).slice(1,3)+')')
  }
  function render(value, at) {
    const t = at ? crossing : value*duration
    const i = Math.max(1,samples.findIndex(p=>p[0]>=t))
    const a = samples[i-1], b = samples[i]
    const lerp = k => a[k]+(b[k]-a[k])*(t-a[0])/(b[0]-a[0])
    const x = lerp(1), y = lerp(2)
    // Face the system center here. Pointing at the moving moon would flip the icon at crossing.
    const angle = Math.atan2(center[0]-x,y-center[1])*180/Math.PI
    ship.setAttribute('transform','translate('+x+','+y+')')
    icon.setAttribute('transform','rotate('+angle+')')
    moon.setAttribute('transform','translate('+lerp(3)+','+lerp(4)+')')
    track.setAttribute('stroke-dashoffset',length-lerp(5))
    ship.classList.toggle('meeting',at)
    const day = stamp.format(start+t*1000)
    return day+(at?' · '+orbits[current].id+' flyby':'')
  }
  prepare(orbits.findIndex(o=>o.id==='E21'))
  const seek=orbitClock(render,()=>crossing/duration,()=>prepare((current+1)%orbits.length))
  const select=id=>{
    prepare(orbits.findIndex(o=>o.id===id))
    seek(0,true)
  }
  dropdown.onchange = () => select(dropdown.value)
  $('.explore').onclick = () => select($('#globe').dataset.encounter || 'E21')
  $('#close-up').onclick = () => {
    seek(crossing/duration)
    $('#globe').dispatchEvent(new CustomEvent('encounter',{detail:current}))
  }
}

// Loop the ordered camera frames at four stills per second. The tiny cropped
// sheet avoids decoding the title cards, credits and transitions in the source.
function plume() {
  const image=$('.film img'), button=$('#film-toggle')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  let running=!motion.matches, visible=false, timer, frame=0
  function next() {
    frame=(frame+1)%49
    image.style.transform='translate('+(-frame%7*100/7)+'%,'+(-Math.floor(frame/7)*100/7)+'%)'
  }
  function schedule() {
    clearInterval(timer)
    button.setAttribute('aria-label',(running?'Pause':'Play')+' plume sequence')
    button.toggleAttribute('data-paused',!running)
    if (running && visible && !document.hidden && image.naturalWidth) timer=setInterval(next,250)
  }
  image.addEventListener('load',schedule)
  button.onclick=()=>{running=!running;schedule()}
  motion.addEventListener('change',()=>{running=!motion.matches;schedule()})
  document.addEventListener('visibilitychange',schedule)
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    schedule()
  }).observe(image.parentElement)
  schedule()
}

export async function initReplays() {
  plume()
  jetModel()
  interior()
  chemistry()
  try {
    const {orbits} = await (await fetch('/observations.json')).json()
    orbitMap(orbits)
  } catch (error) {
    console.error(error)
    $('#orbit figure').textContent='Replay unavailable. Reload to try again.'
  }
}
