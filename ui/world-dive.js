// 潜入：加载时的那一段。先是一片虚空，几百根彩色光柱悬着，慢慢朝你漂；酒馆每准备好一样东西，速度就快一截。
// 全部就绪后猛地加速，一道道环门从身边掠过，尽头开出一个圆洞，洞那头就是浮城；你冲过去，正好停在标题画面。
const EYE = .575, COUNT = 1500;
const VOID_F = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform float t, as, day, veil, open, glow, spin, flash; uniform vec4 gates; uniform float px;
float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 p = vec2((uv.x-.5)*as,uv.y-${EYE}); float r = length(p), an = atan(p.x,-p.y)/6.28318+.5;
  vec3 c = day > .5 ? mix(vec3(1.),vec3(.80,.88,.95),smoothstep(.15,1.15,r)) : mix(vec3(.035,.075,.095),vec3(.010,.016,.022),smoothstep(.0,.75,r));
  c += (day > .5 ? vec3(0.) : vec3(1.,.74,.42)*.55*exp(-r*r*mix(90.,9.,glow))*(.25+glow));
  // 洞口：外缘一圈光，往里是另一头的世界
  float hole = smoothstep(open-.004-open*.05,open+.004,r), a = veil*(open > .001 ? hole : 1.); vec3 light = vec3(0.); float la = 0.;
  if (open > .001) { float d = abs(r-open), ring = exp(-d*d*mix(9000.,500.,clamp(open,0.,1.)))+.35*exp(-d*10.); if (day > .5) { float thin = exp(-d*d*mix(60000.,6000.,clamp(open,0.,1.))), soft = .55*exp(-d*9.); light += (vec3(1.,.66,.24)*thin+vec3(1.)*soft)*veil/.8; la = max(la,min(1.,thin+soft)/.8); } else { light += vec3(1.,.80,.50)*ring*veil; la = max(la,min(1.,ring)); } }
  // 掠过的环门：和背景里的环同一种做法，一圈暗金属，内侧一道琥珀色的虚线
  for (int i = 0; i < 4; i++) { float z = gates[i]; if (z <= .02) continue; float R = .62/z, w = .030/z, e = r-R, band = smoothstep(w,w*.86,abs(e)), line = smoothstep(w*.17,w*.05,abs(e+w*.62)), dash = step(.28,fract(an*46.+float(i)*.37+t*.05*spin)); float seen = smoothstep(9.,5.,z); vec3 metal = day > .5 ? mix(vec3(.86,.90,.95),vec3(1.),smoothstep(-w,w,e)) : mix(vec3(.035,.045,.055),vec3(.13,.16,.18),smoothstep(-w,w,e)); c = mix(c,metal,band*seen*a); a = max(a,band*seen*veil); light += vec3(1.,.70,.32)*line*dash*seen*veil*1.3; la = max(la,line*dash*seen); }
  c += (h2(gl_FragCoord.xy+fract(t)*77.)-.5)/255.; o = vec4(c*a+light*(day > .5 ? .8 : 1.),day > .5 ? max(a,la*.8) : a);
}`;
const ROD_V = `#version 300 es
precision highp float; uniform float as, t, way, fast, day, veil, open; out vec4 c; out vec2 g; out float seen;
float h(float n){ return fract(sin(n*127.1+311.7)*43758.5453); }
void main(){
  int i = gl_VertexID; float n = float(gl_InstanceID), a = h(n)*6.28318, r = .34+pow(h(n+.31),.62)*6.4, Z = 74., len = mix(1.6,8.5,h(n+.57)*h(n+.57))*(1.+fast*2.6), z = -Z+mod(h(n+.77)*Z+way*(.85+.3*h(n+.11)),Z+len);
  float near = -.12, za = min(z,near), zb = min(z-len,near-.01); vec2 dir = vec2(cos(a),sin(a)), pa = dir*r/-za, pb = dir*r/-zb; float w = mix(.009,.060,h(n+.93)*h(n+.93)*h(n+.23)); bool head = i==1||i==2||i==4; float side = i==2||i==4||i==5?1.:-1.;
  vec2 p = head?pa:pb, q = normalize(pa-pb+1e-6); float wide = w/(head?-za:-zb); p += vec2(-q.y,q.x)*side*max(wide,.0009); g = vec2(head?1.:0.,side); gl_Position = vec4(p.x/as*2.,(p.y+.5-${EYE})*2.,0.,1.);
  float k = h(n+.45); vec3 col = day > .5 ? (k<.24?vec3(1.,.60,.16):k<.44?vec3(.10,.66,.86):k<.60?vec3(.95,.32,.42):k<.76?vec3(.30,.46,.95):k<.88?vec3(.98,.80,.20):vec3(.55,.80,.40)) : (k<.40?vec3(1.,.64,.22):k<.66?vec3(.22,.80,.90):k<.82?vec3(.92,.94,.96):k<.93?vec3(1.,.36,.30):vec3(.42,.50,1.));
  seen = smoothstep(-Z,-Z*.55,z)*smoothstep(.35,-1.2,za-near)*veil; if (z-len > near) seen = 0.; c = vec4(col,h(n+.67));
}`;
const ROD_F = `#version 300 es
precision highp float; in vec4 c; in vec2 g; in float seen; out vec4 o; uniform float day, open, as, glow; uniform vec2 res; void main(){
  float v = abs(g.y), aa = fwidth(g.y)*1.2, body = smoothstep(1.,1.-aa-.02,v), core = smoothstep(.55,.05,v), tail = smoothstep(0.,.55,g.x), tip = smoothstep(1.,.985,g.x); vec2 p = vec2((gl_FragCoord.x/res.x-.5)*as,gl_FragCoord.y/res.y-1.+${EYE}); float out_ = open > .001 ? smoothstep(open*.92,open*1.12,length(p)) : 1.; float a = body*mix(.12,1.,tail)*seen*out_*(.35+.65*c.a);
  if (day > .5) { vec3 k = mix(c.rgb,vec3(1.),core*.55*tail); o = vec4(k*a,a); } else { vec3 k = c.rgb*(.35+.65*body)+vec3(1.)*core*.55*tail; o = vec4(k*a*(.75+.6*glow),0.); } }`;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export function mountDive(gl, { program, S, QUAD }) {
  let P = null, st = null, way = 0, speed = 1.2, want = 0;
  const me = { on: false, veil: 0, flash: 0, open: 0, tone: null, start, progress: p => { want = clamp(p, 0, 1); }, go, skip, draw, get phase() { return st?.run != null ? 'run' : st ? 'wait' : ''; }, end() { if (P) for (const p of Object.values(P)) gl.deleteProgram(p.p); P = null; } };
  function start() { P ||= { hole: program(gl, QUAD, VOID_F), rod: program(gl, ROD_V, ROD_F) }; st = { run: null, p: 0 }; me.on = true; me.veil = 1; me.flash = me.open = 0; want = 0; me.tone = S.day ? [1, 1, 1] : [1, .80, .52]; }
  // 冲过去。done 在洞口盖过整个屏幕的时候叫一声，标题画面这时可以开始出来
  function go(hooks = {}) { if (!st) return hooks.done?.(); if (st.run == null) { st.run = 0; st.hooks = hooks; } }
  function skip() { if (!st) return; const h = st.hooks; st = null; me.on = false; me.veil = me.flash = me.open = 0; h?.open?.(); h?.done?.(); }
  function draw(dt, clock) {
    if (!st) return; st.p += (want - st.p) * (1 - Math.exp(-dt * 3.2)); let open = 0, glow = st.p * .55, gates = [0, 0, 0, 0], fast = 0;
    if (st.run != null) {
      st.run += dt; const r = st.run, boost = Math.pow(ease(0, 1.05, r), 2.2); fast = boost; glow = Math.max(glow, ease(0, 1, r)); speed += ((8 + boost * 92) - speed) * (1 - Math.exp(-dt * 6));
      // 四道环门，一道比一道快
      [.30, .60, .82, .98].forEach((at, i) => { const d = (at - r) * (9 + i * 7); gates[i] = r < at && d < 9 ? Math.max(.05, d) : 0; }); open = r > .72 ? Math.pow(ease(.72, 1.42, r), 2.1) * 1.65 : 0; me.open = open; me.flash = r > .98 ? (S.day ? .40 : .13) * Math.pow(Math.sin(Math.PI * clamp((r - .98) / .56, 0, 1)), 1.6) : 0;
      if (r > .72 && !st.opened) { st.opened = true; st.hooks.open?.(); } if (r > 1.62) { const h = st.hooks; st = null; me.on = false; me.veil = me.flash = me.open = 0; h.done?.(); return; }
    } else speed += ((1.1 + st.p * 7) - speed) * (1 - Math.exp(-dt * 1.6));
    way += dt * speed * (S.calm ? .15 : 1); const as = S.w / S.h, day = S.day ? 1 : 0; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    P.hole.set({ t: clock, as, day, veil: 1, open, glow, spin: 1 + fast * 20, gates, px: 1 / S.h }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!day) gl.blendFunc(gl.ONE, gl.ONE); P.rod.set({ as, t: clock, way, fast, day, veil: 1, open, glow, res: [S.w, S.h] }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, S.q < .7 ? COUNT / 2 : COUNT); gl.disable(gl.BLEND);
  }
  return me;
}
