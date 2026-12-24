// ═══ world-film.js
const $world_film=(()=>{// 存档投影：所有存档站在一圈很大的转盘上，正中那尊是全彩的投影，其余的收成同一种烟青色的影子，一直排到雾里。
// 每一尊的画法从面板里的全息像发展来（扫描线顺着明暗起伏、边缘散成光屑），这里一次画很多尊、跟着转盘走；脸和主体上的扫描线收淡，白底另有一套画法。
// 临时用的小画布。没有 OffscreenCanvas 的老浏览器在页面里画，就用普通画布
const sheet = () => typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');

const EYE = .575;                            // 灭点在窗口高度的哪儿：投影和背景共用一个灭点，才像在同一个空间里
const D = 2.6, R = .94, LOW = .100, TILT = .062;    // 镜头离正中多远；转盘半径；盘面在眼睛下面多少；盘子往后翘多少（都以窗口高度为 1）

// 第 d 尊摆在哪儿（正中 0，左负右正，可以是小数）。n 是一共几尊，as 是窗口宽高比，tall 是正中那尊的高
function place(d, n, as, tall) {
  const step = Math.min(Math.PI * 2 / Math.max(3, n), .44), wide = Math.min(1, as / 1.62), a = d * step, near = Math.max(0, 1 - Math.abs(d)), z = -R * (1 - Math.cos(a)), k = D / (D - z), size = tall * k * (.46 + .54 * near * near * (3 - 2 * near));
  return { x: Math.sin(a) * R * wide * k, foot: EYE + (LOW + TILT * z) * k, z, k, size, near, yaw: -Math.sin(a) * .5, fog: Math.min(1, Math.max(0, (1.95 + z) / 1.7)), a };
}

const HEAD = `#version 300 es
precision highp float; uniform sampler2D pic, map; uniform vec2 turn, lev, size; uniform vec4 crop, lens; uniform float t, show, asp, fa, wave, hit, seed, gap, k, pale; uniform vec3 aura; uniform vec2 org; uniform float mono, ink, day;
// 不在正中的那些：颜色收成同一种烟青，只留明暗。封面再花也不会互相打架
vec3 ghost(vec3 c){ float l = dot(c,vec3(.3,.59,.11)); vec3 g = day > .5 ? mix(vec3(.42,.54,.62),vec3(.93,.96,.98),smoothstep(0.,.95,l)) : mix(vec3(.02,.05,.06),vec3(.56,.70,.74),smoothstep(0.,1.05,l)); return mix(c,g,mono); }
const vec3 HOT = vec3(1.,.66,.24), COOL = vec3(.10,.56,.74);
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float tone_(vec2 uv, float lod){ return smoothstep(lev.x,lev.y,dot(textureLod(pic,crop.xy+uv*crop.zw,lod).rgb,vec3(.3,.59,.11))); }
float deep(vec2 uv){ return (texture(map,uv).g-.5)*.36+.045*exp(-pow((uv.y-wave)*9.,2.)); }
vec4 toView(vec3 p, float tilt){ float cy = cos(turn.x), sy = sin(turn.x), cx = cos(turn.y+tilt), sx = sin(turn.y+tilt); p = vec3(p.x*cy+p.z*sy, p.y, -p.x*sy+p.z*cy); p = vec3(p.x, p.y*cx-p.z*sx, p.y*sx+p.z*cx); float w = 2.2-p.z; return vec4(p.x/asp*4.1/w, (p.y+.048)*4.1/w, 0., 1.); }
float slip(float y){ float s = floor(y*17.+seed*31.); return step(.62,h(vec2(s,seed+1.3)))*(h(vec2(s,seed+7.1))-.5)*hit; }`;
const FILM_V = HEAD + `
uniform vec2 grid; uniform float layer; out vec2 uv; void main(){ int q = gl_VertexID/6, i = gl_VertexID%6; vec2 c = vec2(q%int(grid.x), q/int(grid.x)), o = vec2(i==1||i==2||i==4?1.:0., i==2||i==4||i==5?1.:0.); uv = (c+o)/grid; vec3 p = vec3((uv.x-.5)*fa*1.02, (.5-uv.y)*.97-.012, deep(uv)+layer*gap); p.x += slip(uv.y)*.16; gl_Position = toView(p,0.); }`;
const FILM_F = HEAD + `
in vec2 uv; uniform float layer, rows, cols, fine, sure, lift; out vec4 o;
vec3 paint_(vec2 u, float lod){ vec3 c = textureLod(pic,crop.xy+u*crop.zw,lod).rgb; c = clamp((c-lev.x)/(lev.y-lev.x),0.,1.2); float l = dot(c,vec3(.3,.59,.11)); c = max(mix(vec3(l),c,1.16),0.); c = pow(c,vec3(lift)); c = c*(1.+c*.10)/(1.+c*.30); return ghost(c+aura*.060*(1.-smoothstep(0.,.55,l))*(1.-day)); }
void main(){
  float y = uv.y*rows, id = floor(y), f = abs(fract(y)*2.-1.), aa = fwidth(y)*1.5, ry = (id+.5)/rows, cut = slip(ry), band = exp(-pow((uv.y-wave)*13.,2.)), own = texture(map,uv).r, who = mix(mix(1.,own,.38),own,sure); vec2 u = vec2(uv.x,mix(uv.y,ry,.75));
  float sp = .0022+.05*abs(cut)+.008*band; vec3 c = vec3(paint_(u+vec2(sp,0.),fine).r,paint_(u,fine).g,paint_(u-vec2(sp,0.),fine).b), far = paint_(u,fine+2.6); float l = dot(c,vec3(.3,.59,.11));
  vec2 e = min(uv,1.-uv)*vec2(fa,1.); e.y = min(e.y,(1.-uv.y)*mix(.95,.62,sure)); float edge = min(e.x,e.y), cell = floor(uv.x*cols), r1 = h(vec2(cell,id)), r2 = h(vec2(id,3.7)), keep = smoothstep(.0,mix(.150,.165,sure),edge-.050*r2+.014*sin(t*.6+id*1.9)*r2+.05*(who-.4)); float solid = step(r1,pow(keep,.8)*1.25-.07);
  float cx = fract(uv.x*cols), ax = fwidth(uv.x*cols), slit = smoothstep(0.,ax*1.4,cx-.10)*smoothstep(0.,ax*1.4,.96-cx), dash = mix(slit,1.,smoothstep(.25,.75,keep*(.55+.6*who)));
  float th = mix(.30,.76,pow(clamp(l,0.,1.),.85)), a = smoothstep(th+aa,th-aa,f)*dash; float d = abs(dot(paint_(u+vec2(.007,0.),fine)-paint_(u-vec2(.007,0.),fine),vec3(.33)))+abs(dot(paint_(u+vec2(0.,.007),fine)-paint_(u-vec2(0.,.007),fine),vec3(.33))), line = smoothstep(.14,.55,d);
  float rise = show*1.35-(1.-uv.y), up = smoothstep(0.,.06,rise-r1*.10), lip = up*smoothstep(.20,0.,rise-r1*.10), body = mix(.52,1.,smoothstep(.12,.55,who)); vec3 col;
  float calm = smoothstep(.30,.85,who)*(1.-mono), gapf = mix(mix(.42,.24,sure),.74,calm); if (layer < .5) { col = c*(a+(1.-a)*gapf)*body*.94+far*.05; col += HOT*band*(.07+.17*l)*a; col = mix(col,HOT*1.5*a,lip); }
  else { float hi = smoothstep(.52,.82,l); col = (c*.10*hi+mix(c,HOT,.40)*line*.40)*a*who+far*smoothstep(.50,.85,dot(far,vec3(.33)))*.07*who; }
  vec2 pu = crop.xy+u*crop.zw, pin = step(vec2(0.),pu)*step(pu,vec2(1.)); float cutout = smoothstep(.12,.70,textureLod(pic,pu,fine).a)*pin.x*pin.y;
  float foot = smoothstep(.86,.985,uv.y); col = mix(col,HOT*(.25+.75*l)*a,foot*.55); float amp = solid*up*(.22+.78*keep)*cutout*(.95+.05*h(vec2(id,floor(t*9.)))); amp *= ink;
  // 白天：不发光，像印在薄玻璃上的一张画。边缘化进白雾里，散开的小块是浅的，不会像烧过的纸
  if (day > .5) { if (layer > .5) { o = vec4(0.); return; } float wide_ = min(min(uv.x,1.-uv.x)*fa,min(uv.y*.80,(1.-uv.y)*.95)), ka = smoothstep(.02,.24,wide_+.05*(who-.5)); vec3 paper = vec3(.955,.975,.99); vec3 pr = c*(1.-.16*(1.-a)*(1.-calm))+(1.-a)*.07; pr = mix(paper,pr,ka*ka*(3.-2.*ka)); pr = mix(pr,HOT*1.05,lip*.8); float al = solid*up*ink*cutout*mix(.0,1.,smoothstep(.0,.60,ka))*mix(1.,.72,(1.-a)*(1.-calm)); o = vec4(pr*al,al); return; }
  col = mix(col,ghost(col),mono*.7)*amp;
  if (layer < .5) o = vec4(col,amp*(.66+.28*max(a,calm))*body);
  else o = vec4(col,0.); }`
const DUST_V = HEAD + `
out vec4 c; void main(){ float i = float(gl_VertexID); vec2 r = vec2(h(vec2(i,1.7)),h(vec2(i,9.2))), s = vec2(h(vec2(i,4.4)),h(vec2(i,6.1))); float life = fract(s.y+t*(.045+.07*s.x)), rim = step(.42,s.x); vec2 uv = rim>.5?(r.x<.5?vec2(r.y*r.y*.16+(r.x<.25?0.:1.)*(1.-r.y*r.y*.32),s.y):vec2(r.y,(r.x<.75?.02:.10)+s.x*.10)):r; float l = tone_(uv,2.); vec3 p = vec3((uv.x-.5)*fa*1.02,(.5-uv.y)*.97-.012,deep(uv)); vec2 away = normalize(vec2(uv.x-.5,.62-uv.y)+1e-3); p.xy += away*life*.12+vec2(sin(t*.8+i)*.006,life*.10); p.z += (s.y-.5)*.16+life*.06+hit*.10*(r.y-.3); p.x += slip(uv.y)*.2;
  gl_Position = toView(p,0.); gl_PointSize = k*(.8+1.9*s.y*s.y); float a = smoothstep(0.,.12,life)*pow(1.-life,1.4)*smoothstep(.5,1.,show)*(.25+.75*l); c = vec4(day > .5 ? mix(vec3(.55,.70,.80),vec3(1.,.62,.16),step(.72,s.x)*(1.-mono)) : mix(ghost(aura*1.15+.08),HOT*1.2,step(.72,s.x)*(1.-mono)),a*ink*(1.-.55*mono)); }`;
const DUST_F = `#version 300 es
precision highp float; in vec4 c; out vec4 o; void main(){ vec2 q = abs(gl_PointCoord-.5); float a = smoothstep(.5,.34,max(q.x,q.y))*c.a; o = vec4(c.rgb*a,a*.6); }`;
const DISC_V = HEAD + `
uniform float lay; out vec3 g; void main(){ int ring = gl_VertexID/576, q = (gl_VertexID%576)/6, i = gl_VertexID%6; float s = float(q)+(i==1||i==2||i==4?1.:0.), v = i==2||i==4||i==5?1.:0., an = s/96.*6.28318; float R = ring==0?.330:ring==1?.300:ring==2?.250:.12+.24*fract(t*.22), w = ring==0?.0042:ring==1?.012:ring==2?.0072:.0036; w *= mix(1.,.95/lay,sin(an)*sin(an)); float rr = (R+(v-.5)*w*2.)*min(1.,asp/.64); g = vec3(an/6.28318,v,float(ring)); gl_Position = toView(vec3(cos(an)*rr*.96,-.466,sin(an)*rr*.96*lay),.10*lay); }`;
const DISC_F = HEAD + `
in vec3 g; out vec4 o; void main(){ float r = g.z, a = r<.5?.75:r<1.5?step(fract(g.x*72.+t*.10),.26)*(.35+.65*step(fract(g.x*8.+t*.10/9.),.12)):r<2.5?step(fract(g.x*3.-t*.055),.62)*.95:(1.-fract(t*.22))*.55; a *= smoothstep(0.,.25,show)*(1.+hit*.8)*smoothstep(0.,1.,min(g.y,1.-g.y)/max(fwidth(g.y)*1.2,1e-4)); vec3 c = mix(HOT,aura*1.2+.1,step(.5,r)*step(r,1.5)); a *= ink*(1.-mono); if (day > .5) { c = mix(vec3(.95,.55,.06),vec3(.38,.52,.62),step(.5,r)*step(r,1.5)); o = vec4(c*a,a); return; } o = vec4(c*a,a*.6); }`;
const BEAM_V = HEAD + `
uniform float halo; out vec2 g; void main(){ int i = gl_VertexID; vec2 v = vec2(i==1||i==2||i==4?1.:0., i==2||i==4||i==5?1.:0.); g = vec2(v.x*2.-1.,v.y); gl_Position = halo>.5 ? vec4(v*2.-1.,0.,1.) : vec4((v.x*2.-1.)*mix(min(.78,.60/asp),.98*fa/asp,v.y)-sin(turn.x)*.10*v.y, -.80+v.y*.86, 0., 1.); }`;
const BEAM_F = HEAD + `
uniform float halo; in vec2 g; out vec4 o; void main(){
  if (halo > .5) { vec2 u = vec2(g.x*.5+.5,1.-g.y); vec3 c = textureLod(pic,crop.xy+clamp((u-.5)*.86+.5,0.,1.)*crop.zw,6.2).rgb; vec2 d = (u-vec2(.5,.45))*vec2(1.5*asp/fa,1.18); vec2 m = min(u,1.-u); float a = exp(-dot(d,d)*3.6)*smoothstep(.15,.9,show)*smoothstep(0.,.20,min(m.x*1.2,m.y)); c = ghost(mix(c,aura,.35))*a*.30*ink; o = vec4(c,a*.10*ink); return; }
  vec2 n = (gl_FragCoord.xy-org)/(size*k)*2.-1.; float gy = (n.y+.80)/.86, gx = (n.x+sin(turn.x)*.10*gy)/mix(min(.78,.60/asp),.98*fa/asp,gy);
  float x = gx*.5+.5, col = floor(x*58.), r = h(vec2(col,2.3)), thin = smoothstep(.5,.12,abs(fract(x*58.)-.5)), dip = sqrt(max(0.,1.-gx*gx))*.13, run = fract(t*(.10+.16*r)+r*7.), pulse = exp(-pow((gy-run*1.1)*9.,2.)); vec3 c = textureLod(pic,crop.xy+vec2(x*.84+.08,.86)*crop.zw,3.4).rgb;
  float a = step(0.,gy)*step(gy,1.)*step(abs(gx),1.)*smoothstep(-.02,.10,gy-.13+dip)*pow(max(0.,1.-gy),1.5)*(1.-pow(min(1.,abs(gx)),5.))*(.10+.34*thin*step(.42,r)+pulse*thin*.55*step(.55,r))*smoothstep(0.,.35,show)*(1.+hit*.8); c = ghost(mix(c*1.5+.05,HOT,.30*(1.-gy))); a *= ink; if (day > .5) { a *= .55; o = vec4(mix(vec3(1.),HOT,.35)*a,a*.9); return; } o = vec4(c*a,a*.25); }`;

// 转盘：一圈细线、一圈刻度，每个存档占一格长刻度；正前方一段琥珀色
const RING_V = `#version 300 es
precision highp float; out vec2 at; uniform float as; void main(){ int i = gl_VertexID; vec2 v = vec2(i==1||i==2||i==4?1.:-1., i==2||i==4||i==5?1.:-1.); at = vec2(v.x*as*.5,mix(-.36,.06,v.y*.5+.5)); gl_Position = vec4(v.x,(at.y+.5-${EYE})*2.,0.,1.); }`;
const RING_F = `#version 300 es
precision highp float; in vec2 at; out vec4 o; uniform float as, turnd, step_, ink, day, t, wide; const float R = ${R.toFixed(3)}, D = ${D.toFixed(2)}, H = ${LOW.toFixed(3)}, T = ${TILT.toFixed(3)};
float line(float d, float w, float f){ return smoothstep(w+f,w,abs(d)); }
void main(){
  float q0 = (H+T*D)/max(T*D-at.y,.002), z = D-D*q0; vec2 p = vec2(at.x*q0/wide,z+R); float r = length(p), a = atan(p.x,p.y), f = clamp(fwidth(r)*1.1,1e-4,.08), fa = clamp(length(vec2(dFdx(p.x)*p.y-dFdx(p.y)*p.x,dFdy(p.x)*p.y-dFdy(p.y)*p.x))/max(r*r,1e-3)*1.1,1e-4,.05);
  float seen = step(z,.45)*smoothstep(-2.4,-.4,z), main_ = line(r-R,.0011,f)*min(1.,.0045/f+.35), out_ = line(r-R*1.085,.0007,f)*.45, in_ = line(r-R*.90,.0007,f)*.35, q = (a+turnd)/step_, m = abs(fract(q+.5)-.5)*step_, s = abs(fract(q*5.+.5)-.5)*step_/5.;
  float band = smoothstep(R*1.004-f,R*1.004+f,r), long_ = smoothstep(.0050+fa,.0050,m)*band*smoothstep(R*1.070+f,R*1.070-f,r), short_ = smoothstep(.0014+fa,.0014,s)*band*smoothstep(R*1.032+f,R*1.032-f,r)*.55;
  float front = smoothstep(.30,.22,abs(a)), arc = line(r-R,.0040,f)*front, sweep = .5+.5*sin(a*3.-t*.5);
  vec3 cool = day > .5 ? vec3(.36,.50,.60) : vec3(.60,.74,.78), hot = day > .5 ? vec3(.96,.56,.06) : vec3(1.,.70,.30); float g = (max(main_,max(long_,short_))+out_+in_)*(day > .5 ? .62 : .34+.12*sweep); vec3 c = cool*g; float al = g*.9; c = mix(c,hot,arc); al = max(al,arc);
  o = vec4(c*(day > .5 ? 1. : 1.),al)*ink*seen; if (day < .5) o.a *= .7;
}`;

function mountFilm(gl, { program, S }) {
  function gem() { const c = sheet(), g = c.getContext('2d'); c.width = 300; c.height = 400; g.translate(150, 200); const P = [[0, -150], [92, 0], [0, 150], [-92, 0], [22, 14]], F = [[0, 1, 4, '#ffffff'], [0, 4, 3, '#b9d6da'], [4, 1, 2, '#7fa3a8'], [3, 4, 2, '#41585c']]; for (const [a, b, d, k] of F) { g.beginPath(); g.moveTo(...P[a]); g.lineTo(...P[b]); g.lineTo(...P[d]); g.closePath(); g.fillStyle = k; g.fill(); } return c; }
  function read(img) {
    try { const c = sheet(), g = c.getContext('2d', { willReadFrequently: true }); c.width = 24; c.height = 32; g.drawImage(img, 0, 0, 24, 32); const d = g.getImageData(0, 0, 24, 32).data, L = []; let x0 = 24, y0 = 32, x1 = -1, y1 = -1, holes = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 24; x++) if (d[(y * 24 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } else holes++; const rect = holes > 30 && x1 > x0 && y1 > y0 ? [Math.max(0, x0 - .5) / 24, Math.max(0, y0 - .5) / 32, (Math.min(24, x1 + 1.5) - Math.max(0, x0 - .5)) / 24, (Math.min(32, y1 + 1.5) - Math.max(0, y0 - .5)) / 32] : [0, 0, 1, 1]; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 40) continue; const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), w = (hi - lo) / 255 * (hi / 255) + .02; r += d[i] * w; gg += d[i + 1] * w; b += d[i + 2] * w; n += w; L.push((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255); } L.sort((x, y) => x - y); const lo = L[Math.floor(L.length * .03)], hi = L[Math.floor(L.length * .985)], mid = L.reduce((a, v) => a + Math.max(0, Math.min(1, (v - lo) / Math.max(.2, hi - lo))), 0) / L.length; return { rect, cut: holes > 30, color: [r, gg, b].map(v => Math.round(v / n)), lift: mid < .36 ? .94 - Math.min(.26, (.36 - mid) * 1.7) : .94, lev: [Math.min(.12, lo * .8), Math.max(.26, Math.min(1, hi * 1.06))] }; } catch { return { rect: [0, 0, 1, 1], color: null, lift: .94, lev: [0, .9] }; }
  }
  function relief(img, crop) {
    const w = 40, h = 54, out = new Uint8Array(w * h * 4); let d; try { const c = sheet(), g = c.getContext('2d', { willReadFrequently: true }), iw = img.width, ih = img.height; c.width = w; c.height = h; g.drawImage(img, crop[0] * iw, crop[1] * ih, crop[2] * iw, crop[3] * ih, 0, 0, w, h); d = g.getImageData(0, 0, w, h).data; } catch { d = null; }
    const at = (x, y) => y * w + x, cost = new Float32Array(w * h).fill(1e9), gap = (a, b) => { a *= 4; b *= 4; return Math.max(0, Math.hypot(d[a] - d[b], d[a + 1] - d[b + 1], d[a + 2] - d[b + 2]) / 255 - .045); }; let s = new Float32Array(w * h);
    if (d) { for (let x = 0; x < w; x++) { cost[at(x, 0)] = 0; cost[at(x, h - 1)] = .5; } for (let y = 0; y < h; y++) { const k = y > h * .7 ? .3 : 0; cost[at(0, y)] = Math.min(cost[at(0, y)], k); cost[at(w - 1, y)] = Math.min(cost[at(w - 1, y)], k); }
      for (let n = 0; n < 6; n++) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = at(x, y); if (x) cost[i] = Math.min(cost[i], cost[i - 1] + gap(i, i - 1)); if (y) cost[i] = Math.min(cost[i], cost[i - w] + gap(i, i - w)); } for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = at(x, y); if (x < w - 1) cost[i] = Math.min(cost[i], cost[i + 1] + gap(i, i + 1)); if (y < h - 1) cost[i] = Math.min(cost[i], cost[i + w] + gap(i, i + w)); } }
      const top = [...cost].sort((a, b) => a - b)[Math.floor(w * h * .92)] || 1; for (let i = 0; i < s.length; i++) s[i] = Math.min(1, cost[i] / Math.max(.12, top)); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / (w - 1) - .5, v = y / (h - 1) - .46; s[at(x, y)] = s[at(x, y)] * .58 + Math.exp(-(u * u) / .085 - (v * v) / .15) * .52; }
    const soft = (q, n) => { for (; n; n--) { const o = new Float32Array(q.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0, c = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; a += q[at(X, Y)]; c++; } o[at(x, y)] = a / c; } q = o; } return q; }, near = soft(s, 1), deep = soft(s, 4);
    let inn = 0, all = 0; if (d) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = at(x, y), g = gap(i, i + 1) + gap(i, i + w); all += g; inn += g * Math.max(0, Math.min(1, (near[i] - .30) / .35)); } const r = all ? 1 - inn / all : 0, sure = d ? 1 - Math.max(0, Math.min(1, (r - .30) / .16)) : 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = at(x, y); out[i * 4] = Math.min(255, near[i] * 255); out[i * 4 + 1] = Math.max(0, Math.min(255, (deep[i] * .74 + y / h * .26) * 255)); out[i * 4 + 3] = 255; } return { w, h, out, sure: sure * sure * (3 - 2 * sure) };
  }
  function frame(k, ia, fa, cw, ch) { const R = k.rect; if (!k.cut) return [R[0] + (1 - cw) / 2 * R[2], R[1] + (1 - ch) * .16 * R[3], cw * R[2], ch * R[3]]; const w = ia > fa ? R[2] : R[2] * fa / ia, h = ia > fa ? R[3] * ia / fa : R[3]; return [R[0] - (w - R[2]) / 2, R[1] - (h - R[3]), w, h]; }
  function vivid(c) { if (!c) return [.36, .82, .92]; const m = Math.max(...c, 1), v = c.map(x => x / m), lo = Math.min(...v), sat = 1 - lo; if (sat < .07) return [.42, .84, .94]; const k = Math.max(1, .62 / sat); return v.map(x => Math.max(.10, 1 - (1 - x) * k)); }
  const P = { beam: program(gl, BEAM_V, BEAM_F), disc: program(gl, DISC_V, DISC_F), film: program(gl, FILM_V, FILM_F), dust: program(gl, DUST_V, DUST_F), ring: program(gl, RING_V, RING_F) };
  class Pull { constructor(v, k, c) { this.v = this.to = v; this.s = 0; this.k = k; this.c = c; } step(dt) { const n = Math.ceil(dt / .008), h = dt / n; for (let i = 0; i < n; i++) { this.s += (-this.k * (this.v - this.to) - this.c * this.s) * h; this.v += this.s * h; } } jump(v) { this.v = this.to = v; this.s = 0; } get still() { return Math.abs(this.v - this.to) < 5e-4 && Math.abs(this.s) < 2e-3; } }
  const at = new Pull(0, 62, 14), show = new Pull(0, 26, 9), mx = new Pull(0, 40, 11), my = new Pull(0, 40, 11), pics = new Map(); let list = [], born = [], used = 0, tall = .58, solo = null, hit = 0, seed = .3, next = 5, wave = -.4, hover = null;
  const wrap = d => { const n = list.length; return n < 3 || solo ? d : d - n * Math.round(d / n); };
  const up = (w, h, data, src) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); if (src) { const m = Math.floor(Math.log2(Math.max(w, h))) + 1; gl.texStorage2D(gl.TEXTURE_2D, m, gl.RGBA8, w, h); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, src ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; };
  // 一张封面：看它的主色、明暗范围，量出哪块在前哪块在后，再交给显卡。没有封面就投一枚晶石
  function image(key, b) {
    const none = !b; b ||= gem(); const seen = read(b), R = seen.rect, ia = b.width * R[2] / (b.height * R[3]), fa = Math.min(.92, Math.max(ia, .70)); let cw = 1, ch = 1; if (ia > fa) cw = fa / ia; else ch = ia / fa; const crop = frame(seen, ia, fa, cw, ch), m = relief(b, crop), old = pics.get(key); if (old) { gl.deleteTexture(old.tex); gl.deleteTexture(old.map); }
    pics.set(key, { tex: up(b.width, b.height, null, b), map: up(m.w, m.h, m.out), h: b.height, fa, crop, sure: m.sure, lift: seen.lift, lev: seen.lev, glow: vivid(none ? null : seen.color), none, seen: used, in: 0 }); if (!none) b.close?.();
    if (pics.size > 24) { const o = [...pics].filter(([k]) => !list.some(x => x.key === k)).sort((a, c) => a[1].seen - c[1].seen)[0]; if (o) { gl.deleteTexture(o[1].tex); gl.deleteTexture(o[1].map); pics.delete(o[0]); } }
  }
  function draw(dt, clock) {
    for (const s of [at, show, mx, my]) s.step(dt); if (!list.length || show.v < .004) return; used++; const as = S.w / S.h, n = list.length, H = S.h; hit = S.calm ? 0 : Math.max(0, hit - dt * 2.6); if (!S.calm) { wave += dt * .30; if (wave > 1.9) wave = -.25; if (clock > next) { next = clock + 5 + Math.random() * 6; hit = Math.max(hit, .5); } if (hit > .02 && Math.random() < dt * 16) seed = Math.random() * 9; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const step = Math.min(Math.PI * 2 / Math.max(3, n), .44), wide = Math.min(1, as / 1.62), day = S.day ? 1 : 0;
    if (!solo) { P.ring.set({ as, turnd: at.v * step, step_: step, ink: Math.min(1, Math.max(0, show.v)), day, t: clock, wide }); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    const order = list.map((x, i) => i).filter(i => solo ? Math.abs(i - at.v) < .95 : Math.abs(wrap(i - at.v)) * step < 2.6).sort((a, b) => Math.abs(wrap(b - at.v)) - Math.abs(wrap(a - at.v)));
    for (const i of order) {
      const g = list[i], p = pics.get(g.key); if (!p) continue; p.seen = used; const d = wrap(i - at.v), q = solo ? { x: solo.x + d * .30, foot: solo.foot, size: solo.tall, near: Math.max(0, 1 - Math.abs(d) * 1.15), yaw: -d * .8, fog: 1 } : place(d, n, as, tall), near = q.near; born[i] = Math.min(1, (born[i] ?? 0) + (show.to ? dt / 1.5 : 0)); p.in = Math.min(1, p.in + dt / .5);
      const late = Math.min(1, Math.max(0, born[i] * 1.55 - Math.abs(d) * .10)), mono = solo ? 0 : 1 - Math.min(1, near * 1.35), ink = Math.min(1, show.v) * p.in * (solo ? near : ((day ? .46 : .42) * (1 - near) + near) * (.18 + .82 * q.fog) * (hover === i ? 1.6 : 1)); if (ink < .01 || late <= 0) continue;
      // 每一尊画在自己的一块方格里
      const h = q.size * H, w = h * .92, x = S.w / 2 + q.x * H - w / 2, y = H - (q.foot * H + h * .112), asp = w / h, yaw = S.calm ? .1 : q.yaw + mx.v * .34 * (.25 + .75 * near) + Math.sin(clock * .42 + i * 1.3) * .13 * (.35 + .65 * near), pitch = S.calm ? 0 : my.v * .14 * near + Math.sin(clock * .31 + i) * .03, k = h / 510, css = h / S.dpr;
      gl.viewport(x, y, w, h); const u = { pic: { unit: 0, tex: p.tex }, map: { unit: 1, tex: p.map }, turn: [yaw, pitch], crop: p.crop, lev: p.lev, aura: p.glow, size: [w / k, h / k], org: [x, y], t: clock + i * 7, show: late, asp, fa: p.fa, wave: near > .5 ? wave : -1, hit: near > .5 ? hit : 0, seed, gap: .055, k, mono, ink: Math.min(1, ink), day, grid: [40, 56], sure: p.sure, lift: p.lift, rows: Math.round(Math.min(180, css / 2.8)), cols: Math.round(css * .92 * p.fa / asp / 4.6), fine: Math.max(0, Math.log2(p.h * p.crop[3] / (css / 2.8)) - 1.7) };
      if (!day) { P.beam.set({ ...u, halo: 1 }); gl.drawArrays(gl.TRIANGLES, 0, 6); } if (near > .02) { P.beam.set({ ...u, halo: 0, ink: u.ink * near }); gl.drawArrays(gl.TRIANGLES, 0, 6); P.disc.set({ ...u, ink: u.ink * near, mono: 0, lay: .8 }); gl.drawArrays(gl.TRIANGLES, 0, 2304); }
      for (let l = 0; l < 2; l++) { P.film.set({ ...u, layer: l }); gl.drawArrays(gl.TRIANGLES, 0, 40 * 56 * 6); } if (S.q >= .7 || near > .5) { P.dust.set(u); gl.drawArrays(gl.POINTS, 0, near > .3 ? 1100 : 220); }
    }
    gl.viewport(0, 0, S.w, S.h); gl.disable(gl.BLEND);
  }
  return {
    draw, image, has: k => pics.has(k) && !pics.get(k).none,
    set(l, i = 0, keep) { const old = new Map(list.map((x, n) => [x.id, born[n]])); list = l; born = l.map(x => keep ? old.get(x.id) ?? 0 : 0); at.jump(i); },
    focus(i, quick) { const n = list.length, k = n < 3 ? i : i + n * Math.round((at.v - i) / n); if (Math.round(k) !== Math.round(at.to)) { hit = Math.max(hit, .7); seed = Math.random() * 9; wave = -.15; } if (quick) at.jump(k); else at.to = k; }, tint() {}, hover(i) { hover = i; },
    show(on, quick) { show.to = on ? 1 : 0; if (quick) show.jump(show.to); if (on && show.v < .05) born = list.map(() => 0); }, layout(t, one) { tall = t; solo = one || null; },
    // 只摆一尊的时候换一张：旧的退到一边，新的从另一边转进来
    swap(x, dir = 1) { const n = list.length, i = n ? Math.max(0, Math.min(n - 1, Math.round(at.v))) : 0, old = list[i]; if (!old) { list = [x]; born = [0]; at.jump(0); return; } const off = at.v - i, b = born[i]; list = dir > 0 ? [old, x] : [x, old]; born = dir > 0 ? [b, .25] : [.25, b]; const o = dir > 0 ? 0 : 1; at.v = o + off; at.to = 1 - o; hit = .8; seed = Math.random() * 9; },
    point(x, y) { mx.to = x; my.to = y; }, get busy() { return show.to > 0 || !show.still || !at.still; },
    end() { for (const o of pics.values()) { gl.deleteTexture(o.tex); gl.deleteTexture(o.map); } for (const p of Object.values(P)) gl.deleteProgram(p.p); }
  };
}

return{EYE,place,mountFilm};})();
// ═══ world-dive.js
const $world_dive=(()=>{// 潜入：加载时的那一段。先是一片虚空，几百根彩色光柱悬着，慢慢朝你漂；酒馆每准备好一样东西，速度就快一截。
// 全部就绪后猛地加速，一道道环门从身边掠过，尽头开出一个圆洞，洞那头就是浮城；你冲过去，正好停在标题画面。
// 门那头还没准备好时（hold），就一直追着前面那道环飞，准备好了（free）再开门。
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
function mountDive(gl, { program, S, QUAD }) {
  let P = null, st = null, way = 0, speed = 1.2, want = 0;
  const me = { on: false, veil: 0, flash: 0, open: 0, tone: null, start, progress: p => { want = clamp(p, 0, 1); }, go, skip, draw, free: at => { if (st) { st.free = true; st.at = at || 0; } }, get phase() { return st?.run != null ? 'run' : st ? 'wait' : ''; }, end() { if (P) for (const p of Object.values(P)) gl.deleteProgram(p.p); P = null; } };
  function start() { P ||= { hole: program(gl, QUAD, VOID_F), rod: program(gl, ROD_V, ROD_F) }; st = { run: null, p: 0 }; me.on = true; me.veil = 1; me.flash = me.open = 0; want = 0; me.tone = S.day ? [1, 1, 1] : [1, .80, .52]; }
  // 冲过去。done 在洞口盖过整个屏幕的时候叫一声，标题画面这时可以开始出来
  function go(hooks = {}, hold = false) { if (!st) return hooks.done?.(); if (st.run == null) { st.run = 0; st.hooks = hooks; st.free ||= !hold; st.wait = 0; } }
  function skip() { if (!st) return; const h = st.hooks; st = null; me.on = false; me.veil = me.flash = me.open = 0; h?.open?.(); h?.done?.(); }
  function draw(dt, clock) {
    if (!st) return; st.p += (want - st.p) * (1 - Math.exp(-dt * 3.2)); let open = 0, glow = st.p * .55, gates = [0, 0, 0, 0], fast = 0;
    if (st.run != null) {
      st.run += dt; const r = st.run, boost = Math.pow(ease(0, 1.05, r), 2.2); fast = boost; glow = Math.max(glow, ease(0, 1, r)); speed += ((8 + boost * 92) - speed) * (1 - Math.exp(-dt * 6));
      if (st.at && st.run != null) { st.wait = Math.max(0, r + (st.at - performance.timeOrigin - performance.now()) / 1000 - .72); st.at = 0; } if (!st.free && r - st.wait > .60) { st.wait = r - .60; if (st.wait > .1 && !st.held) { st.held = true; st.hooks.held?.(); } } const q = r - st.wait;
      // 四道环门，一道比一道快。后两道跟着开门的时间走
      [.30, .60, .82, .98].forEach((at, i) => { const d = (at - (i < 2 ? r : q)) * (9 + i * 7); gates[i] = d > 0 && d < 9 ? Math.max(.05, d) : 0; }); open = q > .72 ? Math.pow(ease(.72, 1.42, q), 2.1) * 1.65 : 0; me.open = open; me.flash = q > .98 ? (S.day ? .40 : .13) * Math.pow(Math.sin(Math.PI * clamp((q - .98) / .56, 0, 1)), 1.6) : 0;
      if (q > .72 && !st.opened) { st.opened = true; st.hooks.open?.(); } if (q > 1.62) { const h = st.hooks; st = null; me.on = false; me.veil = me.flash = me.open = 0; h.done?.(); return; }
    } else speed += ((1.1 + st.p * 7) - speed) * (1 - Math.exp(-dt * 1.6));
    way += dt * speed * (S.calm ? .15 : 1); const as = S.w / S.h, day = S.day ? 1 : 0; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    P.hole.set({ t: clock, as, day, veil: 1, open, glow, spin: 1 + fast * 20, gates, px: 1 / S.h }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!day) gl.blendFunc(gl.ONE, gl.ONE); P.rod.set({ as, t: clock, way, fast, day, veil: 1, open, glow, res: [S.w, S.h] }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, S.q < .7 ? COUNT / 2 : COUNT); gl.disable(gl.BLEND);
  }
  return me;
}

return{mountDive};})();
// ═══ world-draw.js
const $world_draw=(()=>{const { mountFilm }=$world_film;const { mountDive }=$world_dive;// 世界：手绘的场景，由显卡逐帧重画成活的——雾慢慢流，灯偶尔一颤，地面映着投影的光；鼠标一动，近处的柱子和远处的雾错开。
// 场景有两处：标题画面在高塔的观测厅里，进了存档，镜头穿窗而出，落到雾中的城里。玩家用自己的图片时，整张当一层，只做轻微的错位。
// 这个文件不碰网页，只认一张画布和几条指令，所以能放到后台线程里跑：酒馆正忙的时候，画面也不会卡。



const NOISE = `
float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p+17.; a *= .5; } return s; }`;
const QUAD = `#version 300 es
out vec2 uv; void main(){ vec2 p = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); uv = vec2(p.x*.5+.5,.5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

// ── 场景 ── 遮罩：红＝近处（柱子、塔），绿＝雾能流过的地方，蓝＝地面
const FOG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform float t, ratio; ${NOISE}
void main(){ vec2 p = vec2((uv.x-.5)*ratio,1.-uv.y); float a = fbm(p*vec2(1.5,3.2)+vec2(t*.013,t*.004)), b = fbm(p*vec2(2.7,6.4)-vec2(t*.021,-t*.003)+a*1.4); o = vec4((a*.62+b*.38-.47)*.9+.45,0.,0.,1.); }`;
const SCENE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D pa, ma, ba, pb, mb, bb, mist; uniform vec4 fit, fitB; uniform vec3 cam, aura, warm; uniform vec4 spot; uniform float t, day, live, mixB, zoomA, zoomB, rush, fog, ratio, lod, hasA, hasB, lens; ${NOISE}
vec2 wrap(vec2 q){ return 1.-abs(1.-mod(q,2.)); }
// 一处场景：近处和远处按各自的远近挪、放大；远处被近处挡住的那一条边，用补洞图接上
vec3 view(sampler2D pic, sampler2D map, sampler2D back, vec2 s, float zoom, float has){
  if (has < .5) { vec2 q = .5+(s-.5)/zoom+cam.xy*vec2(.007,.008); return textureLod(pic,wrap(q),lod).rgb; }
  vec2 e = vec2(.5,.47), qn = e+(s-e)/pow(zoom,2.1)+cam.xy*vec2(.011,.012), qf = e+(s-e)/zoom-cam.xy*vec2(.0035,.0035); qn.y = mix(qn.y,s.y,0.); vec3 m = textureLod(map,wrap(qn),0.).rgb, f = textureLod(map,wrap(qf),0.).rgb; float hole = smoothstep(.02,.25,max(f.r,textureLod(map,wrap(qf),3.).r));
  vec3 c = mix(textureLod(pic,wrap(qf),lod).rgb,textureLod(back,wrap(qf),0.).rgb,hole);
  // 雾：两层，快慢不同，只在远处流（浓淡先画在一张小图上，见 FOG）；颜色取它自己那一片，不另加颜色
  if (live > .01) { float d = (textureLod(mist,vec2(qf.x,1.-qf.y),0.).r-.45)/.9*f.g*live; c *= 1.+d*(day > .5 ? .22 : .52); c += max(d,0.)*vec3(.03,.036,.040)*(1.-day); }
  // 地面：水气一样的倒影轻轻晃
  if (m.b > .01) { float w = (n2(vec2(qn.x*70.,qn.y*220.-t*.5))-.5)*.004*live; c = mix(c,textureLod(pic,wrap(qn+vec2(w,0.)),lod).rgb,m.b); }
  vec3 n = textureLod(pic,wrap(qn),lod).rgb; float lamp = smoothstep(.16,.40,n.r-n.b)*smoothstep(.45,.8,n.r); n *= 1.+lamp*live*(.10*sin(t*2.3)*sin(t*.71)+.05*sin(t*11.)-.02); c = mix(c,n,m.r); return c;
}
void main(){
  vec2 eye = vec2(.5,.575), w = eye+(uv-eye)/lens, s = fit.xy+w*fit.zw, sb = fitB.xy+w*fitB.zw; vec3 a, b;
  if (rush > .004) { vec3 sum = vec3(0.); float n = 0., j = h2(gl_FragCoord.xy+fract(t)*61.); for (int i = 0; i < 7; i++) { float k = (float(i)+j)/7., w = 1.-k*.4; float z = 1.-k*rush*.20; vec2 e = vec2(.5,.47); vec3 v = vec3(0.); if (mixB < .997) v += view(pa,ma,ba,e+(s-e)*z,zoomA,hasA)*(1.-mixB); if (mixB > .003) v += view(pb,mb,bb,e+(sb-e)*z,zoomB,hasB)*mixB; sum += v*w; n += w; } a = sum/n; }
  else { a = mixB < .997 ? view(pa,ma,ba,s,zoomA,hasA) : vec3(0.); if (mixB > .003) { b = view(pb,mb,bb,sb,zoomB,hasB); a = mix(a,b,mixB); } }
  // 投影的光落在地面上：中间一片暖，往下拖一道倒影
  if (spot.w > .003) { vec2 d = (uv-spot.xy)*vec2(ratio,1.); float pool = exp(-pow(d.x/spot.z,2.)*1.6-pow(d.y/(spot.z*.16),2.)*1.1), tail = exp(-pow(d.x/(spot.z*.55),2.)*2.2)*smoothstep(-.01,.05,d.y)*exp(-d.y*6.5)*(.70+.30*n2(vec2(uv.x*46.,uv.y*170.-t*.7))); a += (day > .5 ? vec3(-.02,-.05,-.08) : (warm*.34*pool+aura*.34*tail+warm*.10*tail)*(.45+a*1.7))*spot.w*(day > .5 ? pool*.9 : 1.); }
  // 穿云：雾丝和光线从正前方迎面掠过去，尽头亮着一点光，落地时它就是窗聚起来的那颗星
  if (fog > .003) {
    vec2 p = (uv-vec2(.5,.47))*vec2(ratio,1.); float r = length(p), an = atan(abs(p.x),p.y), z = .42/max(r,.05), side = step(0.,p.x)*37.; float f = fbm(vec2(an*2.6,z*1.5+t*4.6)), f2 = fbm(vec2(an*7.,z*.8+t*7.2)), g = clamp(fog*1.5-(1.-fog)*(1.-f)*1.1,0.,1.), w = mix(.62,smoothstep(.22,.78,f*.62+f2*.38),smoothstep(.10,.46,r));
    vec3 veil = day > .5 ? mix(vec3(.70,.80,.87),vec3(.98,.99,1.),w) : mix(vec3(.17,.225,.255),vec3(.45,.535,.565),w); veil *= day > .5 ? 1. : mix(1.06,.74,smoothstep(.1,.95,r)); a = mix(a,veil,g*.96); a = day > .5 ? mix(a,vec3(1.,.965,.89),(exp(-r*r*34.)*.95+exp(-r*r*7.)*.35)*g*fog) : mix(a,vec3(1.,.83,.56),(exp(-r*r*150.)*.92+exp(-r*r*26.)*.30)*g*fog)+vec3(.42,.27,.12)*exp(-r*r*7.)*g*fog*.5;
    for (int i = 0; i < 2; i++) { float n = i == 0 ? 34. : 58., u = an*n/3.1416, id = floor(u)+side*3.+float(i)*91., q = h2(vec2(id,2.7)), q2 = h2(vec2(id,8.1)), ph = fract(.16/max(r,.03)+t*(1.5+1.7*q)+q2*5.), l = step(.55,q2)*smoothstep(.5,.12,abs(fract(u)-.5))*smoothstep(0.,.05,ph)*smoothstep(.34,.05,ph)*smoothstep(.05,.42,r); vec3 k = mix(vec3(.62,.86,.92),vec3(1.,.72,.34),step(.80,q)); a = day > .5 ? mix(a,mix(vec3(1.),vec3(1.,.80,.45),step(.80,q)),l*g*.75) : a+k*l*g*.62; }
  }
  o = vec4(a,1.);
}`;

// ── 缩小、模糊 ── 一级一级缩小，给光晕和失焦用
const DOWN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 px; void main(){ vec2 q = vec2(uv.x,1.-uv.y); vec3 c = texture(src,q).rgb*4.+texture(src,q+px*vec2(-1,-1)).rgb+texture(src,q+px*vec2(1,-1)).rgb+texture(src,q+px*vec2(-1,1)).rgb+texture(src,q+px*vec2(1,1)).rgb; o = vec4(c/8.,1.); }`;
const FINAL = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D full, soft; uniform float t, blur, day, flash, dive; uniform vec3 tone; ${NOISE}
void main(){ vec2 q = vec2(uv.x,1.-uv.y); vec3 a = texture(full,q).rgb, b = texture(soft,q).rgb, c = mix(a,b,smoothstep(0.,.6,blur)); c += max(b-.62,0.)*(day > .5 ? .04 : .30); if (day < .5) c *= mix(1.,.62,dive); c += tone*flash*(1.-c*.8); c += (h2(gl_FragCoord.xy+fract(t)*91.)-.5)/255.; o = vec4(c,1.); }`;

function program(gl, v, f) {
  const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('着色器写错了：' + gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('着色器连不上：' + gl.getProgramInfoLog(p));
  const at = new Map(), loc = n => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n); };
  const set = o => { gl.useProgram(p); for (const k in o) { const v = o[k], l = loc(k); if (l == null) continue; if (typeof v === 'number') gl.uniform1f(l, v); else if (v.unit != null) { gl.activeTexture(gl.TEXTURE0 + v.unit); gl.bindTexture(v.kind || gl.TEXTURE_2D, v.tex); gl.uniform1i(l, v.unit); } else gl[`uniform${v.size || v.length}fv`](l, v.data || v); } };
  return { p, set };
}
class Pull { constructor(v, k, c) { this.v = this.to = v; this.s = 0; this.k = k; this.c = c; } step(dt) { const n = Math.ceil(dt / .008), h = dt / n; for (let i = 0; i < n; i++) { this.s += (-this.k * (this.v - this.to) - this.c * this.s) * h; this.v += this.s * h; } return this.v; } jump(v) { this.v = this.to = v; this.s = 0; } get still() { return Math.abs(this.v - this.to) < 1e-4 && Math.abs(this.s) < 1e-3; } }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// 虚拟机、远程桌面会拿处理器冒充显卡，failIf… 拦不住：再看一眼名字，是软件画布就当没有
const hard = gl => { if (!gl) return null; const e = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) ? null : gl; };
function createWorld(canvas, opts = {}) {
  const gl = hard(canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })); if (!gl) throw new Error('这台机器没有可用的显卡，改用静止的背景'); canvas.addEventListener?.('webglcontextlost', () => opts.lost?.());
  const S = { w: 1, h: 1, dpr: 1, day: !!opts.day, mode: 'home', calm: !!opts.calm, q: 1 }, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const P = { fog: program(gl, QUAD, FOG), scene: program(gl, QUAD, SCENE), down: program(gl, QUAD, DOWN), final: program(gl, QUAD, FINAL) };
  const tex = (w, h, mips) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h); return { t, w, h }; };
  const target = (w, h) => { const x = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x.t, 0); return { ...x, f }; };
  const drop = x => { if (!x) return; gl.deleteTexture(x.t); if (x.f) gl.deleteFramebuffer(x.f); }, T = (x, unit) => ({ unit, tex: x.t });
  const load = (b, mips) => { const x = tex(b.width, b.height, mips); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, b); if (mips) gl.generateMipmap(gl.TEXTURE_2D); b.close?.(); return x; };
  const flat = (() => { const x = tex(1, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); return x; })();
  // 眼前这处（now）和正要去的那处（then）
  const places = new Map(); let now = null, then = null, cross = 0, full = null, chain = [], fogAt = -1; const mist = target(512, 288);
  const cam = { x: new Pull(0, 26, 9), y: new Pull(0, 26, 9), blur: new Pull(0, 60, 16), live: new Pull(1, 20, 9), lamp: new Pull(0, 24, 9), pan: new Pull(0, 22, 9), dim: new Pull(0, 14, 7.5) };
  let fly = null, clock = 0, flash = 0, glow = [.42, .62, .68], spot = [.5, .67, .16], foot = .67;
  // 背景本身画在三百万像素里就够细了。画布只在角色库里画封面时才开到屏幕的原始大小，平时和背景一样大，省下近一半显存
  function size(w, h, dpr) {
    S.dpr = dpr; S.cssW = w; S.cssH = h; const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr)), k = Math.min(1, Math.sqrt((S.q < .7 ? 1.1e6 : 3.0e6) / (W * H))); [full, ...chain].forEach(drop); chain = []; full = target(Math.round(W * k), Math.round(H * k)); S.big = [W, H]; fit_(); let [cw, ch] = [full.w, full.h]; for (let i = 0; i < 3; i++) { cw = Math.max(4, cw >> 1); ch = Math.max(4, ch >> 1); chain.push(target(cw, ch)); }
  }
  function fit_() { const [w, h] = S.fine && S.q >= .7 ? S.big : [full.w, full.h]; if (canvas.width === w && canvas.height === h && S.w === w && S.h === h) return; S.w = w; S.h = h; canvas.width = w; canvas.height = h; }
  // 底图铺满窗口，四边各留一点余量给镜头晃动
  // 观测厅的地上有一座圆台：把它对到投影脚下
  const PLINTH = { hall: .6353, gate: .696, rain: .701 };
  const fit = p => { const As = S.w / S.h, Ap = p ? p.pic.w / p.pic.h : 1.777, v = PLINTH[p?.key], H = Math.max(Math.max(1, As / Ap) * 1.03, v ? foot / v : 0), top = v ? clamp(foot - v * H, 1 - H, 0) : (1 - H) / 2; return [.5 - As / 2 / (H * Ap), -top / H, As / (H * Ap), 1 / H]; };
  function place(key, img, layers) { const old = places.get(key); if (old) { drop(old.pic); drop(old.map); drop(old.back); } places.set(key, { key, pic: load(img, true), map: layers?.map ? load(layers.map, true) : null, back: layers?.back ? load(layers.back) : null }); if (now && now.key === key) now = places.get(key); }
  function go(key, quick) { const p = places.get(key); if (!p || p === now && !then) return; if (!now || quick) { now = p; then = null; cross = 0; return; } if (then === p) return; if (fly) { then = p; return; } then = p; cross = 0; }
  function forget(keep) { for (const [k, p] of places) if (!keep.includes(k) && p !== now && p !== then) { drop(p.pic); drop(p.map); drop(p.back); places.delete(k); } }
  const draw = (to, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const gems = mountFilm(gl, { program, S }), dive = mountDive(gl, { program, S, QUAD });

  function frame(dt) {
    clock += dt; if (S.refit && (S.refit = Math.max(0, S.refit - dt)) === 0) { if (busy() && !S.fine) S.refit = .5; else fit_(); } for (const k in cam) cam[k].step(dt); let zA = 1, zB = 1, mB = 0, rush = 0, fog = 0, lens = 1;
    if (fly) {
      fly.t += dt; if (fly.at) { const t = .70 * fly.d - (fly.at - performance.timeOrigin - performance.now()) / 1000; if (t >= .5 * fly.d) { fly.t = Math.max(t, Math.min(fly.t, t + .3)); fly.at = 0; fly.hold = false; } }
      if (fly.hold) fly.t = Math.min(fly.t, .5 * fly.d);      // 门那头还没好：留在云隧道里接着飞
      const p = clamp(fly.t / fly.d, 0, 1), v = Math.sin(Math.PI * Math.min(1, p * 1.15)); if (fly.back) { zA = 1 / (1 + .16 * ease(p, 0, .55)); zB = 1 + .55 * Math.pow(1 - ease(p, .30, 1), 2.2); } else { zA = 1 + 1.5 * Math.pow(ease(p, 0, .62), 1.8); zB = 1 - .11 * Math.pow(1 - ease(p, .42, 1), 2); }
      mB = then ? ease(p, .44, .60) : 0; fog = Math.pow(Math.sin(Math.PI * clamp((p - .20) / .62, 0, 1)), 1.6) * (then ? .92 : .55); rush = S.calm ? 0 : clamp(v * .9 - .1, 0, 1) * (p < .8 ? 1 : (1 - p) / .2); if (fly.land) { const o = dive.on ? dive.open : 1; lens = clamp(o * 1.9, .34, 1); zA = 1 + .045 * Math.sin(Math.PI * ease(p, .30, 1)); mB = then ? 1 : 0; fog = 0; rush = S.calm ? 0 : .5 * (1 - lens); } if (p >= 1) { const f = fly; fly = null; if (then) { now = then; then = null; cross = 0; } zA = zB = 1; mB = 0; rush = fog = 0; f.end?.(); }
    } else if (then) { cross = Math.min(1, cross + dt / .9); mB = ease(cross); if (cross >= 1) { now = then; then = null; cross = 0; mB = 0; } }
    flash += ((dive.flash ?? 0) - flash) * (1 - Math.exp(-dt * 40)); gl.disable(gl.BLEND); gl.bindVertexArray(vao);
    if (now) {
      if (cam.live.v > .01 && !S.calm && Math.abs(clock - fogAt) > .03) { fogAt = clock; P.fog.set({ t: clock, ratio: S.w / S.h }); draw(mist.f, mist.w, mist.h); }
      const b = then || now, near = 1 + .165 * cam.pan.v, slide = q => [q[0] + q[2] * .5 * (1 - 1 / near) - .098 * cam.pan.v, q[1] + q[3] * .58 * (1 - 1 / near), q[2] / near, q[3] / near], F = slide(fit(now)), idle = S.calm ? 0 : 1, sway = [cam.x.v + idle * .22 * Math.sin(clock * .13), cam.y.v + idle * .16 * Math.sin(clock * .17 + 1.3), 0];
      P.scene.set({ pa: T(now.pic, 0), ma: T(now.map || flat, 1), ba: T(now.back || flat, 2), pb: T(b.pic, 3), mb: T(b.map || flat, 4), bb: T(b.back || flat, 5), mist: T(mist, 6), hasA: now.map ? 1 : 0, hasB: b.map ? 1 : 0, fit: F, fitB: slide(fit(b)), cam: sway, t: clock, day: S.day ? 1 : 0, live: cam.live.v * idle, mixB: mB, zoomA: zA, zoomB: zB, rush, fog, lens, ratio: S.w / S.h, lod: Math.max(0, Math.log2(now.pic.w * F[2] / full.w)), aura: glow, warm: [1, .66, .28], spot: [spot[0], spot[1], spot[2], clamp(cam.lamp.v, 0, 1) * (1 - mB)] }); draw(full.f, full.w, full.h);
      let src = full; for (const c of chain) { P.down.set({ src: T(src, 0), px: [.5 / c.w, .5 / c.h] }); draw(c.f, c.w, c.h); src = c; }
    } else { gl.bindFramebuffer(gl.FRAMEBUFFER, full.f); gl.clearColor(...(S.day ? [.93, .95, .97] : [.02, .03, .04]), 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    P.final.set({ full: T(full, 0), soft: T(chain[2], 1), t: clock, blur: clamp(cam.blur.v, 0, 1), day: S.day ? 1 : 0, flash: clamp(flash, 0, 1), dive: clamp(cam.dim.v, 0, 1), tone: dive.tone || [1, .8, .52] }); draw(null, S.w, S.h);
    gems.draw(dt, clock); dive.draw(dt, clock); gl.bindVertexArray(vao); return busy();
  }
  const busy = () => !!fly || !!then || dive.on || gems.busy || Object.values(cam).some(c => !c.still);
  const MODES = { home: { lamp: 1 }, chat: { lamp: 0 }, menu: { lamp: 0 }, lib: { lamp: .9, pan: 1 }, dive: { lamp: 0, dim: 1 } };
  function mode(m, quick) { S.mode = m; const fine = m === 'lib'; if (fine !== !!S.fine) { S.fine = fine; S.refit = 2.5; } const c = { blur: 0, pan: 0, dim: 0, ...(MODES[m] || MODES.chat) }; for (const k in c) { cam[k].to = c[k]; if (quick) cam[k].jump(c[k]); } }
  mode('home', true);
  return {
    S, gems, dive, size, place, go, forget, mode, frame, busy, cam, has: k => places.has(k),
    point(x, y) { cam.x.to = x; cam.y.to = y; gems.point(x, y); }, talk() {}, glow(c) { glow = c; }, spot(v) { spot = v; if (!v[3]) foot = v[1]; },     // 第四个数：只挪灯，不挪画
   
    // 往前穿过去（back 是退回来，land 是加载结束时落地）。路上要换到另一处，就在雾最浓的时候换
    // hold：飞到云最浓的地方就一直飞着，等 land(时刻)：到那一刻正好穿出来
    fly(d = 1.5, { back = false, land = false, hold = false } = {}) { return new Promise(end => { fly = { t: 0, d, back, land, end, hold, at: 0 }; }); }, land(at) { if (!fly?.hold) return; if (at) fly.at = at; else fly.hold = false; },
    get flying() { return !!fly; }, set light(v) { S.day = v; }, set quality(v) { S.q = v; size(S.cssW, S.cssH, S.dpr); }, set still(v) { S.calm = v; },
    end() { gems.end(); dive.end(); for (const p of places.values()) { drop(p.pic); drop(p.map); drop(p.back); } [full, flat, mist, ...chain].forEach(drop); for (const p of Object.values(P)) gl.deleteProgram(p.p); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}

return{NOISE,program,createWorld};})();
// ═══ lean.js
const $lean=(()=>{async function heminiLean(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); if (!r.body?.getReader || !/png/i.test(r.headers.get('content-type') || '') || +r.headers.get('content-length') < 1.2e6) return r.blob();
  const rd = r.body.getReader(), parts = []; let q = new Uint8Array(0), idat = false; const more = async () => { const x = await rd.read(); if (x.done) return false; const t = new Uint8Array(q.length + x.value.length); t.set(q); t.set(x.value, q.length); q = t; return true; };
  const take = async n => { const o = new Uint8Array(n); let i = 0; while (i < n) { if (!q.length && !await more()) throw new Error('图片不完整'); const k = Math.min(n - i, q.length); o.set(q.subarray(0, k), i); q = q.subarray(k); i += k; } return o; }, skip = async n => { while (n > 0) { if (!q.length && !await more()) return; const k = Math.min(n, q.length); q = q.subarray(k); n -= k; } };
  try {
    parts.push(await take(8)); for (;;) { const h = await take(8), n = (h[0] << 24 | h[1] << 16 | h[2] << 8 | h[3]) >>> 0, t = String.fromCharCode(h[4], h[5], h[6], h[7]); if (t === 'IEND' || idat && t !== 'IDAT') { parts.push(new Uint8Array([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130])); break; } if (/^(IHDR|PLTE|tRNS|IDAT|gAMA|sRGB|iCCP|cHRM|sBIT)$/.test(t)) parts.push(h, await take(n + 4)); else await skip(n + 4); idat ||= t === 'IDAT'; }
  } finally { rd.cancel().catch(() => { }); } return new Blob(parts, { type: 'image/png' });
}

return{heminiLean};})();
// ═══ world-run.js
const $world_run=(()=>{const { createWorld }=$world_draw;const { heminiLean }=$lean;// 世界怎么跑：收指令、控制帧率、机器跟不上时自己降档。平时在后台线程里（world-thread.js），那边开不了就在页面里直接跑。



function runner(post) {
let W = null, raf = 0, last = 0, warm = 0, naps = 0, times = [], level = 1, slowed = false, hidden = false;
const say = (t, o) => post({ t, ...o }), next = self.requestAnimationFrame ? f => self.requestAnimationFrame(f) : f => setTimeout(() => f(performance.now()), 16);
const load = async (u, o) => createImageBitmap(await heminiLean(u), o);
const heat = (ms = 1400) => { warm = Math.max(warm, performance.now() + ms); if (!raf && W && !hidden) { last = performance.now(); raf = next(loop); } };
// 有动静的时候每帧都画；没动静时云只是慢慢漂，一秒三十帧。
// 按同一个钟的整格来画，投影那边也是，两张画布落在同一格上，屏幕就不用多合成一遍
const tock = ms => Math.floor((performance.timeOrigin + performance.now() + 4) / ms); let beat = 0;
function loop(now) {
  raf = 0; if (!W || hidden) return; const hot = W.busy() || now < warm, gap = now - last;
  if (!hot) { const b = tock(1000 / 30); if (b === beat) { raf = next(loop); return; } beat = b; }
  const dt = Math.min(hot ? .05 : .12, Math.max(.001, gap / 1000)); last = now; try { W.frame(dt); } catch (e) { say('bad', { msg: String(e.message || e) }); return; }
  // 机器跟不上：先降画面精度，再不行就让背景停住，只在需要时动
  if (hot && gap < 200) { times.push(gap); if (times.length > 30) { const m = [...times].sort((a, b) => a - b)[times.length >> 1]; times = []; if (m > 23 && level > .4) { level = level > .7 ? .6 : .4; W.quality = level; say('slow', { level }); } } }
  if ((level <= .4 || W.S.calm) && !hot) return; raf = next(loop);
}
const busy = new Set(); let want = '', first = true;
const DO = {
  async init(m) { try { W = createWorld(m.canvas, { day: m.day, calm: m.calm, lost: () => { if (W) { W = null; say('bad', { msg: '显卡被重置了' }); } } }); W.size(m.w, m.h, m.dpr); heat(); say('up'); } catch (e) { say('bad', { msg: String(e.message || e) }); } },
  size(m) { W.size(m.w, m.h, m.dpr); W.frame(.001); heat(); },
  // 一处场景：底图、遮罩、补洞图。取过的留着，来回切换不用再等
  async place(m) { if (W.has(m.key)) return say('plate', { ok: true, key: m.key }); if (busy.has(m.key)) return; busy.add(m.key); try { const [pic, map, back] = await Promise.all([load(m.pic), m.map ? load(m.map) : null, m.back ? load(m.back) : null]); if (!W) return; W.place(m.key, pic, map ? { map, back } : null); if (m.key === want) W.go(want, first); heat(); say('plate', { ok: true, key: m.key }); } catch (e) { say('plate', { ok: false, key: m.key, msg: String(e.message || e) }); } finally { busy.delete(m.key); } },
  to(m) { want = m.key; first = !!m.quick; if (m.keep) W.forget([...m.keep, m.key]); if (W.has(m.key)) W.go(m.key, m.quick); },
  mode(m) { W.mode(m.m, m.quick); }, point(m) { W.point(m.x, m.y); }, still(m) { W.still = m.on; }, glow(m) { W.glow(m.c); }, spot(m) { W.spot(m.v); },
  fly(m) { W.fly(m.d, m.o).then(() => say('flew', { id: m.id })); },
  land(m) { W.land(m.at); },
  gems(m) { W.gems.set(m.list, m.i, m.keep); }, focus(m) { W.gems.focus(m.i, m.quick); }, show(m) { W.gems.show(m.on, m.quick); }, hover(m) { W.gems.hover(m.i); }, layout(m) { W.gems.layout(m.tall, m.solo); }, swap(m) { W.gems.swap(m.one, m.dir); },
  // 封面在这边取、在这边缩小，不占主线程；取到了顺手算一下它的主色
  async cover(m) { if (W.gems.has(m.key)) return; if (!m.src) { W.gems.image(m.key, null); return; } try { let b = await load(m.src); const k = Math.min(1, 1080 / b.height, 1200 / b.width); if (k < 1) { const s = await createImageBitmap(b, { resizeWidth: Math.max(1, Math.round(b.width * k)), resizeHeight: Math.max(1, Math.round(b.height * k)), resizeQuality: 'high' }); b.close(); b = s; } if (!W) return; W.gems.image(m.key, b); heat(); } catch { if (W) { W.gems.image(m.key, null); heat(); } } },
  tint(m) { W.gems.tint(m.i, m.c); }, dive(m) { if (m.do === 'start') W.dive.start(); if (m.do === 'progress') W.dive.progress(m.p); if (m.do === 'go') W.dive.go({ open: () => { W.fly(m.d || 2.1, { land: true }); say('open'); }, done: () => say('landed'), held: () => say('held') }, m.hold); if (m.do === 'free') W.dive.free(m.at); if (m.do === 'skip') W.dive.skip(); },
  hide(m) { hidden = m.on; if (!hidden) heat(200); }, end() { const w = W; W = null; w?.end(); }
};
return m => { if (m.t !== 'init' && !W) return; try { DO[m.t]?.(m); if (!['hide', 'init', 'end', 'size'].includes(m.t)) heat(m.t === 'point' ? 900 : 1400); } catch (e) { say('bad', { msg: String(e.message || e) }); } };
}

return{runner};})();
const { runner }=$world_run;// 后台线程的入口：酒馆读文件、排版的时候主线程会卡住，世界画在这里就照样一帧不落。

// 开不了后台线程的浏览器会在页面里直接引用这个文件，那时只取 runner，不接管页面的消息
if (typeof window === 'undefined') { const run = runner(m => postMessage(m)); onmessage = e => { run(e.data); if (e.data.t === 'end') close(); }; }

export { runner };
