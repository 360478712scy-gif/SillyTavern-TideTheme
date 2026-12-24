// 世界：标题画面身后的观测厅，聊天身后的雾城。画面由后台线程画（world-run.js），这里只负责告诉它现在在哪、在做什么。
// 顺带两件事：把正在玩的这张卡的主色染进整套界面；量一下背景有多亮，玻璃跟着调深浅。
import { calm, hoverable } from './motion.js';

// 名字、这张图有多亮（玻璃和压暗跟着它调）
export const SCENES = { hall: ['观测厅', .41], city: ['雾城', .51], port: ['空港', .47], gate: ['圆门', .45], rain: ['雨廊', .43] };

export function mountWorld(bin, opts) {
  const root = document.documentElement, at = n => new URL('../world/' + n, import.meta.url).href, set = opts.settings || {}, S = {};
  const grade = document.createElement('div'); grade.id = 'fort-grade'; grade.setAttribute('aria-hidden', 'true'); document.body.prepend(bin.node(grade));

  // ── 主色 ── 慢慢过渡过去，不硬跳
  const base = opts.day ? [150, 170, 178] : [96, 128, 138]; let raf = 0, now = [...base], to = [...base], seen = '';
  const put = () => root.style.setProperty('--fort-aura', now.map(v => Math.round(v)).join());
  const step = () => { raf = 0; let far = 0; now = now.map((v, i) => { const d = to[i] - v; far = Math.max(far, Math.abs(d)); return v + d * .16; }); put(); if (far > 1.5) raf = setTimeout(step, 50); };
  const tint = c => { to = c || [...base]; clearTimeout(raf); step(); go('glow', { c: (c || [120, 160, 172]).map(v => v / 255) }); };
  // 看一眼封面：取鲜艳的那部分颜色。灰扑扑的封面就用默认的冷青
  function read(img) {
    try { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 24; c.height = 32; g.drawImage(img, 0, 0, 24, 32); const d = g.getImageData(0, 0, 24, 32).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), w = (hi - lo) / 255 * (hi / 255) + .02; r += d[i] * w; gg += d[i + 1] * w; b += d[i + 2] * w; n += w; } return [r, gg, b].map(v => v / n); } catch { return null; }
  }
  const hues = new Map();
  function hue(src) { if (!src) return Promise.resolve(null); if (!hues.has(src)) hues.set(src, new Promise(ok => { const p = new Image(); p.onload = () => ok(read(p)); p.onerror = () => ok(null); p.src = src; })); return hues.get(src); }
  function look(src) { if (src === seen) return; seen = src || ''; if (!src) return tint(null); hue(src).then(c => { if (seen === src) tint(c); }); }
  const lum = v => root.style.setProperty('--fort-lum', v.toFixed(2));

  // ── 画布 ──
  let send = null, worker = null, local = null, cv = null, dead = false; const hooks = {}, waits = new Map(); let up, seq = 0; const ready = new Promise(r => { up = r; });
  const on = (t, fn) => { (hooks[t] ||= new Set()).add(fn); return () => hooks[t].delete(fn); }, once = t => new Promise(r => { const off = on(t, m => { off(); r(m); }); });
  function got(m) { if (dead) return; if (m.t === 'bad') { console.warn('[浮城主题] 背景动画停用：' + m.msg); return flat(); } if (m.t === 'up') up(true); if (m.t === 'slow') root.classList.toggle('fort-slow', m.level < .7); if (m.t === 'flew') { waits.get(m.id)?.(); waits.delete(m.id); } for (const fn of [...hooks[m.t] || []]) fn(m); }
  function canvas() { cv?.remove(); cv = document.createElement('canvas'); cv.id = 'fort-world'; cv.setAttribute('aria-hidden', 'true'); grade.before(cv); return cv; }
  const dpr = () => Math.min(2, devicePixelRatio || 1), first = () => ({ w: innerWidth, h: innerHeight, dpr: dpr(), day: opts.day, calm: calm() });
  function open() {
    if (typeof OffscreenCanvas === 'function' && HTMLCanvasElement.prototype.transferControlToOffscreen) try {
      const c = canvas(); worker = new Worker(new URL('./world-thread.js', import.meta.url), { type: 'module' }); worker.onmessage = e => got(e.data); worker.onerror = e => { e.preventDefault?.(); if (send && worker) { worker.terminate(); worker = null; here(); } };
      const off = c.transferControlToOffscreen(); send = (t, o, x) => worker?.postMessage({ t, ...o }, x || []); send('init', { canvas: off, ...first() }, [off]); return;
    } catch (e) { console.warn('[浮城主题] 后台线程开不了，改在页面里画', e); worker?.terminate(); worker = null; }
    here();
  }
  async function here() { try { const { runner } = await import('./world-run.js'); if (dead) return; local = runner(m => queueMicrotask(() => got(m))); send = (t, o) => local({ t, ...o }); send('init', { canvas: canvas(), ...first() }); scene(true); } catch (e) { got({ t: 'bad', msg: String(e.message || e) }); } }
  // 实在画不了：放一张不动的底图，其余功能照旧
  function flat() { if (root.classList.contains('fort-flat')) return; root.classList.add('fort-flat'); worker?.terminate(); worker = local = null; send = () => {}; cv?.remove(); cv = document.createElement('div'); cv.id = 'fort-world'; grade.before(cv); up(false); scene(true); for (const t of ['plate', 'open', 'landed']) for (const fn of [...hooks[t] || []]) fn({ t, ok: true }); for (const f of waits.values()) f(); waits.clear(); }
  const go = (t, o) => { if (send) send(t, o); };

  // ── 在哪儿 ── 自动：标题画面在观测厅，进了存档就到雾城；也可以在“背景”页固定用某一处。
  // 聊天锁定了背景、或玩家点了自己的图片，就用那张
  const bg = document.getElementById('bg1'), urlOf = () => bg && (getComputedStyle(bg).backgroundImage.match(/url\("?(.+?)"?\)/) || [])[1] || '';
  const locked = () => !!SillyTavern.getContext().chatMetadata?.custom_background, tail = opts.day ? '-d' : ''; let key = '', settled = false, last = '', room = 'hall';
  // 酒馆记着的全局背景是哪张。切存档时背景图会来回变，但这个不变，靠它分得清是不是玩家自己换的
  let bgs = null, glob = null; import('/scripts/backgrounds.js').then(m => { bgs = m; }, () => {}); const global = () => bgs?.background_settings?.url ?? null, picked = () => { const u = global(); if (u == null || u === glob) return false; const first = glob == null; glob = u; return !first; };
  const files = n => ({ key: n, pic: at(n + tail + '.webp'), map: at(n + tail + '-map.webp'), back: at(n + tail + '-back.webp') });
  function scene(force) {
    const own = locked() || set.scene === 'own', u = own ? urlOf() : '', blank = own && (!u || /__transparent/.test(u)), name = own ? '' : SCENES[set.scene] ? set.scene : room, k = blank ? 'none' : own ? u : name; if (k === key && !force) return; const quick = !key || force; key = k; S.name = name;
    root.classList.toggle('fort-own', own); if (own) bright(u); else lum(SCENES[name][1]); if (blank) { cv.style.visibility = 'hidden'; return; } cv.style.visibility = '';
    if (root.classList.contains('fort-flat')) { cv.style.backgroundImage = own ? 'none' : `url("${at(name + tail + '.webp')}")`; return; }
    go('to', { key: k, quick, keep: ['hall', 'city'] }); go('place', own ? { key: k, pic: new URL(u, location.href).href } : files(name));
  }
  // 标题画面和聊天各在一处，另一处提前备好，切过去不用等
  function move(to) { if (room === to) return; room = to; scene(); } const spare = () => { if (!SCENES[set.scene] && set.scene !== 'own' && !S.flat) go('place', files(room === 'hall' ? 'city' : 'hall')); };
  on('plate', m => { if (m.key !== key) return; if (!m.ok) { if (cv) cv.style.visibility = 'hidden'; } else spare(); });     // 会动的背景（视频）画不进来：让酒馆自己放
  // 玩家的图片有多亮：白墙、雪地、晴天这类，玻璃要压得更深，字才看得清
  function bright(u) { if (!u) return lum(0); const p = new Image(); p.onerror = () => lum(.35); p.onload = () => { try { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 24; c.height = 14; g.drawImage(p, 0, 0, 24, 14); const d = g.getImageData(0, 0, 24, 14).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255 * (d[i + 3] / 255); lum(s / (d.length / 4)); } catch { lum(.35); } }; p.src = u; }
  if (bg) { last = urlOf(); bin.observe(new MutationObserver(() => { const u = urlOf(); if (u === last) return scene(); last = u; if (settled && !locked() && picked()) { set.scene = 'own'; opts.save?.(); S.changed?.(); } scene(); }), [bg, { attributes: true, attributeFilter: ['style', 'class'] }]); }
  const { eventSource: es, eventTypes: ev } = SillyTavern.getContext(), hear = (n, fn) => { if (!n) return; es.on(n, fn); bin.add(() => es.removeListener(n, fn)); };
  hear(ev.APP_READY, () => setTimeout(() => { last = urlOf(); glob = global(); settled = true; }, 400)); if (!document.getElementById('preloader')) setTimeout(() => { glob = global(); settled = true; }, 400); hear(ev.CHAT_CHANGED, id => { if (id && mode === 'dive') move('city'); settled = false; setTimeout(() => { last = urlOf(); settled = true; scene(); }, 60); });

  // ── 现在在干什么 ── 看 <html> 上的记号就知道
  let mode = '', top = false; function mood(quick) { const c = root.classList, st = c.contains('fort-start'); if (st && !top) move('hall'); top = st; const m = c.contains('fort-diving') ? 'dive' : c.contains('fort-lib') && c.contains('fort-menu') ? 'lib' : c.contains('fort-menu') ? 'menu' : c.contains('fort-start') ? 'home' : 'chat'; if (m === mode) return; mode = m; go('mode', { m, quick }); if (m === 'chat' && !c.contains('fort-hold') && !document.getElementById('preloader')) move('city'); }
  bin.observe(new MutationObserver(() => mood()), [root, { attributes: true, attributeFilter: ['class'] }]);
  
  let mx = 0, my = 0, tick = 0; if (hoverable()) bin.on(document, 'pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; if (!tick && !calm()) tick = requestAnimationFrame(() => { tick = 0; go('point', { x: mx, y: my }); }); }, { passive: true, capture: true });
  let sized = 0; bin.on(window, 'resize', () => { cancelAnimationFrame(sized); sized = requestAnimationFrame(() => go('size', { w: innerWidth, h: innerHeight, dpr: dpr() })); }); let veiled = 0; const veil = () => { const on = document.hidden || veiled === 2; go('hide', { on }); }; bin.on(document, 'visibilitychange', veil);
  // 创意工坊铺满整屏的时候，后面这层看不见，就停下来不画，省显卡；它一关就接着画
  bin.observe(new MutationObserver(() => { const on = !!document.getElementById('hemini-shop-host'); if (on === !!veiled) return; veiled = on ? 1 : 0; if (!on) return veil(); setTimeout(() => { if (veiled === 1) { veiled = 2; veil(); } }, 1200); }), [document.body, { childList: true }]);

  let quiet = calm(); const hush = () => { const c = calm(); if (c !== quiet) { quiet = c; go('still', { on: c }); } }; bin.observe(new MutationObserver(hush), [document.body, { attributes: true, attributeFilter: ['class'] }]); bin.on(matchMedia('(prefers-reduced-motion: reduce)'), 'change', hush);

  put(); open(); scene(true); mood(true); root.classList.add('fort-live');
  bin.add(() => { dead = true; go('end'); const w = worker; setTimeout(() => w?.terminate(), 300); worker = null; cv?.remove(); cancelAnimationFrame(tick); clearTimeout(raf); root.classList.remove('fort-live', 'fort-flat', 'fort-own', 'fort-slow'); for (const k of ['--fort-lum', '--fort-aura']) root.style.removeProperty(k); });
  return Object.defineProperties(S, Object.getOwnPropertyDescriptors({ look, tint, hue, ready, on, once, go, get flat() { return root.classList.contains('fort-flat'); }, scene(n) { set.scene = n; opts.save?.(); last = urlOf(); scene(); }, get which() { return SCENES[set.scene] || set.scene === 'own' ? set.scene : 'auto'; }, // 穿过去：往前是从厅里穿窗而出，back 是退回厅里
    fly(d = 1.5, o = {}) { if (S.flat || calm()) return Promise.resolve(); const id = ++seq; go('fly', { d, o, id }); move(o.back ? 'hall' : 'city'); return new Promise(r => { waits.set(id, r); setTimeout(() => { waits.delete(id); r(); }, d * 1000 + 1500); }); } }));
}
