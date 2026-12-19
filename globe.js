// Orthographic ray/sphere intersection. Only redraw on input, resize or a new map.
const fragment = `#version 300 es
precision highp float;
uniform sampler2D surface;
uniform float yaw, pitch, zoom, size;
uniform bool infrared;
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
  vec3 map=textureGrad(surface,uv,vec2(dFdx(uv.x)-round(dFdx(uv.x)),dFdx(uv.y)),vec2(dFdy(uv.x)-round(dFdy(uv.x)),dFdy(uv.y))).rgb;
  float light=dot(n,normalize(vec3(-.78,.54,.55)));
  float rim=pow(1.-n.z,3.);
  vec3 rgb;
  if (infrared) {
    rgb=map*(.78+.22*n.z);
  } else {
    // A cool print tint with simulated directional lighting. No inferred elevation.
    float albedo=clamp((map.r-.43)*1.62+.65,.08,1.15);
    float sun=smoothstep(-.5,.95,light);
    vec3 ice=mix(vec3(.042,.14,.22),vec3(.67,.96,1.),sun);
    ice+=vec3(.29,.07,.025)*pow(sun,3.);
    rgb=ice*albedo*1.4+vec3(.08,.13,.15)*rim;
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
  const loc=Object.fromEntries(['pitch','yaw','size','zoom','infrared'].map(k=>[k, gl.getUniformLocation(program,k)]))
  const textures=new Map()
  return (img,infrared,state)=>{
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
    gl.viewport(0,0,state.size,state.size)
    gl.clear(gl.COLOR_BUFFER_BIT)
    for (const key in loc) {
      if(key==='infrared') gl.uniform1i(loc[key],infrared)
      else gl.uniform1f(loc[key],state[key])
    }
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}

// Keep the map operable without WebGL, at reduced resolution.
function software(canvas) {
  const ctx=canvas.getContext('2d')
  let previous, pixels
  return (img,infrared,{size,yaw,pitch,zoom})=>{
    if(previous!==img) {
      const temp=document.createElement('canvas')
      temp.width=1536
      temp.height=768
      const c=temp.getContext('2d')
      c.drawImage(img,0,0,1536,768)
      pixels=c.getImageData(0,0,1536,768).data
      previous=img
    }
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
      for (let j=0;j<3;j++) frame.data[4*i+j]=infrared ? pixels[k+j]*(.78+.22*z) :
        pixels[k]*2*[light*.96,.12+light*.86,.22+light*.8][j]
      frame.data[4*i+3]=255
    }
    ctx.putImageData(frame,0,0)
  }
}

export function initGlobe(canvas) {
  const gl=canvas.getContext('webgl2',{depth:false,antialias:false})
  let draw=gl ? webgl(gl) : software(canvas)
  const initial={yaw:-1.36,pitch:-.56,zoom:1}
  const state={...initial}
  const maps={}
  const label=document.querySelector('#map-note')
  let current,drag,frame,requested
  function update(){
    if(frame || !current)return
    frame=requestAnimationFrame(()=>{
      frame=0
      const size=Math.round(Math.min(gl?1440:460, canvas.clientWidth*devicePixelRatio))
      if (!size)return
      if(canvas.width!==size || canvas.height!==size) canvas.width=canvas.height=size
      state.size=size
      draw(maps[current],current==='infrared',state)
      canvas.dataset.map=current
    })
  }
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault())
  canvas.addEventListener('webglcontextrestored',()=>{draw=webgl(gl);update()})
  new ResizeObserver(update).observe(canvas)
  const buttons=document.querySelectorAll('[data-layer]')
  async function layer(name) {
    requested=name
    if(!maps[name]){
      maps[name]=new Image()
      maps[name].src='/'+name+'.webp'
    }
    try { await maps[name].decode() }
    catch {
      delete maps[name]
      if(requested===name)label.textContent='Map unavailable. Select the layer to retry.'
      return
    }
    if (requested!==name)return
    current=name
    for(const b of buttons) b.setAttribute('aria-pressed',String(b.dataset.layer===name))
    label.textContent=name==='visible'?'Camera mosaic · Ice tint and lighting added':'False color · Red highlights fresher ice, not heat'
    update()
  }
  for(const b of buttons)b.addEventListener('click',()=>layer(b.dataset.layer))
  layer('visible')
  function move(dx,dy){
    state.yaw-=dx/state.zoom
    state.pitch=Math.min(Math.PI/2,Math.max(-Math.PI/2,state.pitch+dy/state.zoom))
    update()
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary)return
    canvas.setPointerCapture(e.pointerId)
    drag=e
  })
  canvas.addEventListener('pointermove',e=>{
    if(drag?.pointerId!==e.pointerId)return
    const scale=2.6/canvas.clientWidth
    move((e.clientX-drag.clientX)*scale,(e.clientY-drag.clientY)*scale)
    drag=e
  })
  canvas.addEventListener('lostpointercapture',()=>{drag=null})
  function control(action){
    if(action==='reset')Object.assign(state,initial)
    else state.zoom=Math.max(.7,Math.min(3,state.zoom*(action==='in'?1.25:.8)))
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
