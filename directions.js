const ink='var(--ink)', paper='var(--paper)', red='var(--accent)', sea='var(--sea)', gold='var(--gold)', berry='var(--berry)'
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const disk=(x,y,r,color,alpha=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${alpha}"/>`
const ring=(x,y,r,h,angle,color,width)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${h}" transform="rotate(${angle} ${x} ${y})" fill="none" stroke="${color}" stroke-width="${width}"/>`
const star=(x,y,r,color)=>`<path d="M0 -1 Q0 0 .76 0Q0 0 0 1Q0 0 -.76 0Q0 0 0 -1" transform="translate(${x} ${y}) scale(${r})" fill="${color}"/>`
const dash=(x,y,w,color,tip)=>`<path d="M${x} ${y}H450" stroke="${color}" stroke-width="${w}"/>${disk(x,y,w*.53,tip)}`
const stars=repeat(32,i=>disk(10+i*127%383,10+i*i*27%381,(i%3+1)*.65,ink,.6))
const ship=`<path d="M-25 0Q-19-4 7-4L25-11V11L7 4Q-19 4-25 0" fill="${paper}"/><path d="M-14 0H7" stroke="${red}" stroke-width="2.5" stroke-dasharray="2 3"/>`
const options=[
  ['Transit','Warm paper, bold trails and overlapping inks. Closest to the JPL poster.',
    `${dash(130,35,2,sea,red)}${dash(62,54,12,gold,berry)}${dash(97,68,8,red,sea)}
     ${disk(90,107,26,red)}${disk(90,107,18,sea)}
     ${dash(24,146,3,red,berry)}${dash(38,168,12,sea,gold)}
     ${disk(0,254,72,gold)}${disk(45,241,59,red,.87)}
     ${disk(201,217,134,sea,.95)}${disk(191,219,117,'#005f57',.66)}
     ${ring(201,217,238,41,-52,red,28)}${ring(201,217,238,37,-52,berry,14)}
     ${disk(395,186,104,berry,.82)}
     <g opacity=".78">${dash(192,190,3,gold,red)}${dash(161,231,8,red,gold)}${dash(223,264,4,gold,sea)}</g>
     <g transform="translate(185 190)">${ship}</g><g transform="translate(135 231) scale(1.5)">${ship}</g><g transform="translate(213 264) scale(.75)">${ship}</g>
     ${dash(33,334,6,red,berry)}${dash(76,348,13,gold,sea)}${dash(16,370,3,sea,red)}${disk(301,351,32,berry,.85)}${dash(145,389,4,red,sea)}`],
  ['Eclipse','Midnight blue, luminous ice and a coral accent. Strongest contrast for the globe.',
    `${stars}${star(60,115,15,gold)}${star(305,55,8,ink)}
     ${repeat(12,i=>ring(227,230,140+6*i,140+6*i,0,i%3?sea:berry,1-i*.05))}
     ${disk(227,230,140,sea)}${disk(235,249,145,paper)}
     ${disk(322,124,30,red)}${ring(322,124,55,10,-30,gold,4)}
     ${star(139,121,29,ink)}${star(251,281,12,red)}
     ${ring(196,220,310,38,-25,sea,1.8)}${ring(196,220,310,44,-25,ink,1)}
     ${disk(117,299,10,red)}${disk(335,109,5,ink)}
     ${dash(283,361,6,sea,red)}${dash(327,375,2,ink,gold)}`],
  ['Glacier','Cobalt, sea glass and sharp silhouettes. A cool field guide to the ice.',
    `${disk(200,181,133,gold)}${disk(200,181,111,sea,.68)}
     ${ring(200,181,214,51,-31,red,6)}${ring(200,181,223,56,-31,berry,2)}
     ${disk(88,80,34,red)}${star(317,46,14,sea)}
     ${repeat(7,i=>dash(30+9*i,120+15*i,1.6,paper,sea))}
     <path d="M0 252L65 193L98 221L157 153L212 244L251 201L263 208L311 143L400 216V400H0" fill="${paper}"/>
     <path d="M0 304L65 193L52 258L98 221L81 287L157 153L146 265L185 225L212 244L178 310L311 143L293 241L400 216V400H0" fill="${berry}"/>
     <path d="M0 289L67 228L111 323L186 260L201 301L318 218L332 226L400 182V400H0" fill="${red}"/>
     <path d="M0 320L101 371L209 306L146 381L400 253V400H0" fill="${ink}"/>
     ${dash(180,383,3,sea,paper)}${dash(252,373,6,gold,sea)}`],
  ['Equinox','Plum, apricot and layered arcs. A warmer, more theatrical night sky.',
    `${stars}${star(332,63,18,gold)}${star(89,79,10,sea)}
     ${repeat(7,i=>disk(192,243,162-i*17,[berry,sea,red,gold,ink,sea,red][i]))}
     ${repeat(9,i=>`<path d="M0 ${230+i*17}H400" stroke="${paper}" stroke-width="${2+i*1.5}"/>`)}
     ${disk(255,171,87,paper)}${disk(246,164,74,'#542244')}${ring(255,171,167,29,-25,ink,9)}${ring(255,171,182,37,-25,gold,3)}
     ${disk(104,265,29,ink)}${disk(111,261,23,red)}
     ${ring(116,621,336,300,0,paper,65)}
     ${disk(116,621,324,paper)}
     ${repeat(5,i=>ring(116,621,320-i*10,320-i*10,0,i%2?red:sea,1.5))}
     ${star(225,373,16,ink)}`]
]
document.querySelector('.gallery').innerHTML=options.map(([name,copy,art],i)=>{
  const id=name.toLowerCase()
  return `<a class="option" data-theme="${id}" href="/?theme=${id}">
    <svg class="print" viewBox="0 0 400 562" aria-hidden="true">
      <svg width="400" height="410" overflow="hidden">${art}</svg>
      <g text-anchor="middle" fill="currentColor">
        <text x="200" y="436" font-size="15" letter-spacing="4" font-weight="900" fill="${red}">0${i+1} / ENCELADUS</text>
        <text x="200" y="518" font-family="var(--display)" font-size="85" font-weight="400" textLength="354" lengthAdjust="spacingAndGlyphs">ICY WORLDS</text>
        <path d="M23 531H377" stroke="currentColor" stroke-width="1.5"/>
        <text x="200" y="550" font-size="12" letter-spacing="3" font-weight="850">SATURN • CASSINI • 2005–2015</text>
      </g>
    </svg>
    <div class="swatches">${[paper,ink,red,sea,gold,berry].map(c=>'<i style="background:'+c+'"></i>').join('')}</div>
    <h3>0${i+1} &nbsp; ${name}</h3><p>${copy}</p></a>`
}).join('')
