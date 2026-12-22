// Scroll-driven zoom into a real photograph of an oak log (5184 px wide original).
// A small version shows first; the full-resolution one replaces it as soon as it has loaded.
const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 res, center, focal, light; uniform float scale, turn, frost, band, bandOn, sharp;
uniform sampler2D low, high, depth;
out vec4 o;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.03+17.; a*=.5; } return s; }
void main(){
  vec2 q=(gl_FragCoord.xy-center)/scale; float cs=cos(turn), sn=sin(turn);
  vec2 p=focal+mat2(cs,sn,-sn,cs)*q;
  vec2 px=vec2(2644.+p.x*1590., 1745.-p.y*1590.);          // position in the original photo
  vec2 uv=px/vec2(5184.,3456.), hv=(px-vec2(916.,0.))/3456.;
  vec3 a=texture(low,uv).rgb, b=texture(high,hv).rgb;       // both sampled so mip levels stay continuous
  vec2 m=min(hv,1.-hv); float inside=smoothstep(0.,.012,min(m.x,m.y));
  vec3 col=mix(a,b,inside*sharp);
  float r=texture(depth,uv).r*1.5;                          // 0 middle, 1 outer edge of the bark
  float wood=1.-smoothstep(.985,1.015,r), l=dot(col,vec3(.3,.59,.11));
  // frost settles on the raised, lighter parts of the bark, so its shape comes from the photo
  float cold=smoothstep(.55,1.,r)*(1.-smoothstep(1.,1.35,r));
  float rime=smoothstep(.10,.42,l+.30*(fbm(p*34.)-.5))*smoothstep(.36,.66,fbm(p*7.+3.));
  col=mix(col,vec3(l)*vec3(.80,.98,1.06)*1.25+vec3(.10,.135,.15),frost*cold*(.30+.55*rime)*(.35+.65*wood));
  col*=mix(1.,mix(.50,1.12,smoothstep(.34,.12,abs(r-band))),bandOn);
  vec2 s=gl_FragCoord.xy/res-light; s.x*=min(res.x/res.y,1.8)*.62;
  col*=1.22-.62*length(s);
  vec2 e=min(uv,1.-uv); col*=smoothstep(0.,.07,min(e.x,e.y));
  o=vec4(max(col,0.)+vec3(.030,.018,.011)*(1.-smoothstep(0.,.07,min(e.x,e.y)))+(h2(gl_FragCoord.xy)-.5)/170.,1.);
}`;

const STEPS = [ // zoom, point in focus (1 = log radius), rotation, frost, lit band (centre, strength)
  { z: 0.9, x: 0, y: 0, turn: 0, frost: 0.35, band: 0.5, on: 0 },
  { z: 3.3, x: 0.8, y: 0.4, turn: -0.1, frost: 1, band: 1, on: 0.55 },
  { z: 3.1, x: 0.57, y: 0.2, turn: -0.2, frost: 0.05, band: 0.74, on: 0.6 },
  { z: 2.5, x: -0.163, y: 0.039, turn: -0.34, frost: 0, band: 0.1, on: 0.4 },
];

export function startWood(canvas, section) {
  const flat = () => { canvas.remove(); section.classList.add('flat'); };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return flat();
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return flat();
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['res', 'center', 'focal', 'light', 'scale', 'turn', 'frost', 'band', 'bandOn', 'sharp', 'low', 'high', 'depth'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  let t = 0, goal = 0, lx = 0.24, ly = 0.78, gx = lx, gy = ly, raf = 0, visible = false, last = 0;
  let ready = false, sharp = 0, sharpGoal = 0;

  ['low', 'high', 'depth'].forEach((name, unit) => {
    gl.uniform1i(u[name], unit); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([18, 10, 6, 255]));
  });
  async function load(unit, file, mip) {
    const res = await fetch(new URL(`../img/${file}`, import.meta.url));
    if (!res.ok) throw new Error(file);
    const bmp = await createImageBitmap(await res.blob());
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    bmp.close();
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    if (mip && aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
  (async () => {
    try { await Promise.all([load(0, 'log.webp', true), load(2, 'log-map.png', false)]); } catch { return flat(); }
    ready = true; wake();
    if (document.readyState !== 'complete') await new Promise((ok) => addEventListener('load', ok, { once: true }));
    // Pick the file by the pixels this screen can really show at full zoom.
    const net = navigator.connection || {}, slow = net.saveData || /2g|3g/.test(net.effectiveType || '');
    const need = radius() * 3.3, big = !slow && need > 1000 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 3456;
    try { await load(1, big ? 'log-l.webp' : 'log-m.webp', true); sharpGoal = 1; wake(); } catch { /* the small version stays */ }
  })();

  function radius() { const W = canvas.width, H = canvas.height; return W > H ? Math.min(H * 0.47, W * 0.33) : Math.min(W * 0.52, H * 0.3); }
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const cw = Math.round(canvas.clientWidth * dpr), ch = Math.round(canvas.clientHeight * dpr);
    if (cw && ch && (canvas.width !== cw || canvas.height !== ch)) { canvas.width = cw; canvas.height = ch; if (ready) draw(); }
    wake();
  }
  function read() { goal = Math.max(0, Math.min(3, -section.getBoundingClientRect().top / innerHeight)); wake(); }
  function wake() { if (visible && ready && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    const dt = Math.max(0, Math.min(now - last, 60)), k = calm ? 1 : 1 - Math.exp(-dt / 130); last = now;
    t += (goal - t) * k; lx += (gx - lx) * k; ly += (gy - ly) * k; sharp = Math.min(sharpGoal, sharp + dt / 450);
    draw();
    const busy = Math.abs(goal - t) > 0.0004 || Math.abs(gx - lx) + Math.abs(gy - ly) > 0.002 || sharp < sharpGoal;
    raf = busy && visible ? requestAnimationFrame(frame) : 0;
  }
  function draw() {
    const i = Math.min(2, Math.floor(t)), x = t - i, e = x * x * (3 - 2 * x), A = STEPS[i], B = STEPS[i + 1];
    const m = (key) => A[key] + (B[key] - A[key]) * e;
    const W = canvas.width, H = canvas.height, wide = W > H;
    gl.viewport(0, 0, W, H);
    gl.uniform2f(u.res, W, H);
    gl.uniform2f(u.center, wide ? W * 0.3 : W * 0.5, wide ? H * 0.465 : H * 0.67);
    gl.uniform2f(u.focal, m('x'), m('y'));
    gl.uniform2f(u.light, lx, ly);
    gl.uniform1f(u.scale, radius() * A.z * Math.pow(B.z / A.z, e));
    gl.uniform1f(u.turn, calm ? 0 : m('turn')); gl.uniform1f(u.sharp, sharp);
    gl.uniform1f(u.frost, m('frost')); gl.uniform1f(u.band, m('band')); gl.uniform1f(u.bandOn, m('on'));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) read(); }).observe(section);
  addEventListener('scroll', () => visible && read(), { passive: true });
  if (!calm && matchMedia('(hover: hover)').matches) section.addEventListener('pointermove', (e) => { gx = e.clientX / innerWidth; gy = 1 - e.clientY / innerHeight; wake(); });
  canvas.addEventListener('webglcontextlost', flat);
  resize();
}
