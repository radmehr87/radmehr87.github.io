// The hall: one full-screen WebGL2 pass. Still photographs get real depth from a depth map (parallax, fog and
// dust pass behind the bottle), the light can be moved, and the organisation name is inlaid in steel on the
// stone doors and on the gift box.
const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D img, dep, door, label, tile;
uniform vec2 res, foc, cen, par, ptr, labBox, labPos; uniform vec3 tint;
uniform float t, k, expo, age, open, doorOn, isBox, wide, spray, flash, nozzle;
out vec4 o;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
const mat2 R=mat2(.80,.60,-.60,.80);
float fbm(vec2 p){ p=R*p; float s=texture(tile,p*.6).r*.42; p=R*p; s+=texture(tile,p*1.27+.31).r*.28; p=R*p; s+=texture(tile,p*2.7+.77).r*.18; p=R*p; return s+texture(tile,p*5.9+.13).r*.12; }
float ink(vec2 l,float lod){ vec2 e=step(vec2(0.),l)*step(l,vec2(1.)); return textureLod(label,l,lod).r*e.x*e.y; }
// Polished steel letters set into a dark surface. l: position on the label, base: surface colour.
vec3 steel(vec3 base,vec2 l,vec2 px,float glow){
  if(l.x<-.1||l.x>1.1||l.y<-.2||l.y>1.2) return base;
  float m=ink(l,0.); vec2 d=px*2.2;
  vec2 n=vec2(ink(l+vec2(d.x,0.),2.)-ink(l-vec2(d.x,0.),2.), ink(l+vec2(0.,d.y),2.)-ink(l-vec2(0.,d.y),2.));
  float sh=ink(l+vec2(-px.x*2.,-px.y*4.),2.4); base*=1.-.75*sh*(1.-m);
  float band=.5+.5*sin((l.x*2.3-l.y*1.1+ptr.x*1.6+t*.05)*3.1416+n.x*2.4-n.y*3.4);
  float b=.20+.62*smoothstep(.12,.88,band)+.30*clamp(-n.y,0.,1.)-.22*clamp(n.y,0.,1.);
  b+=.03*(texture(tile,vec2(l.x*.15,l.y*9.)).r-.5);
  return mix(base,vec3(.93,.965,1.)*b*glow,m);
}
float dust(vec2 p,float n,float sp,float r){
  p.y+=t*sp; p.x+=sin(t*.13+p.y*3.)*.02; vec2 c=floor(p*n), f=fract(p*n)-.5; float a=h2(c); vec2 q=(vec2(h2(c+7.1),h2(c+3.7))-.5)*.7;
  return step(.80,a)*smoothstep(r,0.,length(f-q))*(.45+.55*sin(t*(.6+a)+a*40.)); }
vec3 scene(vec2 s){
  float asp=res.x/res.y;
  vec2 i=foc+(s-cen)*vec2(asp/1.7917,1.)/k; vec2 p=i;
  float d=.4; if(isBox<.5){ for(int j=0;j<6;j++){ d=texture(dep,p).r; p=i+par*(d-.45); } } else p=i+par*.35;
  vec3 c=texture(img,p).rgb;
  if(isBox>.5){
    float y=(p.y-.113)/.645, x0=mix(.2475,.2175,y), x1=mix(.759,.785,y); float b=y*.5675/((1.-y)*.5115+y*.5675);
    vec2 l=(vec2((p.x-x0)/(x1-x0),b)-.5)*vec2(1./labBox.x,1./labBox.y)+.5;
    vec2 q=(p-vec2(.40+ptr.x*.22,.10+ptr.y*.25))*vec2(1.79,1.); c*=.75+.85*exp(-dot(q,q)*3.2); c=steel(c,l,vec2(1./1024.,1./512.),1.);
  }
  vec2 e=smoothstep(vec2(0.),vec2(.05,.03),p)*smoothstep(vec2(0.),vec2(.16,.12),1.-p); float edge=e.x*e.y; c*=edge;
  // light: a slow key that follows the pointer, stronger on what stands near
  vec2 q=(s-ptr)*vec2(asp,1.); float key=exp(-dot(q,q)*2.6); c*=.80+(.30+.55*d)*key;
  // the beam falls from the ceiling when the lights come on
  float fall=smoothstep(0.,.5,age*2.1-s.y+.18*(fbm(s*.6)-.5)); c*=fall;
  float near=smoothstep(.25,1.,s.y);
  for(int j=0;j<2;j++){ float z=j==0?.30:.72; vec2 u=vec2(s.x*asp*.34-t*.010*(1.+z),s.y*.55+t*.004)-par*z*2.+z;
    float f=smoothstep(.42,.80,fbm(u))*(j==0?.55:near*.85)*smoothstep(z+.10,z-.08,d); c+=tint*f*(j==0?.20:.13)*fall*edge*mix(1.,.45,smoothstep(.45,.7,s.x)*wide); }
  vec2 g=vec2(s.x*asp,s.y); float du=dust(g-par,9.,.010,.045)*step(d,.55)+dust(g*1.1+3.-par*2.,5.,.016,.030)+dust(g+9.-par*4.,2.6,.022,.055)*.35;
  c+=mix(tint,vec3(1.),.35)*du*.55*(.25+key)*fall;
  // perfume mist from the cap
  if(spray<4.){ vec2 v=(s-vec2(cen.x,nozzle))*vec2(asp,1.); v.y+=v.x*.10; float w=.035+max(v.x,0.)*.34, n=fbm(vec2(v.x*.9-spray*.55,v.y*1.3+spray*.06));
    float f=exp(-v.y*v.y/(w*w))*smoothstep(.0,.04,v.x)*smoothstep(spray*1.5+.04,spray*1.5-.45,v.x)*exp(-v.x*1.1)*smoothstep(.22,.75,n+.25*exp(-spray*2.))*exp(-spray*.95);
    c+=mix(tint,vec3(1.),.55)*f*1.5; }
  c*=mix(1.-.85*smoothstep(.43,.55,s.y),1.-.42*smoothstep(.46,.74,s.x),wide);
  return c*mix(mix(.35,.62,wide),1.,smoothstep(.0,.13,s.y));
}
void main(){
  vec2 s=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res; float asp=res.x/res.y; vec3 c=vec3(0.);
  if(doorOn<.5||open>.001) c=scene(s)*expo;
  if(doorOn>.5){
    float z=1.+open*open*.55, gap=open*.62; vec2 w=(s-.5)/z+.5; float side=w.x<.5?-1.:1.;
    c*=.55+.45*smoothstep(0.,.5,open); { vec2 b=(s-vec2(.5,.02))*vec2(asp,1.); c+=mix(tint,vec3(1.),.4)*exp(-b.x*b.x*(9.+20.*s.y))*(1.-.75*s.y)*(1.-open)*(1.-open)*.75; }
    vec2 u=vec2(w.x-side*gap,w.y); float on=step(0.,side*(u.x-.5));
    float cov=max(1.,asp/1.7917); vec2 iv=(u-.5)*vec2(asp/1.7917,1.)/cov+.5+par*.15;
    vec3 st=texture(door,iv).rgb*1.25; vec2 q=(s-ptr)*vec2(asp,1.); float key=exp(-dot(q,q)*2.2); st*=(.62+1.15*key)*mix(.50,1.,wide)*mix(.55,1.,smoothstep(0.,.13,s.y));
    vec2 l=(u-labPos)*vec2(1./labBox.x,1./labBox.y)+.5; st=steel(st,l,vec2(1./1024.,1./512.),.72+.55*key);
    float edge=side*(w.x-.5)-gap; st+=(tint*.8+.25)*exp(-max(edge,0.)*34.)*smoothstep(0.,.08,open)*.42; st*=1.-smoothstep(.55,1.,open);
    float slit=exp(-abs(w.x-.5)*asp*70.)*smoothstep(.0,.03,open)*(1.-smoothstep(.03,.09,open)); c=mix(c,st,on)+vec3(.9,.95,1.)*slit;
    c*=1.-.35*length((s-.5)*vec2(1.,.9));
  }
  c+=flash*mix(tint,vec3(1.),.4)*.10; c=c/(1.+max(max(c.r,c.g),c.b)*.12)*1.08;
  o=vec4(c+(h2(gl_FragCoord.xy+fract(t)*61.)-.5)*.020,1.);
}`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const mixv = (a, b, x) => a + (b - a) * x;

// scenes: { key: { cx, top, bottom, tint } } in fractions of the photograph; 'box' is the lid.
export function startHall(canvas, opts) {
  const { scenes } = opts;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
  }
  gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p); const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  ['img', 'dep', 'door', 'label', 'tile'].forEach((n, i) => gl.uniform1i(u[n], i));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const net = navigator.connection || {}, light = net.saveData || /2g|3g/.test(net.effectiveType || '') || Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2) < 1500 || innerWidth < 900;

  const make = (mip, wrap = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t;
  };
  const fill = (t, src, mip) => { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); };
  async function load(t, file, mip) {
    const r = await fetch(new URL(`img/${file}.webp`, import.meta.url)); if (!r.ok) throw new Error(file);
    const b = await createImageBitmap(await r.blob()); fill(t, b, mip); b.close();
  }
  // tileable value noise for the fog
  const tile = make(true, gl.REPEAT);
  {
    const n = 256, px = new Uint8Array(n * n * 4), g = 32, r = Float32Array.from({ length: g * g }, Math.random), s = (x) => x * x * (3 - 2 * x);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = x * g / n, fy = y * g / n, a = Math.floor(fx), b = Math.floor(fy), i = s(fx - a), j = s(fy - b), at = (q, w) => r[(w % g) * g + (q % g)];
      const v = mixv(mixv(at(a, b), at(a + 1, b), i), mixv(at(a, b + 1), at(a + 1, b + 1), i), j), o = (y * n + x) * 4; px[o] = px[o + 1] = px[o + 2] = v * 255; px[o + 3] = 255;
    }
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tile); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D);
  }
  const door = make(true), label = make(true), flat = make(false), kept = new Map();
  let doorReady = false; load(door, light ? 'door-s' : 'door', true).then(() => { doorReady = true; wake(); }).catch(() => { doorReady = true; });
  function photo(key) { // keeps the four most recent scenes in memory
    let x = kept.get(key);
    if (x) { kept.delete(key); kept.set(key, x); return x; }
    x = { img: make(true), dep: key === 'box' ? flat : make(false), ok: false }; kept.set(key, x);
    Promise.all([load(x.img, light ? `${key}-s` : key, true), key !== 'box' && load(x.dep, `${key}-d`, false)]).then(() => { x.ok = true; wake(); }).catch(() => kept.delete(key));
    if (kept.size > 4) { const [old, o] = [...kept].find(([q]) => q !== shown && q !== want && q !== key) || []; if (o) { kept.delete(old); gl.deleteTexture(o.img); if (o.dep !== flat) gl.deleteTexture(o.dep); } }
    return x;
  }

  /* the name */
  const c2 = document.createElement('canvas'), x2 = c2.getContext('2d'); c2.width = 2048; c2.height = 1024;
  let name = opts.name;
  function letters() {
    x2.fillStyle = '#000'; x2.fillRect(0, 0, 2048, 1024); x2.fillStyle = '#fff'; x2.direction = 'rtl'; x2.textAlign = 'center'; x2.textBaseline = 'alphabetic';
    const words = name.split(/\s+/).filter(Boolean); let best = null;
    for (let n = 1; n <= Math.min(3, words.length); n++) {
      const rows = Array.from({ length: n }, () => []), per = name.length / n; let r = 0, len = 0;
      words.forEach((q) => { if (len > per * (r + 1) - q.length / 2 && r < n - 1 && rows[r].length) r++; rows[r].push(q); len += q.length + 1; });
      const list = rows.filter((q) => q.length).map((q) => q.join(' ')); x2.font = '500 100px KufiU, Vazirmatn, sans-serif';
      const wd = Math.max(...list.map((q) => x2.measureText(q).width)), size = Math.min(1900 / wd * 100, 820 / (list.length * 1.35) , 560);
      if (!best || size > best.size * 1.15) best = { size, list };
    }
    if (best) { x2.font = `500 ${best.size}px KufiU, Vazirmatn, sans-serif`; const st = best.size * 1.38; let y = 512 + best.size * 0.30 - st * (best.list.length - 1) / 2; best.list.forEach((q) => { x2.fillText(q, 1024, y); y += st; }); }
    fill(label, c2, true);
  }
  const font = document.fonts ? document.fonts.load('500 80px KufiU', 'آذیرا').catch(() => {}) : Promise.resolve();

  /* state */
  let want = opts.first, shown = opts.first, expo = 0, age = 0, clock = 0, openTo = 0, open = 0, inHall = false, spray = 9, flash = 0;
  const ptr = { x: 0.5, y: 0.25 }, aim = { x: 0.5, y: 0.25 }; let touched = -1e9;
  let quality = 1, visible = false, raf = 0, last = 0, n = 0, slow = 0, onShow = opts.onShow || (() => {});
  photo(want);
  addEventListener('pointermove', (e) => { const b = canvas.getBoundingClientRect(); aim.x = (e.clientX - b.left) / b.width; aim.y = (e.clientY - b.top) / b.height; touched = performance.now(); wake(); }, { passive: true });

  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
    const dpr = Math.min(devicePixelRatio || 1, cw < 900 ? 2 : 1.6) * quality, W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); if (ready) draw(); }
    wake();
  }
  function frameOf(key, asp) { // where the photograph sits on this screen
    const tall = asp < 1;
    if (key === 'box') return tall ? { k: 0.43, fx: 0.501, fy: 0.45, cx: 0.5, cy: 0.27 } : { k: Math.max(0.86, asp * 0.42), fx: 0.501, fy: 0.45, cx: 0.33, cy: 0.47 };
    const S = scenes[key], hb = S.bottom - S.top, fy = (S.top + S.bottom) / 2;
    let k = tall ? 0.335 / hb : Math.max(1, 0.60 / hb), cx = tall ? 0.5 : 0.29; if (!tall) k = Math.max(k, cx * asp / (1.7917 * S.cx));
    if (!tall && !inHall) { const e = Math.min(1, open), q = e * e * (3 - 2 * e); cx = mixv(0.5, cx, q); } // seen through the doors it stands in the middle
    return { k, fx: S.cx, fy, cx, cy: Math.min(tall ? 0.268 : 0.46, fy * k) };
  }
  let nozzleAt = null;
  function draw() {
    const W = canvas.width, H = canvas.height, asp = W / H, F = frameOf(shown, asp), X = photo(shown), S = scenes[shown] || {};
    const dolly = calm ? 1 : 1 + 0.13 * Math.exp(-age * 1.5) + 0.010 * Math.sin(clock * 0.22), k = F.k * dolly;
    [X.img, X.dep, door, label, tile].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    const m = calm ? 0 : 1, sx = calm ? 0 : Math.sin(clock * 0.17) * 0.010, sy = calm ? 0 : Math.cos(clock * 0.13) * 0.005;
    const noz = shown === 'box' ? 0 : F.cy + (S.top + 0.02 - F.fy) * k; nozzleAt = [F.cx, F.cy, (S.bottom - S.top) * k, asp];
    gl.uniform2f(u.res, W, H); gl.uniform2f(u.foc, F.fx, F.fy); gl.uniform2f(u.cen, F.cx, F.cy); gl.uniform2f(u.par, ((ptr.x - 0.5) * 0.040 * m + sx), ((ptr.y - 0.5) * 0.022 * m + sy)); gl.uniform2f(u.ptr, ptr.x, ptr.y);
    if (inHall) gl.uniform2f(u.labBox, 0.74, 0.62); else { const bw = asp < 1 ? 0.88 : Math.min(0.62, 1.05 / asp); gl.uniform2f(u.labBox, bw, bw * asp / 2); }
    gl.uniform2f(u.labPos, 0.5, asp < 1 ? 0.36 : 0.40); gl.uniform3fv(u.tint, hex(shown === 'box' ? '#aebccf' : S.tint));
    gl.uniform1f(u.t, clock); gl.uniform1f(u.k, k); gl.uniform1f(u.expo, expo); gl.uniform1f(u.age, age); gl.uniform1f(u.open, open); gl.uniform1f(u.doorOn, inHall ? 0 : 1);
    gl.uniform1f(u.isBox, shown === 'box' ? 1 : 0); gl.uniform1f(u.wide, asp < 1 ? 0 : 1); gl.uniform1f(u.spray, spray); gl.uniform1f(u.flash, flash); gl.uniform1f(u.nozzle, noz);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function step(dt) {
    clock += calm ? 0 : dt; age += dt; spray += dt; flash *= Math.exp(-dt * 5);
    if (performance.now() - touched > 6000 && !calm) { aim.x = 0.42 + 0.30 * Math.sin(clock * 0.31); aim.y = 0.32 + 0.16 * Math.cos(clock * 0.23); }
    const e = 1 - Math.exp(-dt * 3.2); ptr.x += (aim.x - ptr.x) * e; ptr.y += (aim.y - ptr.y) * e;
    open += (openTo - open) * (calm ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(openTo - open) < 0.0005) open = openTo;
    if (want !== shown) { // lights out, then the next one is lit
      expo = Math.max(0, expo - dt / (calm ? 0.01 : 0.20));
      if (expo === 0 && photo(want).ok) { shown = want; age = calm ? 9 : 0; spray = 9; if (!calm) flash = 1; onShow(shown); }
    } else if (photo(shown).ok) { const peak = calm ? 1 : 1 + 0.75 * Math.exp(-age * 2.4); expo += (peak - expo) * (calm ? 1 : 1 - Math.exp(-dt * 9)); }
  }
  let ready = false;
  function frame(now) {
    raf = 0; const real = now - last, dt = Math.max(0.001, Math.min(real / 1000, 1 / 20)); last = now; step(dt); draw();
    if (real < 300) { n++; slow += real; if (n === 50) { if (slow / 50 > 26 && quality > 0.45) { quality *= 0.78; resize(); } n = slow = 0; } }
    if (visible && (!calm || want !== shown || expo < 0.99)) raf = requestAnimationFrame(frame);
  }
  function wake() { if (visible && ready && doorReady && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  font.then(() => { letters(); ready = true; resize(); new ResizeObserver(resize).observe(canvas); new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(canvas); });
  canvas.addEventListener('webglcontextlost', () => opts.onLost && opts.onLost());
  return {
    setName(v) { name = v; if (ready) { letters(); flash = 0.4; wake(); } },
    go(key) { if (key === want) return; want = key; photo(key); wake(); },
    preload(key) { photo(key); },
    door(v, entered) { openTo = v; if (entered !== inHall) { inHall = entered; if (!entered) open = Math.max(open, openTo); } wake(); },
    spray() { if (shown === 'box' || !inHall) return false; spray = 0; flash = 0.5; wake(); return true; },
    onBottle(x, y) { if (!nozzleAt || !inHall || shown === 'box') return false; const [cx, cy, h, asp] = nozzleAt; return Math.abs(y - cy) < h / 2 && Math.abs(x - cx) * asp < h * 0.42; },
    save() { draw(); return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.94)); },
    run(q) { for (let i = 0; i < q; i++) step(1 / 30); draw(); },
  };
}
