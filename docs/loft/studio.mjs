import { rig, span, elevation, center } from './tabby.js'

const vertex = `#version 300 es
void main() {
  vec2 uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`
const lineArt = `#version 300 es
precision highp float;
uniform sampler2D surface;
uniform vec2 dim;
uniform float tile;
out vec4 result;
void main() {
  vec2 p=gl_FragCoord.xy/dim;
  vec4 c=texture(surface,p);
  float fill=0.,border=0.,lap=0.;
  vec2 q=mod(gl_FragCoord.xy,tile);
  if(any(lessThan(q,vec2(1.)))||any(greaterThan(q,vec2(tile-1.)))){result=vec4(0.);return;}
  for(int i=0;i<16;++i){
    float a=6.28318530718*float(i)/16.;
    vec2 off=vec2(cos(a),sin(a))/dim*tile/3.92;
    float m=texture(surface,p+.019*off).a;
    float n=texture(surface,p+.065*off).a;
    float r=texture(surface,p+.035*off).a;
    fill+=step(.085,m);
    border+=step(.085,n)+step(.085,r);
    lap+=step(.032,c.a-m)*step(.08,m);
  }
  vec3 ink=vec3(.143,.108,.154);
  if(c.a<.06){
    result=vec4(mix(vec3(1.,.994,.963),ink,smoothstep(.0,1.65,fill)),smoothstep(.0,1.6,border));
  } else {
    float edge=smoothstep(.2,2.6,16.-fill);
    vec3 color=mix(c.rgb,ink,.52*smoothstep(1.,5.2,lap));
    result=vec4(mix(color,ink,.905*edge),1.);
  }
}`

export function studio(fragment, size, columns, rows) {
  const canvas = document.createElement('canvas')
  const dim = [columns * size, rows * size]
  ;[canvas.width, canvas.height] = dim
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    preserveDrawingBuffer: true,
    premultipliedAlpha: false,
    antialias: false,
  })
  if (!gl) throw Error('The sprite renderer needs WebGL2')
  const build = (type, text) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, text)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    return s
  }
  function program(text) {
    const pg = gl.createProgram()
    gl.attachShader(pg, build(gl.VERTEX_SHADER, vertex))
    gl.attachShader(pg, build(gl.FRAGMENT_SHADER, text))
    gl.linkProgram(pg)
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pg))
    return pg
  }
  const clay = program(fragment),
    pen = program(lineArt)
  const loc = (key, pg = clay) => gl.getUniformLocation(pg, key)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ...dim, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  for (const dir of ['TEXTURE_MIN_FILTER', 'TEXTURE_MAG_FILTER'])
    gl.texParameteri(gl.TEXTURE_2D, gl[dir], gl.LINEAR)
  for (const dir of ['TEXTURE_WRAP_S', 'TEXTURE_WRAP_T'])
    gl.texParameteri(gl.TEXTURE_2D, gl[dir], gl.CLAMP_TO_EDGE)
  const board = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, board)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('No sprite buffer')
  return (shots) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, board)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(clay)
    gl.uniform4f(loc('camera'), span, elevation, center, size)
    shots.forEach(([key, index, d], i) => {
      const { points, axes, lid, open, ear, ball } = rig(key, index, d)
      const x = (i % columns) * size,
        y = (rows - 1 - Math.floor(i / columns)) * size
      gl.viewport(x, y, size, size)
      gl.uniform2f(loc('origin'), x, y)
      gl.uniform3fv(loc('j[0]'), points.flat())
      gl.uniform3fv(loc('axis[0]'), axes.flat())
      gl.uniform4f(loc('expression'), lid, open, ear, ball)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, ...dim)
    gl.useProgram(pen)
    gl.uniform1f(loc('tile', pen), size)
    gl.uniform2fv(loc('dim', pen), dim)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error('GPU drawing failed')
    return canvas
  }
}
