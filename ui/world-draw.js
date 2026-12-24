// 世界：手绘的场景，由显卡逐帧重画成活的——雾慢慢流，灯偶尔一颤，地面映着投影的光；鼠标一动，近处的柱子和远处的雾错开。
// 场景有两处：标题画面在高塔的观测厅里，进了存档，镜头穿窗而出，落到雾中的城里。玩家用自己的图片时，整张当一层，只做轻微的错位。
// 这个文件不碰网页，只认一张画布和几条指令，所以能放到后台线程里跑：酒馆正忙的时候，画面也不会卡。
import { mountFilm } from './world-film.js';
import { mountDive } from './world-dive.js';

export const NOISE = `
float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p+17.; a *= .5; } return s; }`;
const QUAD = `#version 300 es
out vec2 uv; void main(){ vec2 p = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); uv = vec2(p.x*.5+.5,.5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

// ── 场景 ── 遮罩：红＝近处（柱子、塔），绿＝雾能流过的地方，蓝＝地面
const SCENE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D pa, ma, ba, pb, mb, bb; uniform vec4 fit, fitB; uniform vec3 cam, aura, warm; uniform vec4 spot; uniform float t, day, live, mixB, zoomA, zoomB, rush, fog, ratio, lod, hasA, hasB, lens; ${NOISE}
vec2 wrap(vec2 q){ return 1.-abs(1.-mod(q,2.)); }
// 一处场景：近处和远处按各自的远近挪、放大；远处被近处挡住的那一条边，用补洞图接上
vec3 view(sampler2D pic, sampler2D map, sampler2D back, vec2 s, float zoom, float has){
  if (has < .5) { vec2 q = .5+(s-.5)/zoom+cam.xy*vec2(.007,.008); return textureLod(pic,wrap(q),lod).rgb; }
  vec2 e = vec2(.5,.47), qn = e+(s-e)/pow(zoom,2.1)+cam.xy*vec2(.011,.012), qf = e+(s-e)/zoom-cam.xy*vec2(.0035,.0035); qn.y = mix(qn.y,s.y,0.); vec3 m = textureLod(map,wrap(qn),0.).rgb, f = textureLod(map,wrap(qf),0.).rgb; float hole = smoothstep(.02,.25,max(f.r,textureLod(map,wrap(qf),3.).r));
  vec3 c = mix(textureLod(pic,wrap(qf),lod).rgb,textureLod(back,wrap(qf),0.).rgb,hole);
  // 雾：两层，快慢不同，只在远处流；颜色取它自己那一片，不另加颜色
  if (live > .01) { vec2 p = vec2((qf.x-.5)*ratio,qf.y); float a = fbm(p*vec2(1.5,3.2)+vec2(t*.013,t*.004)), b = fbm(p*vec2(2.7,6.4)-vec2(t*.021,-t*.003)+a*1.4), d = (a*.62+b*.38-.47)*f.g*live; c *= 1.+d*(day > .5 ? .22 : .52); c += max(d,0.)*vec3(.03,.036,.040)*(1.-day); }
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

export function program(gl, v, f) {
  const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('着色器写错了：' + gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('着色器连不上：' + gl.getProgramInfoLog(p));
  const at = new Map(), loc = n => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n); };
  const set = o => { gl.useProgram(p); for (const k in o) { const v = o[k], l = loc(k); if (l == null) continue; if (typeof v === 'number') gl.uniform1f(l, v); else if (v.unit != null) { gl.activeTexture(gl.TEXTURE0 + v.unit); gl.bindTexture(v.kind || gl.TEXTURE_2D, v.tex); gl.uniform1i(l, v.unit); } else gl[`uniform${v.size || v.length}fv`](l, v.data || v); } };
  return { p, set };
}
class Pull { constructor(v, k, c) { this.v = this.to = v; this.s = 0; this.k = k; this.c = c; } step(dt) { const n = Math.ceil(dt / .008), h = dt / n; for (let i = 0; i < n; i++) { this.s += (-this.k * (this.v - this.to) - this.c * this.s) * h; this.v += this.s * h; } return this.v; } jump(v) { this.v = this.to = v; this.s = 0; } get still() { return Math.abs(this.v - this.to) < 1e-4 && Math.abs(this.s) < 1e-3; } }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

export function createWorld(canvas, opts = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('这台机器画不了（没有 WebGL2）'); canvas.addEventListener?.('webglcontextlost', () => opts.lost?.());
  const S = { w: 1, h: 1, dpr: 1, day: !!opts.day, mode: 'home', calm: !!opts.calm, q: 1 }, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const P = { scene: program(gl, QUAD, SCENE), down: program(gl, QUAD, DOWN), final: program(gl, QUAD, FINAL) };
  const tex = (w, h, mips) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h); return { t, w, h }; };
  const target = (w, h) => { const x = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x.t, 0); return { ...x, f }; };
  const drop = x => { if (!x) return; gl.deleteTexture(x.t); if (x.f) gl.deleteFramebuffer(x.f); }, T = (x, unit) => ({ unit, tex: x.t });
  const load = (b, mips) => { const x = tex(b.width, b.height, mips); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, b); if (mips) gl.generateMipmap(gl.TEXTURE_2D); b.close?.(); return x; };
  const flat = (() => { const x = tex(1, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); return x; })();
  // 眼前这处（now）和正要去的那处（then）
  const places = new Map(); let now = null, then = null, cross = 0, full = null, chain = [];
  const cam = { x: new Pull(0, 26, 9), y: new Pull(0, 26, 9), blur: new Pull(0, 60, 16), live: new Pull(1, 20, 9), lamp: new Pull(0, 24, 9), pan: new Pull(0, 22, 9) };
  let fly = null, clock = 0, flash = 0, glow = [.42, .62, .68], spot = [.5, .67, .16], foot = .67;
  function size(w, h, dpr) {
    S.w = Math.max(1, Math.round(w * dpr)); S.h = Math.max(1, Math.round(h * dpr)); S.dpr = dpr; S.cssW = w; S.cssH = h; canvas.width = S.w; canvas.height = S.h; [full, ...chain].forEach(drop); chain = [];
    const k = Math.min(1, Math.sqrt((S.q < .7 ? 1.1e6 : 3.0e6) / (S.w * S.h))); full = target(Math.round(S.w * k), Math.round(S.h * k)); let [cw, ch] = [full.w, full.h]; for (let i = 0; i < 3; i++) { cw = Math.max(4, cw >> 1); ch = Math.max(4, ch >> 1); chain.push(target(cw, ch)); }
  }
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
    clock += dt; for (const k in cam) cam[k].step(dt); let zA = 1, zB = 1, mB = 0, rush = 0, fog = 0, lens = 1;
    if (fly) {
      fly.t += dt; const p = clamp(fly.t / fly.d, 0, 1), v = Math.sin(Math.PI * Math.min(1, p * 1.15)); if (fly.back) { zA = 1 / (1 + .16 * ease(p, 0, .55)); zB = 1 + .55 * Math.pow(1 - ease(p, .30, 1), 2.2); } else { zA = 1 + 1.5 * Math.pow(ease(p, 0, .62), 1.8); zB = 1 - .11 * Math.pow(1 - ease(p, .42, 1), 2); }
      mB = then ? ease(p, .44, .60) : 0; fog = Math.pow(Math.sin(Math.PI * clamp((p - .20) / .62, 0, 1)), 1.6) * (then ? .92 : .55); rush = S.calm ? 0 : clamp(v * .9 - .1, 0, 1) * (p < .8 ? 1 : (1 - p) / .2); if (fly.land) { const o = dive.on ? dive.open : 1; lens = clamp(o * 1.9, .34, 1); zA = 1 + .045 * Math.sin(Math.PI * ease(p, .30, 1)); mB = then ? 1 : 0; fog = 0; rush = S.calm ? 0 : .5 * (1 - lens); } if (p >= 1) { const f = fly; fly = null; if (then) { now = then; then = null; cross = 0; } zA = zB = 1; mB = 0; rush = fog = 0; f.end?.(); }
    } else if (then) { cross = Math.min(1, cross + dt / .9); mB = ease(cross); if (cross >= 1) { now = then; then = null; cross = 0; mB = 0; } }
    flash += ((dive.flash ?? 0) - flash) * (1 - Math.exp(-dt * 40)); gl.disable(gl.BLEND); gl.bindVertexArray(vao);
    if (now) {
      const b = then || now, near = 1 + .165 * cam.pan.v, slide = q => [q[0] + q[2] * .5 * (1 - 1 / near) - .098 * cam.pan.v, q[1] + q[3] * .58 * (1 - 1 / near), q[2] / near, q[3] / near], F = slide(fit(now)), idle = S.calm ? 0 : 1, sway = [cam.x.v + idle * .22 * Math.sin(clock * .13), cam.y.v + idle * .16 * Math.sin(clock * .17 + 1.3), 0];
      P.scene.set({ pa: T(now.pic, 0), ma: T(now.map || flat, 1), ba: T(now.back || flat, 2), pb: T(b.pic, 3), mb: T(b.map || flat, 4), bb: T(b.back || flat, 5), hasA: now.map ? 1 : 0, hasB: b.map ? 1 : 0, fit: F, fitB: slide(fit(b)), cam: sway, t: clock, day: S.day ? 1 : 0, live: cam.live.v * idle, mixB: mB, zoomA: zA, zoomB: zB, rush, fog, lens, ratio: S.w / S.h, lod: Math.max(0, Math.log2(now.pic.w * F[2] / full.w)), aura: glow, warm: [1, .66, .28], spot: [spot[0], spot[1], spot[2], clamp(cam.lamp.v, 0, 1) * (1 - mB)] }); draw(full.f, full.w, full.h);
      let src = full; for (const c of chain) { P.down.set({ src: T(src, 0), px: [.5 / c.w, .5 / c.h] }); draw(c.f, c.w, c.h); src = c; }
    } else { gl.bindFramebuffer(gl.FRAMEBUFFER, full.f); gl.clearColor(...(S.day ? [.93, .95, .97] : [.02, .03, .04]), 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    P.final.set({ full: T(full, 0), soft: T(chain[2], 1), t: clock, blur: clamp(cam.blur.v, 0, 1), day: S.day ? 1 : 0, flash: clamp(flash, 0, 1), dive: S.mode === 'dive' ? 1 : 0, tone: dive.tone || [1, .8, .52] }); draw(null, S.w, S.h);
    gems.draw(dt, clock); dive.draw(dt, clock); gl.bindVertexArray(vao); return busy();
  }
  const busy = () => !!fly || !!then || dive.on || gems.busy || Object.values(cam).some(c => !c.still);
  const MODES = { home: { lamp: 1 }, chat: { lamp: 0 }, menu: { lamp: 0 }, lib: { lamp: .9, pan: 1 }, dive: { lamp: 0 } };
  function mode(m, quick) { S.mode = m; const c = { blur: 0, pan: 0, ...(MODES[m] || MODES.chat) }; for (const k in c) { cam[k].to = c[k]; if (quick) cam[k].jump(c[k]); } }
  mode('home', true);
  return {
    S, gems, dive, size, place, go, forget, mode, frame, busy, cam, has: k => places.has(k),
    point(x, y) { cam.x.to = x; cam.y.to = y; gems.point(x, y); }, talk() {}, glow(c) { glow = c; }, spot(v) { spot = v; if (!v[3]) foot = v[1]; },     // 第四个数：只挪灯，不挪画
   
    // 往前穿过去（back 是退回来，land 是加载结束时落地）。路上要换到另一处，就在雾最浓的时候换
    fly(d = 1.5, { back = false, land = false } = {}) { return new Promise(end => { fly = { t: 0, d, back, land, end }; }); },
    get flying() { return !!fly; }, set light(v) { S.day = v; }, set quality(v) { S.q = v; size(S.cssW, S.cssH, S.dpr); }, set still(v) { S.calm = v; },
    end() { gems.end(); dive.end(); for (const p of places.values()) { drop(p.pic); drop(p.map); drop(p.back); } [full, flat, ...chain].forEach(drop); for (const p of Object.values(P)) gl.deleteProgram(p.p); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}
