// End grain of a log, drawn in a fragment shader so it stays sharp at any zoom.
const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 res, center, focal, light; uniform float scale, frost, band, bandOn;
out vec4 o;
float h1(float n){ return fract(sin(n*91.345)*47453.545); }
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.03+17.; a*=.5; } return s; }
float crack(float ang, float a, float r, float w, float from, float to){
  float d=abs(mod(ang-a+3.14159,6.28318)-3.14159)*r + (n2(vec2(r*22.,a*9.))-.5)*.012;
  float width=w*smoothstep(from,from+.12,r)*(1.-smoothstep(to-.3,to,r));
  return (1.-smoothstep(width*.35,width+.0012,d))*step(.0007,width); }
void main(){
  vec2 p=(gl_FragCoord.xy-center)/scale+focal;
  float r0=length(p); vec2 d=p/max(r0,1e-4); float ang=atan(p.y,p.x);
  float wob=(n2(d*1.5+3.)-.5)*.17+(n2(d*4.2+9.)-.5)*.05;
  float r=r0*(1.+wob*smoothstep(0.,.7,r0))+(fbm(p*3.5)-.5)*.022;
  float inner=.925+(n2(d*11.)-.5)*.02, edge=1.+(n2(d*17.)-.5)*.055+(n2(d*50.)-.5)*.02;
  // growth rings: slow summer wood darkens, then the line ends sharply
  float w=r+.02*sin(r*21.)+.009*sin(r*57.+1.7); float ph=w*44., f=fract(ph), id=floor(ph);
  float late=smoothstep(.25,.9,f)*(1.-smoothstep(.93,1.,f))*(.5+.5*h1(id));
  float fine=n2(p*150.)*.6+n2(p*390.)*.4;
  float rays=n2(vec2(ang*95.,r*5.));
  vec3 heart=mix(vec3(.30,.135,.065),vec3(.45,.225,.11),fbm(p*5.));
  vec3 sap=mix(vec3(.70,.48,.28),vec3(.80,.60,.38),fbm(p*4.+5.));
  vec3 col=mix(heart,sap,smoothstep(.56,.70,r+(fbm(d*3.)-.5)*.06));
  col*=1.-.48*late; col*=.80+.34*fine; col*=.93+.13*rays;
  float height=-late*.7+fine*.55;
  float barkN=fbm(vec2(ang*30.,r*34.))+.35*n2(p*70.);
  float bark=smoothstep(inner-.004,inner+.006,r);
  col=mix(col,mix(vec3(.075,.042,.027),vec3(.33,.20,.125),barkN*barkN*1.15),bark); height=mix(height,barkN*3.,bark);
  col*=1.-.55*smoothstep(.02,0.,abs(r-inner));
  float ck=max(max(crack(ang,3.14159,r,.013,.03,.66),crack(ang,.75,r,.009,.05,.62)),crack(ang,-1.25,r,.007,.02,.5));
  col=mix(col,vec3(.045,.02,.012),ck*(1.-bark)); height-=ck*2.;
  vec2 g=vec2(dFdx(height),dFdy(height)); vec2 uv=gl_FragCoord.xy/res; vec2 toL=light-uv;
  col*=clamp(1.+dot(g,normalize(toL+1e-4))*-1.15,.45,1.7);
  float fr=smoothstep(.42,.78,fbm(p*9.)*.62+fbm(p*31.)*.25+.42*smoothstep(.72,1.02,r));
  vec2 q=p*190., c=floor(q); float s=h2(c);
  float spark=smoothstep(.2,.0,length(fract(q)-.5+(vec2(h2(c+7.),h2(c+3.))-.5)*.5))*step(.82,s)*(s-.7)*2.6;
  float vein=1.-abs(2.*fbm(p*26.)-1.);
  col=mix(col,vec3(.62,.75,.79)*(.55+.62*pow(vein,3.)+.35*fbm(p*85.))+spark,fr*frost*.66);
  col*=mix(1.,mix(.34,1.,smoothstep(.27,.1,abs(r-band))),bandOn);
  col*=1.28-.85*length(toL*vec2(res.x/res.y*.62,1.));
  vec3 bench=vec3(.052,.030,.019)*(.8+.5*n2(vec2(gl_FragCoord.x*.004,gl_FragCoord.y*.12)));
  bench*=1.-.8*smoothstep(1.35,1.,r0);
  o=vec4(pow(max(mix(col,bench,smoothstep(edge-.004,edge+.004,r)),0.),vec3(.92)),1.);
}`;

const STEPS = [ // zoom, focal radius, frost, lit band (centre, strength)
  { z: 1, f: 0, frost: 0.25, band: 0.5, on: 0 },
  { z: 3.3, f: 0.9, frost: 1, band: 0.98, on: 0.75 },
  { z: 3.0, f: 0.7, frost: 0.12, band: 0.76, on: 0.75 },
  { z: 2.5, f: 0.05, frost: 0, band: 0.12, on: 0.55 },
];

export function startWood(canvas, section) {
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power' });
  if (!gl) { canvas.remove(); return; }
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['res', 'center', 'focal', 'light', 'scale', 'frost', 'band', 'bandOn'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = 0, goal = 0, lx = 0.24, ly = 0.78, gx = lx, gy = ly, raf = 0, visible = false, last = 0;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, innerWidth < 900 ? 1.5 : 1.25);
    const cw = Math.round(canvas.clientWidth * dpr), ch = Math.round(canvas.clientHeight * dpr);
    if (cw && ch && (canvas.width !== cw || canvas.height !== ch)) { canvas.width = cw; canvas.height = ch; }
    wake();
  }
  function read() { goal = Math.max(0, Math.min(3, -section.getBoundingClientRect().top / innerHeight)); wake(); }
  function wake() { if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    const k = calm ? 1 : 1 - Math.exp(-Math.max(0, Math.min(now - last, 60)) / 110); last = now;
    t += (goal - t) * k; lx += (gx - lx) * k; ly += (gy - ly) * k;
    draw();
    const busy = Math.abs(goal - t) > 0.0008 || Math.abs(gx - lx) + Math.abs(gy - ly) > 0.002;
    raf = busy && visible ? requestAnimationFrame(frame) : 0;
  }
  function draw() {
    const i = Math.min(2, Math.floor(t)), x = t - i, e = x * x * (3 - 2 * x), A = STEPS[i], B = STEPS[i + 1];
    const m = (key) => A[key] + (B[key] - A[key]) * e;
    const W = canvas.width, H = canvas.height, wide = W > H, dir = 2.45, f = m('f');
    gl.viewport(0, 0, W, H);
    gl.uniform2f(u.res, W, H);
    gl.uniform2f(u.center, wide ? W * 0.3 : W * 0.5, wide ? H * 0.5 : H * 0.7);
    gl.uniform2f(u.focal, Math.cos(dir) * f, Math.sin(dir) * f);
    gl.uniform2f(u.light, lx, ly);
    gl.uniform1f(u.scale, (wide ? Math.min(H * 0.47, W * 0.33) : Math.min(W * 0.52, H * 0.3)) * A.z * Math.pow(B.z / A.z, e));
    gl.uniform1f(u.frost, m('frost')); gl.uniform1f(u.band, m('band')); gl.uniform1f(u.bandOn, m('on'));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) read(); }).observe(section);
  addEventListener('scroll', () => visible && read(), { passive: true });
  if (!calm && matchMedia('(hover: hover)').matches) section.addEventListener('pointermove', (e) => { gx = e.clientX / innerWidth; gy = 1 - e.clientY / innerHeight; wake(); });
  canvas.addEventListener('webglcontextlost', () => canvas.remove());
  resize();
}
