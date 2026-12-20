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
