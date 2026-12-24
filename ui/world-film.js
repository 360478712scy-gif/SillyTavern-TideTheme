// 存档投影：所有存档站在一圈很大的转盘上，正中那尊是全彩的投影，其余的收成同一种烟青色的影子，一直排到雾里。
// 每一尊的画法从面板里的全息像发展来（扫描线顺着明暗起伏、边缘散成光屑），这里一次画很多尊、跟着转盘走；脸和主体上的扫描线收淡，白底另有一套画法。
export const EYE = .575;                            // 灭点在窗口高度的哪儿：投影和背景共用一个灭点，才像在同一个空间里
const D = 2.6, R = .94, LOW = .100, TILT = .062;    // 镜头离正中多远；转盘半径；盘面在眼睛下面多少；盘子往后翘多少（都以窗口高度为 1）

// 第 d 尊摆在哪儿（正中 0，左负右正，可以是小数）。n 是一共几尊，as 是窗口宽高比，tall 是正中那尊的高
export function place(d, n, as, tall) {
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

export function mountFilm(gl, { program, S }) {
  function gem() { const c = new OffscreenCanvas(1, 1), g = c.getContext('2d'); c.width = 300; c.height = 400; g.translate(150, 200); const P = [[0, -150], [92, 0], [0, 150], [-92, 0], [22, 14]], F = [[0, 1, 4, '#ffffff'], [0, 4, 3, '#b9d6da'], [4, 1, 2, '#7fa3a8'], [3, 4, 2, '#41585c']]; for (const [a, b, d, k] of F) { g.beginPath(); g.moveTo(...P[a]); g.lineTo(...P[b]); g.lineTo(...P[d]); g.closePath(); g.fillStyle = k; g.fill(); } return c; }
  function read(img) {
    try { const c = new OffscreenCanvas(1, 1), g = c.getContext('2d', { willReadFrequently: true }); c.width = 24; c.height = 32; g.drawImage(img, 0, 0, 24, 32); const d = g.getImageData(0, 0, 24, 32).data, L = []; let x0 = 24, y0 = 32, x1 = -1, y1 = -1, holes = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 24; x++) if (d[(y * 24 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } else holes++; const rect = holes > 30 && x1 > x0 && y1 > y0 ? [Math.max(0, x0 - .5) / 24, Math.max(0, y0 - .5) / 32, (Math.min(24, x1 + 1.5) - Math.max(0, x0 - .5)) / 24, (Math.min(32, y1 + 1.5) - Math.max(0, y0 - .5)) / 32] : [0, 0, 1, 1]; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 40) continue; const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), w = (hi - lo) / 255 * (hi / 255) + .02; r += d[i] * w; gg += d[i + 1] * w; b += d[i + 2] * w; n += w; L.push((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255); } L.sort((x, y) => x - y); const lo = L[Math.floor(L.length * .03)], hi = L[Math.floor(L.length * .985)], mid = L.reduce((a, v) => a + Math.max(0, Math.min(1, (v - lo) / Math.max(.2, hi - lo))), 0) / L.length; return { rect, cut: holes > 30, color: [r, gg, b].map(v => Math.round(v / n)), lift: mid < .36 ? .94 - Math.min(.26, (.36 - mid) * 1.7) : .94, lev: [Math.min(.12, lo * .8), Math.max(.26, Math.min(1, hi * 1.06))] }; } catch { return { rect: [0, 0, 1, 1], color: null, lift: .94, lev: [0, .9] }; }
  }
  function relief(img, crop) {
    const w = 40, h = 54, out = new Uint8Array(w * h * 4); let d; try { const c = new OffscreenCanvas(1, 1), g = c.getContext('2d', { willReadFrequently: true }), iw = img.width, ih = img.height; c.width = w; c.height = h; g.drawImage(img, crop[0] * iw, crop[1] * ih, crop[2] * iw, crop[3] * ih, 0, 0, w, h); d = g.getImageData(0, 0, w, h).data; } catch { d = null; }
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
