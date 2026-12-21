// Perspective projection of a 72 km local patch. All coordinates in km.
// The same transform locates each catalog marker and each terrain vertex.
const vertex=`#version 300 es
precision highp float;
uniform sampler2D dem;
uniform float yaw, pitch, range, along, aspect;
out vec2 uv;
out float altitude, haze;
void main(){
  uv = vec2(gl_VertexID%257,gl_VertexID/257)/256.;
  float h = textureLod(dem,uv,0.).r;
  altitude=h*255./160.-1.4;
  vec2 p=(uv-.5)*72.-vec2(0.,along);
  float x=cos(yaw)*p.x-sin(yaw)*p.y;
  float z=sin(yaw)*p.x+cos(yaw)*p.y;
  float y=(altitude+.43)*5.;
  float depth=range-z*cos(pitch)-y*sin(pitch);
  haze=smoothstep(range+4.,range+37.,depth);
  gl_Position=vec4(x*2.25/aspect,(y*cos(pitch)-z*sin(pitch))*2.25,depth*1.01-.9,depth);
}`
const fragment=`#version 300 es
precision highp float;
uniform sampler2D surface, heat, dem;
uniform vec3 layers;
in float altitude, haze;
in vec2 uv;
out vec4 color;
void main(){
  if(texture(dem,uv).r<.006)discard;
  float tone=texture(surface,uv).r;
  vec3 ice=mix(vec3(.018,.074,.16),vec3(.91,1.,.99),smoothstep(.08,.89,tone));
  float a=clamp((altitude+.8)/.8,0.,1.);
  vec3 elev=mix(vec3(.098,.286,.682),vec3(.47,.84,.745),min(a*2.,1.));
  elev=mix(elev,vec3(.87,.95,.94),max(0.,a*2.-1.));
  float edge=abs(fract(altitude*10.+.5)-.5);
  float line=1.-smoothstep(.025,.025+max(.02,fwidth(altitude)*10.),edge);
  elev*=.64+.57*tone-.2*line;
  vec4 t=texture(heat,uv);
  vec3 thermal=mix(ice*.64,clamp(t.rgb*1.45,0.,1.),t.a);
  vec3 rgb=layers.x*ice+layers.y*elev+layers.z*thermal;
  color=vec4(mix(rgb,vec3(.03,.185,.286),haze*.9),1.);
}`

function renderer(canvas,images){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
  if(!gl)return null
  const program=gl.createProgram()
  for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,code)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const loc=name=>gl.getUniformLocation(program,name)
  images.forEach((img,i)=>{
    gl.activeTexture(gl.TEXTURE0+i)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.uniform1i(loc(['surface','dem','heat'][i]),i)
  })
  const index=new Uint32Array(256*256*6)
  for(let i=0;i<65536;i++){
    const a=i+(i>>8)
    index.set([a,a+1,a+257,a+257,a+1,a+258],i*6)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(.031,.184,.286,1)
  const uniforms=['yaw','pitch','range','along','aspect','layers'].map(loc)
  return (yaw,pitch,range,along,weights)=>{
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    ;[yaw,pitch,range,along,canvas.width/canvas.height].forEach((v,i)=>gl.uniform1f(uniforms[i],v))
    gl.uniform3fv(uniforms[5],weights)
    gl.drawElements(gl.TRIANGLES,index.length,gl.UNSIGNED_INT,0)
  }
}

export async function ridge(root,data,clock){
  const images=await Promise.all(['baghdad.webp','relief.png','radiation.webp'].map(async file=>{
    const img=new Image()
    img.src='/science/'+file
    await img.decode()
    return img
  }))
  const canvas=root.querySelector('#ridge')
  const heights=document.createElement('canvas')
  heights.width=heights.height=512
  const map=heights.getContext('2d')
  map.drawImage(images[1],0,0)
  const pixels=map.getImageData(0,0,512,512).data
  const vents=data.vents.map(([x,z,...direction])=>{
    const i=Math.floor((x/72+.5)*512)+Math.floor((z/72+.5)*512)*512
    return [x,(pixels[4*i]/160-1.4+.43)*5,z,...direction]
  })
  const render=renderer(canvas,images)
  const markers=document.createElement('canvas')
  markers.className='markers'
  markers.setAttribute('aria-hidden','true')
  canvas.after(markers)
  const ctx=markers.getContext('2d')
  const mode=root.querySelector('#viewpoint')
  const buttons=Array.from(root.querySelectorAll('[data-relief]'))
  let low=false,turn=0,layer=2,auto=true,jets=true
  const levels=[
    ['Darker','Brighter','The surface mosaic combines Cassini photographs taken under different lighting conditions.'],
    ['−800 m','0 m','Elevation relative to a smooth model of the moon. Contours are 100 meters apart.'],
    ['Weaker','Stronger','Color shows thermal emission where Cassini scanned. Gray areas have no thermal overlay.']
  ]
  function select(i){
    layer=i
    const key=root.querySelector('.scale')
    key.dataset.scale=buttons[i].dataset.relief
    key.firstElementChild.textContent=levels[i][0]
    key.lastElementChild.textContent=levels[i][1]
    root.querySelector('#layer-note').textContent=levels[i][2]
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',k===i))
  }
  if(!render){
    mode.hidden=true
    root.querySelector('figcaption').firstChild.textContent='Overhead map. Heat and jet locations are approximate. '
    root.querySelector('#plume-axes').hidden=true
    canvas.setAttribute('aria-label','Overhead relief map. Drag or use arrow keys to rotate.')
    // Apply the same elevation ramp to the non-WebGL map.
    for(let i=0;i<pixels.length;i+=4){
      const v=Math.min(1,Math.max(0,(pixels[i]/160-.6)/.8))
      pixels[i]=25+v*198
      pixels[i+1]=73+Math.min(v*282,141)+Math.max(0,v-.5)*56
      pixels[i+2]=174+v*65
    }
    map.putImageData(new ImageData(pixels,512,512),0,0)
  }
  const weights=[0,0,1]
  let zoom=0
  const player=clock(root,42,(phase,dt,playing)=>{
    const angle=phase*Math.PI*2
    if(auto){
      const i=[2,0,1][Math.floor(phase*3)%3]
      if(i!==layer)select(i)
    }
    const k=playing?1-Math.exp(-dt*4):1
    weights.forEach((v,i)=>weights[i]+=((i===layer?1:0)-v)*k)
    zoom+=((low?1:0)-zoom)*k
    const yaw=.43+turn+.65*Math.sin(angle)*(1-.8*zoom)
    const pitch=.86-.54*zoom+.06*Math.sin(angle*2)
    const range=45-29*zoom
    const along=(5+11*zoom)*Math.cos(angle)
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(1.75,devicePixelRatio)
    if(!w || !h)return
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)||markers.width!==canvas.width){
      markers.width=canvas.width=Math.round(w*d)
      markers.height=canvas.height=Math.round(h*d)
    }
    ctx.setTransform(d,0,0,d,0,0)
    ctx.clearRect(0,0,w,h)
    if(render)render(yaw,pitch,range,along,weights)
    else {
      const flat=canvas.getContext('2d')
      flat.setTransform(d,0,0,d,w*d/2,h*d/2)
      flat.rotate(yaw)
      flat.drawImage(images[0],-w,-w,2*w,2*w)
      flat.globalAlpha=weights[1]
      flat.drawImage(heights,-w,-w,2*w,2*w)
      flat.globalAlpha=weights[2]
      flat.drawImage(images[2],-w,-w,2*w,2*w)
      flat.globalAlpha=1
    }
    let id=0
    for(const [x,y,v,dx,dy,dz] of vents){
      id++
      const z=v-(render?along:0)
      const X=x*Math.cos(yaw)-z*Math.sin(yaw), Z=x*Math.sin(yaw)+z*Math.cos(yaw)
      const depth=range-Z*Math.cos(pitch)-y*Math.sin(pitch)
      if(render && depth<2)continue
      const f=render?h*1.125/depth:w/36
      const px=w/2+X*f,py=h/2+(render?Z*Math.sin(pitch)-y*Math.cos(pitch):Z)*f
      if(px<0||px>w||py<40||py>h)continue
      if(render && jets && depth>6){
        const len=3.8
        const vx=dx*Math.cos(yaw)-dz*Math.sin(yaw)
        const vz=dx*Math.sin(yaw)+dz*Math.cos(yaw)
        const endScale=1.125*h/(depth-len*(vz*Math.cos(pitch)+dy*Math.sin(pitch)))
        const ax=w/2+(X+vx*len)*endScale-px
        const ay=h/2+((Z+vz*len)*Math.sin(pitch)-(y+dy*len)*Math.cos(pitch))*endScale-py
        const glow=ctx.createLinearGradient(px,py,px+ax,py+ay)
        glow.addColorStop(0,'#98f1dc')
        glow.addColorStop(1,'#7fffe000')
        ctx.strokeStyle=glow
        ctx.lineWidth=1.5
        ctx.beginPath()
        ctx.moveTo(px,py)
        ctx.lineTo(px+ax,py+ay)
        ctx.stroke()
        ctx.fillStyle=glow
        for(let i=0;i<22;i++){
          const age=(phase*21+i*.618+id*.41)%1
          const drift=Math.sin(i*32+id)*age*.095
          ctx.fillRect(px+ax*age+ay*drift,py+ay*age-ax*drift,1.7,1.7)
        }
      }
      ctx.save()
      ctx.translate(px,py)
      ctx.strokeStyle='#082f49'
      ctx.lineWidth=1.8
      ctx.fillStyle='#def2ef'
      ctx.rotate(Math.PI/4)
      const r=w<470?3:4
      ctx.fillRect(-r,-r,2*r,2*r)
      ctx.strokeRect(-r,-r,2*r,2*r)
      ctx.restore()
    }
    canvas.dataset.ready='true'
  })
  player.drag(canvas,v=>{turn=v===null?0:turn+v})
  buttons.forEach((b,i)=>b.onclick=()=>{auto=false;select(i);player.refresh()})
  const axes=root.querySelector('#plume-axes')
  axes.onclick=()=>{
    jets=!jets
    axes.setAttribute('aria-pressed',jets)
    player.refresh()
  }
  mode.onclick=()=>{
    low=!low
    turn=0
    mode.textContent=low?'Return overhead':'Fly low'
    mode.setAttribute('aria-pressed',low)
    player.refresh()
  }
}
