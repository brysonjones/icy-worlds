import { cycle, interval, midpoint, start, sample, mix, smooth, flightOverlay } from './tour.js'
import { inspector } from './probe.js'

// Orthographic ray/sphere intersection. Both layers use the same surface coordinates.
const fragment = `#version 300 es
precision highp float;
uniform sampler2D surface, infrared;
uniform float yaw, pitch, zoom, size;
uniform float blend;
out vec4 color;
void main(){
  vec2 disk = (gl_FragCoord.xy / size - .5) / .455;
  float alpha = clamp((min(1.085,zoom)-length(disk))*.455*size,0.,1.);
  if (alpha <= 0.) discard;
  vec2 p = disk / zoom;
  vec3 n = vec3(p, sqrt(max(0.,1.-dot(p,p))));
  float c=cos(pitch), s=sin(pitch);
  vec3 v=vec3(n.x,c*n.y+s*n.z,c*n.z-s*n.y);
  vec2 uv=vec2(.5+(atan(v.x,v.z)+yaw)/6.2831853,.5-asin(clamp(v.y,-1.,1.))/3.14159265);
  vec2 dx=dFdx(uv), dy=dFdy(uv);
  dx.x-=round(dx.x);
  dy.x-=round(dy.x);
  float light=dot(n,normalize(vec3(-.78,.54,.55)));
  float rim=pow(1.-n.z,3.);
  vec3 rgb=vec3(0.);
  if (blend<1.) {
    vec3 map=textureGrad(surface,uv,dx,dy).rgb;
    // A cool print tint with simulated directional lighting. No inferred elevation.
    float albedo=clamp((map.r-.43)*1.62+.65,.08,1.15);
    float sun=smoothstep(-.5,.95,light);
    vec3 ice=mix(vec3(.042,.14,.22),vec3(.67,.96,1.),sun);
    ice+=vec3(.29,.07,.025)*pow(sun,3.);
    rgb=ice*albedo*1.4+vec3(.08,.13,.15)*rim;
  }
  if (blend>0.) {
    vec3 ir=textureGrad(infrared,uv,dx,dy).rgb;
    rgb=mix(rgb,ir*(.78+.22*n.z),blend);
  }
  color=vec4(rgb*alpha,alpha);
}`
function webgl(gl) {
  const program=gl.createProgram()
  function compile(type, source) {
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  compile(gl.VERTEX_SHADER,`#version 300 es
  void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }`)
  compile(gl.FRAGMENT_SHADER,fragment)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const loc=Object.fromEntries(['pitch','yaw','size','zoom','blend'].map(k=>[k, gl.getUniformLocation(program,k)]))
  const textures=new Map()
  gl.uniform1i(gl.getUniformLocation(program,'infrared'),1)
  function bind(img,unit) {
    gl.activeTexture(unit)
    if (!textures.has(img)) {
      const tex=gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D,tex)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
      gl.generateMipmap(gl.TEXTURE_2D)
      textures.set(img,tex)
    }
    gl.bindTexture(gl.TEXTURE_2D,textures.get(img))
  }
  return (maps,state)=>{
    bind(maps.visible,gl.TEXTURE0)
    bind(maps.infrared || maps.visible,gl.TEXTURE1)
    gl.viewport(0,0,state.size,state.size)
    gl.clear(gl.COLOR_BUFFER_BIT)
    for (const key in loc) gl.uniform1f(loc[key],state[key])
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}

// Keep the map operable without WebGL, at reduced resolution.
function software(canvas) {
  const ctx=canvas.getContext('2d')
  const cache=new Map()
  function read(img) {
    if (!cache.has(img)) {
      const temp=document.createElement('canvas')
      temp.width=1536
      temp.height=768
      const c=temp.getContext('2d')
      c.drawImage(img,0,0,1536,768)
      cache.set(img,c.getImageData(0,0,1536,768).data)
    }
    return cache.get(img)
  }
  return (maps,{size,yaw,pitch,zoom,blend})=>{
    const pixels=read(maps.visible)
    const ir=read(maps.infrared || maps.visible)
    const frame=ctx.createImageData(size,size)
    const c=Math.cos(pitch),s=Math.sin(pitch)
    for(let i=0;i<size*size;i++){
      const x=((i%size+.5)/size-.5)/(.455*zoom)
      const y=(.5-(Math.floor(i/size)+.5)/size)/(.455*zoom)
      const d=x*x+y*y
      if(d>Math.min(1, (1.085/zoom)**2))continue
      const z=Math.sqrt(1-d)
      const u=.5+(Math.atan2(x,c*z-s*y)+yaw)/(2*Math.PI)
      const v=.5-Math.asin(c*y+s*z)/Math.PI
      const k=4*(Math.min(767,Math.floor(v*768))*1536+Math.floor((u-Math.floor(u))*1536))
      const light=Math.max(.1,Math.min(1,(-.78*x+.54*y+.55*z+.45)/1.4))
      const value=pixels[k]*2
      const shade=(.78+.22*z)*blend
      frame.data[4*i]=value*light*.96*(1-blend)+ir[k]*shade
      frame.data[4*i+1]=value*(.12+light*.86)*(1-blend)+ir[k+1]*shade
      frame.data[4*i+2]=value*(.22+light*.8)*(1-blend)+ir[k+2]*shade
      frame.data[4*i+3]=255
    }
    ctx.putImageData(frame,0,0)
  }
}

export function initGlobe(canvas) {
  const gl=canvas.getContext('webgl2',{depth:false,antialias:false})
  let draw=gl ? webgl(gl) : software(canvas)
  const overlay=flightOverlay()
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const play=document.querySelector('#play')
  const scrub=document.querySelector('#scrub')
  const buttons=document.querySelectorAll('[data-layer]')
  const label=document.querySelector('#map-note')
  const state={blend:0,zoom:.9}
  let seconds=start, playing=!motion.matches, visible=true
  let last=0, frame, drag, lost=false, rejoin, desired, failed, width=canvas.clientWidth
  const maps={}, loading={}

  // Move the camera between encounters and keep both layers registered.
  function follow(pass) {
    for(const key of ['yaw','pitch']) state[key]=pass[key]
    const phase=(seconds-start+interval)%interval
    state.blend=maps.infrared ? smooth((phase-5.5)/2.5)*(1-smooth((phase-14.5)/2.5)) : 0
    if (rejoin) {
      const weight=1-smooth(rejoin.age/1.4)
      for (const key of ['yaw','pitch','blend']) {
        state[key]+=rejoin[key]*weight
      }
      if (!weight) rejoin=null
    }
  }
  follow(sample(seconds))

  function describe() {
    const name=state.blend>=.5?'infrared':'visible'
    if(canvas.dataset.map!==name) {
      canvas.dataset.map=name
      for (const b of buttons) b.setAttribute('aria-pressed',String(b.dataset.layer===name))
    }
    const note=failed?'Map unavailable. Select the layer to retry.':
      state.blend>.01 && state.blend<.99?'Camera + infrared · Blended view':
      name==='visible'?'Camera mosaic · Ice tint and lighting added':'False color · Red highlights fresher ice, not heat'
    if (label.textContent!==note) label.textContent=note
  }

  function update(){
    if (!frame && !lost && maps.visible && visible && !document.hidden) frame=requestAnimationFrame(render)
  }
  function render(now) {
    frame=0
    if (!visible || document.hidden || lost || !width) return
    // Cap the software path on low-power devices and never catch up after a hidden tab.
    if (playing && last && now-last<(gl?15:75)) return update()
    const delta=last ? Math.min(.25,(now-last)/1000) : 0
    last=now
    if (playing) seconds=(seconds+delta)%cycle
    const pass=sample(seconds)
    if (playing) {
      if (rejoin) rejoin.age+=delta
      follow(pass)
    }
    const size=Math.round(Math.min(gl?(playing?1050:1440):(playing?300:460), width*devicePixelRatio))
    if (canvas.width!==size || canvas.height!==size) canvas.width=canvas.height=size
    state.size=size
    draw(maps,state)
    describe()
    overlay(pass,state,width)
    if (playing) update()
  }
  function playback() {
    last=0
    play.toggleAttribute('data-paused',!playing)
    const title=playing?'Pause tour':'Play tour'
    play.setAttribute('aria-label',title)
    play.title=title
    update()
  }
  function pause() {
    const wasPlaying=playing
    playing=false
    rejoin=null
    playback()
    return wasPlaying
  }
  function resume() {
    desired=null
    const manual={...state}
    follow(sample(seconds))
    rejoin={age:0}
    for (const key of ['yaw','pitch','blend']) rejoin[key]=manual[key]-state[key]
    rejoin.yaw=Math.atan2(Math.sin(rejoin.yaw),Math.cos(rejoin.yaw))
    playing=true
    playback()
  }
  playback()
  inspector(document.querySelector('#viewer'),pause,resume)
  play.onclick=()=>playing?pause():resume()
  motion.addEventListener('change',()=>{ if(motion.matches) pause() })
  function seek(time) {
    seconds=time%cycle
    desired=null
    rejoin=null
    follow(sample(seconds))
    last=0
    update()
  }
  canvas.addEventListener('encounter',({detail})=>{
    pause()
    state.zoom=.9
    seek(detail*interval+midpoint)
  })
  scrub.oninput=()=>{
    pause()
    seek(Math.floor(seconds/interval)*interval+Number(scrub.value)/1000)
  }
  document.querySelector('#skip').onclick=()=>seek((Math.floor(seconds/interval)+1)*interval+start)
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true})
  canvas.addEventListener('webglcontextrestored',()=>{draw=webgl(gl);lost=false;last=0;update()})
  new ResizeObserver(()=>{width=canvas.clientWidth;update()}).observe(canvas)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;last=0;update()}).observe(canvas)
  document.addEventListener('visibilitychange',()=>{last=0;update()})

  async function load(name) {
    if (maps[name]) return true
    if (!loading[name]) {
      const img=new Image()
      img.src='/'+name+'.webp'
      loading[name]=img.decode().then(()=>{
        maps[name]=img
        update()
        return true
      }).catch(()=>{
        delete loading[name]
        return false
      })
    }
    return loading[name]
  }
  async function layer(name) {
    pause()
    desired=name
    const ok=await load('visible') && await load(name)
    if (desired!==name) return
    failed=!ok
    if (ok) state.blend=name==='infrared'?1:0
    else label.textContent='Map unavailable. Select the layer to retry.'
    update()
  }
  for(const button of buttons) button.onclick=()=>layer(button.dataset.layer)
  load('visible').then(ok=>{
    if (ok) load('infrared')
    else label.textContent='Map unavailable. Select the layer to retry.'
  })

  function move(dx,dy){
    if (playing) pause()
    state.yaw-=dx/state.zoom
    state.pitch=Math.min(Math.PI/2,Math.max(-Math.PI/2,state.pitch+dy/state.zoom))
    update()
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary)return
    pause()
    canvas.setPointerCapture(e.pointerId)
    drag=e
  })
  canvas.addEventListener('pointermove',e=>{
    if(drag?.pointerId!==e.pointerId)return
    const scale=2.6/width
    move((e.clientX-drag.clientX)*scale,(e.clientY-drag.clientY)*scale)
    drag=e
  })
  canvas.addEventListener('lostpointercapture',()=>{drag=null})
  function control(action){
    pause()
    if(action==='reset') { state.zoom=.9; seek(start) }
    else state.zoom=Math.max(.55,Math.min(3,state.zoom*(action==='in'?1.25:.8)))
    update()
  }
  canvas.addEventListener('globe-control',e=>control(e.detail))
  canvas.addEventListener('keydown',e=>{
    const delta={ArrowRight:[.2,0],ArrowLeft:[-.2,0],ArrowUp:[0,-.2],ArrowDown:[0,.2]}[e.key]
    const cmd={'+':'in','=':'in','-':'out','0':'reset',Home:'reset'}[e.key]
    if(delta)move(...delta)
    else if(cmd)control(cmd)
    else return
    e.preventDefault()
  })
}
