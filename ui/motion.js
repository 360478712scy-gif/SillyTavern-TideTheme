// 动效的公共底座：全主题只有一个逐帧循环，没人需要时它就停下，不白耗显卡和电。
const subs = new Set();
let raf = 0, last = 0, inside = false;
function loop(t) {
  raf = 0; inside = true;
  const dt = Math.min(0.034, Math.max(0.001, (t - last) / 1000));
  last = t;
  for (const fn of [...subs]) {
    let keep = false;
    try { keep = fn(dt, t / 1000); } catch (e) { console.error('[浮城主题] 动效出错，已停掉这一项', e); }
    if (keep === false) subs.delete(fn);
  }
  inside = false; if (subs.size) raf = requestAnimationFrame(loop);
}
// 在循环里面又被叫醒，只登记、不另开一轮：不然每帧都会多排一轮，越滚越多
export function wake(fn) {
  subs.add(fn);
  if (!raf && !inside) { last = performance.now(); raf = requestAnimationFrame(loop); }
}
export function sleep(fn) { subs.delete(fn); }

// 弹簧：k 是劲道，c 是阻力。c 小就会过冲一点，像水。
export class Spring {
  constructor(v = 0, k = 210, c = 24) { this.v = v; this.to = v; this.s = 0; this.k = k; this.c = c; }
  jump(v) { this.v = this.to = v; this.s = 0; return this; }
  step(dt) {
    const n = Math.ceil(dt / 0.009), h = dt / n;
    for (let i = 0; i < n; i++) { this.s += (-this.k * (this.v - this.to) - this.c * this.s) * h; this.v += this.s * h; }
    if (Math.abs(this.s) < 0.02 && Math.abs(this.v - this.to) < 0.01) { this.v = this.to; this.s = 0; return false; }
    return true;
  }
}

const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => mq.matches || document.body.classList.contains('reduced-motion');
export const hoverable = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// 逐帧动的东西都走 drive()，不写元素的 style。
// 酒馆和不少扩展有“外层:has(里面某个[style*=…])”这类规则：页面里任何一处 style 一变，浏览器就得把外面几层连同里头的内容重新对一遍，
// 聊天一长，一帧要几十毫秒。改成给元素挂一段停住的动画、每帧换它的画面，就只算这个元素自己。
const driven = new WeakMap();
export function drive(el, props) {
  let d = driven.get(el), changed = false;
  if (!d) { const a = el.animate([{}, {}], { duration: 1, fill: 'both' }); a.pause(); driven.set(el, d = { a, now: {} }); }
  for (const k in props) if (d.now[k] !== props[k]) { changed = true; if (props[k] == null) Reflect.deleteProperty(d.now, k); else d.now[k] = props[k]; }
  if (changed) d.a.effect.setKeyframes([d.now, d.now]);
}
export function undrive(el) { driven.get(el)?.a.cancel(); driven.delete(el); }

// 收拾现场用：换成别的主题时，把监听、节点、动画一次清干净
export class Bin {
  constructor() { this.items = []; }
  add(fn) { this.items.push(fn); return fn; }
  on(el, type, fn, opt) { el.addEventListener(type, fn, opt); this.add(() => el.removeEventListener(type, fn, opt)); }
  node(el) { this.add(() => el.remove()); return el; }
  observe(obs, ...targets) { for (const [t, o] of targets) obs.observe(t, o); this.add(() => obs.disconnect()); return obs; }
  empty() { for (const fn of this.items.splice(0).reverse()) { try { fn(); } catch (e) { console.warn('[浮城主题] 清理时出错', e); } } }
}

// 两侧斜放的窗，跟着鼠标微微转一点。pairs：[元素, 平时的角度]；live() 为假时不算
export function lean(bin, pairs, live) {
  if (!hoverable()) return; const mx = new Spring(0, 60, 15), my = new Spring(0, 60, 15);
  const tilt = dt => { if (!live()) return false; const a = mx.step(dt), b = my.step(dt), x = mx.v / 100, y = my.v / 100; for (const [e, deg] of pairs) drive(e, { transform: `translate3d(${(x * -7).toFixed(2)}px,${(y * -5).toFixed(2)}px,0) rotateX(${(y * -1.6).toFixed(2)}deg) rotateY(${(deg + x * 2.4).toFixed(2)}deg)` }); return a || b; };
  bin.on(document, 'pointermove', e => { if (calm() || !live()) return; mx.to = (e.clientX / innerWidth * 2 - 1) * 100; my.to = (e.clientY / innerHeight * 2 - 1) * 100; wake(tilt); }, { passive: true }); bin.add(() => { sleep(tilt); for (const [e] of pairs) undrive(e); });
}
// 列表上下还有没露出来的内容时，那一头淡出去；到头了就不淡。只在状态变了的时候改一下标记
export function edges(bin, el) {
  const look = () => { const v = (el.scrollTop > 4 ? 'u' : '') + (el.scrollHeight - el.clientHeight - el.scrollTop > 4 ? 'd' : ''); if (el.dataset.edge !== v) el.dataset.edge = v; };
  bin.on(el, 'scroll', look, { passive: true }); bin.observe(new ResizeObserver(look), [el]); bin.observe(new MutationObserver(look), [el, { childList: true }]); bin.add(() => el.removeAttribute('data-edge')); look(); return look;
}
