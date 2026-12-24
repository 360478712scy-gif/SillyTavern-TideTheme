// 由 build.mjs 从 src/shared/ 拼成
const W = window, D = document; let runtimeDisposed = false;
// ── 光效 ── 开窗时从窗口底下升起来的光屑，关窗时整块窗碎成光片散掉。
// 画在单独的画布上，不挡任何操作；没有东西可画时立刻停笔。系统里关了动画的人一概不画。
const heminiFx = (() => {
  const calm = () => !W.requestAnimationFrame || W.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function board(width, height) {
    const c = D.createElement('canvas'), k = Math.min(1.5, W.devicePixelRatio || 1);
    c.width = Math.round(width * k); c.height = Math.round(height * k);
    c.style.cssText = 'position:absolute;inset:0;width:' + width + 'px;height:' + height + 'px;pointer-events:none';
    c.setAttribute('aria-hidden', 'true');
    const g = c.getContext('2d');
    g?.scale(k, k);
    return { c, g };
  }
  function tone(host) {
    const s = W.getComputedStyle(host), pick = (name, or) => s.getPropertyValue(name).trim() || or;
    return { hoop: pick('--hoop', '240,176,83'), light: host.classList.contains('light-ink') };
  }
  // 光屑：三角、菱形和六边形的小框，慢慢往上飘。layer 要铺在窗口后面。
  function motes(layer, host) {
    if (calm()) return { more() {}, stop() {} };
    let box = layer.getBoundingClientRect(), { c, g } = board(box.width, box.height); const { hoop, light } = tone(host);
    if (!g) return { more() {}, stop() {} };
    layer.appendChild(c);
    const bits = [];
    // 窗口大小变了，画布跟着换一张
    const fit = () => { const now = layer.getBoundingClientRect(); if (Math.abs(now.width - box.width) < 1 && Math.abs(now.height - box.height) < 1) return; const next = board(now.width, now.height); if (!next.g) return; c.replaceWith(next.c); box = now; bits.length = 0; ({ c, g } = next); };
    let raf = 0, last = 0, owed = 0, until = 0;
    const add = (x = rnd(0, box.width), y = rnd(box.height * .55, box.height)) => bits.push({ x, y, r: rnd(.7, 1.7), v: rnd(16, 46), s: rnd(0, 6.3), age: 0, life: rnd(2.6, 5.4), warm: Math.random() < .62 });
    const walls = () => [...layer.getRootNode().querySelectorAll('.win, .orb, .keys, .top-tools')].map(w => { const r = w.getBoundingClientRect(); return [r.left - box.left - 4, r.top - box.top - 4, r.right - box.left + 4, r.bottom - box.top + 4]; });
    let shut = [], lookAgain = 0;
    function draw(now) {
      raf = 0;
      const dt = Math.min(.05, (now - last) / 1000 || .016);
      last = now;
      if (now < until) { owed += dt * 9; while (owed > 1) { owed--; if (bits.length < 46) add(); } }
      if (now > lookAgain) { lookAgain = now + 500; fit(); shut = walls(); }
      g.clearRect(0, 0, box.width, box.height);
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.age += dt;
        if (b.age >= b.life) { bits.splice(i, 1); continue; }
        b.y -= b.v * dt; b.x += Math.sin(b.s + b.age * 1.4) * 9 * dt; if (shut.some(r => b.x > r[0] && b.x < r[2] && b.y > r[1] && b.y < r[3])) continue;
        const t = b.age / b.life, alpha = Math.min(1, t * 5) * (1 - t) * .8;
        const color = (b.warm ? hoop : light ? '120,150,160' : '190,226,232'); g.fillStyle = 'rgba(' + color + ',' + alpha + ')'; g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      }
      if (bits.length || now < until) raf = W.requestAnimationFrame(draw);
    }
    const more = (ms = 5200, burst = 14) => {
      fit();
      until = Math.max(until, W.performance.now() + ms);
      for (let i = 0; i < burst; i++) add();
      if (!raf) { last = W.performance.now(); raf = W.requestAnimationFrame(draw); }
    };
    return { more, stop() { if (raf) W.cancelAnimationFrame(raf); raf = 0; c.remove(); } };
  }
  // 碎裂：把窗口的位置切成一片片三角，从关闭按钮那一角裂开，散成光。窗口本身已经收走，酒馆马上就能接着用。
  function shatter(rects, host, from) {
    if (calm() || !rects.length) return;
    const width = W.innerWidth, height = W.innerHeight, { c, g } = board(width, height), { hoop, light } = tone(host);
    if (!g) return;
    c.style.position = 'fixed'; c.style.zIndex = '2147483646';
    c.setAttribute('popover', 'manual');
    c.style.border = '0'; c.style.padding = '0'; c.style.margin = '0'; c.style.background = 'none'; c.style.maxWidth = 'none'; c.style.maxHeight = 'none';
    D.body.appendChild(c);
    try { c.showPopover?.(); } catch { }
    const bits = [];
    for (const r of rects) {
      const nx = Math.max(2, Math.round(r.width / 68)), ny = Math.max(2, Math.round(r.height / 68));
      const at = [];
      for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++)
        at.push([r.left + r.width * x / nx + (x && x < nx ? rnd(-21, 21) : 0), r.top + r.height * y / ny + (y && y < ny ? rnd(-21, 21) : 0)]);
      const P = (x, y) => at[y * (nx + 1) + x];
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const q = [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)], flip = Math.random() < .5;
        for (const tri of flip ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]]) {
          const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
          const dx = cx - from.x, dy = cy - from.y, far = Math.hypot(dx, dy) || 1;
          bits.push({ cx, cy, p: tri.map(([a, b]) => [a - cx, b - cy]), wait: far / 5200, vx: dx / far * rnd(40, 150) + rnd(-50, 50), vy: dy / far * rnd(20, 90) - rnd(20, 110), w: rnd(-3.4, 3.4), life: rnd(.3, .6), glow: Math.random() ** 2, warm: Math.random() < .05 });
        }
      }
    }
    const start = W.performance.now();
    (function draw(now) {
      const t = (now - start) / 1000;
      let live = 0;
      g.clearRect(0, 0, width, height);
      for (const b of bits) {
        const age = t - b.wait, k = Math.max(0, age) / b.life;
        if (k >= 1) continue;
        live++;
        const s = 1 - k * .55, a = b.w * Math.max(0, age), cos = Math.cos(a) * s, sin = Math.sin(a) * s;
        const x = b.cx + b.vx * Math.max(0, age), y = b.cy + b.vy * Math.max(0, age), fade = (1 - k) * (1 - k);
        g.beginPath();
        b.p.forEach(([px, py], i) => g[i ? 'lineTo' : 'moveTo'](x + px * cos - py * sin, y + px * sin + py * cos));
        g.closePath();
        g.fillStyle = 'rgba(' + (b.warm ? hoop : light ? '255,255,255' : '170,222,234') + ',' + fade * (b.warm ? .4 : light ? .35 + b.glow * .6 : .05 + b.glow * .5) + ')';
        g.fill();
        g.strokeStyle = 'rgba(' + (light ? '110,130,140' : '226,246,250') + ',' + fade * .6 + ')';
        g.lineWidth = .8; g.stroke();
      }
      if (live && t < 1.6) W.requestAnimationFrame(draw); else c.remove();
    })(start);
  }
  function burst(r, host) {
    if (calm()) return; const width = W.innerWidth, height = W.innerHeight, { c, g } = board(width, height), { hoop } = tone(host); if (!g) return; c.style.position = 'fixed'; c.style.zIndex = '30'; (host.shadowRoot.querySelector('dialog[open]') || host.shadowRoot).append(c);
    const w = r.right - r.left, h = r.bottom - r.top, bits = Array.from({ length: Math.min(64, 26 + Math.round((w + h) / 26)) }, () => { const p = Math.random() * 2 * (w + h), x = p < w ? p : p < w + h ? w : p < 2 * w + h ? p - w - h : 0, y = p < w ? 0 : p < w + h ? p - w : p < 2 * w + h ? h : p - 2 * w - h, dx = x - w / 2, dy = y - h / 2, l = Math.hypot(dx, dy) || 1; return { x: r.left + x, y: r.top + y, vx: dx / l * rnd(40, 190) + rnd(-26, 26), vy: dy / l * rnd(40, 190) - rnd(10, 70), a: rnd(0, 6.3), w: rnd(-7, 7), s: rnd(3, 9), life: rnd(.45, .95), hot: Math.random() < .6 }; }), t0 = W.performance.now();
    (function draw(now) { const t = (now - t0) / 1000; let live = 0; g.clearRect(0, 0, width, height); for (const b of bits) { const k = t / b.life; if (k >= 1) continue; live++; const x = b.x + b.vx * t, y = b.y + b.vy * t + 130 * t * t, a = b.a + b.w * t, s = b.s * (1 - k * .5); g.beginPath(); for (let i = 0; i < 3; i++) g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a + i * 2.09) * s, y + Math.sin(a + i * 2.09) * s); g.closePath(); g.fillStyle = 'rgba(' + (b.hot ? hoop : '255,246,226') + ',' + (1 - k) ** 1.6 + ')'; g.fill(); } if (live) W.requestAnimationFrame(draw); else c.remove(); })(t0);
  }
  return { burst, motes, shatter, calm };
})();
// ── 成形 ── 开窗时，一圈光从你点的地方荡开，空气跟着结成一层晶面；晶片从四面八方飞过来，一片咬住一片，拼成窗，冷却之后内容才透出来。
// 和关窗的碎裂是同一种材料，走的是反方向。只画在单独的画布上，不挡操作，约一秒后自己收走。
let lastTap = null;
const tapNow = (within = 900) => lastTap && Date.now() - lastTap.at < within ? lastTap : null;
const heminiForm = (() => {
  const AIR = 4000, SET = 5000;   // 光圈每秒走多少像素；晶片比光圈晚一步开始落位
  const VERT = `#version 300 es
precision highp float; layout(location=0) in vec4 P; layout(location=1) in vec4 Q; uniform vec2 view, from; uniform float t, soft; out vec3 bar; out vec4 look; out float far_;
float h(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
vec3 spin(vec3 v, vec3 a, float r){ float c = cos(r), s = sin(r); return v*c+cross(a,v)*s+a*dot(a,v)*(1.-c); }
void main(){
  vec2 pos = P.xy, mid = P.zw; float r1 = Q.y, r2 = Q.z, r3 = h(r1*7.3+r2), r4 = h(r2*5.1+r1*3.), r5 = h(r1+r2*11.), kind = Q.w; vec2 d = mid-from; float dist = length(d); vec2 dir = d/max(dist,1.);
  float turn, sc = 1., z = 0., fill, edge, flash = 0.; vec2 off = vec2(0.); vec3 ax = normalize(vec3(r1-.5,r3-.5,.0)+1e-3);
  if (kind < .5) {
    float age = t-dist/${AIR.toFixed(1)}, env = smoothstep(-.035,.012,age)*exp(-max(age,0.)/.085); ax = vec3(-dir.y,dir.x,0.); turn = env*(1.5+r3)*(r2>.5?1.:-1.); z = env*(40.+70.*r4); fill = env*(.03+.62*r1*r1*r1)*step(.34,r2); edge = env*(.18+.42*r4); flash = env*env;
  } else {
    float a = dist/${SET.toFixed(1)}+.035+.07*r3, fly = .23+.12*r4, age = t-a, p = clamp(age/fly,0.,1.), k = pow(1.-p,3.4), land = age-fly, seen = smoothstep(0.,.055,age);
    float near = step(.46,r5); z = k*mix(-260.-260.*r4,170.+820.*r5*r5*r5,near); off = (dir*(70.+250.*r1)+vec2(-dir.y,dir.x)*(r2-.5)*260.)*k; turn = k*(2.2+3.6*r4)*(r2>.5?1.:-1.); sc = mix(1.,.45,k*(1.-near*.5));
    float hot = exp(-land*land/.0011), cool = land > 0. ? exp(-land/.105) : 1., cool2 = land > 0. ? exp(-land/.17) : 1.;
    fill = seen*(mix(.10,.07,p)+.52*r1*r1)*cool+hot*(.10+.34*r3); edge = seen*mix(.34,.72,p)*cool2+hot*.55; flash = seen*(1.-p)*.7+hot;
  }
  vec3 v = spin(vec3((pos-mid)*sc*(1.+soft*1.1),0.),ax,turn), n = spin(vec3(0.,0.,1.),ax,turn); vec3 w = vec3(mid+off,z)+v; float s = 1150./max(120.,1150.-w.z); vec2 q = (w.xy-view*.5)*s+view*.5;
  float glint = pow(abs(dot(n,normalize(vec3(-.42,-.60,.68)))),14.); bar = vec3(Q.x<.5,abs(Q.x-1.)<.5,Q.x>1.5); look = vec4(fill*(1.+glint*1.3*flash), edge, glint*flash, step(.945,r2)); far_ = smoothstep(120.,620.,w.z);
  float wc = 1./s; gl_Position = vec4((q.x/view.x*2.-1.)*wc,(1.-q.y/view.y*2.)*wc,0.,wc); if (fill+edge < .004) gl_Position = vec4(3.,3.,0.,1.);
}`;
  const FRAG = `#version 300 es
precision highp float; in vec3 bar; in vec4 look; in float far_; uniform float soft, day; uniform vec3 hoop; out vec4 o;
void main(){
  vec3 fw = fwidth(bar)*mix(1.05,5.,far_); vec3 e3 = smoothstep(fw*.15,fw*1.25,bar); float e = 1.-min(min(e3.x,e3.y),e3.z), rim = min(min(bar.x,bar.y),bar.z)*3.;
  vec3 ice = mix(vec3(.667,.871,.918),vec3(1.),day), line = mix(vec3(.886,.965,.980),vec3(.43,.51,.55),day), amber = hoop;
  if (soft > .5) { float g = smoothstep(0.,1.,rim); float a = (look.x*.20+look.z*.16)*g*g*(1.-day); o = vec4(mix(ice,amber,look.w)*a,a*.25); return; }
  float f = clamp(look.x*mix(1.,1.25,day)*(.80+.20*rim),0.,.92)*mix(1.,.55,far_), l = clamp(look.y*e,0.,1.)*mix(1.,.45,far_); vec3 c = mix(ice,amber,look.w*.92); c += look.z*.9*(1.-day);
  float a = f+l*(1.-f); o = vec4((c*f+mix(line,amber,look.w*.6)*l*(1.-f*.4))*1., a);
}`;
  // 光本身：点击处的一闪、落下来的光线、窗框上跑着的光、最后扫过玻璃的一道反光
  const QV = `#version 300 es
precision highp float; layout(location=0) in vec4 P; layout(location=1) in vec4 Q; uniform vec2 view; out vec2 uv; flat out vec4 info; void main(){ uv = P.zw; info = Q; gl_Position = vec4(P.x/view.x*2.-1.,1.-P.y/view.y*2.,0.,1.); }`;
  const QF = `#version 300 es
precision highp float; in vec2 uv; flat in vec4 info; uniform float t, day; uniform vec3 hoop; uniform vec2 from; out vec4 o;
void main(){
  float kind = info.x; vec3 ice = mix(vec3(.80,.95,1.),vec3(.36,.46,.52),day);
  if (kind < .5) { float r = length(uv), a = exp(-t/.10)*(exp(-r*r/900.)*.95+exp(-r*r/9000.)*.28)+exp(-t/.13)*exp(-uv.y*uv.y/5.)*exp(-abs(uv.x)/(60.+t*1500.))*.95; o = vec4(mix(hoop,vec3(1.),exp(-r*r/420.)*exp(-t/.08))*a,a*.35); return; }
  if (kind < 1.5) { float H = info.y, head = (t-.015)/.24*H*1.06, y = uv.y, on = step(y,head)*smoothstep(-2.,10.,y), tail_ = exp(-(head-y)/190.), core = exp(-uv.x*uv.x/1.6), aura = exp(-uv.x*uv.x/90.); float left = clamp((t-.26)/.30,0.,1.), a = on*(core*(.92*tail_+.30)+aura*.30*tail_)*(1.-left)+exp(-(uv.x*uv.x+(y-head)*(y-head))/60.)*step(head,H*1.03)*.95; o = vec4(mix(ice,vec3(1.),core*.6)*a,a*.35); return; }
  vec2 s = info.yz; float start = info.w, at = t-start; vec2 q = abs(uv-s*.5)-s*.5; float inside = max(q.x,q.y), d = abs(inside), L = 2.*(s.x+s.y), run = uv.y < 1.5 ? uv.x : uv.x > s.x-1.5 ? s.x+uv.y : uv.y > s.y-1.5 ? 2.*s.x+s.y-uv.x : L-uv.y; vec2 near = clamp(uv,vec2(0.),s); vec2 dl = vec2(near.x,s.x-near.x), dt = vec2(near.y,s.y-near.y); float m = min(min(dl.x,dl.y),min(dt.x,dt.y));
  run = m == dt.x ? near.x : m == dl.y ? s.x+near.y : m == dt.y ? s.x+s.y+(s.x-near.x) : 2.*s.x+s.y+(s.y-near.y); float half_ = L*.5, go = clamp(at/.36,0.,1.); go = 1.-pow(1.-go,2.6); float a1 = run/half_, a2 = (L-run)/half_, k = min(a1,a2), lit = 1.-smoothstep(go*half_-26.,go*half_+3.,k*half_), tip = exp(-max(0.,go-k)*half_/110.)*lit, fade = exp(-max(0.,at-.36)/.16);
  float core = exp(-d*d/1.4), aura = exp(-d/7.)*step(0.,at), a = (core*(.95*tip+.42*lit)+aura*(.42*tip+.08*lit))*fade*step(0.,at); float g = at-.40, band = exp(-pow((uv.x+uv.y*.42-(g/.42)*(s.x+s.y*.42+240.)+120.)/54.,2.))*step(0.,g)*step(inside,0.)*.17*(1.-day*.2);
  o = vec4(mix(ice,vec3(1.),core*tip)*a+mix(vec3(.86,.97,1.),vec3(1.),day)*band,a*.35+band*mix(.25,.9,day)); }`;
  let kit = null, dead = false, live = null;
  // 画笔只备一套，用完留着下次接着用。电脑不支持或驱动出错，就老老实实用样式表里的淡入
  function ready() {
    if (kit || dead) return kit; try {
      const c = D.createElement('canvas'), gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('没有显卡画布');
      const make = (v, f) => { const s = (kind, x) => { const o = gl.createShader(kind); gl.shaderSource(o, x); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }, p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, v)); gl.attachShader(p, s(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) }; };
      const mesh = () => { const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } return { vao, buf, n: 0 }; };
      kit = { c, gl, tri: make(VERT, FRAG), quad: make(QV, QF), tris: mesh(), quads: mesh() }; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
      c.setAttribute('aria-hidden', 'true'); c.setAttribute('popover', 'manual'); c.style.cssText = 'position:fixed;inset:0;z-index:2147483646;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;overflow:hidden;pointer-events:none'; c.addEventListener('webglcontextlost', () => { kit = null; live?.(); });
    } catch (err) { dead = true; console.warn('[浮城主题] 开窗动画', err?.message); } return kit;
  }
  // 把一块四边形切成大小不一的三角；q 是四个角，窗口斜着放时四个角并不成矩形
  function facets(out, q, cell, kind, skip) {
    const [a, b, c, d] = q, w = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - d[0], c[1] - d[1])) / 2, h = (Math.hypot(d[0] - a[0], d[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2, nx = Math.max(2, Math.round(w / cell)), ny = Math.max(1, Math.round(h / cell)), at = [], J = .62;
    for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { const u = (x + (x && x < nx ? (Math.random() - .5) * J : 0)) / nx, v = (y + (y && y < ny ? (Math.random() - .5) * J : 0)) / ny; at.push([0, 1].map(i => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v)); }
    const P = (x, y) => at[y * (nx + 1) + x];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const s = [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)]; for (const t of Math.random() < .5 ? [[s[0], s[1], s[2]], [s[0], s[2], s[3]]] : [[s[0], s[1], s[3]], [s[1], s[2], s[3]]]) { const mx = (t[0][0] + t[1][0] + t[2][0]) / 3, my = (t[0][1] + t[1][1] + t[2][1]) / 3; if (skip?.(mx, my)) continue; const r1 = Math.random(), r2 = Math.random(); t.forEach((v, i) => out.push(v[0], v[1], mx, my, i, r1, r2, kind)); } }
  }
  const box = r => [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]];
  const quad = (out, l, t, r, b, map, info) => { for (const [x, y] of [[l, t], [r, t], [r, b], [l, t], [r, b], [l, b]]) out.push(x, y, ...map(x, y), ...info); };
  // panes：每扇窗的四个角；thread：圆钮那一列的位置；space：要不要让整个屏幕跟着荡一圈
  // 画布铺在最上层，不受窗口边界限制，晶片才能从窗外飞进来
  function play({ panes, from, thread, light, hoop = [240, 176, 83], space = true, cell = 66, pace = 1, done }) {
    const k = ready(); if (!k || !panes.length) { done?.(); return null; } live?.(); const { c, gl, tri, quad: qp } = k, W_ = W.innerWidth, H_ = W.innerHeight, dpr = Math.min(2, W.devicePixelRatio || 1, Math.sqrt(4.4e6 / (W_ * H_)));
    const near = p => Math.hypot(Math.max(p[0][0] - from.x, 0, from.x - p[1][0]), Math.max(p[0][1] - from.y, 0, from.y - p[2][1])), T = [], S = []; const hold = panes.map(p => ({ l: Math.min(p[0][0], p[3][0]) - 6, t: Math.min(p[0][1], p[1][1]) - 6, r: Math.max(p[1][0], p[2][0]) + 6, b: Math.max(p[2][1], p[3][1]) + 6 }));
    if (space) facets(T, box({ left: -40, top: -40, right: W_ + 40, bottom: H_ + 40 }), 92, 0, (x, y) => hold.some(r => x > r.l && x < r.r && y > r.t && y < r.b)); for (const p of panes) facets(T, p, cell, 1);
    quad(S, 0, 0, W_, H_, (x, y) => [x - from.x, y - from.y], [0, 0, 0, 0]); if (thread) quad(S, thread.x - 40, thread.top - 30, thread.x + 40, thread.bottom + 30, (x, y) => [x - thread.x, y - thread.top], [1, thread.bottom - thread.top, 0, 0]);
    for (const p of panes) { const [a, b, d, e] = p, w = (b[0] - a[0] + d[0] - e[0]) / 2, h = (e[1] - a[1] + d[1] - b[1]) / 2, m = 26, at = (u, v) => [0, 1].map(i => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (e[i] * (1 - u) + d[i] * u) * v), n = 8; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const U = q => (-m + (w + 2 * m) * q / n), V = q => (-m + (h + 2 * m) * q / n), c4 = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]; for (const [x, y] of c4) S.push(...at(U(x) / w, V(y) / h), U(x), V(y), 2, w, h, near(p) / SET + .05); } }
    gl.bindBuffer(gl.ARRAY_BUFFER, k.tris.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(T), gl.DYNAMIC_DRAW); k.tris.n = T.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, k.quads.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(S), gl.DYNAMIC_DRAW); k.quads.n = S.length / 8;
    c.width = Math.round(W_ * dpr); c.height = Math.round(H_ * dpr); D.body.append(c); try { c.showPopover?.(); } catch { } const long = Math.max(...panes.flat().map(q => Math.hypot(q[0] - from.x, q[1] - from.y))) / SET + 1.05; let raf = 0, last = 0, t = 0;
    const paint = () => { gl.viewport(0, 0, c.width, c.height); gl.clear(gl.COLOR_BUFFER_BIT); const all = p => { gl.useProgram(p.p); gl.uniform2f(p.u('view'), W_, H_); gl.uniform2f(p.u('from'), from.x, from.y); gl.uniform1f(p.u('t'), t); gl.uniform1f(p.u('day'), light ? 1 : 0); gl.uniform3f(p.u('hoop'), ...hoop.map(v => v / 255)); }; all(tri); gl.bindVertexArray(k.tris.vao); if (!light) { gl.uniform1f(tri.u('soft'), 1); gl.drawArrays(gl.TRIANGLES, 0, k.tris.n); } gl.uniform1f(tri.u('soft'), 0); gl.drawArrays(gl.TRIANGLES, 0, k.tris.n); all(qp); gl.bindVertexArray(k.quads.vao); gl.drawArrays(gl.TRIANGLES, 0, k.quads.n); };
    const stop = () => { if (raf) W.cancelAnimationFrame(raf); raf = 0; live = null; c.remove(); c.width = c.height = 1; done?.(); }; live = stop;
    // 主线程偶尔会被占住一下。时间按走过的画面算，宁可慢一拍，也不跳过去
    const tick = now => { raf = 0; if (!kit) return; t += last ? Math.min(.034, (now - last) / 1000) * pace : 0; last = now; paint(); if (t < long) raf = W.requestAnimationFrame(tick); else stop(); }; raf = W.requestAnimationFrame(tick); return stop;
  }
  // 小窗也是同一套动作：从点的地方拼起来，关的时候碎开
  const toneOf = host => ({ light: host.classList.contains('light-ink'), hoop: W.getComputedStyle(host).getPropertyValue('--hoop').split(',').map(Number) });
  function sheet(d) {
    if (!d.open) d.showModal(); const host = d.getRootNode().host || D.documentElement; if (heminiFx.calm()) return; const r = d.getBoundingClientRect(), tap = tapNow(), from = tap ? { x: tap.x, y: tap.y } : { x: r.left + r.width / 2, y: r.top + r.height / 2 }; if (!ready()) { d.setAttribute('data-roll', ''); return; }
    d.style.setProperty('--ox', (from.x - r.left).toFixed(1) + 'px'); d.style.setProperty('--oy', (from.y - r.top).toFixed(1) + 'px'); d.setAttribute('data-form', ''); W.setTimeout(() => d.removeAttribute('data-form'), 900);
    play({ panes: [box(r)], from, space: false, cell: Math.max(38, Math.min(62, Math.sqrt(r.width * r.height) / 10)), pace: 1.18, ...toneOf(host) });
  }
  function unsheet(d) {
    if (!d?.open || runtimeDisposed) return; live?.(); const r = d.getBoundingClientRect(), tap = tapNow(420), host = d.getRootNode().host || D.documentElement; heminiSound.play('shut'); if (r.width > 9) heminiFx.shatter([r], host, tap && tap.x > r.left - 40 && tap.x < r.right + 40 ? tap : { x: r.right - 32, y: r.top + 28 });
  }
  // 声音设备和显卡程序都要花点时间才能就绪：趁页面闲着先备好，点下去就不用等
  function start({ near: gate } = {}) {
    const idle = (fn, wait) => W.requestIdleCallback ? W.requestIdleCallback(fn, { timeout: wait }) : W.setTimeout(fn, 400), sound = () => { if (!runtimeDisposed) heminiSound.warm(); }; let first = true;
    const tap = e => { lastTap = { x: e.clientX, y: e.clientY, at: Date.now() }; if (first) { first = false; idle(sound, 2500); } }, near = e => { if (gate ? !e.target?.closest?.(gate) : !/^hemini-/.test(e.target?.id || '')) return; D.removeEventListener('pointerover', near, true); W.setTimeout(sound, 0); W.setTimeout(() => { if (!runtimeDisposed) warm(); }, 30); };
    D.addEventListener('pointerdown', tap, { capture: true, passive: true }); D.addEventListener('pointerover', near, { capture: true, passive: true }); const later = W.setTimeout(() => { if (!runtimeDisposed && W.matchMedia?.('(hover: hover)').matches) idle(warm, 8000); }, 3000);
    return () => { D.removeEventListener('pointerdown', tap, true); D.removeEventListener('pointerover', near, true); W.clearTimeout(later); live?.(); kit?.gl.getExtension('WEBGL_lose_context')?.loseContext(); kit = null; dead = !gate; warmed = false; };
  }
  let warmed = false;
  function warm() { if (warmed || live || heminiFx.calm()) return; warmed = true; const k = ready(); if (!k) return; const { gl } = k; k.c.width = k.c.height = 2; gl.viewport(0, 0, 2, 2); for (const [p, m] of [[k.tri, k.tris], [k.quad, k.quads]]) { gl.useProgram(p.p); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(24), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.flush(); }
  return { play, sheet, unsheet, start, warm, stop: () => live?.() };
})();
// ── 全息投影 ── 你正在玩的那张卡，被投成一尊由光线织成的像：一行行扫描线顺着起伏走，明暗分成三层前后错开，底下是发光的投影盘。
// 封面是人、是风景、是标题都行；没有封面就投一枚晶石。鼠标移上去，会有一小块扫描窗把原图照清楚。
// 只用显卡画，不下载任何东西；画不出来就直接放原图。
const heminiHolo = (() => {
  const HEAD = `#version 300 es
precision highp float; uniform sampler2D pic, map; uniform vec2 turn, lev, size; uniform vec4 crop, lens; uniform float t, show, asp, fa, wave, hit, seed, gap, k, pale; uniform vec3 aura;
const vec3 HOT = vec3(1.,.66,.24), COOL = vec3(.10,.56,.74);
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float tone_(vec2 uv, float lod){ return smoothstep(lev.x,lev.y,dot(textureLod(pic,crop.xy+uv*crop.zw,lod).rgb,vec3(.3,.59,.11))); }
float deep(vec2 uv){ return (texture(map,uv).g-.5)*.36+.045*exp(-pow((uv.y-wave)*9.,2.)); }
vec4 toView(vec3 p, float tilt){ float cy = cos(turn.x), sy = sin(turn.x), cx = cos(turn.y+tilt), sx = sin(turn.y+tilt); p = vec3(p.x*cy+p.z*sy, p.y, -p.x*sy+p.z*cy); p = vec3(p.x, p.y*cx-p.z*sx, p.y*sx+p.z*cx); float w = 2.2-p.z; return vec4(p.x/asp*4.1/w, (p.y+.048)*4.1/w, 0., 1.); }
float slip(float y){ float s = floor(y*17.+seed*31.); return step(.62,h(vec2(s,seed+1.3)))*(h(vec2(s,seed+7.1))-.5)*hit; }`;
  // 像：一张跟着明暗起伏的曲面，画三遍，暗部在后、亮部在前
  const FILM_V = HEAD + `
uniform vec2 grid; uniform float layer; out vec2 uv; void main(){ int q = gl_VertexID/6, i = gl_VertexID%6; vec2 c = vec2(q%int(grid.x), q/int(grid.x)), o = vec2(i==1||i==2||i==4?1.:0., i==2||i==4||i==5?1.:0.); uv = (c+o)/grid; vec3 p = vec3((uv.x-.5)*fa*1.02, (.5-uv.y)*.97-.012, deep(uv)+layer*gap); p.x += slip(uv.y)*.16; gl_Position = toView(p,0.); }`;
  const FILM_F = HEAD + `
in vec2 uv; uniform float layer, rows, cols, fine, sure, lift; out vec4 o;
vec3 paint_(vec2 u, float lod){ vec3 c = textureLod(pic,crop.xy+u*crop.zw,lod).rgb; c = clamp((c-lev.x)/(lev.y-lev.x),0.,1.2); float l = dot(c,vec3(.3,.59,.11)); c = max(mix(vec3(l),c,1.22),0.); c = pow(c,vec3(lift)); c = c*(1.+c*.08)/(1.+c*.32); return c+aura*.085*(1.-smoothstep(0.,.55,l)); }
void main(){
  float y = uv.y*rows, id = floor(y), f = abs(fract(y)*2.-1.), aa = fwidth(y)*1.5, ry = (id+.5)/rows, cut = slip(ry), band = exp(-pow((uv.y-wave)*13.,2.)), own = texture(map,uv).r, who = mix(mix(1.,own,.38),own,sure); vec2 u = vec2(uv.x,mix(uv.y,ry,.75));
  float sp = .0022+.05*abs(cut)+.008*band; vec3 c = vec3(paint_(u+vec2(sp,0.),fine).r,paint_(u,fine).g,paint_(u-vec2(sp,0.),fine).b), far = paint_(u,fine+2.6); float l = dot(c,vec3(.3,.59,.11));
  vec2 e = min(uv,1.-uv)*vec2(fa,1.); e.y = min(e.y,(1.-uv.y)*mix(.95,.62,sure)); float edge = min(e.x,e.y), cell = floor(uv.x*cols), r1 = h(vec2(cell,id)), r2 = h(vec2(id,3.7)), keep = smoothstep(.0,mix(.165,.19,sure)*(1.+.12*pale),edge-mix(.055,.016,pale)*r2+.014*sin(t*.6+id*1.9)*r2+.05*(who-.4)); float solid = step(r1,pow(keep,.8)*1.25-.07);
  float cx = fract(uv.x*cols), ax = fwidth(uv.x*cols), slit = smoothstep(0.,ax*1.4,cx-.10)*smoothstep(0.,ax*1.4,.96-cx), dash = mix(slit,1.,smoothstep(.25,.75,keep*(.55+.6*who)));
  float th = mix(.30,.76,pow(clamp(l,0.,1.),.85)), a = smoothstep(th+aa,th-aa,f)*dash; float d = abs(dot(paint_(u+vec2(.007,0.),fine)-paint_(u-vec2(.007,0.),fine),vec3(.33)))+abs(dot(paint_(u+vec2(0.,.007),fine)-paint_(u-vec2(0.,.007),fine),vec3(.33))), line = smoothstep(.14,.55,d);
  float rise = show*1.35-(1.-uv.y), up = smoothstep(0.,.06,rise-r1*.10), lip = up*smoothstep(.20,0.,rise-r1*.10), body = mix(.52,1.,smoothstep(.12,.55,who)); vec3 col;
  if (layer < .5) { col = c*(a+(1.-a)*mix(mix(.42,.22,sure),.60,smoothstep(.42,.90,who)))*body*.92+far*.05; col += HOT*band*(.07+.17*l)*a; col = mix(col,HOT*1.5*a,lip); }
  else { float hi = smoothstep(.52,.82,l); col = (c*.10*hi+mix(c,HOT,.40)*line*.40)*a*who+far*smoothstep(.50,.85,dot(far,vec3(.33)))*.07*who; }
  vec2 pu = crop.xy+u*crop.zw, pin = step(vec2(0.),pu)*step(pu,vec2(1.)); float cutout = smoothstep(.12,.70,textureLod(pic,pu,fine).a)*pin.x*pin.y;
  float foot = smoothstep(.86,.985,uv.y); col = mix(col,HOT*(.25+.75*l)*a,foot*.55); float amp = solid*up*(.22+.78*keep)*cutout*(.94+.06*h(vec2(id,floor(t*9.)))); col *= amp;
  if (layer < .5) { vec2 q = abs(gl_FragCoord.xy/k-lens.xy); float in_ = step(max(q.x,q.y),lens.z)*lens.w; vec4 im = texture(pic,crop.xy+uv*crop.zw); in_ *= im.a*pin.x*pin.y; col = mix(col,im.rgb*(.95+.05*sin(gl_FragCoord.y/k*2.1))*1.08*im.a,in_); float rim = (1.-smoothstep(.12,.86,keep))*(1.-in_), cover = amp*(.62+.30*a)*body; if (pale > .5) { float mist = 1.-.62*rim*rim; cover *= mist; col = mix(col*mist,vec3(cover)*vec3(.97,.985,1.),rim*(.62+.38*rim)); } else col = mix(col,(aura*.34+c*.5)*amp,rim*.42); o = vec4(col,max(in_,cover)); }
  else o = vec4(col*(pale > .5 ? .6 : 1.),0.); }`;
  // 从像上剥落、往上飘的光屑
  const DUST_V = HEAD + `
out vec4 c; void main(){ float i = float(gl_VertexID); vec2 r = vec2(h(vec2(i,1.7)),h(vec2(i,9.2))), s = vec2(h(vec2(i,4.4)),h(vec2(i,6.1))); float life = fract(s.y+t*(.045+.07*s.x)), rim = step(.42,s.x); vec2 uv = rim>.5?(r.x<.5?vec2(r.y*r.y*.16+(r.x<.25?0.:1.)*(1.-r.y*r.y*.32),s.y):vec2(r.y,(r.x<.75?.02:.10)+s.x*.10)):r; float l = tone_(uv,2.); vec3 p = vec3((uv.x-.5)*fa*1.02,(.5-uv.y)*.97-.012,deep(uv)); vec2 away = normalize(vec2(uv.x-.5,.62-uv.y)+1e-3); p.xy += away*life*.12+vec2(sin(t*.8+i)*.006,life*.10); p.z += (s.y-.5)*.16+life*.06+hit*.10*(r.y-.3); p.x += slip(uv.y)*.2;
  gl_Position = toView(p,0.); gl_PointSize = k*(.8+1.9*s.y*s.y); float a = smoothstep(0.,.12,life)*pow(1.-life,1.4)*smoothstep(.5,1.,show)*(.25+.75*l); c = vec4(mix(aura*1.15+.08,HOT*1.2,step(.72,s.x)),a); }`;
  const DUST_F = `#version 300 es
precision highp float; in vec4 c; out vec4 o; void main(){ vec2 q = abs(gl_PointCoord-.5); float a = smoothstep(.5,.34,max(q.x,q.y))*c.a; o = vec4(c.rgb*a,a*.6); }`;
  // 投影盘：四圈光，各转各的
  const DISC_V = HEAD + `
uniform float lay; out vec3 g; void main(){ int ring = gl_VertexID/576, q = (gl_VertexID%576)/6, i = gl_VertexID%6; float s = float(q)+(i==1||i==2||i==4?1.:0.), v = i==2||i==4||i==5?1.:0., an = s/96.*6.28318; float R = ring==0?.330:ring==1?.300:ring==2?.250:.12+.24*fract(t*.22), w = ring==0?.0042:ring==1?.012:ring==2?.0072:.0036; w *= mix(1.,.95/lay,sin(an)*sin(an)); float rr = (R+(v-.5)*w*2.)*min(1.,asp/.64); g = vec3(an/6.28318,v,float(ring)); gl_Position = toView(vec3(cos(an)*rr*.96,-.466,sin(an)*rr*.96*lay),.10*lay); }`;
  const DISC_F = HEAD + `
in vec3 g; out vec4 o; void main(){ float r = g.z, a = r<.5?.75:r<1.5?step(fract(g.x*72.+t*.10),.26)*(.35+.65*step(fract(g.x*8.+t*.10/9.),.12)):r<2.5?step(fract(g.x*3.-t*.055),.62)*.95:(1.-fract(t*.22))*.55; a *= smoothstep(0.,.25,show)*(1.+hit*.8)*smoothstep(0.,1.,min(g.y,1.-g.y)/max(fwidth(g.y)*1.2,1e-4)); vec3 c = mix(HOT,aura*1.2+.1,step(.5,r)*step(r,1.5)); if (pale > .5) { c = mix(vec3(.86,.50,.06),aura*.55+vec3(.18,.10,.02),step(.5,r)*step(r,1.5)); o = vec4(c*a,a); return; } o = vec4(c*a,a*.6); }`;
  // 盘上升起的光：每一道的颜色，就是它上面那一截画的颜色。像的背后还有一圈它自己的光
  const BEAM_V = HEAD + `
uniform float halo; out vec2 g; void main(){ int i = gl_VertexID; vec2 v = vec2(i==1||i==2||i==4?1.:0., i==2||i==4||i==5?1.:0.); g = vec2(v.x*2.-1.,v.y); gl_Position = halo>.5 ? vec4(v*2.-1.,0.,1.) : vec4((v.x*2.-1.)*mix(min(.78,.60/asp),.98*fa/asp,v.y)-sin(turn.x)*.10*v.y, -.80+v.y*.86, 0., 1.); }`;
  const BEAM_F = HEAD + `
uniform float halo; in vec2 g; out vec4 o; void main(){
  if (halo > .5) { vec2 u = vec2(g.x*.5+.5,1.-g.y); vec3 c = textureLod(pic,crop.xy+clamp((u-.5)*.86+.5,0.,1.)*crop.zw,6.2).rgb; vec2 d = (u-vec2(.5,.45))*vec2(1.5*asp/fa,1.18); vec2 m = min(u,1.-u); float a = exp(-dot(d,d)*3.6)*smoothstep(.15,.9,show)*smoothstep(0.,.20,min(m.x*1.2,m.y)); c = mix(c,aura,.35)*a*.30; o = vec4(c,a*.10); return; }
  vec2 n = gl_FragCoord.xy/(size*k)*2.-1.; float gy = (n.y+.80)/.86, gx = (n.x+sin(turn.x)*.10*gy)/mix(min(.78,.60/asp),.98*fa/asp,gy);
  float x = gx*.5+.5, col = floor(x*58.), r = h(vec2(col,2.3)), thin = smoothstep(.5,.12,abs(fract(x*58.)-.5)), dip = sqrt(max(0.,1.-gx*gx))*.13, run = fract(t*(.10+.16*r)+r*7.), pulse = exp(-pow((gy-run*1.1)*9.,2.)); vec3 c = textureLod(pic,crop.xy+vec2(x*.84+.08,.86)*crop.zw,3.4).rgb;
  float a = step(0.,gy)*step(gy,1.)*step(abs(gx),1.)*smoothstep(-.02,.10,gy-.13+dip)*pow(max(0.,1.-gy),1.5)*(1.-pow(min(1.,abs(gx)),5.))*(.10+.34*thin*step(.42,r)+pulse*thin*.55*step(.55,r))*smoothstep(0.,.35,show)*(1.+hit*.8); c = mix(c*1.5+.05,HOT,.30*(1.-gy)); o = vec4(c*a,a*.25); }`;
  // 边上的刻度和扫描窗
  const MARK_V = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); gl_Position = vec4(p,0.,1.); }`;
  const MARK_F = HEAD + `
out vec4 o; float bar(float d, float w){ return smoothstep(w+.6,w-.2,abs(d)); }
void main(){ vec2 p = gl_FragCoord.xy/k; p.y = size.y-p.y; float a = 0.; vec2 e = min(p,size-p)-5.; float L = 13.; a = max(a,(bar(e.x-.7,.75)*step(e.y,L)*step(-.2,e.y)+bar(e.y-.7,.75)*step(e.x,L)*step(-.2,e.x))*.85);
  float x = size.x-p.x, top = 34., bot = size.y-44., in_ = step(top,p.y)*step(p.y,bot), n = (p.y-top)/7., big = step(mod(floor(n+.5),5.),.5); a = max(a,in_*bar((fract(n+.5)-.5)*7.,.42)*step(6.,x)*step(x,big>.5?13.:9.5)*(big>.5?.62:.34)); float wy = clamp(mix(top,bot,wave),top-8.,bot+8.), d = abs(p.y-wy); a = max(a,step(top,wy)*step(wy,bot)*smoothstep(.6,-.4,d-(x-15.)*.75)*step(15.,x)*step(x,21.));
  vec3 c = mix(aura*1.1+.12,HOT*1.1,.55); a *= smoothstep(.2,.8,show);
  if (lens.w>.01) { vec2 q = abs(vec2(p.x,size.y-p.y)-lens.xy); float m = max(q.x,q.y), z = lens.z, fr = bar(m-z,.55), co = bar(m-z-3.5,1.)*step(z*.55,min(q.x,q.y)), cr = bar(m-z-5.,5.)*step(min(q.x,q.y),.55); float b = max(max(fr*.55,co),cr*.8)*lens.w; o = vec4(mix(c*a,HOT*1.15*b,step(a,b)),max(a,b)*.8); return; }
  if (pale > .5) { o = vec4(vec3(.84,.50,.08)*a,a); return; } o = vec4(c*a,a*.7); }`;
  // 没有封面时浮着的那枚晶石
  function gem() { const c = D.createElement('canvas'), g = c.getContext('2d'); c.width = 300; c.height = 400; g.translate(150, 200); const P = [[0, -150], [92, 0], [0, 150], [-92, 0], [22, 14]], F = [[0, 1, 4, '#ffffff'], [0, 4, 3, '#b9d6da'], [4, 1, 2, '#7fa3a8'], [3, 4, 2, '#41585c']]; for (const [a, b, d, k] of F) { g.beginPath(); g.moveTo(...P[a]); g.lineTo(...P[b]); g.lineTo(...P[d]); g.closePath(); g.fillStyle = k; g.fill(); } return c; }
  // 看一眼封面：主色拿去染整个菜单，明暗范围拿来定扫描线的粗细
  function read(img) {
    try { const c = D.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 24; c.height = 32; g.drawImage(img, 0, 0, 24, 32); const d = g.getImageData(0, 0, 24, 32).data, L = []; let x0 = 24, y0 = 32, x1 = -1, y1 = -1, holes = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 24; x++) if (d[(y * 24 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } else holes++; const rect = holes > 30 && x1 > x0 && y1 > y0 ? [Math.max(0, x0 - .5) / 24, Math.max(0, y0 - .5) / 32, (Math.min(24, x1 + 1.5) - Math.max(0, x0 - .5)) / 24, (Math.min(32, y1 + 1.5) - Math.max(0, y0 - .5)) / 32] : [0, 0, 1, 1]; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 40) continue; const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), w = (hi - lo) / 255 * (hi / 255) + .02; r += d[i] * w; gg += d[i + 1] * w; b += d[i + 2] * w; n += w; L.push((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255); } L.sort((x, y) => x - y); const lo = L[Math.floor(L.length * .03)], hi = L[Math.floor(L.length * .985)], mid = L.reduce((a, v) => a + Math.max(0, Math.min(1, (v - lo) / Math.max(.2, hi - lo))), 0) / L.length; return { rect, cut: holes > 30, color: [r, gg, b].map(v => Math.round(v / n)), lift: mid < .36 ? .94 - Math.min(.26, (.36 - mid) * 1.7) : .94, lev: [Math.min(.12, lo * .8), Math.max(.26, Math.min(1, hi * 1.06))] }; } catch { return { rect: [0, 0, 1, 1], color: null, lift: .94, lev: [0, .9] }; }
  }
  // 从边上往里走，越要跨过颜色变化才到得了的地方，越像主体；再偏向中间和下面。人、物、风景都给得出一层像样的前后
  function relief(img, crop) {
    const w = 40, h = 54, out = new Uint8Array(w * h * 4); let d; try { const c = D.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height; c.width = w; c.height = h; g.drawImage(img, crop[0] * iw, crop[1] * ih, crop[2] * iw, crop[3] * ih, 0, 0, w, h); d = g.getImageData(0, 0, w, h).data; } catch { d = null; }
    const at = (x, y) => y * w + x, cost = new Float32Array(w * h).fill(1e9), gap = (a, b) => { a *= 4; b *= 4; return Math.max(0, Math.hypot(d[a] - d[b], d[a + 1] - d[b + 1], d[a + 2] - d[b + 2]) / 255 - .045); }; let s = new Float32Array(w * h);
    if (d) { for (let x = 0; x < w; x++) { cost[at(x, 0)] = 0; cost[at(x, h - 1)] = .5; } for (let y = 0; y < h; y++) { const k = y > h * .7 ? .3 : 0; cost[at(0, y)] = Math.min(cost[at(0, y)], k); cost[at(w - 1, y)] = Math.min(cost[at(w - 1, y)], k); }
      for (let n = 0; n < 6; n++) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = at(x, y); if (x) cost[i] = Math.min(cost[i], cost[i - 1] + gap(i, i - 1)); if (y) cost[i] = Math.min(cost[i], cost[i - w] + gap(i, i - w)); } for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = at(x, y); if (x < w - 1) cost[i] = Math.min(cost[i], cost[i + 1] + gap(i, i + 1)); if (y < h - 1) cost[i] = Math.min(cost[i], cost[i + w] + gap(i, i + w)); } }
      const top = [...cost].sort((a, b) => a - b)[Math.floor(w * h * .92)] || 1; for (let i = 0; i < s.length; i++) s[i] = Math.min(1, cost[i] / Math.max(.12, top)); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / (w - 1) - .5, v = y / (h - 1) - .46; s[at(x, y)] = s[at(x, y)] * .58 + Math.exp(-(u * u) / .085 - (v * v) / .15) * .52; }
    const soft = (q, n) => { for (; n; n--) { const o = new Float32Array(q.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0, c = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; a += q[at(X, Y)]; c++; } o[at(x, y)] = a / c; } q = o; } return q; }, near = soft(s, 1), deep = soft(s, 4);
    let inn = 0, all = 0; if (d) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = at(x, y), g = gap(i, i + 1) + gap(i, i + w); all += g; inn += g * Math.max(0, Math.min(1, (near[i] - .30) / .35)); } const r = all ? 1 - inn / all : 0, sure = d ? 1 - Math.max(0, Math.min(1, (r - .30) / .16)) : 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = at(x, y); out[i * 4] = Math.min(255, near[i] * 255); out[i * 4 + 1] = Math.max(0, Math.min(255, (deep[i] * .74 + y / h * .26) * 255)); out[i * 4 + 3] = 255; } return { w, h, out, sure: sure * sure * (3 - 2 * sure) };
  }
  // 取封面的哪一块：平常的图裁到合适的宽高；抠好的图整个留着，不够的那边往外补空，脚落在盘上
  function frame(k, ia, fa, cw, ch) { const R = k.rect; if (!k.cut) return [R[0] + (1 - cw) / 2 * R[2], R[1] + (1 - ch) * .16 * R[3], cw * R[2], ch * R[3]]; const w = ia > fa ? R[2] : R[2] * fa / ia, h = ia > fa ? R[3] * ia / fa : R[3]; return [R[0] - (w - R[2]) / 2, R[1] - (h - R[3]), w, h]; }
  // 灰扑扑的封面也要投得出颜色：提亮、提纯，太灰就用冷青色
  function vivid(c) { if (!c) return [.36, .82, .92]; const m = Math.max(...c, 1), v = c.map(x => x / m), lo = Math.min(...v), sat = 1 - lo; if (sat < .07) return [.42, .84, .94]; const k = Math.max(1, .62 / sat); return v.map(x => Math.max(.10, 1 - (1 - x) * k)); }
  function create(mount, { onColor, pale = () => false, lay = 1 } = {}) {
    const cv = D.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); mount.replaceChildren(cv); const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }), quiet = () => !!W.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let P = null, tex = null, map = null, mapAt = '', img = null, look = null, raf = 0, last = 0, t = 0, show = 0, to = 0, mx = 0, my = 0, sx = 0, sy = 0, src = null, gone = false, hit = 0, seed = 0, next = 5, wave = -.4, gap = .055, wide = .055, over = 0, see = 0, lx = 0, ly = 0, gx = 0, gy = 0, cut = 1, sure = 1, late = 0, tries = 0, took = 1e3; const one = new Uint8Array(4);
    const plain = p => { mount.replaceChildren(p.nodeName === 'CANVAS' ? p : Object.assign(D.createElement('img'), { src: p.src, alt: '' })); };
    if (gl) try {
      const make = (v, f) => { const s = (kind, x) => { const o = gl.createShader(kind); gl.shaderSource(o, x); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }, p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, v)); gl.attachShader(p, s(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) }; };
      P = { beam: make(BEAM_V, BEAM_F), disc: make(DISC_V, DISC_F), film: make(FILM_V, FILM_F), dust: make(DUST_V, DUST_F), mark: make(MARK_V, MARK_F) }; gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } catch (err) { console.warn('[浮城主题] 全息像', err?.message); P = null; }
    const ease = (from, goal, dt, speed) => from + (goal - from) * (1 - Math.exp(-dt * speed));
    function paint(dt) {
      const k = 2 * cut, w = mount.clientWidth, h = mount.clientHeight; if (!w || !h || !img) return; const pw = Math.round(w * k), ph = Math.round(h * k); if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; } gl.viewport(0, 0, pw, ph);
      const still = quiet(); t += dt; show = ease(show, to, dt, 1.9); sx = ease(sx, mx, dt, 4); sy = ease(sy, my, dt, 4); hit = still ? 0 : Math.max(0, hit - dt * 2.6); wide = ease(wide, gap, dt, 3); see = ease(see, over, dt, 9); lx = ease(lx, gx, dt, 14); ly = ease(ly, gy, dt, 14);
      if (!still) { wave += dt * .30; if (wave > 1.9) wave = -.25; if (t > next) { next = t + 4.5 + Math.random() * 5; hit = Math.max(hit, .55); } if (hit > .02 && Math.random() < dt * 16) seed = Math.random() * 9; } else wave = -1;
      const asp = w / h, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, R = look.rect, ia = iw * R[2] / (ih * R[3]), fa = Math.min(asp, Math.max(ia, .70)); let cw = 1, ch = 1; if (ia > fa) cw = fa / ia; else ch = ia / fa;
      const box = frame(look, ia, fa, cw, ch), tag = src + box.map(v => v.toFixed(2)); if (mapAt !== tag) { mapAt = tag; const m = relief(img, box); sure = m.sure; map ??= gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.out); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.activeTexture(gl.TEXTURE0); }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const yaw = still ? .16 : sx * .34 + Math.sin(t * .42) * .17, pitch = still ? 0 : sy * .16 + Math.sin(t * .31) * .035;
      const use = p => { gl.useProgram(p.p); gl.uniform2f(p.u('turn'), yaw, pitch); gl.uniform4f(p.u('crop'), ...box); gl.uniform1i(p.u('map'), 1); gl.uniform2f(p.u('lev'), ...look.lev); gl.uniform3f(p.u('aura'), ...look.glow); gl.uniform2f(p.u('size'), w, h); gl.uniform4f(p.u('lens'), lx, h - ly, 40, see); for (const [n, v] of [['t', t], ['show', show], ['asp', asp], ['fa', fa], ['wave', wave], ['hit', hit], ['seed', seed], ['gap', wide], ['k', k], ['pale', pale() ? 1 : 0]]) gl.uniform1f(p.u(n), v); return p; };
      const lit = use(P.beam); for (const v of [1, 0]) { gl.uniform1f(lit.u('halo'), v); gl.drawArrays(gl.TRIANGLES, 0, 6); } gl.uniform1f(use(P.disc).u('lay'), lay); gl.drawArrays(gl.TRIANGLES, 0, 2304);
      const f = use(P.film); gl.uniform2f(f.u('grid'), 40, 56); gl.uniform1f(f.u('sure'), sure); gl.uniform1f(f.u('lift'), look.lift); gl.uniform1f(f.u('rows'), Math.round(h / 3)); gl.uniform1f(f.u('cols'), Math.round(w * fa / asp / 5.2)); gl.uniform1f(f.u('fine'), Math.max(0, Math.log2((ih > 900 ? 900 : ih) * box[3] / (h / 3)) - 1.3)); for (let i = 0; i < 2; i++) { gl.uniform1f(f.u('layer'), i); gl.drawArrays(gl.TRIANGLES, 0, 40 * 56 * 6); }
      use(P.dust); gl.drawArrays(gl.POINTS, 0, 1100); use(P.mark); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function tick(ms) {
      raf = 0; if (gone) return; const busy = Math.abs(to - show) > .01 || hit > .02 || Math.abs(over - see) > .02 || over > 0; if (ms - last < (busy ? 14 : 30)) { raf = W.requestAnimationFrame(tick); return; } const gapMs = ms - last, dt = Math.min(.05, gapMs / 1000 || .016); last = ms; const from = tries < 6 && show > .02 ? W.performance.now() : 0; paint(dt);
      if (from) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); if (++tries > 2) took = Math.min(took, W.performance.now() - from); if (tries === 6 && took > 10) cut = Math.max(.4, Math.sqrt(10 / took)); }
      late = Math.max(0, late + (gapMs > 58 && gapMs < 400 ? 1 : -.25)); if (late > 14 && cut > .55) { cut *= .78; late = 0; }
      if (!quiet() || Math.abs(to - show) > .01) raf = W.requestAnimationFrame(tick);
    }
    const wake = () => { if (!raf && !gone && img && P) { last = W.performance.now(); raf = W.requestAnimationFrame(tick); } };
    function use(p) {
      if (gone) return; img = p; const seen = read(p); look = { rect: seen.rect, cut: seen.cut, lift: seen.lift, lev: seen.lev, glow: vivid(p.nodeName === 'CANVAS' ? null : seen.color) }; onColor?.(p.nodeName === 'CANVAS' ? null : seen.color); if (!P) return plain(p); if (cv.parentNode !== mount) mount.replaceChildren(cv);
      if (!tex) tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); let q = p; const big = Math.max(p.naturalWidth || p.width, p.naturalHeight || p.height); if (big > 900) { q = D.createElement('canvas'); const r = 900 / big; q.width = Math.round((p.naturalWidth || p.width) * r); q.height = Math.round((p.naturalHeight || p.height) * r); q.getContext('2d').drawImage(p, 0, 0, q.width, q.height); }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.generateMipmap(gl.TEXTURE_2D); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); show = quiet() ? 1 : 0; to = 1; wake();
    }
    const spot = e => { const r = mount.getBoundingClientRect(); gx = (e.clientX - r.left) / r.width * mount.clientWidth; gy = (e.clientY - r.top) / r.height * mount.clientHeight; if (!over) { lx = gx; ly = gy; } over = 1; wake(); }, leave = () => { over = 0; }, again = () => { if (!quiet()) { show = 0; hit = .7; wake(); } };
    // 显卡被重置（睡眠唤醒、驱动更新）：换成原图，不留一块空白
    cv.addEventListener('webglcontextlost', () => { if (gone || !P) return; P = null; if (raf) W.cancelAnimationFrame(raf); raf = 0; if (img) plain(img); });
    if (P) { mount.addEventListener('pointermove', spot); mount.addEventListener('pointerleave', leave); mount.addEventListener('click', again); }
    return { set(url) { if (url === src) return; src = url; if (!url) return use(gem()); const p = new W.Image(); p.onload = () => src === url && use(p); p.onerror = () => src === url && use(gem()); p.src = url; }, replay() { if (!quiet() && img) { show = 0; to = 1; wake(); } }, point(x, y) { mx = x; my = y; }, spread(v) { gap = v; }, tone() { wake(); }, pop(v = 1) { if (!quiet()) { hit = Math.max(hit, v); seed = Math.random() * 9; wave = -.15; wake(); } }, stop() { gone = true; if (raf) W.cancelAnimationFrame(raf); mount.removeEventListener('pointermove', spot); mount.removeEventListener('pointerleave', leave); mount.removeEventListener('click', again); gl?.getExtension('WEBGL_lose_context')?.loseContext(); } };
  }
  return { create };
})();
// ── 界面音效 ── 骨架是电：会张合的锯齿波、往下坠的低音、被降了采样的电子颗粒、左右来回的短回声；表面是一层会发光的玻璃。
// 开关窗动静大，移动、换页、选中只是小小的几粒；出错是另一种低声，好分辨。
// 全是浏览器现场合成的，不带音频文件。只在面板里响，「系统」页能关。
const heminiSound = (() => {
  const KEY = 'fort-theme-sound-v1'; let ctx = null, kit = null, last = 0, rest = 0;
  const isOn = () => { try { return W.localStorage.getItem(KEY) !== '0'; } catch { return true; } };
  // 声音都从这里出去：一路直达，一路进混响；高频统一压暗，几声叠在一起也不会炸
  function room(c, dest) {
    const rate = c.sampleRate, noise = c.createBuffer(1, rate, rate), n = noise.getChannelData(0); for (let i = 0, a = 0, b = 0; i < n.length; i++) { a = a * .82 + (Math.random() * 2 - 1) * .18; b = b * .6 + a * .4; n[i] = b * 3.2; }
    const size = Math.floor(rate * 1.15), hall = c.createBuffer(2, size, rate); for (let ch = 0; ch < 2; ch++) { const d = hall.getChannelData(ch); let a = 0; for (let i = 0; i < size; i++) { const t = i / size, k = .10 + .30 * (1 - t); a += ((Math.random() * 2 - 1) - a) * k; d[i] = i < rate * .011 ? 0 : a * (1 - t) ** 3.2; } }
    const inn = c.createGain(), dark = c.createBiquadFilter(), hug = c.createDynamicsCompressor(), verb = c.createConvolver(), wet = c.createGain(), send = c.createGain(); dark.type = 'lowpass'; dark.frequency.value = 5600; dark.Q.value = .4; hug.threshold.value = -20; hug.ratio.value = 3; hug.attack.value = .004; hug.release.value = .16; verb.buffer = hall; wet.gain.value = .62;
    inn.connect(dark); send.connect(verb); verb.connect(wet); wet.connect(dark); dark.connect(hug); hug.connect(dest);
    // 玻璃和碎光单独走一路：不压暗，混响更亮更长，还带一份“被采样过”的噪声，听着像光在数字里碎开
    const len = Math.floor(rate * 1.9), hallB = c.createBuffer(2, len, rate); for (let ch = 0; ch < 2; ch++) { const d = hallB.getChannelData(ch); let a = 0; for (let i = 0; i < len; i++) { const t = i / len, k = .34 + .40 * (1 - t); a += ((Math.random() * 2 - 1) - a) * k; d[i] = i < rate * .014 ? 0 : a * (1 - t) ** 4 * Math.min(1, (i / rate - .014) / .02); } }
    const grit = c.createBuffer(1, rate, rate), q = grit.getChannelData(0); for (let i = 0, v = 0, left = 0; i < q.length; i++) { if (left-- <= 0) { v = Math.random() * 2 - 1; left = 3 + Math.floor(Math.random() * 7); } q[i] = v; }
    const gIn = c.createGain(), gTop = c.createBiquadFilter(), gLow = c.createBiquadFilter(), gMid = c.createBiquadFilter(), gVerb = c.createConvolver(), gWet = c.createGain(), gSend = c.createGain(); gMid.type = 'peaking'; gMid.frequency.value = 2650; gMid.Q.value = .75; gMid.gain.value = -5.4; gTop.type = 'highshelf'; gTop.frequency.value = 7800; gTop.gain.value = 3.6; gLow.type = 'lowpass'; gLow.frequency.value = 15500; gVerb.buffer = hallB; gWet.gain.value = .85; gIn.connect(gTop); gSend.connect(gVerb); gVerb.connect(gWet); gWet.connect(gTop); gTop.connect(gMid); gMid.connect(gLow); gLow.connect(hug);
    const eIn = c.createGain(), dl = c.createDelay(1), dr = c.createDelay(1), fb = c.createGain(), eLow = c.createBiquadFilter(), eHigh = c.createBiquadFilter(), both = c.createChannelMerger(2), eOut = c.createGain(); dl.delayTime.value = .098; dr.delayTime.value = .098; fb.gain.value = .40; eLow.type = 'lowpass'; eLow.frequency.value = 3400; eHigh.type = 'highpass'; eHigh.frequency.value = 340; eOut.gain.value = .55;
    eIn.connect(eHigh); eHigh.connect(eLow); eLow.connect(dl); dl.connect(both, 0, 0); dl.connect(dr); dr.connect(both, 0, 1); dr.connect(fb); fb.connect(dl); both.connect(eOut); eOut.connect(hug); both.connect(send);
    return { inn, send, noise, grit, echo: eIn, glass: { inn: gIn, send: gSend } };
  }
  const swell = (g, at, up, len, vol) => { g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(vol, at + up); g.gain.setTargetAtTime(.0001, at + up, Math.max(.008, (len - up) / 4.2)); };
  function out(c, k, wet, pan, bus = k) { const g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null, s = c.createGain(); s.gain.value = wet; if (p) { p.pan.value = pan || 0; g.connect(p); p.connect(bus.inn); p.connect(s); } else { g.connect(bus.inn); g.connect(s); } s.connect(bus.send); return g; }
  // 一下：音高很快坠下去的低频，像按下一块有重量的面板
  function thud(c, k, at, from, to, len, vol, wet = .12) { const o = c.createOscillator(), g = out(c, k, wet); o.type = 'sine'; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len * .55); swell(g, at, .003, len, vol); o.connect(g); o.start(at); o.stop(at + len * 1.8); }
  // 一层气流：窄窄一条噪声从一个音区扫到另一个
  function air(c, k, at, from, to, len, vol, { q = 1.6, up = .35, wet = .3, pan = 0, slide } = {}) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = out(c, k, wet, pan); s.buffer = k.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len); swell(g, at, len * up, len, vol); s.connect(f); f.connect(g); s.start(at, Math.random() * .6); s.stop(at + len * 1.7); }
  // 一声：两把略微失谐的低音叠在一起，明亮度随时间收下去，像远处的机器在应答
  function hum(c, k, at, freq, len, vol, { to = freq, bite = 2.4, up = .008, wet = .4, pan = 0 } = {}) {
    const g = out(c, k, wet, pan), f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(Math.min(3000, freq * bite * 1.9), at); f.frequency.setTargetAtTime(freq * 1.25, at, len * .22); swell(g, at, up, len, vol); f.connect(g);
    for (const [kind, cents, mix] of [['triangle', -5, .7], ['sawtooth', 6, .22], ['sine', -1200, .5]]) { const o = c.createOscillator(), m = c.createGain(); o.type = kind; o.detune.value = cents; m.gain.value = mix; o.frequency.setValueAtTime(freq, at); if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, at + len * .6); o.connect(m); m.connect(f); o.start(at); o.stop(at + len * 1.8); }
  }
  // 几粒：极短的机械细响，很轻，给手指一点“咬住了”的感觉
  function tick(c, k, at, freq, vol, n = 1, span = 0, wet = .1) { for (let i = 0; i < n; i++) { const t = at + (n > 1 ? span * (i / (n - 1)) * (.8 + Math.random() * .4) : 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = out(c, k, wet, (Math.random() - .5) * .7); s.buffer = k.noise; f.type = 'bandpass'; f.Q.value = 3.2; f.frequency.value = freq * (.8 + Math.random() * .5); swell(g, t, .0012, .016, vol * (.7 + Math.random() * .5)); s.connect(f); f.connect(g); s.start(t, Math.random() * .8); s.stop(t + .05); } }
  // 一声带数字质感的：用一把音去调制另一把，开头那一下复杂、随即变干净，像设备确认了指令。chop 会把它切成一串细碎的脉冲
  function data(c, k, at, freq, len, vol, { ratio = 1.41, bite = 2.2, to = freq, up = .004, wet = .35, pan = 0, top = 1900, chop = 0 } = {}) {
    const a = c.createOscillator(), m = c.createOscillator(), depth = c.createGain(), f = c.createBiquadFilter(), g = out(c, k, wet, pan); a.type = 'sine'; m.type = 'sine'; a.frequency.setValueAtTime(freq, at); m.frequency.setValueAtTime(freq * ratio, at); if (to !== freq) { a.frequency.exponentialRampToValueAtTime(to, at + len * .5); m.frequency.exponentialRampToValueAtTime(to * ratio, at + len * .5); }
    depth.gain.setValueAtTime(freq * bite, at); depth.gain.setTargetAtTime(freq * .12, at, len * .16); f.type = 'lowpass'; f.Q.value = .8; f.frequency.setValueAtTime(top, at); f.frequency.setTargetAtTime(top * .45, at + len * .1, len * .3); swell(g, at, up, len, vol); m.connect(depth); depth.connect(a.frequency); a.connect(f);
    if (chop) { const q = c.createOscillator(), n = c.createGain(), h = c.createGain(); q.type = 'square'; q.frequency.setValueAtTime(chop * .6, at); q.frequency.linearRampToValueAtTime(chop * 1.6, at + len); n.gain.value = .5; h.gain.value = .5; q.connect(n); n.connect(h.gain); f.connect(h); h.connect(g); q.start(at); q.stop(at + len * 1.7); } else f.connect(g);
    a.start(at); m.start(at); a.stop(at + len * 1.8); m.stop(at + len * 1.8);
  }
  // 一粒晶片：几个不成倍数的音一起响、各自收掉，这就是玻璃的声音。soft 越大起音越柔
  const MODES = [[1, 1, 1], [2.32, .55, .62], [4.25, .26, .36], [6.63, .12, .22]];
  function shard(c, k, at, freq, len, vol, { pan = 0, wet = .5, soft = .0015, modes = 3, fall = 1 } = {}) {
    const g = out(c, k, wet, pan, k.glass); g.gain.value = vol; for (let i = 0; i < modes; i++) { const [r, a, d] = MODES[i], f = freq * r; if (f > 15000) break; const o = c.createOscillator(), e = c.createGain(); o.frequency.setValueAtTime(f * (1 + (Math.random() - .5) * .006), at); if (fall !== 1) o.frequency.exponentialRampToValueAtTime(f * fall, at + len); e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(a, at + soft); e.gain.setTargetAtTime(0, at + soft, len * d / 4.6); o.connect(e); e.connect(g); o.start(at); o.stop(at + soft + len * d * 1.6 + .02); }
  }
  // 一把碎光：n 粒晶片按 when(0..1) 给的时刻撒出去，音高只落在同一组和弦里，再多也不刺耳
  const CHORD = [587.3, 698.5, 880, 1046.5, 1174.7, 1396.9, 1760, 2093, 2349.3, 2637, 3520, 4186];
  function spray(c, k, at, n, when, { lo = 0, hi = 11, len = [.05, .2], vol = .03, pan = u => u * 2 - 1, wet = .55, soft = .0015, tilt = 0, modes = 3, fall = 1, bright = 0 } = {}) {
    for (let i = 0; i < n; i++) { const u = (i + Math.random()) / n, r = Math.random(), step = Math.round(lo + (hi - lo) * Math.min(1, Math.max(0, r * (1 - Math.abs(tilt)) + (tilt > 0 ? u : 1 - u) * Math.abs(tilt)))), f = CHORD[step] * (1 + (Math.random() - .5) * .014); shard(c, k, at + when(u), f, len[0] + (len[1] - len[0]) * Math.random() ** 1.6, vol * (.35 + .9 * Math.random() ** 2) * (900 / Math.max(900, f)) ** (.55 - bright), { pan: Math.max(-1, Math.min(1, pan(u) + (Math.random() - .5) * .5)), wet, soft, modes, fall }); }
  }
  // 数字的沙：被采样过的噪声，一格一格地断续，像画面在按像素消散
  function sand(c, k, at, from, to, len, vol, { q = .9, up = .1, wet = .4, pan = 0, chop = 46 } = {}) { const s = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createGain(), g = out(c, k, wet, pan, k.glass); s.buffer = k.grit; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len); swell(g, at, len * up, len, vol); for (let t = 0; t < len * 1.4; t += 1 / chop) h.gain.setValueAtTime(Math.random() < .62 ? .35 + Math.random() * .65 : .06, at + t); s.connect(f); f.connect(h); h.connect(g); s.start(at, Math.random() * .6); s.stop(at + len * 1.6); }
  // 一层发光的底：几个音慢慢亮起来，轻轻颤着，像能量放出来
  function glow(c, k, at, notes, len, vol, { up = .01, to = 1, beat = 17, top = [900, 4200, 1200], wet = .7 } = {}) {
    const f = c.createBiquadFilter(), t = c.createGain(), l = c.createOscillator(), d = c.createGain(), g = out(c, k, wet, 0, k.glass); f.type = 'lowpass'; f.Q.value = .9; f.frequency.setValueAtTime(top[0], at); f.frequency.exponentialRampToValueAtTime(top[1], at + Math.max(up, .03)); f.frequency.setTargetAtTime(top[2], at + Math.max(up, .03), len * .3); t.gain.value = .72; l.frequency.setValueAtTime(beat, at); l.frequency.linearRampToValueAtTime(beat * .45, at + len); d.gain.value = .28; l.connect(d); d.connect(t.gain); f.connect(t); t.connect(g); swell(g, at, up, len, vol); l.start(at); l.stop(at + len * 1.8);
    notes.forEach((n, i) => { for (const cents of [-7, 6]) { const o = c.createOscillator(), m = c.createOscillator(), a = c.createGain(), v = c.createGain(); o.detune.value = cents; o.frequency.setValueAtTime(n, at); m.frequency.setValueAtTime(n * 2, at); if (to !== 1) { o.frequency.exponentialRampToValueAtTime(n * to, at + len * .7); m.frequency.exponentialRampToValueAtTime(n * 2 * to, at + len * .7); } a.gain.setValueAtTime(n * 1.5, at); a.gain.setTargetAtTime(n * .25, at + up, len * .2); v.gain.value = .5 / (1 + i * .35); m.connect(a); a.connect(o.frequency); o.connect(v); v.connect(f); o.start(at); m.start(at); o.stop(at + len * 1.8); m.stop(at + len * 1.8); } });
  }
  // 失真和降位：drive 让声音发烫，bits 把波形压成一级级台阶，就有了老机器的颗粒
  const curves = new Map(), bend = (drive, bits) => { const key = drive + '/' + bits; if (!curves.has(key)) { const n = 1024, a = new Float32Array(n), st = bits ? 2 ** bits : 0; for (let i = 0; i < n; i++) { let x = i / (n - 1) * 2 - 1; x = Math.tanh(x * drive) / Math.tanh(drive); a[i] = st ? Math.round(x * st) / st : x; } curves.set(key, a); } return curves.get(key); };
  // 合成器的一声：几把失谐的锯齿或方波，烫一下，再过一只会张合的共振滤波。gate 把它切成机器节拍，echo 送一点去走廊里弹
  function synth(c, k, at, freq, len, vol, { kind = 'sawtooth', n = 3, spread = 13, cut = [500, 4200, 700], q = 5, drive = 2.2, bits = 0, up = .004, open = .02, to = freq, slide = .6, wet = .22, pan = 0, echo = 0, gate = 0, sub = 0, hot = 0 } = {}) {
    const g = out(c, k, wet, pan, hot ? k.glass : k), f = c.createBiquadFilter(), w = c.createWaveShaper(), mix = c.createGain(), end = at + len * 1.9; w.curve = bend(drive, bits); mix.gain.value = .9 / Math.sqrt(n + (sub ? 1 : 0)); f.type = 'lowpass'; f.Q.value = q; f.frequency.setValueAtTime(cut[0], at); f.frequency.exponentialRampToValueAtTime(cut[1], at + Math.max(.006, open)); f.frequency.setTargetAtTime(cut[2], at + Math.max(.006, open), len * .26); swell(g, at, up, len, vol);
    const run = (type, hz, cents, a) => { const o = c.createOscillator(), m = c.createGain(); o.type = type; o.detune.value = cents; m.gain.value = a; o.frequency.setValueAtTime(hz, at); if (to !== freq) o.frequency.exponentialRampToValueAtTime(hz * to / freq, at + len * slide); o.connect(m); m.connect(mix); o.start(at); o.stop(end); };
    for (let i = 0; i < n; i++) run(kind, freq, n > 1 ? (i / (n - 1) * 2 - 1) * spread : 0, 1); if (sub) run('sine', freq / 2, 0, sub); mix.connect(w); w.connect(f); let tail = f;
    if (gate) { const h = c.createGain(); h.gain.setValueAtTime(0, at); for (let t = 0, on = true; t < len * 1.5; t += .5 / gate, on = !on) h.gain.setTargetAtTime(on ? 1 : .05, at + t, .0016); f.connect(h); tail = h; } tail.connect(g); if (echo) { const e = c.createGain(); e.gain.value = echo; g.connect(e); e.connect(k.echo); }
  }
  // 低音往下一坠，带一点烫：重量全在这里
  function drop(c, k, at, from, to, len, vol, { drive = 3, wet = .08, slide = .5 } = {}) { const o = c.createOscillator(), w = c.createWaveShaper(), f = c.createBiquadFilter(), g = out(c, k, wet); o.type = 'sine'; w.curve = bend(drive, 0); f.type = 'lowpass'; f.frequency.value = 900; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len * slide); swell(g, at, .004, len, vol); o.connect(w); w.connect(f); f.connect(g); o.start(at); o.stop(at + len * 1.9); }
  // 电流滋的一下：方波被另一把方波来回切，音高飞快滑过去
  function zap(c, k, at, from, to, len, vol, { ratio = 1.5, wet = .2, pan = 0, top = 7600, echo = 0 } = {}) { const a = c.createOscillator(), b = c.createOscillator(), r = c.createGain(), w = c.createWaveShaper(), f = c.createBiquadFilter(), g = out(c, k, wet, pan, k.glass); a.type = 'square'; b.type = 'square'; for (const [o, m] of [[a, 1], [b, ratio]]) { o.frequency.setValueAtTime(from * m, at); o.frequency.exponentialRampToValueAtTime(to * m, at + len * .8); } r.gain.value = 0; w.curve = bend(1.6, 3); f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(Math.min(top, from * 2.2), at); f.frequency.exponentialRampToValueAtTime(Math.max(220, Math.min(top, to * 2.4)), at + len); swell(g, at, .002, len, vol); a.connect(r); b.connect(r.gain); r.connect(w); w.connect(f); f.connect(g); if (echo) { const e = c.createGain(); e.gain.value = echo; g.connect(e); e.connect(k.echo); } a.start(at); b.start(at); a.stop(at + len * 1.8); b.stop(at + len * 1.8); }
  // 电流：一串极短的数字火花，左右乱跳；when 决定疏密
  function arc(c, k, at, len, n, vol, { from = 3200, to = 8200, when = u => u, pan = 0, wide = .9, wet = .22 } = {}) { for (let i = 0; i < n; i++) { const u = when((i + Math.random()) / n), t = at + u * len, s = c.createBufferSource(), f = c.createBiquadFilter(), g = out(c, k, wet, Math.max(-1, Math.min(1, pan + (Math.random() * 2 - 1) * wide)), k.glass), d = .0025 + Math.random() ** 3 * .010; s.buffer = k.grit; s.playbackRate.value = .7 + Math.random() * .9; f.type = 'bandpass'; f.Q.value = 1.3; f.frequency.value = (from + (to - from) * u) * (.75 + Math.random() * .5); swell(g, t, .0006, d, vol * (.25 + Math.random() ** 2)); s.connect(f); f.connect(g); s.start(t, Math.random() * .8); s.stop(t + d * 2.4); } }
  // 电弧：低频的滋滋声，亮度忽强忽弱、一截一截地断，像电在两根铜线之间跳
  function buzz(c, k, at, len, vol, { rate = 104, end = rate, from = 1500, to = 4200, pan = 0, wet = .3, up = .1, rough = .85, echo = 0 } = {}) { const o = c.createOscillator(), n = c.createBufferSource(), sq = c.createOscillator(), am = c.createGain(), mix = c.createGain(), w = c.createWaveShaper(), hp = c.createBiquadFilter(), f = c.createBiquadFilter(), j = c.createGain(), g = out(c, k, wet, pan, k.glass), stop = at + len * 1.5; o.type = 'sawtooth'; sq.type = 'square'; for (const x of [o, sq]) { x.frequency.setValueAtTime(rate, at); x.frequency.linearRampToValueAtTime(end, at + len); } n.buffer = k.grit; n.loop = true; am.gain.value = .5; sq.connect(am.gain); n.connect(am); am.connect(mix); o.connect(mix); mix.gain.value = .8; w.curve = bend(4, 4); hp.type = 'highpass'; hp.frequency.value = 900; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len);
    j.gain.setValueAtTime(1, at); for (let t = 0; t < len * 1.4; t += .010 + Math.random() * .030) j.gain.setTargetAtTime(Math.random() < .25 ? 1 - rough : 1 - rough * Math.random() * .8, at + t, .0022); swell(g, at, len * up, len, vol); mix.connect(w); w.connect(hp); hp.connect(f); f.connect(j); j.connect(g); if (echo) { const e = c.createGain(); e.gain.value = echo; g.connect(e); e.connect(k.echo); } o.start(at); sq.start(at); n.start(at, Math.random() * .5); o.stop(stop); sq.stop(stop); n.stop(stop); }
  // 一粒电子音：短、准、带台阶感，机器报数用的就是它
  const blip = (c, k, at, f, len, vol, o = {}) => synth(c, k, at, f, len, vol, { kind: 'square', n: 2, spread: 7, cut: [f * 2.4, Math.min(11000, f * 9), f * 2.2], q: 2.6, drive: 1.5, bits: 3, open: .004, up: .0015, wet: .14, hot: 1, ...o });
  // 呼的一下掠过去：先近后远，音高跟着落
  function pass(c, k, at, len, vol, { pan = 0, low = .55 } = {}) { const mid = at + len * .42; air(c, k, at, 380, 3400, len * .46, vol, { q: 1.1, up: .92, wet: .35, pan: -pan }); air(c, k, mid, 3000, 260, len * .8, vol * .8, { q: 1.0, up: .03, wet: .5, pan }); synth(c, k, at, 73.4, len * .5, vol * .55, { to: 110, slide: 1, cut: [160, 1500, 240], open: len * .42, q: 7, drive: 3.4, up: len * .40, wet: .2, pan: -pan * .6 }); synth(c, k, mid, 110, len * .7, vol * .6, { to: 55, slide: .7, cut: [1700, 1500, 160], q: 6, drive: 3.4, wet: .3, pan: pan * .6 }); if (low) drop(c, k, mid - .01, 120, 44, len * .8, vol * 1.3 * low); }
  // 整段调响或调轻，不动里面的比例
  const gain = (c, k, v) => { const a = c.createGain(), b = c.createGain(); a.gain.value = b.gain.value = v; a.connect(k.glass.inn); b.connect(k.glass.send); return { ...k, glass: { inn: a, send: b } }; };
  const loud = (c, k, v) => { const m = n => { const x = c.createGain(); x.gain.value = v; x.connect(n); return x; }; return { ...k, inn: m(k.inn), send: m(k.send), echo: m(k.echo), glass: { inn: m(k.glass.inn), send: m(k.glass.send) } }; };
  // 电子那一层在玻璃底下：D 小调九和弦，冷一点
  const DARK = [146.8, 220, 261.6, 329.6], NEON = [587.3, 698.5, 880, 1046.5, 1318.5];
  const SCORE = {
    // 开窗：点下去一声电流，低音坠下去，锯齿波一路张开往上爬；圆钮一颗颗报数，晶片越来越密地落位，最后“锵”地通电
    open(c, k, t) {
      const g = gain(c, k, .74); zap(c, k, t, 1900, 240, .075, .13, { pan: .4, echo: .30 }); drop(c, k, t, 165, 60, .14, .15); shard(c, g, t, 1760, .16, .085, { wet: .45, pan: .5, modes: 4, soft: .001 });
      synth(c, k, t + .02, 293.7, .60, .062, { n: 5, spread: 19, to: 587.3, slide: .98, cut: [420, 8200, 1500], open: .55, q: 7, drive: 2.6, up: .52, wet: .28, hot: 1 }); synth(c, k, t + .02, 146.8, .60, .034, { n: 3, to: 293.7, slide: .98, cut: [240, 3000, 700], open: .55, q: 6, up: .52 }); synth(c, k, t + .02, 440, .60, .040, { kind: 'square', n: 2, to: 880, slide: .98, cut: [600, 7200, 1400], open: .55, q: 8, drive: 1.8, bits: 3, up: .50, gate: 26, wet: .2, pan: .25, echo: .25, hot: 1 });
      NEON.forEach((f, i) => { blip(c, k, t + .057 + i * .038, f, .055, .085, { pan: -.45, echo: .28 }); shard(c, g, t + .057 + i * .038, f * 2, .20, .050, { wet: .55, pan: -.45, modes: 3 }); });
      spray(c, g, t + .20, 44, u => .24 * u ** .7, { lo: 3, hi: 11, len: [.014, .06], vol: .052, pan: u => .85 - u, tilt: .4, wet: .28, modes: 4, soft: .0008, bright: .16 }); spray(c, g, t + .38, 76, u => .215 * u ** .8, { lo: 4, hi: 11, len: [.014, .06], vol: .068, pan: u => .3 - 1.1 * u, tilt: .5, wet: .28, modes: 4, soft: .0008, bright: .18 }); sand(c, g, t + .03, 1800, 8600, .55, .085, { up: .93, chop: 66, q: 1, wet: .35, pan: .1 });
      drop(c, k, t + .590, 190, 74, .15, .115); DARK.forEach((f, i) => synth(c, k, t + .60, f * 2, .44, .046, { n: 3, spread: 12, hot: 1, cut: [8200, 7600, 900], q: 3, drive: 2, wet: .5, pan: (i / 3 - .5) * .9, echo: .35 })); zap(c, k, t + .60, 3200, 880, .05, .06, { wet: .3 }); glow(c, g, t + .595, [880, 1046.5, 1318.5, 1760], .60, .105, { up: .010, beat: 20, top: [3000, 9000, 2200], wet: .7 }); shard(c, g, t + .60, 2349.3, .50, .050, { wet: .8, pan: .3, modes: 4 }); shard(c, g, t + .604, 1174.7, .50, .046, { wet: .8, pan: -.3 }); spray(c, g, t + .66, 12, u => .34 * u, { lo: 7, hi: 11, len: [.10, .26], vol: .018, wet: .85, soft: .005, modes: 2, bright: .12 });
    },
    // 关窗：玻璃从点的地方裂开，同时断电：声音往下滑，被切成一截一截，拖着回声灭掉
    close(c, k, t) {
      const e = k; k = gain(c, k, 1.42);
      [[0, 2637, .65], [.040, 2093, .15], [.082, 3136, -.4]].forEach(([d, f, p], i) => { shard(c, k, t + d, f, .085, .078 - i * .012, { wet: .28, pan: p, modes: 4, soft: .0009 }); shard(c, k, t + d + .002, f * 1.5, .06, .05 - i * .008, { wet: .3, pan: p, modes: 2, soft: .0008 }); sand(c, k, t + d, 9000, 6400, .034, .22 - i * .04, { up: .03, chop: 260, q: .6, pan: p, wet: .25 }); });
      zap(c, e, t, 2600, 150, .13, .15, { pan: .3, echo: .35 }); drop(c, e, t, 215, 70, .15, .115); synth(c, e, t + .03, 880, .42, .080, { n: 4, spread: 17, hot: 1, to: 220, slide: .92, cut: [9200, 8200, 420], open: .01, q: 6, drive: 2.4, gate: 24, wet: .3, pan: -.1, echo: .5 }); synth(c, e, t + .03, 1760, .30, .030, { kind: 'square', n: 2, hot: 1, to: 440, slide: .9, cut: [5200, 4200, 320], q: 5, bits: 2, gate: 36, wet: .25, pan: -.4, echo: .5 });
      spray(c, k, t + .012, 96, u => .40 * u ** .82, { lo: 4, hi: 11, len: [.022, .11], vol: .056, pan: u => .85 - 1.7 * u, tilt: .3, wet: .30, modes: 4, soft: .001, bright: .15 }); sand(c, k, t + .02, 7800, 12500, .54, .105, { up: .22, chop: 120, wet: .3, q: .8, pan: -.15 }); spray(c, k, t + .30, 18, u => .27 * u, { lo: 7, hi: 11, len: [.04, .15], vol: .023, pan: u => -.4 - .5 * u, wet: .55, soft: .002, modes: 2, bright: .18 });
      [1318.5, 1046.5, 698.5].forEach((f, i) => blip(c, e, t + .30 + i * .055, f, .04, .038 - i * .006, { pan: -.3 - i * .2, echo: .6 }));
    },
    // 小窗合上：同一种断电，只是块头小
    shut(c, k, t) {
      const e = k; k = gain(c, k, 1.2);
      shard(c, k, t, 2637, .075, .080, { wet: .25, pan: .35, modes: 4, soft: .001 }); shard(c, k, t + .003, 3520, .05, .040, { wet: .3, pan: .35, modes: 2 }); sand(c, k, t, 9000, 6400, .030, .17, { up: .04, chop: 260, q: .6, pan: .35, wet: .25 }); zap(c, e, t, 1900, 180, .08, .11, { pan: .25, echo: .3 }); drop(c, e, t, 180, 62, .12, .11);
      synth(c, e, t + .02, 880, .20, .056, { n: 3, hot: 1, to: 293.7, slide: .9, cut: [8200, 7200, 480], q: 6, gate: 28, wet: .25, echo: .4 }); spray(c, k, t + .010, 38, u => .21 * u ** .85, { lo: 5, hi: 11, len: [.02, .085], vol: .048, pan: u => .5 - u, tilt: .3, wet: .28, modes: 4, soft: .001, bright: .15 }); sand(c, k, t + .02, 8200, 12500, .32, .070, { up: .2, chop: 120, wet: .3, q: .8 });
    },
    // 移动、换页、选中、开关：小小一粒电子音，上面沾一点玻璃。移动最常响，每次在三个音里挑一个，听多了不腻
    move(c, k, t) { const f = [1174.7, 1318.5][Math.floor(Math.random() * 2)], p = (Math.random() - .5) * .3, g = gain(c, k, 1.35); shard(c, g, t, f, .060, .034, { wet: .12, modes: 3, soft: .0018, pan: p }); blip(c, k, t, f / 2, .015, .046, { wet: .03, pan: p }); sand(c, g, t, 8600, 6400, .013, .100, { up: .05, chop: 320, q: .7, wet: .06, pan: p }); },
    page(c, k, t) {
      const g = gain(c, k, 1.05); synth(c, k, t, 293.7, .17, .050, { n: 4, spread: 16, hot: 1, to: 587.3, slide: .95, cut: [480, 7600, 1400], open: .13, q: 7, drive: 2.4, up: .12, wet: .22, pan: -.2 }); sand(c, g, t, 3600, 10500, .17, .070, { up: .72, chop: 130, q: 1, wet: .3, pan: -.3 });
      [587.3, 880, 1318.5].forEach((f, i) => blip(c, k, t + .070 + i * .034, f, .045, .062, { pan: -.3 + i * .3, echo: .25 })); drop(c, k, t + .134, 200, 96, .045, .060); shard(c, g, t + .138, 1174.7, .24, .054, { wet: .5, pan: .1 }); shard(c, g, t + .141, 1760, .18, .030, { wet: .6, pan: .35, soft: .003 });
    },
    pick(c, k, t) { const g = gain(c, k, 1.15); zap(c, k, t, 1500, 420, .030, .075, { wet: .1 }); drop(c, k, t, 200, 84, .07, .085, { wet: .04 }); blip(c, k, t, 587.3, .050, .085, { echo: .15 }); blip(c, k, t + .055, 880, .10, .085, { pan: .15, echo: .35 }); shard(c, g, t + .055, 2349.3, .20, .026, { wet: .6, pan: .18, modes: 2 }); shard(c, g, t, 1318.5, .10, .030, { wet: .3 }); },
    on(c, k, t) { k = loud(c, k, 1.7); const g = gain(c, k, 1.2); drop(c, k, t, 180, 90, .05, .065, { wet: .03 }); synth(c, k, t, 440, .095, .050, { n: 3, hot: 1, to: 659.3, slide: .4, cut: [620, 6800, 1300], open: .07, q: 6, drive: 2.2, wet: .16, echo: .2 }); blip(c, k, t + .062, 880, .04, .056, { pan: .12, echo: .14 }); shard(c, g, t + .062, 1760, .17, .040, { wet: .5, pan: .12 }); },
    off(c, k, t) { k = loud(c, k, 1.7); const g = gain(c, k, 1.1); blip(c, k, t, 880, .035, .050, { wet: .08 }); synth(c, k, t + .02, 659.3, .10, .050, { n: 3, hot: 1, to: 330, slide: .6, cut: [6200, 5200, 420], q: 6, drive: 2.2, wet: .16, echo: .2 }); drop(c, k, t + .055, 150, 66, .07, .065, { wet: .03 }); shard(c, g, t, 1318.5, .08, .030, { wet: .25 }); },
    // 拖滑块、转转盘：每过一格轻轻一粒，越往右音越高
    step(c, k, t, v = .5) { const n = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24], f = 440 * 2 ** (n[Math.round(Math.max(0, Math.min(1, v)) * 10)] / 12); blip(c, k, t, f, .022, .050, { wet: .05, pan: v * .8 - .4 }); shard(c, k, t, f * 2, .04, .020, { wet: .12, modes: 2, soft: .002, pan: v * .8 - .4 }); },
    // 窗碎开以后，碎片重新聚成别的窗：没有开头那一下，只有电慢慢升起来、越来越密的落位，最后稳稳通电
    gather(c, k, t) {
      const g = gain(c, k, 1.05); synth(c, k, t + .03, 293.7, .40, .052, { n: 5, spread: 18, hot: 1, to: 440, slide: .98, cut: [460, 7600, 1300], open: .38, q: 7, drive: 2.4, up: .35, wet: .26 }); sand(c, g, t + .03, 2800, 9800, .35, .046, { up: .92, chop: 80, q: 1, wet: .28 }); spray(c, g, t + .08, 50, u => .31 * u ** .62, { lo: 4, hi: 11, len: [.014, .055], vol: .048, pan: u => .9 * Math.cos(u * 9) * (1 - u), tilt: .5, wet: .24, modes: 3, soft: .0008, bright: .15 });
      drop(c, k, t + .412, 170, 76, .11, .095); [440, 659.3, 880].forEach((f, i) => synth(c, k, t + .42, f, .30, .040, { n: 3, hot: 1, cut: [7600, 7000, 900], q: 3.4, wet: .4, pan: (i - 1) * .4, echo: .3 })); glow(c, g, t + .415, [880, 1318.5, 1760], .30, .085, { up: .008, beat: 22, top: [3000, 9000, 2400], wet: .55 }); shard(c, g, t + .42, 1174.7, .24, .044, { wet: .45, pan: .2 }); shard(c, g, t + .422, 2349.3, .24, .032, { wet: .6, pan: -.25, modes: 4 });
    },
    undo(c, k, t) { const g = gain(c, k, 1.1); synth(c, k, t, 220, .15, .070, { n: 3, to: 110, slide: .9, cut: [3400, 2800, 300], q: 7, gate: 30, wet: .2, echo: .3 }); [1174.7, 880, 587.3].forEach((f, i) => blip(c, k, t + i * .052, f, .045, .058, { pan: .2 - i * .2, echo: .25 })); shard(c, g, t + .11, 1174.7, .18, .036, { wet: .5, pan: -.15 }); },
    window(c, k, t) {
      const g = gain(c, k, 1.05); zap(c, k, t, 1700, 260, .06, .10, { pan: .1, echo: .25 }); drop(c, k, t, 150, 66, .11, .10); shard(c, g, t, 1760, .13, .070, { wet: .4, pan: .1, modes: 4, soft: .001 }); synth(c, k, t + .02, 293.7, .36, .050, { n: 4, spread: 17, hot: 1, to: 440, slide: .98, cut: [480, 7600, 1300], open: .33, q: 7, drive: 2.4, up: .31, wet: .25 }); sand(c, g, t + .02, 2600, 9000, .33, .050, { up: .92, chop: 70, q: 1, wet: .3 });
      spray(c, g, t + .14, 42, u => .22 * u ** .6, { lo: 4, hi: 11, len: [.014, .06], vol: .052, pan: u => .5 - u, tilt: .5, wet: .26, modes: 4, soft: .0008, bright: .17 }); drop(c, k, t + .362, 180, 80, .10, .085); [440, 659.3, 880].forEach((f, i) => synth(c, k, t + .37, f, .34, .038, { n: 3, hot: 1, cut: [7600, 7000, 900], q: 3.4, wet: .45, pan: (i - 1) * .4, echo: .35 })); glow(c, g, t + .365, [587.3, 880, 1318.5], .38, .085, { up: .008, beat: 22, top: [2800, 8600, 2000], wet: .65 }); shard(c, g, t + .37, 2349.3, .32, .036, { wet: .7, pan: -.25 });
    },
    win(c, k, t) { k = loud(c, k, 1.9); const g = gain(c, k, 1); drop(c, k, t, 150, 66, .14, .10); [440, 587.3, 698.5, 880, 1318.5].forEach((f, i) => { blip(c, k, t + i * .062, f, .07, .075, { pan: -.4 + i * .2, echo: .4 }); shard(c, g, t + i * .062, f * 2, .26, .024, { wet: .7, pan: -.4 + i * .2 }); }); [293.7, 440, 659.3, 880].forEach((f, i) => synth(c, k, t + .30, f * 2, .62, .034, { n: 3, hot: 1, cut: [1400, 7600, 1000], open: .06, q: 2.6, up: .02, wet: .7, pan: (i / 3 - .5) * .9, echo: .35 })); drop(c, k, t + .30, 170, 60, .22, .11); spray(c, g, t + .30, 16, u => .42 * u, { lo: 6, hi: 11, len: [.05, .22], vol: .026, wet: .75, soft: .003, modes: 2, bright: .1 }); },
    bad(c, k, t) { k = loud(c, k, 1.7); for (const d of [0, .135]) { synth(c, k, t + d, d ? 196 : 220, .11, .11, { n: 3, spread: 30, cut: [3600, 2600, 520], q: 4, drive: 4, up: .002, gate: 34, wet: .12 }); synth(c, k, t + d, d ? 207.7 : 233.1, .10, .07, { kind: 'square', n: 2, cut: [3000, 2200, 500], q: 3, bits: 2, up: .002, wet: .1 }); } },
    // 快捷菜单从指尖垂下来：一根线放下去，圆钮一颗颗落位，越往下音越低
    drop(c, k, t) { k = loud(c, k, 1.35); const g = gain(c, k, 1); zap(c, k, t, 1500, 420, .07, .060, { wet: .2, echo: .2 }); synth(c, k, t, 880, .30, .045, { n: 3, to: 293.7, slide: .95, cut: [5200, 4200, 500], q: 7, up: .004, wet: .3 }); [1318.5, 1046.5, 880, 698.5, 587.3, 440].forEach((f, i) => { const d = .02 + i * .054; blip(c, k, t + d, f, .044, .058 - i * .004, { pan: .3 - i * .1, echo: .2, cut: [f * 2, Math.min(5200, f * 6), f * 1.8] }); shard(c, g, t + d, f * 2, .14, .030, { wet: .45, pan: .3 - i * .1, modes: 2, soft: .0025 }); }); drop(c, k, t + .31, 210, 112, .045, .044, { wet: .03 }); zap(c, k, t + .312, 4400, 2300, .014, .030, { wet: .2 }); arc(c, k, t + .02, .32, 26, .11, { from: 5600, to: 2800, pan: .1, wide: .5 }); },
    // 加载时五样感官逐个就绪：五个音往上走，每亮一样低音沉一下
    sense(c, k, t, v = 1) { const i = Math.max(0, Math.min(4, Math.round(v * 5) - 1)), f = NEON[i], g = gain(c, k, 1.1); drop(c, k, t, 138, 82, .070, .060, { wet: .02, drive: 2 }); buzz(c, k, t, .12, .020, { rate: 98 + i * 10, from: 800, to: 1900, up: .20, pan: -.5 + i * .25, wet: .2, echo: .2 }); arc(c, k, t, .18, 16 + i * 2, .13, { from: 4200, to: 6400, when: u => u * u, pan: -.5 + i * .25, wide: .3 }); blip(c, k, t, f, .05, .075, { echo: .3, pan: -.5 + i * .25 }); blip(c, k, t + .058, f * 1.5, .11, .075, { echo: .45, pan: -.5 + i * .25 }); synth(c, k, t, f / 2, .28, .044, { n: 4, hot: 1, cut: [620, 5200 + i * 900, 800], open: .05, q: 5, wet: .45, pan: -.4 + i * .2 }); shard(c, g, t + .058, f * (i > 2 ? 1 : 2), .30, .034, { wet: .7, pan: -.5 + i * .25, modes: 2, soft: .003 }); if (i === 4) { zap(c, k, t + .110, 3000, 900, .026, .060, { top: 5600, wet: .3, echo: .3 }); drop(c, k, t + .112, 150, 78, .09, .075, { wet: .04, drive: 2 }); [880, 1318.5, 1760].forEach((q, j) => synth(c, k, t + .112, q, .42, .026, { n: 3, hot: 1, cut: [9000, 8000, 1400], q: 2.4, wet: .55, pan: (j - 1) * .5, echo: .3 })); arc(c, k, t + .11, .28, 20, .17, { from: 9400, to: 6800, when: u => u * u, wide: .9 }); } },
    // 冲进去：电一路拉高，四道环门从身边掠过，尽头开口，撞进另一个世界，和弦在很大的空间里散开。时间点跟 world-dive.js 对着
    dive(c, k, t) {
      const g = gain(c, k, .9); arc(c, k, t, 1.33, 130, .28, { from: 2600, to: 9200, when: u => u ** .6, wide: 1 }); drop(c, k, t, 120, 44, .4, .24); zap(c, k, t, 900, 120, .16, .10, { echo: .4 });
      synth(c, k, t, 293.7, 1.32, .046, { n: 6, spread: 26, hot: 1, to: 1174.7, slide: .99, cut: [420, 8600, 2000], open: 1.28, q: 6, drive: 2.6, up: 1.22, wet: .4 }); synth(c, k, t, 73.4, 1.32, .074, { n: 6, spread: 22, to: 293.7, slide: .99, cut: [130, 5200, 900], open: 1.28, q: 8, drive: 3, up: 1.22, wet: .3 }); synth(c, k, t, 440, 1.32, .040, { kind: 'square', n: 2, hot: 1, to: 1760, slide: .99, cut: [700, 9000, 1800], open: 1.28, q: 9, bits: 3, up: 1.2, gate: 14, wet: .25, pan: .3, echo: .3 }); synth(c, k, t, 587.3, 1.32, .034, { kind: 'square', n: 2, hot: 1, to: 2349.3, slide: .99, cut: [700, 9000, 1800], open: 1.28, q: 9, bits: 3, up: 1.2, gate: 21, wet: .25, pan: -.3, echo: .3 }); air(c, k, t, 300, 6800, 1.30, .11, { up: .96, q: .9, wet: .4 });
      [[.30, .48, .105, -.92], [.60, .40, .125, .92], [.82, .34, .135, -.88], [.98, .30, .145, .88]].forEach(([at, len, vol, pan]) => { pass(c, k, t + at - len * .42, len, vol, { pan, low: .7 }); synth(c, k, t + at - len * .3, 98, len * .9, vol * .5, { n: 3, to: 73.4, cut: [140, 420, 120], open: len * .3, q: 2, up: len * .3, wet: .25, pan: pan * .8 }); }); spray(c, g, t + .70, 60, u => .66 * u ** .7, { lo: 5, hi: 11, len: [.02, .08], vol: .040, pan: u => Math.cos(u * 14) * .9, tilt: .7, wet: .4, modes: 3, soft: .001, bright: .16 });
      const hit = t + 1.33; drop(c, k, hit, 104, 36, .20, .44, { drive: 2.2, slide: .35 }); drop(c, k, hit + .02, 62, 32, .95, .26, { drive: 3 }); zap(c, k, hit, 7200, 700, .045, .16, { top: 9800, wet: .5, echo: .5 }); arc(c, k, hit, 1.1, 74, .30, { from: 9800, to: 5200, when: u => u * u, wide: 1, wet: .6 }); for (const p of [-.85, .85]) { sand(c, g, hit + (p > 0 ? .012 : 0), 13500, 7200, 1.5, .15, { up: .008, chop: p > 0 ? 74 : 96, q: .5, wet: 1, pan: p }); air(c, k, hit + (p > 0 ? .014 : 0), 9000, 5200, 1.5, .055, { up: .02, q: .5, wet: 1, pan: p }); } air(c, k, hit, 1500, 300, .7, .07, { up: .02, q: .6, wet: .9 }); [293.7, 440, 587.3, 698.5, 880, 1318.5, 1760].forEach((f, i) => synth(c, k, hit, f, 1.9, .034 / (1 + i * .06), { n: 4, spread: 15, hot: i > 1 ? 1 : 0, cut: [9200, 8200, 760], open: .012, q: 2, drive: 1.6, up: .012, wet: .85, pan: (i / 6 - .5) * 1.5, echo: .25 })); glow(c, g, hit, [880, 1318.5, 1760, 2093], 1.3, .10, { up: .015, beat: 14, top: [3000, 9500, 1800], wet: .9 }); spray(c, g, hit + .02, 60, u => 1.25 * u, { lo: 6, hi: 11, len: [.08, .34], vol: .030, wet: .9, soft: .003, modes: 2, tilt: -.4, bright: .12 });
    },
    // 进一个存档：玻璃碎开，镜头穿过一道环门
    warp(c, k, t) {
      SCORE.close(c, loud(c, k, .74), t); zap(c, k, t, 420, 3400, .20, .11, { ratio: 1.333, echo: .4, pan: -.2 }); buzz(c, k, t + .01, .42, .080, { rate: 112, end: 84, from: 4600, to: 1800, up: .04, pan: .3, wet: .3, echo: .3 }); buzz(c, k, t + .46, .56, .080, { rate: 84, end: 168, from: 1400, to: 6400, up: .72, pan: -.35, wet: .4 }); arc(c, k, t + .02, .62, 74, .34, { from: 9400, to: 6200, when: u => u ** 1.3, wide: .9 }); arc(c, k, t + .50, .60, 60, .32, { from: 4200, to: 9800, wide: 1 }); sand(c, gain(c, k, 1), t + .60, 3200, 11500, .46, .16, { up: .5, chop: 90, q: .8, wet: .4 }); synth(c, k, t + .10, 293.7, .92, .046, { n: 5, spread: 22, hot: 1, to: 880, slide: .98, cut: [420, 8600, 1500], open: .80, q: 6, drive: 2.6, up: .74, wet: .35 }); synth(c, k, t + .10, 73.4, .92, .046, { n: 4, spread: 20, to: 220, slide: .98, cut: [150, 3600, 600], open: .80, q: 7, drive: 3, up: .74, wet: .3 }); pass(c, k, t + .52, .74, .16, { pan: .55, low: .22 }); synth(c, k, t + .60, 440, .55, .040, { n: 5, spread: 24, hot: 1, to: 880, slide: .5, cut: [900, 9200, 1600], open: .22, q: 4, drive: 2, up: .20, wet: .6, pan: -.2, echo: .3 }); for (const p of [-.8, .8]) air(c, k, t + .70, 7000, 10500, .55, .050, { up: .35, q: .6, wet: .9, pan: p }); air(c, k, t + .15, 320, 4600, .72, .070, { up: .95, q: .9, wet: .4 });
      drop(c, k, t + 1.02, 88, 38, .62, .20, { drive: 2.4 }); buzz(c, k, t + 1.03, .60, .050, { rate: 110, end: 70, from: 4800, to: 1500, up: .02, wet: .8, echo: .45 }); [220, 440, 587.3, 1174.7, 1760].forEach((f, i) => synth(c, k, t + 1.03, f, 1.45, .027, { n: 4, spread: 16, hot: 1, cut: [7800, 7000, 900], q: 2, up: .014, wet: .95, pan: (i / 4 - .5) * 1.3, echo: .3 })); for (const p of [-.8, .8]) sand(c, gain(c, k, 1), t + 1.03, 12500, 7600, 1.0, .085, { up: .02, chop: p > 0 ? 64 : 82, q: .5, wet: 1, pan: p });
    }
  };
  const write = (c, k, name, at, v) => SCORE[name]?.(c, k, at, v);
  function make() { if (ctx) return ctx; const Audio = W.AudioContext || W.webkitAudioContext; if (!Audio) return null; ctx = new Audio(); const low = ctx.createGain(); low.gain.value = .6; low.connect(ctx.destination); kit = room(ctx, low); return ctx; }
  const sleepSoon = () => { W.clearTimeout(rest); rest = W.setTimeout(() => ctx?.suspend?.(), 5000); };
  function warm() { if (isOn() && !ctx) try { make(); sleepSoon(); } catch { } }
  function play(name, v) {
    if (!isOn()) return; const now = W.performance.now(); if ((name === 'move' || name === 'step') && now - last < 45) return; last = now;
    try { if (!make()) return; if (ctx.state === 'suspended') ctx.resume(); write(ctx, kit, name, ctx.currentTime + .012, v); sleepSoon(); } catch { }
  }
  return { play, isOn, set(v) { try { W.localStorage.setItem(KEY, v ? '1' : '0'); } catch { } if (v) play('on'); }, warm, room, write, end() { try { ctx?.close(); } catch { } ctx = kit = null; } };
})();
export { heminiFx as fx, heminiForm as form, heminiHolo as holo, heminiSound as sound, tapNow };
