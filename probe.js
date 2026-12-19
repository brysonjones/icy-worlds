// NASA VTAD Cassini mesh, repacked by scripts/flight.py.
// Local +Y points toward the dish. The display attitude is illustrative.
const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float material;
uniform vec3 angles;
uniform float radius;
out vec3 n;
flat out int id;
void main() {
  vec3 c = cos(angles), s = sin(angles);
  mat3 yaw = mat3(c.x,0,-s.x, 0,1,0, s.x,0,c.x);
  mat3 pitch = mat3(1,0,0, 0,c.y,s.y, 0,-s.y,c.y);
  mat3 roll = mat3(c.z,s.z,0, -s.z,c.z,0, 0,0,1);
  mat3 rot = roll * pitch * yaw;
  vec3 p = rot * (position / 1000.);
  gl_Position = vec4(p.xy / radius,-p.z / 16.,1.);
  n = rot * normal;
  id = int(material);
}`

const fragment = `#version 300 es
precision highp float;
in vec3 n;
flat in int id;
out vec4 color;
void main() {
  vec3 N = normalize(n);
  if (N.z < 0.) N *= -1.;
  vec3 L = normalize(vec3(-.55,.8,.45));
  // Flat bands of Glacier ink preserve the poster's shapes at every angle.
  float light = dot(N,L);
  vec3 navy = vec3(.031,.184,.286);
  vec3 teal = vec3(0.,.435,.451);
  vec3 mint = vec3(.471,.839,.745);
  vec3 blue = vec3(.098,.286,.682);
  vec3 iris = vec3(.404,.451,.812);
  vec3 paper = vec3(.87,.95,.94);
  vec3 rgb = light>.35 ? mint : teal;
  if (id==3) rgb = light>.17 ? paper : (light>-.15 ? mint : iris);
  if (id==2 || id==4) rgb = light>.68 ? mint : (light>.02 ? blue : navy);
  if (id==1 || id==5 || id==6 || id==8) rgb = light>.62 ? teal : navy;
  if (N.z<.15) rgb=navy;
  color = vec4(rgb,1.);
}`

let asset
function renderer(gl, data) {
  const program = gl.createProgram()
  for (const [type, code] of [[gl.VERTEX_SHADER,vertex], [gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader,code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const count = new DataView(data).getUint32(0,true)
  const faces = new Uint16Array(data,4+count*10)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(data,4,10*count),gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,faces,gl.STATIC_DRAW)
  for (const i of [0,1,2]) gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(0,3,gl.SHORT,false,10,0)
  gl.vertexAttribPointer(1,3,gl.BYTE,true,10,6)
  gl.vertexAttribPointer(2,1,gl.UNSIGNED_BYTE,false,10,9)
  const angles = gl.getUniformLocation(program,'angles')
  const radius = gl.getUniformLocation(program,'radius')
  gl.enable(gl.DEPTH_TEST)
  return (yaw,pitch,roll,scale) => {
    const canvas = gl.canvas
    const size = Math.min(1400,Math.round(canvas.clientWidth*Math.max(1.5,devicePixelRatio)))
    if (!size) return
    if (canvas.width !== size) canvas.width = canvas.height = size
    gl.viewport(0,0,size,size)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.uniform3f(angles,yaw,pitch,roll)
    gl.uniform1f(radius,scale)
    gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0)
  }
}

function probe(canvas) {
  const gl = canvas.getContext('webgl2',{antialias:true,alpha:true})
  let draw, last
  function load() {
    if (!gl) { canvas.dataset.ready='false'; return }
    asset ??= fetch('/cassini.bin').then(r => {
      if (!r.ok) throw Error(r.status)
      return r.arrayBuffer()
    })
    asset.then(data => {
      draw = renderer(gl,data)
      if (last) draw(...last)
      canvas.dataset.ready='true'
    }).catch(() => { canvas.dataset.ready='false' })
  }
  load()
  canvas.addEventListener('webglcontextlost',event=>event.preventDefault())
  canvas.addEventListener('webglcontextrestored',load)
  return (...args) => {
    last=args
    draw?.(...args)
  }
}

export function inspector(dialog, pause, resume) {
  const canvas=dialog.querySelector('canvas')
  let draw, drag, playing
  let scale=11.6
  const render=()=>draw?.(yaw,pitch,-.48,scale)
  const [outButton,inButton]=dialog.querySelectorAll('.zoom-model button')
  function zoom(factor) {
    scale=Math.min(11.6,Math.max(3.45,scale*factor))
    render()
  }
  outButton.onclick=()=>zoom(1.4)
  inButton.onclick=()=>zoom(1/1.4)
  let yaw=.58, pitch=.43
  function move(x,y) {
    yaw+=x
    pitch=Math.min(1.53,Math.max(-1.53,pitch+y))
    render()
  }
  document.querySelector('#inspect').onclick=()=>{
    playing=pause()
    dialog.showModal()
    draw ??= probe(canvas)
    render()
  }
  new ResizeObserver(render).observe(canvas)
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>{ if (playing) resume() })
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId)
    drag=e
  })
  canvas.addEventListener('pointermove',e=>{
    if (drag?.pointerId!==e.pointerId) return
    move((e.clientX-drag.clientX)*.012,(e.clientY-drag.clientY)*.012)
    drag=e
  })
  canvas.addEventListener('lostpointercapture',()=>{drag=null})
  canvas.addEventListener('keydown',e=>{
    if (e.key==='+' || e.key==='=') zoom(1/1.4)
    if (e.key==='-') zoom(1.4)
    const delta={ArrowRight:[.2,0],ArrowLeft:[-.2,0],ArrowDown:[0,.2],ArrowUp:[0,-.2]}[e.key]
    if (delta) { e.preventDefault(); move(...delta) }
  })
}
