import { fieldModel, jetModel } from './models.js'
import flights from './flights.json' with { type: 'json' }

const $ = selector => document.querySelector(selector)
const setText = (node, text) => {
  if (node.textContent !== text) node.textContent = text
}

// Each replay owns its clock. Time stops off screen, when hidden or on manual seek.
function player(selector, seconds, render, {preview, holdAt, auto = false} = {}) {
  const figure = $(selector+' figure')
  const button = figure.querySelector('.play')
  const range = figure.querySelector('input')
  const [min, max] = [+range.min, +range.max]
  let value, last, frame, playing = false, visible = false
  function draw(v) {
    value = Math.min(max, v)
    range.value = value
    const label = render(value)
    range.setAttribute('aria-valuetext', label)
  }
  let hold = 0
  function tick(now) {
    const dt = last ? Math.min(now-last, 150) : 0
    const next = value + dt*(max-min)/(1000*seconds)
    const mark = holdAt?.()
    if (hold>0) hold -= dt
    else if (value < mark && mark <= next) {
      draw(mark)
      hold = 2400
    } else draw(next)
    last = now
    if (value >= max) return stop()
    frame = requestAnimationFrame(tick)
  }
  function schedule() {
    cancelAnimationFrame(frame)
    last = 0
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick)
    setText(button, playing ? 'Pause' : value >= max ? 'Replay' : 'Play')
  }
  function stop(v = value) {
    preview = undefined
    hold = 0
    draw(v)
    playing = false
    schedule()
  }
  button.onclick = () => {
    if (value >= max || preview!==undefined) draw(min)
    preview = undefined
    playing = !playing
    schedule()
  }
  range.oninput = () => stop(+range.value)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    schedule()
  }).observe(figure)
  document.addEventListener('visibilitychange',schedule)
  draw(preview ?? min)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  if (auto && !motion.matches) playing = true
  motion.addEventListener('change', () => { if (motion.matches) stop() })
  schedule()
  return stop
}

function orbitMap(orbits) {
  const dropdown = $('#encounter')
  for (const flight of flights) {
    const date = new Date(flight.closestUTC).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
    dropdown.add(new Option(flight.id+'  ·  '+date,flight.id))
  }
  const date = $('#mission-date'), elapsed = $('#elapsed')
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
  function render(value) {
    const t = value/10000*duration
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
    const at = Math.abs(t-crossing)<duration/20000
    ship.classList.toggle('meeting',at)
    const day = stamp.format(start+t*1000)
    const label = at ? orbits[current].id+' · Flyby' :
      (t/86400).toFixed(1)+' / '+(duration/86400).toFixed(1)+' days'
    setText(date,day)
    setText(elapsed,label)
    return day+' · '+label
  }
  prepare(21)
  const stop = player('#orbit',32,render,{auto:true,holdAt:()=>crossing/duration*10000})
  const select = id => {
    prepare(orbits.findIndex(o=>o.id===id))
    stop(0)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('#orbit .play').click()
  }
  dropdown.onchange = () => select(dropdown.value)
  $('#chart-orbit').onclick = event => select(event.currentTarget.dataset.encounter || 'E21')
  $('.explore').onclick = () => select($('#globe').dataset.encounter || 'E21')
  $('#jump').onclick = () => stop(crossing/duration*10000)
  $('#close-up').onclick = () => {
    stop(crossing/duration*10000)
    $('#globe').dispatchEvent(new CustomEvent('encounter',{detail:current}))
  }
}

function magnetometer(data) {
  const {start,values} = data
  const peak = values.indexOf(Math.max(...values))
  const show = fieldModel(data)
  let prior
  function render(v) {
    const i = Math.round(v)
    const label = i===120 ? 'Closest sample' : Math.abs(i-120)+' s '+(i<120?'before':'after')+' flyby'
    const reading = values[i].toFixed(2)+' nT'
    if (prior!==i) {
      prior = i
      show(i)
      const [x,y,z]=data.vectors[i]
      const tilt=Math.atan2(Math.hypot(x,y),-z)*180/Math.PI
      setText($('#tilt'),tilt.toFixed(1)+'° tilt')
      setText($('#strength'),reading)
      setText($('#field-time'),label)
      setText($('#utc'),new Date(Date.parse(start)+i*1000).toISOString().slice(11,21)+' UTC')
    }
    return label+', '+reading
  }
  const stop = player('#magnetic',24,render,{preview:peak})
  $('#peak').onclick = () => stop(peak)
}

function plume() {
  const image = $('.film img'), compare = $('#compare')
  let index
  const stop = player('#plume',12,v=>{
    const i = Math.round(v)-1
    const label = 'Frame '+(i+1)+' / 49'
    if (i!==index) {
      index = i
      image.style.transform = 'translate('+(-i%7*100/7)+'%,'+(-Math.floor(i/7)*100/7)+'%)'
      setText($('#frame-index'),label)
      setText(compare,i===48?'First frame':'Last frame')
    }
    return label
  })
  compare.onclick = () => stop(index===48 ? 1 : 49)
}

export async function initReplays() {
  plume()
  jetModel()
  try {
    const {orbits,magnetic} = await (await fetch('/observations.json')).json()
    orbitMap(orbits)
    magnetometer(magnetic)
  } catch (error) {
    console.error(error)
    for (const id of ['#orbit','#magnetic']) {
      $(id+' figure').textContent='Replay unavailable. Reload to try again.'
    }
  }
}
