// Live perfume vapour: a small fluid simulation whose smoke is made of flower photographs,
// plus one bottle photograph split into "light that passes" and "highlights" so any colour shows through the glass.
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv; out vec4 o;`;
const VERT = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv=a*.5+.5; gl_Position=vec4(a,0.,1.); }`;
const N = 6; // jets per frame
const P = {
  force: `uniform sampler2D vel,dye,curl; uniform vec2 px; uniform float dt,asp,t,amb; uniform vec4 jet[${N}]; uniform vec3 jx[${N}];
  void main(){ vec2 v=texture(vel,uv).xy; vec2 p=vec2(uv.x*asp,uv.y);
    float L=texture(curl,uv-vec2(px.x,0)).r,R=texture(curl,uv+vec2(px.x,0)).r,B=texture(curl,uv-vec2(0,px.y)).r,T=texture(curl,uv+vec2(0,px.y)).r,C=texture(curl,uv).r;
    vec2 g=vec2(abs(T)-abs(B),abs(L)-abs(R)); g/=length(g)+1e-4; v+=g*C*.09*dt*amb;
    v+=dt*amb*vec2(cos(p.y*5.1-t*.31+sin(p.x*2.3)),sin(p.x*4.3+t*.27)+.35)*.16;
    v.y+=dt*texture(dye,uv).r*.10*amb;
    for(int i=0;i<${N};i++){ vec2 d=p-vec2(jet[i].x*asp,jet[i].y); v+=jet[i].zw*exp(-dot(d,d)/jx[i].x); }
    o=vec4(v*exp(-dt*.7),0.,1.); }`,
  curl: `uniform sampler2D vel; uniform vec2 px; void main(){ o=vec4(.5*(texture(vel,uv+vec2(px.x,0)).y-texture(vel,uv-vec2(px.x,0)).y-texture(vel,uv+vec2(0,px.y)).x+texture(vel,uv-vec2(0,px.y)).x)*30.,0,0,1); }`,
  div: `uniform sampler2D vel; uniform vec2 px; void main(){ o=vec4(.5*(texture(vel,uv+vec2(px.x,0)).x-texture(vel,uv-vec2(px.x,0)).x+texture(vel,uv+vec2(0,px.y)).y-texture(vel,uv-vec2(0,px.y)).y),0,0,1); }`,
  pres: `uniform sampler2D prs,dvg; uniform vec2 px; void main(){ o=vec4((texture(prs,uv+vec2(px.x,0)).r+texture(prs,uv-vec2(px.x,0)).r+texture(prs,uv+vec2(0,px.y)).r+texture(prs,uv-vec2(0,px.y)).r-texture(dvg,uv).r)*.25,0,0,1); }`,
  grad: `uniform sampler2D prs,vel; uniform vec2 px; void main(){ vec2 g=.5*vec2(texture(prs,uv+vec2(px.x,0)).r-texture(prs,uv-vec2(px.x,0)).r,texture(prs,uv+vec2(0,px.y)).r-texture(prs,uv-vec2(0,px.y)).r); o=vec4(texture(vel,uv).xy-g,0,1); }`,
  move: `uniform sampler2D vel; uniform float dt,asp; void main(){ o=vec4(texture(vel,uv-dt*texture(vel,uv).xy/vec2(asp,1.)).xy,0,1); }`,
  dye: `uniform sampler2D vel,dye,mask; uniform float dt,asp,fade,write,shift; uniform vec4 jet[${N}]; uniform vec3 jx[${N}];
  void main(){ vec2 d=texture(dye,uv-dt*texture(vel,uv).xy/vec2(asp,1.)).rg*exp(-dt*vec2(fade,fade*1.5));
    float y=1.-uv.y+shift; float m=y<1.?texture(mask,vec2(uv.x,y)).r*write:0.;
    d.r+=m*max(0.,1.5-d.r)*(1.-exp(-dt*7.)); vec2 p=vec2(uv.x*asp,uv.y);
    for(int i=0;i<${N};i++){ vec2 q=p-vec2(jet[i].x*asp,jet[i].y); d+=jx[i].yz*exp(-dot(q,q)/jx[i].x); }
    vec2 e=smoothstep(vec2(0.),vec2(.012),uv)*smoothstep(vec2(0.),vec2(.012),1.-uv);
    o=vec4(min(d,vec2(2.2))*mix(.90,1.,e.x*e.y),0,1); }`,
  show: `uniform sampler2D dye,pa,pb,bot,lab; uniform vec2 res,dpx; uniform vec3 field,pig,mist,liq,ink,pigB; uniform float mixP,ready,drift,hasBot; uniform vec4 bt,quiet; uniform float qa,sway;
  float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  vec3 photo(sampler2D s,vec2 q){ return texture(s,q).rgb; }
  vec3 scene(vec2 s){ vec2 D=texture(dye,s).rg; float asp=res.x/res.y;
    vec2 g=vec2(texture(dye,s+vec2(dpx.x,0)).r-texture(dye,s-vec2(dpx.x,0)).r,texture(dye,s+vec2(0,dpx.y)).r-texture(dye,s-vec2(0,dpx.y)).r);
    vec2 q0=smoothstep(quiet.xy-.09,quiet.xy+.05,s)*smoothstep(quiet.zw+.09,quiet.zw-.05,s); float k=1.-qa*q0.x*q0.y;
    vec3 c=field*(1.03-.07*length((s-vec2(.38,.62))*vec2(min(asp,1.6),1.)*.8));
    float w=1.-exp(-D.y*1.7*k); c=mix(c,mist,w*.85);
    float a=1.-exp(-D.x*2.6*k);
    vec2 f=vec2(s.x*asp,1.-s.y)*(asp>1.?.86:1.1)*vec2(1.,.75)+g*.045+vec2(0.,drift);
    vec3 ph=mix(photo(pa,f),photo(pb,f),mixP), pg=mix(pig,pigB,mixP);
    ph*=clamp(1.+dot(g,vec2(-.55,.8))*1.5,.62,1.45);
    vec3 body=mix(pg,ph,ready*smoothstep(.22,.72,a));
    return mix(c,body,smoothstep(0.,.92,a)); }
  void main(){ vec2 s=gl_FragCoord.xy/res; vec3 c=scene(s);
    if(hasBot>0.){ float asp=res.x/res.y; vec2 p=(s-bt.xy)*vec2(asp,1.)/bt.z; float cs=cos(bt.w),sn=sin(bt.w); p=mat2(cs,-sn,sn,cs)*p;
      vec2 b=vec2(p.x/.78235+.5,.5-p.y);
      if(b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.){
        float T=texture(bot,vec2(clamp(b.x,.001,.999)*.5,b.y)).r, H=texture(bot,vec2(clamp(b.x,.001,.999)*.5+.5,b.y)).r;
        vec2 dc=p-vec2(0.,-.1259); float r=length(dc)/.358, e=fwidth(r)*1.2; float disc=1.-smoothstep(1.-e,1.+e,r);
        float ball=1.-smoothstep(.1010,.1035,length(p-vec2(0.,.3765)));
        float neck=(1.-smoothstep(.0735,.0765,abs(p.x)))*step(.232,p.y)*step(p.y,.39); float steel=max(ball,neck);
        float ch=length(p-vec2(0.,-.1165)), inCh=1.-smoothstep(.218,.224,ch), fill=1.-smoothstep(.0085+sway*p.x-.002,.0085+sway*p.x+.002,p.y);
        float bend=mix(-.30*pow(r,5.),.16*(ch/.22)*(ch/.22),inCh);
        vec2 off=dc*bend*disc*bt.z; off=mat2(cs,sn,-sn,cs)*off/vec2(asp,1.);
        vec3 g=mix(c,scene(s+off),disc);
        float wet=inCh*fill; g=mix(g,g*.35+liq*.62,wet*.72); g=mix(g,liq*1.12,wet*.22*smoothstep(.0,-.33,p.y));
        g=mix(ink*.42,g,T); g=mix(g,vec3(1.),H*mix(.62,.34,wet));
        float L=T*.74+H*.26; vec3 st=mix(ink*.30,vec3(1.03),smoothstep(.05,1.,L))*mix(vec3(1.),field*1.15,.30);
        g=mix(g,st,steel);
        vec2 lu=vec2(p.x/.36+.5,.5-(p.y+.128)/.18);
        if(lu.x>0.&&lu.x<1.&&lu.y>0.&&lu.y<1.){ float l=texture(lab,lu).r, l2=texture(lab,lu+vec2(-.004,-.010)).r; g=mix(g,ink*.6,max(l2-l,0.)*.35); g=mix(g,vec3(1.,.995,.98),l*.94); }
        c=mix(c,g,max(disc,steel)); }
    }
    o=vec4(c+(h2(gl_FragCoord.xy)-.5)/190.,1.); }`,
};

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const ease = (x) => x * x * (3 - 2 * x);

export function startStage(canvas, live, opts) {
  const { scents, stages } = opts;
  const flat = () => { live.classList.add('flat'); return null; };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return flat();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prog = {};
  for (const [name, body] of Object.entries(P)) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, HEAD + body]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(name, gl.getShaderInfoLog(s));
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return flat();
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    prog[name] = { p, u };
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const texture = (filter, wrap = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
  };
  const target = (w, h) => {
    const t = texture(gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h };
  };
  const pair = (w, h) => ({ a: target(w, h), b: target(w, h), w, h, swap() { [this.a, this.b] = [this.b, this.a]; } });
  const drop = (x) => [x.a || x, x.b].filter(Boolean).forEach((y) => { gl.deleteTexture(y.t); gl.deleteFramebuffer(y.f); });
  const solid = (t, v) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(v)); return t; };
  let cur;
  const use = (name) => { cur = prog[name]; gl.useProgram(cur.p); };
  const f1 = (n, v) => gl.uniform1f(cur.u[n], v), f2 = (n, a, b) => gl.uniform2f(cur.u[n], a, b), f3 = (n, v) => gl.uniform3fv(cur.u[n], v);
  const bind = (n, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(cur.u[n], unit); };
  const pass = (dst) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : canvas.width, dst ? dst.h : canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  /* images */
  const small = Math.min(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2) < 1000 && innerWidth < 900;
  async function image(t, file, mip) {
    const res = await fetch(new URL(`img/${file}`, import.meta.url)); if (!res.ok) throw new Error(file);
    const bmp = await createImageBitmap(await res.blob());
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp); bmp.close();
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  }
  const bottle = solid(texture(gl.LINEAR_MIPMAP_LINEAR), [255, 255, 255, 255]);
  let hasBottle = 0;
  image(bottle, small ? 'bottle-s.webp' : 'bottle.webp', true).then(() => { hasBottle = 1; wake(); }).catch(() => {});
  const photos = {};
  function photo(k) {
    if (!photos[k]) {
      const x = photos[k] = { t: solid(texture(gl.LINEAR_MIPMAP_LINEAR, gl.MIRRORED_REPEAT), [...rgb(scents[k].pig).map((v) => v * 255), 255]), on: 0 };
      image(x.t, `${k}${small ? '-s' : ''}.webp`, true).then(() => { x.on = 1; wake(); }).catch(() => {});
    }
    return photos[k];
  }

  /* the name: once across the screen as vapour, once engraved on the glass */
  const mask = solid(texture(gl.LINEAR), [0, 0, 0, 255]), label = solid(texture(gl.LINEAR_MIPMAP_LINEAR), [0, 0, 0, 255]);
  const c2 = document.createElement('canvas'), x2 = c2.getContext('2d');
  let name = '';
  function put(t, mip) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c2); if (mip) gl.generateMipmap(gl.TEXTURE_2D); }
  function lines(text, w, h, max, weight) { // best split of the words into 1..max lines
    const words = text.split(/\s+/).filter(Boolean); let best = null;
    for (let n = 1; n <= Math.min(max, words.length); n++) {
      const rows = Array.from({ length: n }, () => []); const per = text.length / n; let r = 0, len = 0;
      words.forEach((wd) => { if (len > per * (r + 1) - wd.length / 2 && r < n - 1 && rows[r].length) r++; rows[r].push(wd); len += wd.length + 1; });
      const list = rows.filter((q) => q.length).map((q) => q.join(' '));
      x2.font = `${weight} 100px NastaliqU, Vazirmatn, serif`;
      const m = list.map((s) => x2.measureText(s));
      const mw = Math.max(...m.map((q) => q.actualBoundingBoxLeft + q.actualBoundingBoxRight));
      const up = Math.max(...m.map((q) => q.actualBoundingBoxAscent)), dn = Math.max(...m.map((q) => q.actualBoundingBoxDescent));
      const step = 128, total = up + dn + step * (list.length - 1), size = Math.min(w / mw, h / total) * 100;
      if (!best || size > best.size * 1.12) best = { size, list, up, dn, step, total };
    }
    return best;
  }
  function write(text, W, H, box, max, weight) {
    c2.width = W; c2.height = H; x2.fillStyle = '#000'; x2.fillRect(0, 0, W, H); x2.direction = 'rtl'; x2.textBaseline = 'alphabetic'; x2.fillStyle = '#fff';
    const L = lines(text, box.w * W, box.h * H, max, weight); if (!L) return;
    x2.font = `${weight} ${L.size}px NastaliqU, Vazirmatn, serif`; const k = L.size / 100;
    let y = box.y * H - (L.total * k) / 2 + L.up * k;
    L.list.forEach((s) => { const m = x2.measureText(s); x2.textAlign = 'right'; x2.fillText(s, box.x * W + (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) / 2 - m.actualBoundingBoxRight, y); y += L.step * k; });
  }
  function letters() {
    const wide = canvas.width > canvas.height, W = wide ? 1280 : 800, H = Math.round(W * canvas.height / canvas.width);
    write(name, W, H, wide ? { x: 0.5, y: 0.35, w: 0.82, h: 0.42 } : { x: 0.5, y: 0.33, w: 0.88, h: 0.36 }, wide ? 2 : 3, 700); put(mask);
    write(name, 1024, 512, { x: 0.5, y: 0.5, w: 0.86, h: 0.8 }, 2, 600); put(label, true);
  }
  const fontReady = document.fonts ? document.fonts.load('700 80px NastaliqU', 'آذیرا').catch(() => {}) : Promise.resolve();

  /* sizes */
  let vel, dye, prs, dvg, crl, quality = 1, lastSize = '';
  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
    const dpr = Math.min(devicePixelRatio || 1, cw < 900 ? 2 : 1.5) * quality;
    const W = Math.round(cw * dpr), H = Math.round(ch * dpr), key = `${W}x${H}`; if (key === lastSize) return; lastSize = key;
    canvas.width = W; canvas.height = H; const asp = W / H;
    const grid = (n) => asp > 1 ? [Math.round(n * asp), n] : [n, Math.round(n / asp)];
    if (vel) [vel, dye, prs, dvg, crl].forEach(drop);
    vel = pair(...grid(136)); prs = pair(...grid(136)); dvg = target(...grid(136)); crl = target(...grid(136)); dye = pair(...grid(quality > 0.7 ? 560 : 400));
    letters(); wake();
  }

  /* scent and scroll state */
  let from = opts.scent, to = opts.scent, blend = 1;
  const COLORS = ['field', 'pig', 'mist', 'liq', 'ink'], tone = Object.fromEntries(COLORS.map((k) => [k, rgb(scents[to][k])]));
  photo(to);
  const marks = [...live.querySelectorAll('[data-stage]')];
  const view = { x: 0.3, y: 1.3, h: 1, rot: 0, qx0: 2, qy0: 2, qx1: 3, qy1: 3, qa: 0, text: 1, puff: 0, fade: 0.4 };
  let goal = { ...view }, first = true, near = '';
  function read() {
    const box = canvas.getBoundingClientRect(), H = box.height || 1, set = canvas.width > canvas.height ? stages.wide : stages.tall;
    const pts = marks.map((m) => { const r = m.getBoundingClientRect(); return { k: m.dataset.stage, c: (r.top + r.height / 2 - box.top) / H - 0.5 }; });
    let i = pts.findIndex((p) => p.c > 0); if (i < 0) i = pts.length; const A = pts[Math.max(0, i - 1)], B = pts[Math.min(pts.length - 1, i)];
    const t = A === B ? 0 : ease(Math.max(0, Math.min(1, (-A.c / (B.c - A.c) - 0.12) / 0.76))), a = set[A.k], b = set[B.k];
    for (const k in view) goal[k] = a[k] + (b[k] - a[k]) * t;
    const now = t < 0.5 ? A.k : B.k; if (now !== near) { near = now; opts.onStage && opts.onStage(now); if (!first && (now === 'first' || now === 'name')) burst = 0.9; }
    wake();
  }

  /* jets */
  let jets = [], burst = 0, wipe = 0, pointer = null, clock = 0, tick = 0;
  const jet = (x, y, vx, vy, r, d = 0, w = 0) => { if (jets.length < N) jets.push([x, y, vx, vy, r, d, w]); };
  addEventListener('pointermove', (e) => {
    if (!visible || calm) return; const b = canvas.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = 1 - (e.clientY - b.top) / b.height;
    if (pointer) { const k = b.height ? 1 : 0, dx = (x - pointer.x) * b.width / b.height, dy = y - pointer.y; pointer.vx += dx * k; pointer.vy += dy * k; pointer.x = x; pointer.y = y; } else pointer = { x, y, vx: 0, vy: 0 };
    wake();
  }, { passive: true });
  addEventListener('pointerdown', (e) => { const b = canvas.getBoundingClientRect(); pointer = { x: (e.clientX - b.left) / b.width, y: 1 - (e.clientY - b.top) / b.height, vx: 0, vy: 0 }; }, { passive: true });

  function sources(dt) {
    const asp = canvas.width / canvas.height;
    if (pointer && Math.abs(pointer.vx) + Math.abs(pointer.vy) > 1e-4) {
      const c = (v) => Math.max(-1.6, Math.min(1.6, v * 9)); jet(pointer.x, pointer.y, c(pointer.vx), c(pointer.vy), 0.0035, 0, 0.05); pointer.vx = pointer.vy = 0;
    }
    if (view.puff > 0.02 || burst > 0) {
      const R = view.h * 0.358, cy = 1 - view.y - 0.126 * view.h, top = 1 - view.y + 0.30 * view.h;
      if (burst > 0) { burst -= dt; const s = Math.sin(clock * 9) * 0.25; jet(view.x + 0.02 / asp, top, (1.5 + s) * dt * 9, (0.55 - s) * dt * 9, 0.0022, dt * 16, dt * 7); }
      for (const [side, ph] of [[-1, 0], [1, 2.1]]) {
        const a = -0.55 + 0.95 * Math.sin(clock * 0.6 + ph), x = view.x + side * Math.cos(a) * R * 1.02 / asp, y = cy + Math.sin(a) * R * 1.02;
        jet(x, y, side * 0.62 * dt * view.puff, 3.1 * dt * view.puff, 0.012, dt * 3.4 * view.puff, 0);
      }
    }
  }
  function sim(dt) {
    const asp = canvas.width / canvas.height, px = [1 / vel.w, 1 / vel.h];
    jets = []; sources(dt); while (jets.length < N) jets.push([-9, -9, 0, 0, 0.001, 0, 0]);
    const J = new Float32Array(jets.flatMap((j) => j.slice(0, 4))), X = new Float32Array(jets.flatMap((j) => j.slice(4)));
    use('curl'); bind('vel', 0, vel.a.t); f2('px', ...px); pass(crl);
    use('force'); bind('vel', 0, vel.a.t); bind('dye', 1, dye.a.t); bind('curl', 2, crl.t); f2('px', ...px); f1('dt', dt); f1('asp', asp); f1('t', clock); f1('amb', 1 - 0.72 * view.text); gl.uniform4fv(cur.u.jet, J); gl.uniform3fv(cur.u.jx, X); pass(vel.b); vel.swap();
    use('div'); bind('vel', 0, vel.a.t); f2('px', ...px); pass(dvg);
    use('pres'); bind('dvg', 1, dvg.t); f2('px', ...px); for (let i = 0, n = quality > 0.7 ? 16 : 10; i < n; i++) { bind('prs', 0, prs.a.t); pass(prs.b); prs.swap(); }
    use('grad'); bind('prs', 0, prs.a.t); bind('vel', 1, vel.a.t); f2('px', ...px); pass(vel.b); vel.swap();
    use('move'); bind('vel', 0, vel.a.t); f1('dt', dt); f1('asp', asp); pass(vel.b); vel.swap();
    use('dye'); bind('vel', 0, vel.a.t); bind('dye', 1, dye.a.t); bind('mask', 2, mask); f1('dt', dt); f1('asp', asp); f1('fade', wipe > 0 ? 11 : view.fade); f1('write', view.text); f1('shift', scrolled()); gl.uniform4fv(cur.u.jet, J); gl.uniform3fv(cur.u.jx, X); pass(dye.b); dye.swap();
    clock += dt; wipe -= dt;
  }
  const scrolled = () => { const r = live.getBoundingClientRect(), c = canvas.getBoundingClientRect(); return Math.max(0, (c.top - r.top) / (c.height || 1)); };
  function draw() {
    const A = photo(from), B = photo(to), bob = calm ? 0 : Math.sin(clock * 0.9) * 0.006;
    use('show'); bind('dye', 0, dye.a.t); bind('pa', 1, A.t); bind('pb', 2, B.t); bind('bot', 3, bottle); bind('lab', 4, label);
    f2('res', canvas.width, canvas.height); f2('dpx', 1.5 / dye.w, 1.5 / dye.h);
    for (const k of COLORS) f3(k, tone[k]); f3('pig', rgb(scents[from].pig)); f3('pigB', rgb(scents[to].pig));
    f1('mixP', blend); f1('ready', A.on * (1 - blend) + B.on * blend); f1('drift', scrolled() * 0.06); f1('hasBot', hasBottle);
    gl.uniform4f(cur.u.bt, view.x, 1 - view.y + bob, view.h, view.rot + (calm ? 0 : Math.sin(clock * 0.6) * 0.012)); f1('sway', -Math.tan(view.rot) + (calm ? 0 : Math.sin(clock * 1.3) * 0.012));
    gl.uniform4f(cur.u.quiet, view.qx0, 1 - view.qy1, view.qx1, 1 - view.qy0); f1('qa', view.qa); pass(null);
  }

  let visible = false, raf = 0, last = 0, slow = 0, frames = 0, until = 0;
  function frame(now) {
    raf = 0; const real = Math.max(0, now - last), dt = Math.min(real / 1000, 1 / 30) || 1 / 60; last = now;
    const k = calm || first ? 1 : 1 - Math.exp(-dt * 7), kc = calm ? 1 : 1 - Math.exp(-dt * 4);
    for (const i in view) view[i] += (goal[i] - view[i]) * k;
    for (const c of COLORS) { const g = rgb(scents[to][c]); tone[c] = tone[c].map((v, i) => v + (g[i] - v) * kc); }
    if (blend < 1) blend = Math.min(1, blend + dt / 0.9);
    if (first) { for (let i = 0; i < 26; i++) sim(1 / 40); first = false; } else sim(dt);
    draw(); tick++;
    if (real < 400 && tick > 20) { frames++; slow += real; if (frames === 45) { if (slow / 45 > 27 && quality > 0.5) { quality *= 0.75; lastSize = ''; resize(); } frames = slow = 0; } }
    if (visible && (!calm || now < until)) raf = requestAnimationFrame(frame);
  }
  function wake() { if (calm) until = performance.now() + 1500; if (visible && vel && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  fontReady.then(() => {
    name = opts.name; resize(); read();
    new ResizeObserver(() => { resize(); read(); }).observe(canvas);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { read(); wake(); } }).observe(live);
    addEventListener('scroll', () => visible && read(), { passive: true });
  });
  canvas.addEventListener('webglcontextlost', flat);

  return {
    setName(v) { name = v; if (vel) { letters(); wipe = 0.3; wake(); } },
    setScent(k) { if (k === to) return; from = blend > 0.5 ? to : from; to = k; blend = 0; photo(k); wake(); },
    run(n) { for (let i = 0; i < n; i++) sim(1 / 60); draw(); },
    preload(k) { photo(k); },
    save() { draw(); return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.93)); },
  };
}
