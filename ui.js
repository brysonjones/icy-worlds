const globe = document.getElementById('globe')
document.querySelectorAll('[data-control]').forEach(button => {
  button.addEventListener('click', () => {
    globe.dispatchEvent(new CustomEvent('globe-control', { detail: button.dataset.control }))
  })
})

// Each preview changes the print around the map. Data colors stay fixed.
const variant=new URLSearchParams(location.search).get('theme')
const art=document.querySelector('.print')
const orbit=art.querySelector('.orbit')
const trails=art.querySelector('.trails')
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
if (variant==='eclipse') {
  orbit.innerHTML=`
    <g transform="rotate(14)">
      <ellipse rx="630" ry="74" stroke="var(--sea)" stroke-width="3"/>
      <ellipse rx="640" ry="64" stroke="var(--ink)" stroke-width="1.5"/>
      <circle cx="-515" cy="43" r="16" fill="var(--accent)"/>
    </g>`
  trails.innerHTML=repeat(8,i=>`<circle cx="400" cy="400" r="${370+i*8}" stroke="var(--sea)" opacity="${.72-i*.075}" stroke-width="2"/>`)+
    repeat(46,i=>`<circle cx="${i*163%1030-80}" cy="${i*i*23%773+12}" r="${i%3+1}" fill="var(--ink)" opacity=".7"/>`)
} else if(variant==='glacier'){
  orbit.innerHTML='<ellipse rx="528" ry="100" stroke="var(--accent)" stroke-width="8"/><ellipse rx="542" ry="106" stroke="var(--berry)" stroke-width="3"/>'
  trails.innerHTML=repeat(10,i=>`<path d="M${65+i*15} ${235+i*18}H1500" stroke="var(--sea)" stroke-width="2"/>`)+`
    <path fill="var(--gold)" d="M-12 687L117 490L174 553L242 493L680 480L832 322L878 374L1098 187V687Z"/>
    <path fill="var(--berry)" d="M-12 687L117 490L68 643L174 553L242 493L680 480L832 322L776 433L878 374L1098 187L1500 687Z"/>
    <path fill="var(--accent)" d="M34 687L169 549L586 634L846 423L906 488L1140 359L1500 687Z"/>
    <path fill="var(--ink)" d="M83 687L338 584L650 662L1036 451L1500 687Z"/>`
} else if(variant==='equinox'){
  orbit.innerHTML=repeat(5,i=>`<ellipse rx="${555-i*13}" ry="${137-i*8}" stroke="var(--${['berry','sea','accent','gold','ink'][i]})" stroke-width="14"/>`)
  trails.innerHTML=repeat(7,i=>`<path d="M610 ${232+i*58}H1600" stroke="var(--${['berry','sea','accent','gold','ink','accent','sea'][i]})" stroke-width="${52-i*6}"/>`)+
    repeat(6,i=>`<path d="M0 ${709-i*12}Q90 ${600-i*12} 280 ${625-i*12}" stroke="var(--sea)" stroke-width="2"/>`)
}
