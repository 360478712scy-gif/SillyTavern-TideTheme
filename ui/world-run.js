// 世界怎么跑：收指令、控制帧率、机器跟不上时自己降档。平时在后台线程里（world-thread.js），那边开不了就在页面里直接跑。
import { createWorld } from './world-draw.js';

export function runner(post) {
let W = null, raf = 0, last = 0, warm = 0, naps = 0, times = [], level = 1, slowed = false, hidden = false;
const say = (t, o) => post({ t, ...o }), next = self.requestAnimationFrame ? f => self.requestAnimationFrame(f) : f => setTimeout(() => f(performance.now()), 16);
const load = async (u, o) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); return createImageBitmap(await r.blob(), o); };
const heat = (ms = 1400) => { warm = Math.max(warm, performance.now() + ms); if (!raf && W && !hidden) { last = performance.now(); raf = next(loop); } };
// 有动静的时候每帧都画；没动静时云只是慢慢漂，一秒二十来帧就够顺，省电
function loop(now) {
  raf = 0; if (!W || hidden) return; const hot = W.busy() || now < warm, gap = now - last;
  if (!hot && gap < 46) { raf = next(loop); return; }
  const dt = Math.min(.05, Math.max(.001, gap / 1000)); last = now; try { W.frame(dt); } catch (e) { say('bad', { msg: String(e.message || e) }); return; }
  // 机器跟不上：先降画面精度，再不行就让背景停住，只在需要时动
  if (hot && gap < 200) { times.push(gap); if (times.length > 50) { const m = [...times].sort((a, b) => a - b)[times.length >> 1]; times = []; if (m > 25 && level > .4) { level = level > .7 ? .6 : .4; W.quality = level; say('slow', { level }); } } }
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
  gems(m) { W.gems.set(m.list, m.i, m.keep); }, focus(m) { W.gems.focus(m.i, m.quick); }, show(m) { W.gems.show(m.on, m.quick); }, hover(m) { W.gems.hover(m.i); }, layout(m) { W.gems.layout(m.tall, m.solo); }, swap(m) { W.gems.swap(m.one, m.dir); },
  // 封面在这边取、在这边缩小，不占主线程；取到了顺手算一下它的主色
  async cover(m) { if (W.gems.has(m.key)) return; if (!m.src) { W.gems.image(m.key, null); return; } try { let b = await load(m.src); const k = Math.min(1, 1080 / b.height, 1200 / b.width); if (k < 1) { const s = await createImageBitmap(b, { resizeWidth: Math.max(1, Math.round(b.width * k)), resizeHeight: Math.max(1, Math.round(b.height * k)), resizeQuality: 'high' }); b.close(); b = s; } if (!W) return; W.gems.image(m.key, b); heat(); } catch { if (W) { W.gems.image(m.key, null); heat(); } } },
  tint(m) { W.gems.tint(m.i, m.c); }, dive(m) { if (m.do === 'start') W.dive.start(); if (m.do === 'progress') W.dive.progress(m.p); if (m.do === 'go') W.dive.go({ open: () => { W.fly(m.d || 2.1, { land: true }); say('open'); }, done: () => say('landed') }); if (m.do === 'skip') W.dive.skip(); },
  hide(m) { hidden = m.on; if (!hidden) heat(200); }, end() { const w = W; W = null; w?.end(); }
};
return m => { if (m.t !== 'init' && !W) return; try { DO[m.t]?.(m); if (!['hide', 'init', 'end', 'size'].includes(m.t)) heat(m.t === 'point' ? 900 : 1400); } catch (e) { say('bad', { msg: String(e.message || e) }); } };
}
