import { initReplays } from './replays.js'
import './themes.css'
import './library.css'
import './replays.css'
import { initGlobe } from './globe.js'

initGlobe(document.getElementById('globe'))
initReplays()

// Keep links to the former chart and data library useful.
if (location.hash==='#flybys') location.replace('#orbit')
if (location.hash==='#data') location.replace('#references')

import './science.css'
const next = new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting))return
  next.disconnect()
  import('./science.js').then(module=>module.exhibits()).catch(error=>{
    console.error(error)
    for(const figure of document.querySelectorAll('.lab figure'))figure.textContent='Observations unavailable. Reload to try again.'
  })
},{rootMargin:'800px'})
document.querySelectorAll('.lab').forEach(section=>next.observe(section))
