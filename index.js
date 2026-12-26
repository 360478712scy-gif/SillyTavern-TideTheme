// 浮城主题 · 由 build.mjs 拼成，源码在 src/
// ═══ tooltip.js
const $tooltip=(()=>{// 浮城 · 悬停提示：把酒馆里浏览器自带的圆角灰色悬停提示，换成浮城的小签：一粒光指着它说的那个按钮。
// 只换样子：签上的字就是酒馆原来那句提示；鼠标一离开，原来的提示原样还回去。
// 触屏设备不接管（没有悬停这回事）。
// 这一段由两处共用（build.mjs 负责拼装）：
//   · 浮城主题扩展：fortTooltips(window, 扩展判断是否开着)
//   · 酒馆助手全局脚本（压缩包里那份）：fortTooltips(window.parent, 主题开着且没装扩展)
// win 是酒馆页面的 window；isOn(元素) 返回 false 时什么也不做，浏览器自带提示照常出现。
// say(原话, 元素) 给出签上写什么，不给就照抄；给出空字，就只把浏览器自带的收走，自己也不弹。
// 返回一个收尾函数：调用后把藏起来的提示全部还回去，页面上不留东西。
function fortTooltips(win, isOn, say = t => t) {
  const doc = win.document;
  const KEY = 'data-fort-title';
  const DELAY = 450;
  const canHover = win.matchMedia('(hover: hover) and (pointer: fine)');

  // 上一次没来得及收尾时，把藏起来的提示先还回去
  for (const el of doc.querySelectorAll(`[${KEY}]`)) restore(el);
  doc.getElementById('fort-tip')?.remove();
  doc.getElementById('fort-tip-style')?.remove();

  const style = doc.createElement('style');
  style.id = 'fort-tip-style';
  style.textContent = `
#fort-tip{position:fixed;inset:auto;left:0;top:0;margin:0;z-index:2147483000;box-sizing:border-box;
  max-width:min(340px,calc(100vw - 12px));width:max-content;height:auto;overflow:visible;padding:7px 15px 8px;
  font:600 13px/1.45 var(--fort-serif,serif);letter-spacing:.1em;text-align:center;white-space:pre-line;overflow-wrap:anywhere;
  color:var(--fort-ink);background:var(--fort-raise);border:0;border-radius:12px;box-shadow:0 0 0 1px var(--fort-line2),var(--fort-tipdrop,0 14px 34px -12px rgba(0,0,0,.6));
  pointer-events:none;opacity:0;transform:translateY(-4px);transition:opacity .12s,transform .12s}
#fort-tip.fort-long{letter-spacing:.03em;text-align:left;font-weight:400;line-height:1.6;padding:10px 16px 11px}
#fort-tip::before{content:"";position:absolute;left:var(--fort-tick,50%);top:-3px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--fort-brass);box-shadow:0 0 10px 2px rgba(var(--fort-shine,240,190,110),.6)}
#fort-tip[data-side="above"]{transform:translateY(4px)}
#fort-tip[data-side="above"]::before{top:auto;bottom:-3px}
#fort-tip.fort-on{opacity:1;transform:none;transition:opacity .16s,transform .2s cubic-bezier(.22,1,.36,1)}
@media (prefers-reduced-motion:reduce){#fort-tip,#fort-tip.fort-on{transition:none;transform:none}}`;
  doc.head.appendChild(style);

  const tip = doc.createElement('div');
  tip.id = 'fort-tip';
  tip.setAttribute('aria-hidden', 'true');
  // 用浏览器的“顶层”显示，这样酒馆的弹窗里也能盖在最上面
  const usePopover = typeof tip.showPopover === 'function';
  if (usePopover) tip.popover = 'manual';
  doc.body.appendChild(tip);

  let cur = null;
  let above = [];      // cur 外面几层也带提示的：里层的收走了，浏览器会接着显示外层的，要一起收
  let timer = 0;

  function stash(el) {
    const t = el.getAttribute('title');
    if (t === null) return;
    el.setAttribute(KEY, t);
    el.removeAttribute('title');
  }
  function restore(el) {
    const t = el.getAttribute(KEY);
    el.removeAttribute(KEY);
    // 悬停期间酒馆自己改过提示的话，以酒馆的为准
    if (t !== null && !el.hasAttribute('title')) el.setAttribute('title', t);
  }
  function hide() {
    clearTimeout(timer);
    tip.classList.remove('fort-on');
    if (usePopover && tip.matches(':popover-open')) tip.hidePopover();
  }
  function leave() {
    hide();
    fresh.disconnect();
    if (cur) restore(cur);
    above.forEach(restore);
    cur = null;
    above = [];
  }
  function take(el) {
    cur = el;
    for (let p = el.parentElement?.closest('[title]'); p; p = p.parentElement?.closest('[title]')) above.push(p);
    for (const e of [cur, ...above]) { stash(e); fresh.observe(e, { attributes: true, attributeFilter: ['title'] }); }
  }
  // 指着的时候酒馆改了提示（拨一下开关，说明跟着换）：新的也收过来，正弹着就换上新的字
  const fresh = new win.MutationObserver(() => {
    const late = [cur, ...above].filter(e => e?.hasAttribute('title'));
    late.forEach(stash);
    if (late.includes(cur) && tip.classList.contains('fort-on')) show(cur);
  });
  function show(el) {
    const text = (el.getAttribute(KEY) || '').trim();
    if (!text || !el.isConnected || el.dataset.label === text) return;   // 菜单里已经写着名字的，不再弹一遍
    const words = say(text, el);
    if (!words) return hide();
    // 别的脚本把纸签从页面上摘掉了的话，挂回去
    if (!style.isConnected) doc.head.appendChild(style);
    if (!tip.isConnected) doc.body.appendChild(tip);
    tip.textContent = words;
    tip.classList.toggle('fort-long', words.length > 18 || words.includes('\n'));
    if (usePopover) {
      if (tip.matches(':popover-open')) tip.hidePopover();
      tip.showPopover();
    }
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const vw = doc.documentElement.clientWidth;
    const vh = doc.documentElement.clientHeight;
    const cx = r.left + r.width / 2;
    const x = Math.max(6, Math.min(cx - w / 2, vw - w - 6));
    let y = r.bottom + 7;
    let side = 'below';
    if (y + h > vh - 6 && r.top - 7 - h >= 6) {
      y = r.top - 7 - h;
      side = 'above';
    } else y = Math.max(6, Math.min(y, vh - h - 6));      // 上下都放不下的长说明：宁可压住一点，也不出屏幕
    tip.dataset.side = side;
    tip.style.left = `${Math.round(x)}px`;
    tip.style.top = `${Math.round(y)}px`;
    tip.style.setProperty('--fort-tick', `${Math.round(Math.max(8, Math.min(cx - x, w - 8)))}px`);
    void tip.offsetWidth;
    tip.classList.add('fort-on');
  }

  // 刚点完、鼠标还没挪：按钮在手底下换了（发送变停止），这不算“指着它”，不弹
  let pressed = null;
  let held = false;      // 指着的这一个，是因为刚点完才没弹
  function onDown(e) { pressed = [e.clientX, e.clientY]; hide(e); }
  const still = e => { if (pressed && Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > 4) pressed = null; return !!pressed; };

  function onOver(e) {
    if (e.pointerType !== 'mouse' || !canHover.matches) return;
    const wait = still(e);
    const el = e.target && e.target.nodeType === 1 ? e.target.closest(`[title]:not([title=""]),[${KEY}]`) : null;
    if (el === cur && (wait || !held)) return;
    leave();
    held = false;
    if (!el || !isOn(el)) return;
    take(el);
    held = wait;
    if (wait) return;
    // 宽屏顶栏的图标下面已经写着名字，不再重复弹一张
    if (win.innerWidth > 1000 && el.closest('#top-settings-holder .drawer-toggle')) return;
    timer = setTimeout(() => {
      if (cur === el) show(el);
    }, DELAY);
  }
  function onOut(e) {
    if (!cur) return;
    const to = e.relatedTarget;
    if (to && cur.contains(to)) return;
    leave();
  }
  // 打字时先把原话还回去：酒馆的背景搜索是照 title 找的，正指着的那一张会被漏掉。鼠标再动一下就接着收
  function onType(e) {
    if (!cur || !e.target.matches?.('textarea,input:not([type=range],[type=checkbox],[type=radio])')) return;
    leave();
    doc.addEventListener('pointermove', onOver, { capture: true, once: true });
  }

  doc.addEventListener('pointerover', onOver, true);
  doc.addEventListener('pointerout', onOut, true);
  doc.addEventListener('pointerdown', onDown, true);
  doc.addEventListener('keydown', hide, true);
  doc.addEventListener('input', onType, true);
  doc.addEventListener('wheel', hide, { capture: true, passive: true });
  win.addEventListener('blur', leave);

  return function stop() {
    doc.removeEventListener('pointerover', onOver, true);
    doc.removeEventListener('pointerout', onOut, true);
    doc.removeEventListener('pointerdown', onDown, true);
    doc.removeEventListener('keydown', hide, true);
    doc.removeEventListener('input', onType, true);
    doc.removeEventListener('pointermove', onOver, true);
    doc.removeEventListener('wheel', hide, { capture: true });
    win.removeEventListener('blur', leave);
    leave();
    for (const el of doc.querySelectorAll(`[${KEY}]`)) restore(el);
    tip.remove();
    style.remove();
  };
}



return{fortTooltips};})();
// ═══ ui/motion.js
const $ui_motion=(()=>{// 动效的公共底座：全主题只有一个逐帧循环，没人需要时它就停下，不白耗显卡和电。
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
function wake(fn) {
  subs.add(fn);
  if (!raf && !inside) { last = performance.now(); raf = requestAnimationFrame(loop); }
}
function sleep(fn) { subs.delete(fn); }

// 全页的状态（菜单开着、正在聊天、正在潜入……）写成 <html> 上的 data-fort-*，不写成 class。
// 预设的正文美化和角色卡里常有按 class 名字片段匹配的规则（[class*="雨"] 这种），<html> 的 class 一变，浏览器就得把整页重新对一遍，聊天一长一次就是几十毫秒。
const root = document.documentElement;
const mark = (name, on = true) => { if (marked(name) !== !!on) root.toggleAttribute('data-fort-' + name, !!on); };
const marked = name => root.hasAttribute('data-fort-' + name);

// 聊天被整个盖住的时候（系统菜单、设置面板、创意工坊），把它冻住：不算样式、不排版、不绘制，盖着的东西怎么动都牵连不到它；揭开时原样接上。
const covers = new Set(), froze = new Set(); let frost = 0, cold = false;
const onStill = f => { froze.add(f); return () => froze.delete(f); };
function still(who, on, wait = 170) {
  if (on) covers.add(who); else covers.delete(who); clearTimeout(frost);
  const put = v => { if (v === cold) return; cold = v;
    // 冻住的地方，没走完的淡入淡出会永远停在“正在动”，浏览器每一帧都要去算它一次。先让它们走到头
    // 只问这三块自己的，别问整页的：Safari 那一系内核给整页的动画排先后时，偶尔会把页面弄崩（换过几次主题以后必现）
    const parts = ['sheld', 'fort-log', 'fort-now'].map(id => document.getElementById(id)).filter(Boolean);
    if (v) for (const e of parts) for (const a of e.getAnimations({ subtree: true })) if (a.transitionProperty && a.playState === 'running') try { a.finish(); } catch { /* 走不到头的不管 */ }
    for (const e of parts) e.toggleAttribute('data-fort-still', v); for (const f of froze) f(v); };
  if (covers.size) frost = setTimeout(() => put(true), wait); else put(false);
}

// 弹簧：k 是劲道，c 是阻力。c 小就会过冲一点，像水。
class Spring {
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
const calm = () => mq.matches || document.body.classList.contains('reduced-motion');
const hoverable = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// 逐帧动的东西都走 drive()，不写元素的 style。
// 酒馆和不少扩展有“外层:has(里面某个[style*=…])”这类规则：页面里任何一处 style 一变，浏览器就得把外面几层连同里头的内容重新对一遍，
// 聊天一长，一帧要几十毫秒。改成给元素挂一段停住的动画、每帧换它的画面，就只算这个元素自己。
const driven = new WeakMap();
function drive(el, props) {
  let d = driven.get(el), changed = false;
  if (!d) { const a = el.animate([{}, {}], { duration: 1, fill: 'both' }); a.pause(); driven.set(el, d = { a, now: {} }); }
  for (const k in props) if (d.now[k] !== props[k]) { changed = true; if (props[k] == null) Reflect.deleteProperty(d.now, k); else d.now[k] = props[k]; }
  if (changed) d.a.effect.setKeyframes([d.now, d.now]);
}
function undrive(el) { driven.get(el)?.a.cancel(); driven.delete(el); }

// 收拾现场用：换成别的主题时，把监听、节点、动画一次清干净
class Bin {
  constructor() { this.items = []; this.over = false; }
  add(fn) { this.items.push(fn); return fn; }
  on(el, type, fn, opt) { el.addEventListener(type, fn, opt); this.add(() => el.removeEventListener(type, fn, opt)); }
  // 听酒馆的事件。酒馆发事件时先把听的人抄成一份名单再挨个叫：排在前面的要是换掉了主题（有的客户端能给角色绑主题，一进聊天就换），这边已经收摊，名单上却还有我们。所以叫到时先看还在不在
  hear(name, fn) { if (!name) return; const { eventSource: es } = SillyTavern.getContext(), f = (...a) => this.over ? undefined : fn(...a); es.on(name, f); this.add(() => es.removeListener(name, f)); }
  node(el) { this.add(() => el.remove()); return el; }
  observe(obs, ...targets) { for (const [t, o] of targets) obs.observe(t, o); this.add(() => obs.disconnect()); return obs; }
  empty() { this.over = true; for (const fn of this.items.splice(0).reverse()) { try { fn(); } catch (e) { console.warn('[浮城主题] 清理时出错', e); } } }
}

// 两侧斜放的窗，跟着鼠标微微转一点。pairs：[元素, 平时的角度]；live() 为假时不算
function lean(bin, pairs, live) {
  if (!hoverable()) return; const mx = new Spring(0, 60, 15), my = new Spring(0, 60, 15);
  const tilt = dt => { if (!live()) return false; const a = mx.step(dt), b = my.step(dt), x = mx.v / 100, y = my.v / 100; for (const [e, deg] of pairs) drive(e, { transform: `translate3d(${(x * -7).toFixed(2)}px,${(y * -5).toFixed(2)}px,0) rotateX(${(y * -1.6).toFixed(2)}deg) rotateY(${(deg + x * 2.4).toFixed(2)}deg)` }); return a || b; };
  bin.on(document, 'pointermove', e => { if (calm() || !live()) return; mx.to = (e.clientX / innerWidth * 2 - 1) * 100; my.to = (e.clientY / innerHeight * 2 - 1) * 100; wake(tilt); }, { passive: true }); bin.add(() => { sleep(tilt); for (const [e] of pairs) undrive(e); });
}
// 列表上下还有没露出来的内容时，那一头淡出去；到头了就不淡。只在状态变了的时候改一下标记
function edges(bin, el) {
  const look = () => { const v = (el.scrollTop > 4 ? 'u' : '') + (el.scrollHeight - el.clientHeight - el.scrollTop > 4 ? 'd' : ''); if (el.dataset.edge !== v) el.dataset.edge = v; };
  bin.on(el, 'scroll', look, { passive: true }); bin.observe(new ResizeObserver(look), [el]); bin.observe(new MutationObserver(look), [el, { childList: true }]); bin.add(() => el.removeAttribute('data-edge')); look(); return look;
}
// 等界面真的画到屏幕上（两帧以后）再往下做
const painted = fn => requestAnimationFrame(() => requestAnimationFrame(() => fn()));
// 一起出场：list 是 [元素, 关键帧, 选项]。只动透明度和位置，浏览器能放到合成线程里跑，主线程再忙也不掉帧。
// 玻璃碎片在后台线程里画，要照着同一个时刻走，两边怎么卡都不会脱节。at：约好了什么时候开始（开机落地时用，三方提前约好，到点各走各的）；
// 没约就等这一批真的上路了，再把起步的那一刻告诉 then
function cast(list, then, at = 0) {
  const all = list.filter(x => x[0]).map(([e, k, o]) => e.animate(k, { fill: 'backwards', easing: 'cubic-bezier(.22,1,.36,1)', ...o })), first = all[0]; if (at) { for (const a of all) a.startTime = at - performance.timeOrigin; then?.(at); return all; } const go = () => then?.(performance.timeOrigin + (first?.startTime ?? performance.now())); if (first?.ready) first.ready.then(go, () => {}); else go(); return all;
}
const FADE = [{ opacity: 0 }, { opacity: 1 }], BEHIND = { duration: 300, delay: 330, easing: 'ease-out' };      // 玻璃拼满的那一下，窗在它后面淡出来

return{wake,sleep,mark,marked,onStill,still,Spring,calm,hoverable,clamp,smooth,drive,undrive,Bin,lean,edges,painted,cast,FADE,BEHIND};})();
// ═══ ui/lit.js
const $ui_lit=(()=>{// 玻璃的深浅跟着背景的亮暗走，只有下面这几处真的用到。换背景时只改它们自己：
// 要是写在 <html> 上，聊天里每一个元素都得跟着重算一遍，正好卡在进存档那一下。build.mjs 把样式里的 %LIT% 换成这一串。
const LIT = '.fort-win,#send_form,#chat,#fort-grade,#fort-menu .veil,#fort-menu .frame::after,#fort-start .mid::before,#fort-start .acts button,#fort-start .base kbd,#top-settings-holder .drawer-content.pinnedOpen';
// 酒馆自己的界面都在这些框里。消息正文和卡片自带的界面不归我们管。样式里写 %UI% 就是这一串
const UI = '#top-bar,#top-settings-holder,#movingDivs,#options,#extensionsMenu,#character_context_menu,#sd_dropdown,#character_popup,#shadow_select_chat_popup,#shadow_popup,#completion_prompt_manager_popup,#toast-container,.popup,.select2-container,.ui-menu,.ui-autocomplete';

return{LIT,UI};})();
// ═══ ui/world.js
const $ui_world=(()=>{const { calm, hoverable, mark, marked }=$ui_motion;const { LIT }=$ui_lit;// 世界：标题画面身后的观测厅，聊天身后的雾城。画面由后台线程画（world-run.js），这里只负责告诉它现在在哪、在做什么。
// 顺带两件事：把正在玩的这张卡的主色染进整套界面；量一下背景有多亮，玻璃跟着调深浅。



// 名字、这张图有多亮（玻璃和压暗跟着它调）
const SCENES = { hall: ['观测厅', .41], city: ['雾城', .51], port: ['空港', .47], gate: ['圆门', .45], rain: ['雨廊', .43] };

function mountWorld(bin, opts) {
  const root = document.documentElement, at = n => new URL('../world/' + n, new URL('ui/world.js',import.meta.url).href).href, set = opts.settings || {}, S = {};
  const grade = document.createElement('div'); grade.id = 'fort-grade'; grade.setAttribute('aria-hidden', 'true'); document.body.prepend(bin.node(grade));

  // ── 主色 ── 慢慢过渡过去，不硬跳
  const base = opts.day ? [150, 170, 178] : [96, 128, 138]; let raf = 0, now = [...base], to = [...base], seen = '';
  // 主色只有标题画面和系统菜单用到，就只写在这两块上
  const put = () => { const v = now.map(v => Math.round(v)).join(); for (const id of ['fort-start', 'fort-menu']) document.getElementById(id)?.style.setProperty('--fort-aura', v); };
  const step = () => { raf = 0; let far = 0; now = now.map((v, i) => { const d = to[i] - v; far = Math.max(far, Math.abs(d)); return v + d * .16; }); put(); if (far > 1.5) raf = setTimeout(step, 50); };
  const tint = c => { to = c || [...base]; clearTimeout(raf); step(); go('glow', { c: (c || [120, 160, 172]).map(v => v / 255) }); };
  // 看一眼封面：取鲜艳的那部分颜色。灰扑扑的封面就用默认的冷青
  function read(img) {
    try { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 24; c.height = 32; g.drawImage(img, 0, 0, 24, 32); const d = g.getImageData(0, 0, 24, 32).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), w = (hi - lo) / 255 * (hi / 255) + .02; r += d[i] * w; gg += d[i + 1] * w; b += d[i + 2] * w; n += w; } return [r, gg, b].map(v => v / n); } catch { return null; }
  }
  const hues = new Map();
  const small = u => { const m = /^\/characters\/([^/?#]+)$/.exec(u); return m ? '/thumbnail?type=avatar&file=' + m[1] : u; };      // 看颜色用小图就够
  function hue(src) { if (!src) return Promise.resolve(null); if (!hues.has(src)) hues.set(src, new Promise(ok => { const p = new Image(); p.onload = () => ok(read(p)); p.onerror = () => ok(null); p.src = small(src); })); return hues.get(src); }
  function look(src) { if (src === seen) return; seen = src || ''; if (!src) return tint(null); hue(src).then(c => { if (seen === src) tint(c); }); }
  let lit = '', sheet = null; const lum = v => { const s = v.toFixed(2); if (s === lit || bin.over) return; lit = s; const css = `${LIT}{--fort-lum:${s}}`; try { if (!sheet) { sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; } sheet.replaceSync(css); } catch { sheet = null; let e = document.getElementById('fort-lit'); if (!e) { e = document.createElement('style'); e.id = 'fort-lit'; document.head.append(bin.node(e)); } e.textContent = css; } }; bin.add(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(x => x !== sheet); });

  // ── 画布 ──
  let send = null, worker = null, local = null, cv = null, dead = false; const hooks = {}, waits = new Map(); let up, seq = 0; const ready = new Promise(r => { up = r; });
  const on = (t, fn) => { (hooks[t] ||= new Set()).add(fn); return () => hooks[t].delete(fn); }, once = t => new Promise(r => { const off = on(t, m => { off(); r(m); }); });
  function got(m) { if (dead) return; if (m.t === 'bad') { console.warn('[浮城主题] 背景动画停用：' + m.msg); return flat(); } if (m.t === 'up') up(true); if (m.t === 'slow') mark('slow', m.level < .7); if (m.t === 'flew') { waits.get(m.id)?.(); waits.delete(m.id); } for (const fn of [...hooks[m.t] || []]) fn(m); }
  function canvas() { cv?.remove(); cv = document.createElement('canvas'); cv.id = 'fort-world'; cv.setAttribute('aria-hidden', 'true'); grade.before(cv); return cv; }
  const dpr = () => Math.min(2, devicePixelRatio || 1), first = () => ({ w: innerWidth, h: innerHeight, dpr: dpr(), day: opts.day, calm: calm() });
  function open() {
    if (typeof OffscreenCanvas === 'function' && HTMLCanvasElement.prototype.transferControlToOffscreen) try {
      const c = canvas(); worker = new Worker(new URL('./world-thread.js', new URL('ui/world.js',import.meta.url).href), { type: 'module' }); worker.onmessage = e => got(e.data); worker.onerror = e => { e.preventDefault?.(); if (send && worker) { worker.terminate(); worker = null; here(true); } };
      const off = c.transferControlToOffscreen(); send = (t, o, x) => worker?.postMessage({ t, ...o }, x || []); send('init', { canvas: off, ...first() }, [off]); return;
    } catch (e) { console.warn('[浮城主题] 后台线程开不了，改在页面里画', e); worker?.terminate(); worker = null; }
    here();
  }
  // 老一点的浏览器（没有 transferControlToOffscreen，或者后台线程半路断了）：改在页面里画。
  // 画布要先占好位置：下面得等模块加载，这期间别处已经来碰它了。等的时候说的话先排着，接上以后按顺序交过去。
  // again：后台线程断过，之前说的都随它没了。在哪、在做什么、什么颜色先补一遍，标题画面和角色库听到 again 再报自己的位置和封面
  async function here(again) {
    const c = canvas(), line = []; send = (t, o) => line.push([t, o]);
    try {
      const { runner } = await import(new URL('./world-thread.js', new URL('ui/world.js',import.meta.url).href).href); if (dead || cv !== c) return;
      local = runner(m => queueMicrotask(() => got(m))); send = (t, o) => local({ t, ...o }); send('init', { canvas: c, ...first() });
      if (again) { scene(true); mode = ''; mood(true); tint([...to]); veil(); got({ t: 'again' }); }
      for (const [t, o] of line) send(t, o);
    } catch (e) { got({ t: 'bad', msg: String(e.message || e) }); }
  }
  // 实在画不了：放一张不动的底图，其余功能照旧
  function flat() { if (marked('flat')) return; mark('flat'); mark('slow'); worker?.terminate(); worker = local = null; send = () => {}; cv?.remove(); cv = document.createElement('div'); cv.id = 'fort-world'; grade.before(cv); up(false); scene(true); for (const t of ['plate', 'open', 'landed']) for (const fn of [...hooks[t] || []]) fn({ t, ok: true }); for (const f of waits.values()) f(); waits.clear(); }
  const go = (t, o) => { if (send) send(t, o); };

  // ── 在哪儿 ── 自动：标题画面在观测厅，进了存档就到雾城；也可以在“背景”页固定用某一处。
  // 聊天锁定了背景、或玩家点了自己的图片，就用那张
  const bg = document.getElementById('bg1'), urlOf = () => bg && (getComputedStyle(bg).backgroundImage.match(/url\("?(.+?)"?\)/) || [])[1] || '';
  const locked = () => !!SillyTavern.getContext().chatMetadata?.custom_background, tail = opts.day ? '-d' : ''; let key = '', settled = false, last = '', room = 'hall';
  // 酒馆记着的全局背景是哪张。切存档时背景图会来回变，但这个不变，靠它分得清是不是玩家自己换的
  let bgs = null, glob = null; import('/scripts/backgrounds.js').then(m => { bgs = m; }, () => {}); const global = () => bgs?.background_settings?.url ?? null, picked = () => { const u = global(); if (u == null || u === glob) return false; const first = glob == null; glob = u; return !first; };
  const files = n => ({ key: n, pic: at(n + tail + '.webp'), map: at(n + tail + '-map.webp'), back: at(n + tail + '-back.webp') });
  function scene(force) {
    if (dead) return; const own = locked() || set.scene === 'own', u = own ? urlOf() : '', blank = own && (!u || /__transparent/.test(u)), name = own ? '' : SCENES[set.scene] ? set.scene : room, k = blank ? 'none' : own ? u : name; if (k === key && !force) return; const quick = !key || force; key = k; S.name = name; S.pic = blank ? '' : own ? u : at(name + tail + '.webp'); if (S.pic) got({ t: 'pic', url: S.pic });
    mark('own', own); if (own) bright(u); else lum(SCENES[name][1]); if (blank) { cv.style.visibility = 'hidden'; return; } cv.style.visibility = '';
    if (marked('flat')) { cv.style.backgroundImage = own ? 'none' : `url("${at(name + tail + '.webp')}")`; return; }
    go('to', { key: k, quick, keep: ['hall', 'city'] }); go('place', own ? { key: k, pic: new URL(u, location.href).href } : files(name));
  }
  // 标题画面和聊天各在一处，另一处提前备好，切过去不用等
  function move(to) { if (room === to) return; room = to; scene(); } const spare = () => { if (!SCENES[set.scene] && set.scene !== 'own' && !S.flat) go('place', files(room === 'hall' ? 'city' : 'hall')); };
  on('plate', m => { if (m.key !== key) return; if (!m.ok) { if (cv) cv.style.visibility = 'hidden'; } else spare(); });     // 会动的背景（视频）画不进来：让酒馆自己放
  // 玩家的图片有多亮：白墙、雪地、晴天这类，玻璃要压得更深，字才看得清
  function bright(u) { if (!u) return lum(0); const p = new Image(); p.onerror = () => lum(.35); p.onload = () => { try { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 24; c.height = 14; g.drawImage(p, 0, 0, 24, 14); const d = g.getImageData(0, 0, 24, 14).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255 * (d[i + 3] / 255); lum(s / (d.length / 4)); } catch { lum(.35); } }; p.src = u; }
  if (bg) { last = urlOf(); bin.observe(new MutationObserver(() => { const u = urlOf(); if (u === last) return scene(); last = u; if (settled && !locked() && picked()) { set.scene = 'own'; opts.save?.(); S.changed?.(); } scene(); }), [bg, { attributes: true, attributeFilter: ['style', 'class'] }]); }
  const { eventTypes: ev } = SillyTavern.getContext(), hear = (n, fn) => bin.hear(n, fn);
  hear(ev.APP_READY, () => setTimeout(() => { last = urlOf(); glob = global(); settled = true; }, 400)); if (!document.getElementById('preloader')) setTimeout(() => { glob = global(); settled = true; }, 400); hear(ev.CHAT_CHANGED, id => { if (id && mode === 'dive') move('city'); settled = false; setTimeout(() => { last = urlOf(); settled = true; scene(); }, 60); });

  // ── 现在在干什么 ── 看 <html> 上的记号就知道
  let mode = '', top = false; function mood(quick) { const st = marked('start'); if (st && !top) move('hall'); top = st; const m = marked('diving') ? 'dive' : marked('lib') && marked('menu') ? 'lib' : marked('menu') ? 'menu' : marked('start') ? 'home' : 'chat'; if (m === mode) return; mode = m; go('mode', { m, quick }); if (m === 'chat' && !marked('hold') && !document.getElementById('preloader')) move('city'); }
  bin.observe(new MutationObserver(() => mood()), [root, { attributes: true, attributeFilter: ['start', 'diving', 'lib', 'menu', 'hold'].map(k => 'data-fort-' + k) }]);
  
  let mx = 0, my = 0, tick = 0; if (hoverable()) bin.on(document, 'pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; if (!tick && !calm()) tick = requestAnimationFrame(() => { tick = 0; go('point', { x: mx, y: my }); }); }, { passive: true, capture: true });
  let sized = 0; bin.on(window, 'resize', () => { cancelAnimationFrame(sized); sized = requestAnimationFrame(() => go('size', { w: innerWidth, h: innerHeight, dpr: dpr() })); }); let asleep = false; const veil = () => go('hide', { on: document.hidden || asleep }); bin.on(document, 'visibilitychange', veil);
  S.rest = v => { if (v === asleep) return; asleep = v; veil(); };   // 整屏被不透明的东西盖住时停下来不画，省显卡

  let quiet = calm(); const hush = () => { const c = calm(); if (c !== quiet) { quiet = c; go('still', { on: c }); } }; bin.observe(new MutationObserver(hush), [document.body, { attributes: true, attributeFilter: ['class'] }]); bin.on(matchMedia('(prefers-reduced-motion: reduce)'), 'change', hush);

  queueMicrotask(put); open(); scene(true); mood(true); mark('live');
  bin.add(() => { dead = true; go('end'); const w = worker; setTimeout(() => w?.terminate(), 300); worker = null; cv?.remove(); cancelAnimationFrame(tick); clearTimeout(raf); mark('live', false), mark('flat', false), mark('own', false), mark('slow', false); });
  return Object.defineProperties(S, Object.getOwnPropertyDescriptors({ look, tint, hue, ready, on, once, go, get flat() { return marked('flat'); }, scene(n) { set.scene = n; opts.save?.(); last = urlOf(); scene(); }, get which() { return SCENES[set.scene] || set.scene === 'own' ? set.scene : 'auto'; }, // 穿过去：往前是从厅里穿窗而出，back 是退回厅里
    fly(d = 1.5, o = {}) { if (S.flat || calm()) return Promise.resolve(); const id = ++seq; go('fly', { d, o, id }); move(o.back ? 'hall' : 'city'); return new Promise(r => { waits.set(id, r); setTimeout(() => { waits.delete(id); r(); }, d * 1000 + 1500); }); } }));
}

return{SCENES,mountWorld};})();
// ═══ shared/fx.js
const $shared_fx=(()=>{const W = window, D = document; let runtimeDisposed = false; const COACH_CSS = "/* 引导：其余地方压暗，目标套上取景框，牵一根线到说明窗 */\n.co-spot { position: absolute; z-index: 20; inset: 0; background: repeating-linear-gradient(0deg, rgba(255, 255, 255, .022) 0 1px, transparent 1px 3px), rgba(4, 7, 10, .74); animation: hm-dim .3s ease-out; } :host(.light-ink) .co-spot { background: repeating-linear-gradient(0deg, rgba(255, 255, 255, .05) 0 1px, transparent 1px 3px), rgba(34, 44, 50, .56); }\n.co-ring { --a: linear-gradient(rgb(var(--fort-hoop)), rgb(var(--fort-hoop))); position: absolute; z-index: 21; pointer-events: none; box-shadow: 0 0 0 1px rgba(var(--fort-hoop), .30), 0 0 34px -4px rgba(var(--fort-hoop), .28); } .co-ring::before { content: \"\"; position: absolute; inset: -6px; background: var(--a) 0 0/18px 2px, var(--a) 0 0/2px 18px, var(--a) 100% 0/18px 2px, var(--a) 100% 0/2px 18px, var(--a) 0 100%/18px 2px, var(--a) 0 100%/2px 18px, var(--a) 100% 100%/18px 2px, var(--a) 100% 100%/2px 18px; background-repeat: no-repeat; } .co-ring::after { content: \"\"; position: absolute; left: 0; right: 0; top: 0; height: 100%; background: linear-gradient(180deg, transparent calc(100% - 46px), rgba(var(--fort-hoop), .16) calc(100% - 1px), rgba(var(--fort-hoop), .8) calc(100% - 1px)); clip-path: inset(0); animation: hm-sweep 3.4s cubic-bezier(.5, 0, .5, 1) infinite; }\n@keyframes hm-sweep { 0% { transform: translateY(-100%); opacity: 1; } 46% { transform: none; opacity: 1; } 58%, 100% { transform: none; opacity: 0; } } .co-ring.pop::before { animation: hm-lockon .5s cubic-bezier(.2, 1.3, .4, 1); } @keyframes hm-lockon { from { inset: -34px; opacity: 0; } } .co-ring { overflow: visible; } .co-ring::after { will-change: transform; }\n.lead { position: absolute; z-index: 21; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; opacity: 0; transition: opacity .2s; } .lead[data-on] { opacity: 1; } .lead path { fill: none; stroke: rgb(var(--fort-hoop)); stroke-width: 1.4; } .lead circle { fill: var(--fort-solid); stroke: rgb(var(--fort-hoop)); stroke-width: 1.6; }\n.co-tap { position: absolute; z-index: 21; left: 0; top: 0; width: 0; height: 0; pointer-events: none; } .co-tap::before, .co-tap::after { content: \"\"; position: absolute; left: -21px; top: -21px; width: 42px; height: 42px; border-radius: 50%; border: 2px solid #fff; animation: hm-tap 1.5s ease-out infinite; } .co-tap::after { animation-delay: .5s; } @keyframes hm-tap { from { opacity: .95; scale: .2; } to { opacity: 0; scale: 1.15; } }\n/* 说明窗：和系统菜单同一种烟色玻璃，左上是步骤编号，下面一排分段进度 */\n.co-bub { --glass: linear-gradient(180deg, rgba(var(--fort-hoop), .10), rgba(var(--fort-hoop), .02) 74px, transparent), rgba(16, 20, 24, .97); --a: linear-gradient(rgb(var(--fort-hoop)), rgb(var(--fort-hoop))); position: absolute; z-index: 22; left: 0; top: 0; width: min(372px, calc(100vw - 24px)); background: var(--glass); color: var(--fort-ink); box-shadow: inset 0 0 0 1px rgba(var(--fort-hoop), .34), 0 34px 80px -20px #000, 0 0 60px -20px rgba(var(--fort-hoop), .35); } :host(.light-ink) .co-bub { --glass: linear-gradient(180deg, rgba(var(--fort-hoop), .13), rgba(var(--fort-hoop), .02) 74px, transparent), rgba(252, 252, 251, .985); box-shadow: inset 0 0 0 1px rgba(var(--fort-hoop), .55), 0 34px 80px -24px rgba(30, 40, 46, .7); }\n.co-bub::after { content: \"\"; position: absolute; inset: -1px; pointer-events: none; background: var(--a) 0 0/14px 2px, var(--a) 0 0/2px 14px, var(--a) 100% 0/14px 2px, var(--a) 100% 0/2px 14px, var(--a) 0 100%/14px 2px, var(--a) 0 100%/2px 14px, var(--a) 100% 100%/14px 2px, var(--a) 100% 100%/2px 14px; background-repeat: no-repeat; }\n.co-b-in { padding: 17px 22px 16px; } .co-b-hd { display: flex; align-items: baseline; gap: 13px; padding-right: 26px; } .co-b-hd b { font: 300 32px/38px var(--fort-num); letter-spacing: -.01em; color: var(--fort-brass); font-variant-numeric: tabular-nums; } .co-b-hd h3 { font: 600 18px/38px var(--fort-head); letter-spacing: .05em; }\n.co-b-bar { display: flex; gap: 3px; margin: 9px 0 14px; } .co-b-bar i { flex: 1; height: 3px; background: var(--fort-edge); transition: background-color .3s; } .co-b-bar [data-ok] { background: var(--fort-fill); } .co-b-bar [data-now] { background: linear-gradient(90deg, var(--fort-fill) 50%, var(--fort-edge) 0); animation: hm-now 1.2s ease-in-out infinite; } @keyframes hm-now { 50% { opacity: .45; } }\n.co-b-t { font-size: 14.5px; line-height: 1.75; color: var(--fort-ink2); }\n.co-b-task { position: relative; display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 12px; align-items: start; margin-top: 15px; padding: 11px 14px; overflow: hidden; font: 560 14.5px/1.55 var(--fort-head); background: rgba(var(--fort-hoop), .11); box-shadow: inset 2px 0 0 var(--fort-fill); transition: background-color .3s, box-shadow .3s; } .co-b-task i { position: relative; width: 16px; height: 16px; margin-top: 3px; box-shadow: inset 0 0 0 1.5px var(--fort-fill); } .co-b-task i::before { content: \"\"; position: absolute; inset: 4.5px; background: var(--fort-fill); animation: hm-now 1.2s ease-in-out infinite; }\n.co-b-task[data-ok] { background: rgba(127, 211, 221, .12); box-shadow: inset 2px 0 0 var(--fort-teal); } .co-b-task[data-ok] i { box-shadow: none; background: var(--fort-teal); } .co-b-task[data-ok] i::before { inset: 2px 5px 5px; width: 5px; height: 9px; background: none; border: solid var(--fort-solid); border-width: 0 2px 2px 0; rotate: 42deg; animation: none; } .co-bub[data-won] .co-b-task::after { content: \"\"; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, rgba(127, 211, 221, .5) 50%, transparent 70%); animation: hm-wipe .7s ease-out both; } @keyframes hm-wipe { from { transform: translateX(-100%); } to { transform: translateX(100%); } }\n.co-b-ways { display: grid; gap: 5px; margin-top: 12px; } .co-b-way { min-height: 40px; padding: 0 14px; font: 560 14px/1 var(--fort-head); background: linear-gradient(var(--fort-fill), var(--fort-fill)) 0 0/0% 100% no-repeat, var(--fort-win2); box-shadow: inset 0 0 0 1px var(--fort-edge); transition: background-size .28s var(--fort-ease), color .1s; } .co-b-way.main { background: var(--fort-fill); color: var(--fort-on-fill); box-shadow: none; } @media (hover: hover) { .co-b-way:hover { background-size: 100% 100%, auto; color: var(--fort-on-fill); } .co-b-way.main:hover { background: var(--fort-fill2); } }\n.co-b-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 10px 22px 12px; border-top: 1px solid var(--fort-edge2); background: var(--fort-win2); } .co-bub:not([data-mid]) .co-b-b { margin-inline: -12px; } .co-b-b { min-height: 38px; padding: 0 12px; font: 500 14px/1 var(--fort-head); color: var(--fort-ink2); } .co-b-b:hover { color: var(--fort-brass); } .co-b-go { min-height: 40px; min-width: 104px; padding: 0 20px; font: 620 14.5px/1 var(--fort-head); color: var(--fort-on-fill); background: var(--fort-fill); transition: background-color .16s; } .co-b-go:hover { background: var(--fort-fill2); } .co-bub[data-won] .co-b-go { animation: hm-call 1.5s ease-in-out .5s infinite; } @keyframes hm-call { 50% { box-shadow: 0 0 0 6px rgba(var(--fort-hoop), .20); } }\n.co-b-x { position: absolute; right: 13px; top: 20px; width: 30px; min-height: 30px; color: var(--fort-ink3); } .co-b-x::before, .co-b-x::after { content: \"\"; position: absolute; left: 50%; top: 50%; width: 13px; height: 1.6px; margin: -1px 0 0 -6.5px; background: currentColor; rotate: 45deg; } .co-b-x::after { rotate: -45deg; } .co-b-x:hover { color: var(--fort-brass); }\n/* 开场和收尾：正中一扇，顶上是缩小的投影盘 */\n.co-bub[data-mid] { width: min(500px, calc(100vw - 24px)); text-align: center; } .co-bub[data-mid] .co-b-in { padding: 30px 38px 22px; } .co-bub[data-mid] h3 { margin-top: 16px; font: 600 24px/1.4 var(--fort-head); letter-spacing: .08em; } .co-bub[data-mid] .co-b-t { margin-top: 8px; font-size: 15px; } .co-bub[data-mid] .co-b-foot { justify-content: center; gap: 12px; padding: 14px 24px 18px; } .co-bub[data-mid] :is(.co-b-b, .co-b-go) { min-width: 132px; min-height: 44px; font-size: 15px; } .co-bub[data-mid] .co-b-b { box-shadow: inset 0 0 0 1px var(--fort-edge); }\n.co-b-disc { position: relative; width: 104px; height: 104px; margin: 0 auto; display: grid; place-items: center; color: var(--fort-brass); } .co-b-disc .glyph { width: 34px; height: 34px; } .co-b-disc i { position: absolute; border-radius: 50%; } .co-b-disc i:nth-child(1) { inset: 0; box-shadow: inset 0 0 0 1.4px var(--fort-fill); } .co-b-disc i:nth-child(2) { inset: 7px; background: repeating-conic-gradient(rgb(var(--fort-hoop)) 0 1.6deg, transparent 1.6deg 6deg); -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 7px), #000 calc(100% - 6px)); mask: radial-gradient(closest-side, transparent calc(100% - 7px), #000 calc(100% - 6px)); opacity: .6; animation: hm-spin 40s linear infinite; } .co-b-disc i:nth-child(3) { inset: 19px; background: conic-gradient(rgb(var(--fort-hoop)) 0 84deg, transparent 84deg 120deg, rgb(var(--fort-hoop)) 120deg 204deg, transparent 204deg 240deg, rgb(var(--fort-hoop)) 240deg 324deg, transparent 324deg); -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2.4px)); mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2.4px)); animation: hm-spin 14s linear infinite reverse; } @keyframes hm-spin { to { rotate: 360deg; } }\n.co-b-list { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin: 18px 0 0; text-align: left; } .co-b-list div { padding: 9px 14px 10px; background: var(--fort-win2); box-shadow: inset 2px 0 0 var(--fort-fill); } .co-b-list dt { font-size: 12.5px; color: var(--fort-ink3); } .co-b-list dd { margin: 0; font: 600 15px/1.5 var(--fort-head); color: var(--fort-ink); }\n/* 手机横着：高度只有三四百。气泡收窄，贴在目标左边或右边；字多就在里面滚，按钮钉在底下，怎么都点得到。开头和收尾那页左边徽记、右边字 */\n@media (min-width: 561px) and (max-height: 480px) {\n  .co-bub { width: min(300px, calc(100vw - 24px)); max-height: calc(100dvh - 16px); display: grid; grid-template-rows: minmax(0, 1fr) auto; } .co-bub[hidden] { display: none; }\n  .co-bub .co-b-in { padding: 9px 16px 11px; overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; } .co-b-hd b { font-size: 26px; line-height: 32px; } .co-b-hd h3 { font-size: 16.5px; line-height: 32px; } .co-b-bar { margin: 5px 0 9px; } .co-b-t { font-size: 14px; line-height: 1.65; } .co-bub .co-b-foot { padding: 6px 16px 7px; } .co-bub .co-b-ways { display: grid; grid-template-columns: 1fr 1fr; } .co-bub .co-b-way.main, .co-bub .co-b-way:only-child { grid-column: 1 / -1; }\n  .co-bub[data-mid] { width: min(580px, calc(100vw - 24px)); text-align: left; } .co-bub[data-mid] .co-b-in { display: grid; grid-template-columns: 96px minmax(0, 1fr); column-gap: 26px; padding: 20px 26px 16px; } .co-bub[data-mid] .co-b-in > * { grid-column: 2; } .co-bub[data-mid] .co-b-disc { grid-column: 1; grid-row: 1 / 7; align-self: center; width: 96px; height: 96px; margin: 0; } .co-bub[data-mid] h3 { margin-top: 0; font-size: 21px; } .co-bub[data-mid] .co-b-t { margin-top: 5px; font-size: 14.5px; } .co-bub[data-mid] .co-b-list { margin-top: 11px; } .co-bub[data-mid] .co-b-list div { padding: 5px 12px 6px; } .co-bub[data-mid] .co-b-foot { padding: 9px 26px 11px; }\n}\n";
// ── 画面线程 ──
// 开窗的晶片、关窗的碎片、光屑、全息像，都在后台线程里画。酒馆读存档、排版的时候主线程会被占住，画在这里照样一帧不落。
// heminiStageCore 的源码会原样送进后台线程，里面除了 heminiLean，不能用到外面的任何东西；开不了后台线程的浏览器，就在页面里直接跑它。
// 主题和设置面板各用一份，源码在 Hemini美化/src/，浮城酒馆主题/src/shared/ 里的是副本。
// 角色卡是一张 PNG，剧本、世界书、脚本都接在图片后面：五十多兆的卡，图本身常常不到一兆。只要封面时，读到图片画完就停，后面的不要
async function heminiLean(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); if (!r.body?.getReader || !/png/i.test(r.headers.get('content-type') || '') || +r.headers.get('content-length') < 1.2e6) return r.blob();
  const rd = r.body.getReader(), parts = []; let q = new Uint8Array(0), idat = false; const more = async () => { const x = await rd.read(); if (x.done) return false; const t = new Uint8Array(q.length + x.value.length); t.set(q); t.set(x.value, q.length); q = t; return true; };
  const take = async n => { const o = new Uint8Array(n); let i = 0; while (i < n) { if (!q.length && !await more()) throw new Error('图片不完整'); const k = Math.min(n - i, q.length); o.set(q.subarray(0, k), i); q = q.subarray(k); i += k; } return o; }, skip = async n => { while (n > 0) { if (!q.length && !await more()) return; const k = Math.min(n, q.length); q = q.subarray(k); n -= k; } };
  try {
    parts.push(await take(8)); for (;;) { const h = await take(8), n = (h[0] << 24 | h[1] << 16 | h[2] << 8 | h[3]) >>> 0, t = String.fromCharCode(h[4], h[5], h[6], h[7]); if (t === 'IEND' || idat && t !== 'IDAT') { parts.push(new Uint8Array([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130])); break; } if (/^(IHDR|PLTE|tRNS|IDAT|gAMA|sRGB|iCCP|cHRM|sBIT)$/.test(t)) parts.push(h, await take(n + 4)); else await skip(n + 4); idat ||= t === 'IDAT'; }
  } finally { rd.cancel().catch(() => { }); } return new Blob(parts, { type: 'image/png' });
}
function heminiStageCore(post, next) {
  const rnd = (a, b) => a + Math.random() * (b - a), clock = () => performance.now(), cnv = (w, h) => typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });

  // 虚拟机、远程桌面会拿处理器冒充显卡，failIf… 拦不住：再看一眼名字，是软件画布就当没有
  const hard = gl => { if (!gl) return null; const e = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) ? null : gl; };

  // ── 碎片 ── 几拨可以同时在画，画完就把画布缩成一个点，不占显存
  function Shards(c) {
    let g = null, list = [], raf = 0, width = 0, height = 0, k = 1, last = 0, turn = 0, late = 0;
    // 有些软件里的浏览器内核，后台线程画着画着就不再给下一帧了，碎片会停在半空。等不到就自己接着走；连着三次等不到，告诉前台换个地方画
    const step = () => { const me = ++turn, go = by => { if (me !== turn) return; if (by) { if (++late === 3) post({ t: 'stuck' }); } else late = 0; loop(); }; next(() => go(false)); setTimeout(() => go(true), 240); return 1; };
    const loop = () => { raf = 0; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, width, height); const now = clock(); list = list.filter(f => f(now)); if (list.length) raf = step(); else { turn++; c.width = c.height = 1; post({ t: 'shards-end', n: last }); } };
    function add(m, draw) { last = m.n; g ??= c.getContext('2d'); if (!list.length || width !== m.w || height !== m.h) { width = m.w; height = m.h; k = m.k; c.width = Math.round(width * k); c.height = Math.round(height * k); } list.push(draw); if (!raf) loop(); post({ t: 'lit', n: m.n }); }
    // 碎裂：把窗口的位置切成一片片三角，从关闭按钮那一角裂开，散成光
    function shatter(m) {
      const { rects, from, hoop, light } = m;
      const bits = [], chip = tri => {
        const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, dx = cx - from.x, dy = cy - from.y, far = Math.hypot(dx, dy) || 1;
        bits.push({ cx, cy, p: tri.map(([a, b]) => [a - cx, b - cy]), wait: far / 5200, vx: dx / far * rnd(40, 150) + rnd(-50, 50), vy: dy / far * rnd(20, 90) - rnd(20, 110), w: rnd(-3.4, 3.4), life: rnd(.3, .6), glow: Math.random() ** 2, warm: Math.random() < .05 });
      };
      for (const r of rects) {
        // 圆钮：从中间裂成一圈，碎的时候还是圆的
        if (r.round) { const n = 9, R = r.width / 2, x = r.left + R, y = r.top + R, a0 = rnd(0, 6.3), o = [x + rnd(-6, 6), y + rnd(-6, 6)], rim = i => { const a = a0 + i / n * 6.2832 + (i % n ? .18 * Math.sin(i * 7.3) : 0); return [x + Math.cos(a) * R, y + Math.sin(a) * R]; }; for (let i = 0; i < n; i++) chip([o, rim(i), rim((i + 1) % n)]); continue; }
        const nx = Math.max(2, Math.round(r.width / 68)), ny = Math.max(2, Math.round(r.height / 68));
        const at = [];
        for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++)
          at.push([r.left + r.width * x / nx + (x && x < nx ? rnd(-21, 21) : 0), r.top + r.height * y / ny + (y && y < ny ? rnd(-21, 21) : 0)]);
        const P = (x, y) => at[y * (nx + 1) + x];
        for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
          const q = [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)], flip = Math.random() < .5;
          for (const tri of flip ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]]) chip(tri);
        }
      }
      const start = clock();
      add(m, now => {
        const t = (now - start) / 1000;
        let live = 0;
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
        return live > 0 && t < 1.6;
      });
    }
    // 从一个框的四边迸出去
    function burst(m) {
      const { r, hoop } = m; const w = r.right - r.left, h = r.bottom - r.top, bits = Array.from({ length: Math.min(64, 26 + Math.round((w + h) / 26)) }, () => { const p = Math.random() * 2 * (w + h), x = p < w ? p : p < w + h ? w : p < 2 * w + h ? p - w - h : 0, y = p < w ? 0 : p < w + h ? p - w : p < 2 * w + h ? h : p - 2 * w - h, dx = x - w / 2, dy = y - h / 2, l = Math.hypot(dx, dy) || 1; return { x: r.left + x, y: r.top + y, vx: dx / l * rnd(40, 190) + rnd(-26, 26), vy: dy / l * rnd(40, 190) - rnd(10, 70), a: rnd(0, 6.3), w: rnd(-7, 7), s: rnd(3, 9), life: rnd(.45, .95), hot: Math.random() < .6 }; }), t0 = clock();
      add(m, now => { const t = (now - t0) / 1000; let live = 0; for (const b of bits) { const k = t / b.life; if (k >= 1) continue; live++; const x = b.x + b.vx * t, y = b.y + b.vy * t + 130 * t * t, a = b.a + b.w * t, s = b.s * (1 - k * .5); g.beginPath(); for (let i = 0; i < 3; i++) g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a + i * 2.09) * s, y + Math.sin(a + i * 2.09) * s); g.closePath(); g.fillStyle = 'rgba(' + (b.hot ? hoop : '255,246,226') + ',' + (1 - k) ** 1.6 + ')'; g.fill(); } return live > 0; });
    }
    return { shatter, burst };
  }

  // ── 光屑 ── 菱形、方形的小点，慢慢往上飘；飘到窗后面就看不见
  function Motes(c, m) {
    const g = c.getContext('2d'), bits = [], { hoop, light } = m; let box = { width: m.w, height: m.h }, k = m.k, shut = m.walls || [], raf = 0, last = 0, owed = 0, until = 0; const fit = () => { c.width = Math.round(box.width * k); c.height = Math.round(box.height * k); g.setTransform(k, 0, 0, k, 0, 0); }; fit();
    const add = (x = rnd(0, box.width), y = rnd(box.height * .55, box.height)) => bits.push({ x, y, r: rnd(.7, 1.7), v: rnd(16, 46), s: rnd(0, 6.3), age: 0, life: rnd(2.6, 5.4), warm: Math.random() < .62 });
    function draw() {
      raf = 0; const now = clock();
      const dt = Math.min(.05, (now - last) / 1000 || .016);
      last = now;
      if (now < until) { owed += dt * 9; while (owed > 1) { owed--; if (bits.length < 46) add(); } }
      g.clearRect(0, 0, box.width, box.height);
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.age += dt;
        if (b.age >= b.life) { bits.splice(i, 1); continue; }
        b.y -= b.v * dt; b.x += Math.sin(b.s + b.age * 1.4) * 9 * dt; if (shut.some(r => b.x > r[0] && b.x < r[2] && b.y > r[1] && b.y < r[3])) continue;
        const t = b.age / b.life, alpha = Math.min(1, t * 5) * (1 - t) * .8;
        const color = (b.warm ? hoop : light ? '120,150,160' : '190,226,232'); g.fillStyle = 'rgba(' + color + ',' + alpha + ')'; g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      }
      if (bits.length || now < until) raf = next(draw);
    }
    return { more(ms, n) { until = Math.max(until, clock() + ms); for (let i = 0; i < n; i++) add(); if (!raf) { last = clock(); raf = next(draw); } }, walls(l) { shut = l; }, size(w, h) { if (Math.abs(w - box.width) < 1 && Math.abs(h - box.height) < 1) return; box = { width: w, height: h }; bits.length = 0; fit(); }, end() { until = 0; bits.length = 0; g.clearRect(0, 0, box.width, box.height); c.width = c.height = 1; } };
  }

  // ── 成形 ── 晶片从四面八方飞过来，一片咬住一片，拼成窗
  function Form(c) {
    const AIR = 4000, SET = 5000;   // 光圈每秒走多少像素；晶片比光圈晚一步开始落位
    const VERT = `#version 300 es
  precision highp float; layout(location=0) in vec4 P; layout(location=1) in vec4 Q; uniform vec2 view, from; uniform float t, soft, lag; out vec3 bar; out vec4 look; out float far_;
  float h(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
  vec3 spin(vec3 v, vec3 a, float r){ float c = cos(r), s = sin(r); return v*c+cross(a,v)*s+a*dot(a,v)*(1.-c); }
  void main(){
    vec2 pos = P.xy, mid = P.zw; float r1 = Q.y, r2 = Q.z, r3 = h(r1*7.3+r2), r4 = h(r2*5.1+r1*3.), r5 = h(r1+r2*11.), kind = Q.w; vec2 d = mid-from; float dist = length(d); vec2 dir = d/max(dist,1.);
    float turn, sc = 1., z = 0., fill, edge, flash = 0.; vec2 off = vec2(0.); vec3 ax = normalize(vec3(r1-.5,r3-.5,.0)+1e-3);
    if (kind < .5) {
      float age = t-dist/${AIR.toFixed(1)}, env = smoothstep(-.035,.012,age)*exp(-max(age,0.)/.085); ax = vec3(-dir.y,dir.x,0.); turn = env*(1.5+r3)*(r2>.5?1.:-1.); z = env*(40.+70.*r4); fill = env*(.03+.62*r1*r1*r1)*step(.34,r2); edge = env*(.18+.42*r4); flash = env*env;
    } else {
      float a = dist/${SET.toFixed(1)}+.035+.07*r3, fly = .23+.12*r4, age = t-lag-a, p = clamp(age/fly,0.,1.), k = pow(1.-p,3.4), land = age-fly, seen = smoothstep(0.,.055,age);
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
  precision highp float; in vec2 uv; flat in vec4 info; uniform float t, day, lag; uniform vec3 hoop; uniform vec2 from; out vec4 o;
  void main(){
    float kind = info.x, tt = t-lag; vec3 ice = mix(vec3(.80,.95,1.),vec3(.36,.46,.52),day);
    if (kind < .5) { float r = length(uv), a = exp(-t/.10)*(exp(-r*r/900.)*.95+exp(-r*r/9000.)*.28)+exp(-t/.13)*exp(-uv.y*uv.y/5.)*exp(-abs(uv.x)/(60.+t*1500.))*.95; o = vec4(mix(hoop,vec3(1.),exp(-r*r/420.)*exp(-t/.08))*a,a*.35); return; }
    if (kind < 1.5) { float H = info.y, head = (tt-.015)/.24*H*1.06, y = uv.y, on = step(y,head)*smoothstep(-2.,10.,y), tail_ = exp(-(head-y)/190.), core = exp(-uv.x*uv.x/1.6), aura = exp(-uv.x*uv.x/90.); float left = clamp((tt-.26)/.30,0.,1.), a = on*(core*(.92*tail_+.30)+aura*.30*tail_)*(1.-left)+exp(-(uv.x*uv.x+(y-head)*(y-head))/60.)*step(head,H*1.03)*.95; o = vec4(mix(ice,vec3(1.),core*.6)*a,a*.35); return; }
    vec2 s = info.yz; float start = info.w, at = tt-start; vec2 q = abs(uv-s*.5)-s*.5; float inside = max(q.x,q.y), d = abs(inside), L = 2.*(s.x+s.y), run = uv.y < 1.5 ? uv.x : uv.x > s.x-1.5 ? s.x+uv.y : uv.y > s.y-1.5 ? 2.*s.x+s.y-uv.x : L-uv.y; vec2 near = clamp(uv,vec2(0.),s); vec2 dl = vec2(near.x,s.x-near.x), dt = vec2(near.y,s.y-near.y); float m = min(min(dl.x,dl.y),min(dt.x,dt.y));
    run = m == dt.x ? near.x : m == dl.y ? s.x+near.y : m == dt.y ? s.x+s.y+(s.x-near.x) : 2.*s.x+s.y+(s.y-near.y); float half_ = L*.5, go = clamp(at/.36,0.,1.); go = 1.-pow(1.-go,2.6); float a1 = run/half_, a2 = (L-run)/half_, k = min(a1,a2), lit = 1.-smoothstep(go*half_-26.,go*half_+3.,k*half_), tip = exp(-max(0.,go-k)*half_/110.)*lit, fade = exp(-max(0.,at-.36)/.16);
    float core = exp(-d*d/1.4), aura = exp(-d/7.)*step(0.,at), a = (core*(.95*tip+.42*lit)+aura*(.42*tip+.08*lit))*fade*step(0.,at); float g = at-.40, band = exp(-pow((uv.x+uv.y*.42-(g/.42)*(s.x+s.y*.42+240.)+120.)/54.,2.))*step(0.,g)*step(inside,0.)*.17*(1.-day*.2);
    o = vec4(mix(ice,vec3(1.),core*tip)*a+mix(vec3(.86,.97,1.),vec3(1.),day)*band,a*.35+band*mix(.25,.9,day)); }`;
    let kit = null, dead = false, live = null;
    // 画笔只备一套，用完留着下次接着用。没有显卡加速、要靠处理器硬算的电脑不给画（failIf…）：一秒只有十几帧，不如直接淡入淡出
    function ready() {
      if (kit || dead) return kit; try {
        const gl = hard(c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })); if (!gl) throw new Error('没有显卡画布');
        const make = (v, f) => { const s = (kind, x) => { const o = gl.createShader(kind); gl.shaderSource(o, x); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }, p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, v)); gl.attachShader(p, s(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) }; };
        const mesh = () => { const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } return { vao, buf, n: 0 }; };
        kit = { c, gl, tri: make(VERT, FRAG), quad: make(QV, QF), tris: mesh(), quads: mesh() }; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); c.addEventListener?.('webglcontextlost', () => { kit = null; dead = true; live?.stop(); post({ t: 'noform', msg: '显卡被重置了' }); });
      } catch (err) { dead = true; post({ t: 'noform', msg: String(err?.message || err) }); } return kit;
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
    const fine = (w, h, d) => Math.min(2, d || 1, Math.sqrt(4.4e6 / (w * h))), room = (w, h) => { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } };
    // panes：每扇窗的四个角；thread：圆钮那一列的位置；space：要不要让整个屏幕跟着荡一圈
    // spark：窗还没搭好，先让点击处的那圈光走出去；窗搭好后再来一次（joins 写着接哪一圈），光照旧往外走，晶片从此刻开始飞（lag）
    function play({ n, panes, from, thread, light, hoop, space, cell, pace, spark, joins, at: when, w: W_, h: H_, dpr: d_ }) {
      const k = ready(); if (!k || !panes.length && !spark) return post({ t: 'formed', n }); const on = joins && live?.spark === joins ? live.time() : -1, el = when ? Math.min(.6, (performance.timeOrigin + clock() - when) / 1000) * pace : 0, lag = on < 0 ? 0 : on - el; if (on < 0) live?.stop(); else live.leave(); const { gl, tri, quad: qp } = k, dpr = fine(W_, H_, d_);
      const near = p => Math.hypot(Math.max(p[0][0] - from.x, 0, from.x - p[1][0]), Math.max(p[0][1] - from.y, 0, from.y - p[2][1])), T = [], S = []; const hold = panes.map(p => ({ l: Math.min(p[0][0], p[3][0]) - 6, t: Math.min(p[0][1], p[1][1]) - 6, r: Math.max(p[1][0], p[2][0]) + 6, b: Math.max(p[2][1], p[3][1]) + 6 }));
      if (space) facets(T, box({ left: -40, top: -40, right: W_ + 40, bottom: H_ + 40 }), 92, 0, (x, y) => hold.some(r => x > r.l && x < r.r && y > r.t && y < r.b)); for (const p of panes) facets(T, p, cell, 1);
      quad(S, 0, 0, W_, H_, (x, y) => [x - from.x, y - from.y], [0, 0, 0, 0]); if (thread) quad(S, thread.x - 40, thread.top - 30, thread.x + 40, thread.bottom + 30, (x, y) => [x - thread.x, y - thread.top], [1, thread.bottom - thread.top, 0, 0]);
      for (const p of panes) { const [a, b, d, e] = p, w = (b[0] - a[0] + d[0] - e[0]) / 2, h = (e[1] - a[1] + d[1] - b[1]) / 2, m = 26, at = (u, v) => [0, 1].map(i => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (e[i] * (1 - u) + d[i] * u) * v), n = 8; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const U = q => (-m + (w + 2 * m) * q / n), V = q => (-m + (h + 2 * m) * q / n), c4 = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]; for (const [x, y] of c4) S.push(...at(U(x) / w, V(y) / h), U(x), V(y), 2, w, h, near(p) / SET + .05); } }
      gl.bindBuffer(gl.ARRAY_BUFFER, k.tris.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(T), gl.DYNAMIC_DRAW); k.tris.n = T.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, k.quads.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(S), gl.DYNAMIC_DRAW); k.quads.n = S.length / 8;
      room(Math.round(W_ * dpr), Math.round(H_ * dpr)); const long = Math.max(0, lag) + Math.max(...(panes.length ? panes : [box({ left: 0, top: 0, right: W_, bottom: H_ })]).flat().map(q => Math.hypot(q[0] - from.x, q[1] - from.y))) / SET + (spark ? .5 : 1.05); let raf = 0, last = 0, t = on < 0 ? Math.max(0, el) : on, over = false;
      const paint = () => { gl.viewport(0, 0, c.width, c.height); gl.clear(gl.COLOR_BUFFER_BIT); const all = p => { gl.useProgram(p.p); gl.uniform2f(p.u('view'), W_, H_); gl.uniform2f(p.u('from'), from.x, from.y); gl.uniform1f(p.u('t'), t); gl.uniform1f(p.u('lag'), lag); gl.uniform1f(p.u('day'), light ? 1 : 0); gl.uniform3f(p.u('hoop'), ...hoop.map(v => v / 255)); }; all(tri); gl.bindVertexArray(k.tris.vao); if (!light) { gl.uniform1f(tri.u('soft'), 1); gl.drawArrays(gl.TRIANGLES, 0, k.tris.n); } gl.uniform1f(tri.u('soft'), 0); gl.drawArrays(gl.TRIANGLES, 0, k.tris.n); all(qp); gl.bindVertexArray(k.quads.vao); gl.drawArrays(gl.TRIANGLES, 0, k.quads.n); };
      const stop = () => { if (over) return; over = true; live = null; c.width = c.height = 1; post({ t: 'formed', n }); }; live = { spark: spark ? n : 0, stop, time: () => t, leave() { over = true; live = null; } };
      const tick = () => { if (over || !kit) return; if (on < 0 && when && performance.timeOrigin + clock() < when - 8) return next(tick); const now = clock(); t += last ? Math.min(.034, (now - last) / 1000) * pace : 0; last = now; paint(); if (t < long) next(tick); else stop(); }; next(tick);
    }
    // 趁闲着先把着色程序编好、空画一笔，点下去就不用等
    function stand({ w, h, dpr }) { warm(); if (!kit || live) return; const d = fine(w, h, dpr); room(Math.round(w * d), Math.round(h * d)); kit.gl.viewport(0, 0, c.width, c.height); kit.gl.clear(kit.gl.COLOR_BUFFER_BIT); }
    function warm() { const k = !live && ready(); if (!k) return; const { gl } = k; c.width = c.height = 2; gl.viewport(0, 0, 2, 2); for (const [p, m] of [[k.tri, k.tris], [k.quad, k.quads]]) { gl.useProgram(p.p); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(24), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.flush(); c.width = c.height = 1; }
    return { play, warm, stand, stop() { live?.stop(); } };
  }

  // ── 全息像 ── 把封面当成一束光投出来，做法见 panel-holo.js 开头
  const pics = new Map();
  const Holo = (() => {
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
    function gem() { const c = cnv(300, 400), g = c.getContext('2d'); g.translate(150, 200); const P = [[0, -150], [92, 0], [0, 150], [-92, 0], [22, 14]], F = [[0, 1, 4, '#ffffff'], [0, 4, 3, '#b9d6da'], [4, 1, 2, '#7fa3a8'], [3, 4, 2, '#41585c']]; for (const [a, b, d, k] of F) { g.beginPath(); g.moveTo(...P[a]); g.lineTo(...P[b]); g.lineTo(...P[d]); g.closePath(); g.fillStyle = k; g.fill(); } return c; }
    // 看一眼封面：主色拿去染整个菜单，明暗范围拿来定扫描线的粗细
    function read(img) {
      try { const c = cnv(24, 32), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 24, 32); const d = g.getImageData(0, 0, 24, 32).data, L = []; let x0 = 24, y0 = 32, x1 = -1, y1 = -1, holes = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 24; x++) if (d[(y * 24 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } else holes++; const rect = holes > 30 && x1 > x0 && y1 > y0 ? [Math.max(0, x0 - .5) / 24, Math.max(0, y0 - .5) / 32, (Math.min(24, x1 + 1.5) - Math.max(0, x0 - .5)) / 24, (Math.min(32, y1 + 1.5) - Math.max(0, y0 - .5)) / 32] : [0, 0, 1, 1]; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 40) continue; const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), w = (hi - lo) / 255 * (hi / 255) + .02; r += d[i] * w; gg += d[i + 1] * w; b += d[i + 2] * w; n += w; L.push((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255); } L.sort((x, y) => x - y); const lo = L[Math.floor(L.length * .03)], hi = L[Math.floor(L.length * .985)], mid = L.reduce((a, v) => a + Math.max(0, Math.min(1, (v - lo) / Math.max(.2, hi - lo))), 0) / L.length; return { rect, cut: holes > 30, color: [r, gg, b].map(v => Math.round(v / n)), lift: mid < .36 ? .94 - Math.min(.26, (.36 - mid) * 1.7) : .94, lev: [Math.min(.12, lo * .8), Math.max(.26, Math.min(1, hi * 1.06))] }; } catch { return { rect: [0, 0, 1, 1], color: null, lift: .94, lev: [0, .9] }; }
    }
    // 从边上往里走，越要跨过颜色变化才到得了的地方，越像主体；再偏向中间和下面。人、物、风景都给得出一层像样的前后
    function relief(img, crop) {
      const w = 40, h = 54, out = new Uint8Array(w * h * 4); let d; try { const c = cnv(w, h), g = c.getContext('2d', { willReadFrequently: true }), iw = img.width, ih = img.height; g.drawImage(img, crop[0] * iw, crop[1] * ih, crop[2] * iw, crop[3] * ih, 0, 0, w, h); d = g.getImageData(0, 0, w, h).data; } catch { d = null; }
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
    return (id, c, m) => {
      const gl = hard(c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, failIfMajorPerformanceCaveat: true })), lay = m.lay; let w = m.w, h = m.h, pale = m.pale, calm = m.calm, idle = false;
      let P = null, tex = null, map = null, mapAt = '', img = null, look = null, raf = 0, last = 0, t = 0, show = 0, to = 0, mx = 0, my = 0, sx = 0, sy = 0, src = null, gone = false, hit = 0, seed = 0, next_ = 5, wave = -.4, gap = .055, wide = .055, over = 0, see = 0, lx = 0, ly = 0, gx = 0, gy = 0, cut = 1, sure = 1, late = 0, tries = 0, took = 1e3, beat = 0, rise = 0; const one = new Uint8Array(4);
      const fail = why => { P = null; post({ t: 'plain', id, msg: String(why?.message || why || '') }); };
      if (gl) try {
        const make = (v, f) => { const s = (kind, x) => { const o = gl.createShader(kind); gl.shaderSource(o, x); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }, p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, v)); gl.attachShader(p, s(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) }; };
        P = { beam: make(BEAM_V, BEAM_F), disc: make(DISC_V, DISC_F), film: make(FILM_V, FILM_F), dust: make(DUST_V, DUST_F), mark: make(MARK_V, MARK_F) }; gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      } catch (err) { P = null; fail(err); } else fail('没有显卡画布');
      const ease = (from, goal, dt, speed) => from + (goal - from) * (1 - Math.exp(-dt * speed));
      function paint(dt) {
        const k = 2 * cut; if (!w || !h || !img) return; const pw = Math.round(w * k), ph = Math.round(h * k); if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } gl.viewport(0, 0, pw, ph);
        const still = calm; t += dt; if (rise && performance.timeOrigin + clock() >= rise) rise = 0; show = rise ? 0 : ease(show, to, dt, 1.9); sx = ease(sx, mx, dt, 4); sy = ease(sy, my, dt, 4); hit = still ? 0 : Math.max(0, hit - dt * 2.6); wide = ease(wide, gap, dt, 3); see = ease(see, over, dt, 9); lx = ease(lx, gx, dt, 14); ly = ease(ly, gy, dt, 14);
        if (!still) { wave += dt * .30; if (wave > 1.9) wave = -.25; if (t > next_) { next_ = t + 4.5 + Math.random() * 5; hit = Math.max(hit, .55); } if (hit > .02 && Math.random() < dt * 16) seed = Math.random() * 9; } else wave = -1;
        const asp = w / h, iw = img.width, ih = img.height, R = look.rect, ia = iw * R[2] / (ih * R[3]), fa = Math.min(asp, Math.max(ia, .70)); let cw = 1, ch = 1; if (ia > fa) cw = fa / ia; else ch = ia / fa;
        const box = frame(look, ia, fa, cw, ch), tag = src + box.map(v => v.toFixed(2)); if (mapAt !== tag) { mapAt = tag; const m = relief(img, box); sure = m.sure; map ??= gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.out); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.activeTexture(gl.TEXTURE0); }
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const yaw = still ? .16 : sx * .34 + Math.sin(t * .42) * .17, pitch = still ? 0 : sy * .16 + Math.sin(t * .31) * .035;
        const use = p => { gl.useProgram(p.p); gl.uniform2f(p.u('turn'), yaw, pitch); gl.uniform4f(p.u('crop'), ...box); gl.uniform1i(p.u('map'), 1); gl.uniform2f(p.u('lev'), ...look.lev); gl.uniform3f(p.u('aura'), ...look.glow); gl.uniform2f(p.u('size'), w, h); gl.uniform4f(p.u('lens'), lx, h - ly, 40, see); for (const [n, v] of [['t', t], ['show', show], ['asp', asp], ['fa', fa], ['wave', wave], ['hit', hit], ['seed', seed], ['gap', wide], ['k', k], ['pale', pale ? 1 : 0]]) gl.uniform1f(p.u(n), v); return p; };
        const lit = use(P.beam); for (const v of [1, 0]) { gl.uniform1f(lit.u('halo'), v); gl.drawArrays(gl.TRIANGLES, 0, 6); } gl.uniform1f(use(P.disc).u('lay'), lay); gl.drawArrays(gl.TRIANGLES, 0, 2304);
        const f = use(P.film); gl.uniform2f(f.u('grid'), 40, 56); gl.uniform1f(f.u('sure'), sure); gl.uniform1f(f.u('lift'), look.lift); gl.uniform1f(f.u('rows'), Math.round(h / 3)); gl.uniform1f(f.u('cols'), Math.round(w * fa / asp / 5.2)); gl.uniform1f(f.u('fine'), Math.max(0, Math.log2((ih > 900 ? 900 : ih) * box[3] / (h / 3)) - 1.3)); for (let i = 0; i < 2; i++) { gl.uniform1f(f.u('layer'), i); gl.drawArrays(gl.TRIANGLES, 0, 40 * 56 * 6); }
        use(P.dust); gl.drawArrays(gl.POINTS, 0, 1100); use(P.mark); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      function tick() {
        raf = 0; if (gone || idle || !P) return; const ms = clock(), busy = Math.abs(to - show) > .01 || hit > .02 || Math.abs(over - see) > .02 || over > 0; const b = busy ? 0 : Math.floor((performance.timeOrigin + ms + 4) / (1000 / 30)); if (busy ? ms - last < 14 : b === beat) { raf = next(tick); return; } beat = b; const gapMs = ms - last, dt = Math.min(.05, gapMs / 1000 || .016); last = ms; const from = tries < 6 && show > .02 ? clock() : 0; paint(dt);
        if (from) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); if (++tries > 2) took = Math.min(took, clock() - from); if (tries === 6 && took > 10) cut = Math.max(.4, Math.sqrt(10 / took)); }
        late = Math.max(0, late + (gapMs > 58 && gapMs < 400 ? 1 : -.25)); if (late > 14 && cut > .55) { cut *= .78; late = 0; }
        if (!calm || Math.abs(to - show) > .01) raf = next(tick);
      }
      const wake = () => { if (!raf && !gone && !idle && img && P) { last = clock(); raf = next(tick); } };
      function use(p, own) {
        if (gone) return; img = p; const seen = read(p); look = { rect: seen.rect, cut: seen.cut, lift: seen.lift, lev: seen.lev, glow: vivid(own ? null : seen.color) }; post({ t: 'color', id, c: own ? null : seen.color }); if (!P) return;
        try { if (!tex) tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p); } catch (err) { return fail(err); }
        gl.generateMipmap(gl.TEXTURE_2D); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); mapAt = ''; show = calm ? 1 : 0; to = 1; wake();
      }
      // 封面在这边读、这边解码、这边缩小。几十兆的封面也不会卡住酒馆
      async function small(b) { const big = Math.max(b.width, b.height); if (big <= 900) return b; const k = 900 / big, s = await createImageBitmap(b, { resizeWidth: Math.max(1, Math.round(b.width * k)), resizeHeight: Math.max(1, Math.round(b.height * k)), resizeQuality: 'high' }); b.close?.(); return s; }
      const keep = (url, b) => { pics.set(url, b); if (pics.size > 5) { const [k, old] = pics.entries().next().value; pics.delete(k); if (old !== img) old.close?.(); } };
      async function set(url, given) {
        if (url === src && !given) return; src = url; if (!url) return use(gem(), true); const had = pics.get(url); if (had) { pics.delete(url); pics.set(url, had); return use(had); }
        try { let b = given; b ||= await createImageBitmap(await heminiLean(url)); b = await small(b); keep(url, b); if (src === url) use(b); }
        catch { if (src !== url) return; if (given === undefined) { src = null; post({ t: 'help', id, url }); } else use(gem(), true); }   // 这边解不开的格式，请页面用图片标签解一次
      }
      c.addEventListener?.('webglcontextlost', () => { if (!gone && P) fail('显卡被重置了'); });
      return { set, none(url) { if (src === null || src === url) { src = url; use(gem(), true); } }, replay(at) { if (!calm) { show = 0; to = 1; rise = at || 0; wake(); } }, point(x, y) { mx = x; my = y; }, spread(v) { gap = v; }, tone(v) { pale = v; wake(); }, calm(v) { calm = v; }, pop(v) { if (!calm) { hit = Math.max(hit, v); seed = Math.random() * 9; wave = -.15; wake(); } }, size(a, b) { w = a; h = b; }, rest(on) { idle = on; if (!on) wake(); },
        spot(x, y) { gx = x; gy = y; if (!over) { lx = gx; ly = gy; } over = 1; wake(); }, leave() { over = 0; }, again() { if (!calm) { show = 0; hit = .7; wake(); } }, end() { gone = true; gl?.getExtension('WEBGL_lose_context')?.loseContext(); } };
    };
  })();

  let shards = null, form = null; const motes = new Map(), holos = new Map(), H = m => holos.get(m.id), M = m => motes.get(m.id);
  const DO = {
    ping() { post({ t: 'pong' }); }, shards(m) { shards = Shards(m.canvas); }, shatter(m) { shards?.shatter(m); }, burst(m) { shards?.burst(m); }, formcanvas(m) { form = Form(m.canvas); }, form(m) { form?.play(m); }, unform() { form?.stop(); }, warm() { form?.warm(); }, stand(m) { form?.stand(m); },
    motes(m) { motes.set(m.id, Motes(m.canvas, m)); }, more(m) { M(m)?.more(m.ms, m.n); }, walls(m) { M(m)?.walls(m.l); }, msize(m) { M(m)?.size(m.w, m.h); }, mend(m) { M(m)?.end(); motes.delete(m.id); },
    holo(m) { holos.set(m.id, Holo(m.id, m.canvas, m)); }, set(m) { H(m)?.set(m.url, m.bmp); }, none(m) { H(m)?.none(m.url); }, replay(m) { H(m)?.replay(m.at); }, point(m) { H(m)?.point(m.x, m.y); }, spread(m) { H(m)?.spread(m.v); }, tone(m) { H(m)?.tone(m.v); }, calm(m) { H(m)?.calm(m.v); }, pop(m) { H(m)?.pop(m.v); }, size(m) { H(m)?.size(m.w, m.h); }, rest(m) { H(m)?.rest(m.v); }, spot(m) { H(m)?.spot(m.x, m.y); }, leave(m) { H(m)?.leave(); }, again(m) { H(m)?.again(); }, hend(m) { H(m)?.end(); holos.delete(m.id); }
  };
  return m => { try { DO[m.t]?.(m); } catch (err) { post({ t: 'oops', msg: String(err?.stack || err) }); } };
}
// 我们往页面上放的窗和画布都收在一个常驻的小格子里，不直接挂在 <body> 下面。
// 酒馆有“紧挨着的下一个”这类样式：<body> 里少一样东西，浏览器就把整页重算一遍；挂在小格子里，它只算这个小格子。
const heminiLayer = () => { let e = D.getElementById('hemini-layer'); if (!e) { e = D.createElement('div'); e.id = 'hemini-layer'; e.style.display = 'contents'; D.body.append(e); } return e; };
const heminiStage = (() => {
  let send = null, worker = null, page = false, dead = false, age = 0, seq = 0, mark = null; const ears = new Set(), waits = new Map();
  const hear = m => { if (m.t === 'pong') { clearTimeout(mark); mark = null; } else if (m.t === 'lit') { waits.get(m.n)?.(); waits.delete(m.n); } else if (m.t === 'oops') console.warn('[浮城主题] 画面', m.msg); else if (m.t === 'stuck') return stall('后台线程不出画面'); for (const f of [...ears]) f(m); };
  // 后台线程用不了：换成在页面里画，画布都重新给一遍
  function fall(why) { if (dead) return; dead = true; console.warn('[浮城主题] 画面改在页面里画', why || ''); clearTimeout(mark); mark = null; try { worker?.terminate(); } catch { } worker = send = null; age++; for (const f of [...ears]) f({ t: 'again' }); }
  // 画到一半没了动静：页面还开着的话，以后就不指望后台线程了
  function stall(why) { if (!page && worker && !D.hidden) fall(why); }
  function port() {
    if (send) return send;
    if (!dead && typeof W.Worker === 'function' && typeof W.OffscreenCanvas === 'function' && W.HTMLCanvasElement.prototype.transferControlToOffscreen) try {
      const url = W.URL.createObjectURL(new W.Blob([heminiLean + ';const run=(' + heminiStageCore + ')(m=>postMessage(m),f=>self.requestAnimationFrame(f));onmessage=e=>run(e.data);'], { type: 'text/javascript' }));
      worker = new W.Worker(url); worker.onmessage = e => hear(e.data); worker.onerror = e => { e.preventDefault?.(); fall(e.message); }; page = false; mark = setTimeout(() => fall('没有回应'), 6000); send = (m, x) => worker?.postMessage(m, x || []); send({ t: 'ping' }); setTimeout(() => W.URL.revokeObjectURL(url), 8000); return send;
    } catch (err) { dead = true; worker = null; console.warn('[浮城主题] 画面改在页面里画', err?.message); }
    const run = heminiStageCore(m => queueMicrotask(() => hear(m)), f => W.requestAnimationFrame(f)); page = true; send = run; return send;
  }
  // 把一张画布交给画面线程
  function give(m, c) { const p = port(); if (page) return p({ ...m, canvas: c }); const o = c.transferControlToOffscreen(); p({ ...m, canvas: o }, [o]); }
  // 铺满整屏、盖在最上层、不挡操作的画布
  const sheets = new Set(), byes = new WeakMap();
  function sheet(t) { const c = D.createElement('canvas'); sheets.add(c); c.dataset.hmSheet = ''; c.width = c.height = 1; c.setAttribute('aria-hidden', 'true'); c.setAttribute('popover', 'manual'); c.style.cssText = 'position:fixed;inset:0;z-index:2147483646;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;overflow:hidden;pointer-events:none'; heminiLayer().append(c); give({ t }, c); return { c, age }; }
  // 老内核没有弹层，藏不住画布，所以连 display 一起关
  // 到点自己淡掉，由浏览器计时：面板脚本半路被重新加载、后台线程停住、主线程卡死，画面都不会留在屏幕上
  const unbye = c => { byes.get(c)?.cancel(); byes.delete(c); }, expire = (c, ms) => { unbye(c); try { byes.set(c, c.animate([{ opacity: 1 }, { opacity: 1, offset: Math.max(0, 1 - 260 / ms) }, { opacity: 0 }], { duration: ms, fill: 'forwards' })); } catch { } };
  const show = c => { unbye(c); c.style.display = ''; try { if (c.matches(':popover-open')) c.hidePopover(); c.showPopover(); } catch { } }, hide = c => { try { if (c.matches(':popover-open')) c.hidePopover(); } catch { } c.style.display = 'none'; unbye(c); };
  return { give, sheet, show, hide, expire, stall, tell: (m, x) => port()(m, x), listen(f) { ears.add(f); return () => ears.delete(f); }, id: () => ++seq, get age() { return age; }, get inPage() { return page; },
    // 等第一笔画上去；画面线程偶尔慢了也不干等
    lit: n => new Promise(r => { waits.set(n, r); setTimeout(() => { waits.delete(n); r(); }, 60); }),
    end() { clearTimeout(mark); mark = null; try { worker?.terminate(); } catch { } worker = send = null; age++; waits.clear(); for (const c of sheets) c.remove(); sheets.clear(); } };
})();
// ── 光效 ── 开窗时从窗口底下升起来的光屑，关窗时整块窗碎成光片散掉。怎么画在 panel-stage.js，这里只管画什么、画在哪。
// 不挡任何操作；没有东西可画时立刻停笔。系统里关了动画的人一概不画。
const heminiFx = (() => {
  const calm = () => !W.requestAnimationFrame || W.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !!D.body?.classList.contains('reduced-motion'), k = () => Math.min(1.5, W.devicePixelRatio || 1);
  function tone(host) {
    const s = W.getComputedStyle(host), pick = (name, or) => s.getPropertyValue(name).trim() || or;
    return { hoop: pick('--hoop', '240,176,83'), light: host.classList.contains('light-ink') };
  }
  // 碎片都画在同一张画布上，几拨可以同时在画
  // 画完了后台会说一声，这时把画布藏起来。万一它一直不说（线程停了、软件切到后台），到点就由这里收走，碎片绝不能留在屏幕上
  let top = null, last = 0, due = 0; const drop = () => { clearTimeout(due); due = 0; D.removeEventListener('visibilitychange', away); top?.c.remove(); top = null; }, away = () => { if (D.hidden) drop(); };
  heminiStage.listen(m => { if (m.t === 'again') drop(); if (m.t !== 'shards-end' || m.n !== last || !top) return; clearTimeout(due); due = 0; D.removeEventListener('visibilitychange', away); heminiStage.hide(top.c); });
  const draw = m => { if (!top || top.age !== heminiStage.age || !top.c.isConnected) { top?.c.remove(); top = heminiStage.sheet('shards'); } heminiStage.show(top.c); heminiStage.expire(top.c, 2200); const n = last = heminiStage.id(); clearTimeout(due); due = setTimeout(() => { drop(); heminiStage.stall('碎片停住了'); }, 2400); D.addEventListener('visibilitychange', away); heminiStage.tell({ ...m, n, w: W.innerWidth, h: W.innerHeight, k: k() }); return heminiStage.lit(n); };
  // 碎裂：从 from 那一角裂开，散成光。画上第一笔就回话，这时再把窗收走，中间不会空一下
  function shatter(rects, host, from, as) { if (calm() || !rects.length) return Promise.resolve(); const { hoop, light } = as || tone(host); return draw({ t: 'shatter', rects: rects.map(r => ({ left: r.left, top: r.top, width: r.width, height: r.height, round: !!r.round })), from: { x: from.x, y: from.y }, hoop: String(hoop), light: !!light }); }
  function burst(r, host) { if (calm()) return; draw({ t: 'burst', r: { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, hoop: tone(host).hoop }); }
  // 光屑：小方点慢慢往上飘。layer 要铺在窗口后面
  function motes(layer, host) {
    if (calm()) return { more() { }, stop() { } }; const id = heminiStage.id(), c = D.createElement('canvas'), r = layer.getBoundingClientRect(); c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; layer.appendChild(c); let timer = 0, over = false;
    const walls = () => { if (over) return; const o = layer.getBoundingClientRect(); heminiStage.tell({ t: 'walls', id, l: [...layer.getRootNode().querySelectorAll('.win, .orb, .keys, .top-tools')].map(w => { const q = w.getBoundingClientRect(); return [q.left - o.left - 4, q.top - o.top - 4, q.right - o.left + 4, q.bottom - o.top + 4]; }) }); };
    heminiStage.give({ t: 'motes', id, w: r.width, h: r.height, k: k(), ...tone(host) }, c); const fit = new W.ResizeObserver(() => { heminiStage.tell({ t: 'msize', id, w: layer.clientWidth, h: layer.clientHeight }); }); fit.observe(layer);
    return { more(ms = 5200, n = 14) { heminiStage.tell({ t: 'more', id, ms, n }); clearTimeout(timer); timer = setTimeout(walls, 700); }, stop() { if (over) return; over = true; clearTimeout(timer); fit.disconnect(); heminiStage.tell({ t: 'mend', id }); c.remove(); } };
  }
  return { burst, motes, shatter, calm, tone };
})();
// ── 成形 ── 开窗时，一圈光从你点的地方荡开，空气跟着结成一层晶面；晶片从四面八方飞过来，一片咬住一片，拼成窗，冷却之后内容才透出来。
// 和关窗的碎裂是同一种材料，走的是反方向。画在单独的画布上（panel-stage.js），不挡操作，约一秒后自己收走。
let lastTap = null;
const tapNow = (within = 900) => lastTap && Date.now() - lastTap.at < within ? lastTap : null;
// 鼠标点按钮，焦点会跟到按钮上。关窗时要还给点之前的地方：打着字的接着打，在标题画面按回车还是“继续”，不会把刚关的窗又打开。
// 键盘自己走到按钮上打开的，就还给那颗按钮。手指点的不还，免得屏幕键盘又弹出来
const led = a => !!a && a !== D.body && !!lastTap?.path.includes(a) && !a.matches?.('input,textarea,select,[contenteditable="true"]');
const seatNow = () => { const a = D.activeElement; return led(a) || (!a || a === D.body) && tapNow() ? lastTap.seat : a; };
const sitBack = seat => { const a = D.activeElement; if (lastTap) lastTap.path = []; try { if (seat && seat !== D.body && seat.isConnected) seat.focus({ preventScroll: true }); else a?.blur?.(); } catch { } };
const heminiForm = (() => {
  const box = r => [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]];
  let warmed = false, top = null, live = null, broken = false, standing = false, stood = 0, lifted = 0; heminiStage.listen(m => { if (m.t === 'formed' && live?.n === m.n) live.end(); if (m.t === 'noform') { broken = true; console.warn('[浮城主题] 开窗动画', m.msg); } if (m.t === 'again') broken = false; });
  const canvas = () => { if (!top || top.age !== heminiStage.age || !top.c.isConnected) { top?.c.remove(); top = heminiStage.sheet('formcanvas'); } return top.c; };
  // 一直等不到“拼好了”，就自己收走，不能让晶片盖在窗上
  // at：约好的开始时刻。正常不到两秒就拼完，三秒多还没好就先淡掉；慢手机会画得久一点，所以再等一阵才算停住了
  const guard = (n, c, at = 0) => { const ms = 3400 + Math.max(0, Math.min(6000, at ? at - W.performance.timeOrigin - W.performance.now() : 0)); heminiStage.expire(c, ms); W.setTimeout(() => { if (live?.n !== n) return; live.end(true); heminiStage.stall('开窗动画停住了'); }, ms + 1600); };
  // 按下时铺好的画布压在刚打开的窗底下，重新升到最上面；开机时铺的本来就在最上面
  // panes：每扇窗的四个角；thread：圆钮那一列的位置；space：要不要让整个屏幕跟着荡一圈
  // 画布铺在最上层，不受窗口边界限制，晶片才能从窗外飞进来
  function play({ panes, from, thread, light, hoop = [240, 176, 83], space = true, cell = 66, pace = 1, at = 0, done }) {
    const joins = space && live?.spark ? live.n : 0; if (joins) live = null; else live?.end(true); if (broken || !panes.length) { done?.(); return null; } const c = canvas(), n = heminiStage.id(); if (standing !== 'top' && !(W.performance.now() - lifted < 1500)) heminiStage.show(c); standing = false; lifted = 0; heminiStage.tell({ t: 'form', n, joins, panes, from: { x: from.x, y: from.y }, thread: thread || null, light: !!light, hoop, space, cell, pace, at, w: W.innerWidth, h: W.innerHeight, dpr: W.devicePixelRatio || 1 });
    live = { n, end(cut) { if (live?.n !== n) return; live = null; if (cut) heminiStage.tell({ t: 'unform' }); heminiStage.hide(c); done?.(); } }; guard(n, c, at); return () => live?.n === n && live.end(true);
  }
  // 点下去的那一刻，先让光从点的地方走出去。窗还在搭，主线程会停一两百毫秒（慢电脑上能到一秒）；光在后台线程里画，照走不误。窗搭好以后 play 接着这圈光往下拼
  function spark({ from, light, hoop = [240, 176, 83] }) {
    // 画布要先铺好、至少露过一帧，光才能马上看见；没铺好就算了，等窗搭好再一起走
    if (broken || live || !standing || W.performance.now() - stood < 14 || heminiFx.calm()) return false; const n = heminiStage.id(), c = canvas(); standing = false; heminiStage.tell({ t: 'form', n, spark: true, panes: [], from: { x: from.x, y: from.y }, thread: null, light: !!light, hoop, space: true, cell: 66, pace: 1, at: 0, w: W.innerWidth, h: W.innerHeight, dpr: W.devicePixelRatio || 1 });
    live = { n, spark: true, end(cut) { if (live?.n !== n) return; live = null; if (cut) heminiStage.tell({ t: 'unform' }); heminiStage.hide(c); } }; guard(n, c); return true;
  }
  // 窗什么时候真的开始淡入，晶片就从什么时候起飞：窗的动画要等主线程忙完这一阵才会开始，谁也不抢跑。lead 是窗上正在走的那个动画。
  // 慢电脑上，等到这里动画可能已经走了一截，直接接上就会跳过开头。所以把 d（一个或几个元素）里还没开始的那些一起往后挪，从头拼起；已经开始的（窗后面变暗）照走
  function along(lead, o, d) {
    const go = () => {
      if (runtimeDisposed) return; let at = lead?.startTime ?? null; const now = W.performance.now(), late = at == null ? 0 : now - at;
      if (late > 34 && d) try { for (const e of [].concat(d)) for (const a of e.getAnimations({ subtree: true })) if (a.animationName && a.startTime != null && Math.abs(a.startTime - at) < 2 && a.effect.getTiming().delay > late) a.startTime = now; at = now; } catch { }
      play({ ...o, at: at != null ? W.performance.timeOrigin + at : 0 });
    }; return lead?.ready ? lead.ready.then(go, go) : Promise.resolve(go());      // 晶片起飞了才算完，之后再做重活就不会拖住它
  }
  // 提前把画布铺好、开到该有的大小。画布换尺寸要等主线程点头，开机时主线程正忙，等到要用才铺，玻璃就赶不上了
  function stand(top) { if (live || standing || broken || heminiFx.calm()) return; warmed = true; standing = top ? 'top' : true; stood = W.performance.now(); heminiStage.show(canvas()); heminiStage.tell({ t: 'stand', w: W.innerWidth, h: W.innerHeight, dpr: W.devicePixelRatio || 1 }); }
  // ── 整屏的大窗 ── 设置面板和创意工坊不用浏览器的“模态窗”。模态窗一开一关，浏览器都要把后面整页标成“不可用”再标回来，
  // 聊天里上万个元素跟着全算一遍，正好卡在动画的第一帧。这里改用弹层：后面什么都不用动。焦点圈在窗里、Esc 关窗这两件事自己来管。
  const FIELD = 'button,input,select,textarea,summary,a[href],[tabindex]';
  function raise(d) {
    d.toggleAttribute('data-plain', broken);      // 没有显卡加速的电脑：窗后面不做模糊，换成实一点的底色
    const root = d.getRootNode(), host = root.host || d; let low = false; try { d.setAttribute('popover', 'manual'); d.showPopover(); d.setAttribute('open', ''); low = W.getComputedStyle(d).overlay === 'none'; if (low) d.hidePopover(); } catch { low = true; }
    // 老一点的浏览器内核（Chrome 125 以前，不少手机上的酒馆壳子还是它）：对话框一加上 open，就从最上层掉下来，被酒馆的界面压着点不动。那就改用普通的模态方式打开
    if (low) { d.removeAttribute('popover'); d.removeAttribute('open'); d.showModal(); return () => {}; }
    // 晶片的画布要压在这扇窗上面。趁开窗这一步一起升上去：升过之后要等主线程交几帧才接得上，留到后面再升，正好撞上填内容的重活，晶片会停住不动
    if (top?.c.isConnected && (live || standing)) { heminiStage.show(top.c); lifted = W.performance.now(); }
    d.setAttribute('aria-modal', 'true'); let last = null;
    // 上面又开了别的窗（酒馆的弹窗、我们自己的小窗、剧情档案这些各有外壳的窗），就轮到它管
    const picking = () => { try { return !!root.querySelector('select:open'); } catch { return false; } }, above = () => [...heminiLayer().children].some(h => h !== host && h.shadowRoot?.querySelector('dialog:modal')), other = () => { const t = D.querySelector('dialog[open]'); return heminiPick.open || picking() || !!root.querySelector('dialog:modal') || !!t && t !== d || above(); }, inside = n => n === host || host.contains(n), seen = e => { last = e.target; };
    const back = e => { if (inside(e.target) || other() || e.target.closest?.('[popover],.select2-container,#toast-container')) return; (last?.isConnected ? last : d).focus({ preventScroll: true }); };
    const keys = e => {
      if (other() || e.isComposing) return; if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); d.dispatchEvent(new W.Event('cancel', { cancelable: true })); return; } if (e.key !== 'Tab') return;
      const l = [...d.querySelectorAll(FIELD)].filter(x => x.tabIndex >= 0 && !x.disabled && (x.checkVisibility?.({ visibilityProperty: true }) ?? x.getClientRects().length)), i = l.indexOf(root.activeElement); if (!l.length) return; if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l.at(e.shiftKey ? -1 : 0).focus(); }
    };
    // 焦点掉到页面上时（原来的按钮被换掉了），按键也不许漏给后面的酒馆
    const stray = e => { if (inside(e.target) || other()) return; if (e.key === 'Escape') return keys(e); if (e.target === D.body || e.target === D.documentElement) { e.stopPropagation(); (last?.isConnected ? last : d).focus({ preventScroll: true }); } };
    const lists = heminiPick.watch(root, { look: heminiPick.tint }); root.addEventListener('focusin', seen); root.addEventListener('keydown', keys); D.addEventListener('focusin', back, true); D.addEventListener('keydown', stray, true);
    return () => { lists(); root.removeEventListener('focusin', seen); root.removeEventListener('keydown', keys); D.removeEventListener('focusin', back, true); D.removeEventListener('keydown', stray, true); };
  }
  // 开场的标记等动画真放完再撤。掐表的话，慢电脑上会撤早了，画面猛地跳一下
  function settle(d, min, then) {
    const end = W.performance.now() + 6000, look = () => { if (runtimeDisposed) return; const left = W.performance.now() < end ? (d.getAnimations?.({ subtree: true }) || []).filter(a => a.animationName && a.playState === 'running' && a.effect?.getComputedTiming?.().iterations !== Infinity) : []; if (!left.length) return void then(); Promise.allSettled(left.map(a => a.finished)).then(() => W.requestAnimationFrame(look)); };
    W.setTimeout(look, min);
  }
  // 小窗也是同一套动作：从点的地方拼起来，关的时候碎开
  const toneOf = host => ({ light: host.classList.contains('light-ink'), hoop: W.getComputedStyle(host).getPropertyValue('--hoop').split(',').map(Number) });
  function sheet(d) {
    lifted = 0;
    if (!d.open) d.showModal(); if (d.getRootNode() !== D && !d.dataset.lists) { d.dataset.lists = '1'; const off = heminiPick.watch(d, { look: heminiPick.tint }); d.addEventListener('close', () => { off(); delete d.dataset.lists; }, { once: true }); } const host = d.getRootNode().host || D.documentElement; if (heminiFx.calm()) return; const r = d.getBoundingClientRect(), tap = tapNow(), from = tap ? { x: tap.x, y: tap.y } : { x: r.left + r.width / 2, y: r.top + r.height / 2 }; if (broken) { d.setAttribute('data-roll', ''); return; }
    d.style.setProperty('--ox', (from.x - r.left).toFixed(1) + 'px'); d.style.setProperty('--oy', (from.y - r.top).toFixed(1) + 'px'); d.setAttribute('data-form', ''); settle(d, 500, () => d.removeAttribute('data-form'));
    const parts = [...d.querySelectorAll(d.matches('.fw') ? '.fw-win' : d.matches('.confirm-dlg') ? '.dialogue>header,.cp-r,.dialogue>.detail:not(:has(.cp-r))' : 'nope')].map(e => e.getBoundingClientRect()); play({ panes: (parts.length ? parts : [r]).map(box), from, space: false, cell: Math.max(38, Math.min(62, Math.sqrt(r.width * r.height) / 10)), pace: 1.18, ...toneOf(host) });
  }
  function unsheet(d) {
    if (!d?.open || runtimeDisposed) return; live?.end(true); const r = d.getBoundingClientRect(), tap = tapNow(420), host = d.getRootNode().host || D.documentElement; heminiSound.play('shut'); const parts = [...d.querySelectorAll(d.matches('.fw') ? '.fw-win' : d.matches('.confirm-dlg') ? '.dialogue>header,.cp-r,.dialogue>.detail:not(:has(.cp-r))' : 'nope')].map(e => e.getBoundingClientRect()); if (r.width > 9) heminiFx.shatter(parts.length ? parts : [r], host, tap && tap.x > r.left - 40 && tap.x < r.right + 40 ? tap : { x: r.right - 32, y: r.top + 28 });
  }
  // 声音设备和显卡程序都要花点时间才能就绪：趁页面闲着先备好，点下去就不用等
  function start({ near: gate, ready } = {}) {
    const idle = (fn, wait) => W.requestIdleCallback ? W.requestIdleCallback(fn, { timeout: wait }) : W.setTimeout(fn, 400), sound = () => { if (!runtimeDisposed) heminiSound.arm(); }; let first = true;
    // 晶片自己的先备好，再轮到别的（ready）；正拼着就不去打扰
    const more = () => { if (runtimeDisposed || !ready) return; if (live) return void W.setTimeout(more, 400); idle(() => { if (!runtimeDisposed && !live) ready(); else more(); }, 1200); };
    // 手指刚按下、还没松开的这几十毫秒，把画布铺好：等点击算数时，光立刻就能走
    const tap = e => { const path = e.composedPath?.() || [], a = D.activeElement; lastTap = { x: e.clientX, y: e.clientY, at: Date.now(), path, seat: e.pointerType === 'mouse' ? led(a) ? lastTap.seat : a : null }; heminiSound.wake(); if (path.some(q => gate ? q.matches?.(gate) : /^hemini-/.test(q.id || ''))) { stand(); W.setTimeout(() => { if (standing && !live) { standing = false; heminiStage.hide(canvas()); } }, 1500); } if (first) { first = false; idle(sound, 2500); } }, near = e => { if (gate ? !e.target?.closest?.(gate) : !/^hemini-/.test(e.target?.id || '')) return; D.removeEventListener('pointerover', near, true); W.setTimeout(sound, 0); W.setTimeout(() => { if (!runtimeDisposed) warm(); }, 30); if (ready) W.setTimeout(more, 260); };
    D.addEventListener('pointerdown', tap, { capture: true, passive: true }); D.addEventListener('pointerover', near, { capture: true, passive: true }); const later = W.setTimeout(() => { if (!runtimeDisposed && W.matchMedia?.('(hover: hover)').matches) idle(() => { warm(); more(); }, 8000); }, 3000);
    // 从旧版升级上来：旧脚本没来得及收的画布（没有记号）过一会儿还亮着，就替它收走
    W.setTimeout(() => { for (const c of D.querySelectorAll('#hemini-layer>canvas[popover]:not([data-hm-sheet])')) c.remove(); }, 2600);
    return () => { D.removeEventListener('pointerdown', tap, true); D.removeEventListener('pointerover', near, true); W.clearTimeout(later); live?.end(true); heminiStage.end(); top?.c.remove(); top = null; warmed = false; };
  }
  function warm() { if (warmed || live || heminiFx.calm()) return; warmed = true; canvas(); heminiStage.tell({ t: 'warm' }); }
  return { play, along, spark, raise, settle, sheet, unsheet, start, warm, stand, get busy() { return !!live; }, stop: () => live?.end(true) };
})();
// ── 全息投影 ── 你正在玩的那张卡，被投成一尊由光线织成的像：一行行扫描线顺着起伏走，明暗分成三层前后错开，底下是发光的投影盘。
// 封面是人、是风景、是标题都行；没有封面就投一枚晶石。鼠标移上去，会有一小块扫描窗把原图照清楚。
// 只用显卡画，不下载任何东西；画不出来就直接放原图。
const heminiHolo = (() => {
  const pool = new Map();   // keep 相同的，关掉时只是歇着，下次开窗接着用：显卡程序和封面都不用重新准备
  const calm = () => !!W.matchMedia?.('(prefers-reduced-motion: reduce)').matches, full = u => { try { return new URL(u, W.location.href).href; } catch { return u; } };
  // 新建一块显卡画布要主线程点头才行，建的那一刻画面线程整个停住。晶片正拼着就先别建，说过的话记在 line 里，等它落定再一起补上
  function build(one, m) {
    one.line = []; const go = () => { if (!one.live || one.age !== heminiStage.age) return; if (heminiForm.busy) return void W.setTimeout(go, 60); heminiStage.give({ t: 'holo', id: one.id, ...m }, one.c); const l = one.line; one.line = null; for (const x of l) heminiStage.tell(x); };
    if (heminiForm.busy) W.setTimeout(go, 60); else go();
  }
  // 趁页面空闲先建好一块歇着，第一次开窗就不用现建
  function prime(keep) { const old = pool.get(keep); if (old && old.age === heminiStage.age || calm()) return; const c = D.createElement('canvas'), one = { id: heminiStage.id(), c, age: heminiStage.age, live: true, color: null }; c.setAttribute('aria-hidden', 'true'); pool.set(keep, one); build(one, { w: 2, h: 2, pale: false, calm: false, lay: 1 }); heminiStage.tell({ t: 'rest', id: one.id, v: true }); }
  // Safari 的毛病：交给后台线程的画布，第一次出画面之前要是没重新挂过，就一直不露面。画面来了以后关一下再开，它就认了
  const nudge = /Apple/.test(W.navigator?.vendor || '') ? c => { for (const t of [90, 500]) W.setTimeout(() => { if (!c.isConnected) return; c.style.display = 'none'; void c.offsetWidth; W.requestAnimationFrame(() => { c.style.display = ''; }); }, t); } : () => {};
  function create(mount, { onColor, pale = () => false, lay = 1, keep = '' } = {}) {
    let one = keep && pool.get(keep); if (one && one.age !== heminiStage.age) one = null; let url, gone = false, resting = false, box = [0, 0];
    const tell = (t, o) => { if (!one?.live) return; const m = { t, id: one.id, ...o }; one.line ? one.line.push(m) : heminiStage.tell(m); }, plain = u => { if (one) one.live = false; const i = D.createElement('img'); i.alt = ''; if (u) i.src = u; mount.replaceChildren(...(u ? [i] : [])); };
    function fresh() { const c = D.createElement('canvas'), r = [mount.clientWidth, mount.clientHeight]; c.setAttribute('aria-hidden', 'true'); one = { id: heminiStage.id(), c, age: heminiStage.age, live: true, color: null }; mount.replaceChildren(c); box = r; build(one, { w: r[0], h: r[1], pale: !!pale(), calm: calm(), lay }); if (keep) pool.set(keep, one); }
    if (one) { mount.replaceChildren(one.c); box = [mount.clientWidth, mount.clientHeight]; tell('size', { w: box[0], h: box[1] }); tell('tone', { v: !!pale() }); tell('calm', { v: calm() }); tell('rest', { v: false }); tell('leave'); url = one.url; if (one.color) onColor?.(one.color); } else fresh();
    const off = heminiStage.listen(m => {
      if (gone) return; if (m.t === 'again') { if (keep) pool.delete(keep); fresh(); const u = url; url = undefined; api.set(u); return; } if (m.id !== one?.id) return;
      if (m.t === 'color') { if (!one.color) nudge(one.c); one.color = m.c; onColor?.(m.c); } else if (m.t === 'plain') { if (keep) pool.delete(keep); plain(url); if (m.msg) console.warn('[浮城主题] 全息像', m.msg); }
      // 后台线程解不开的图（矢量图、别处的图），在页面里用图片标签解一次再交回去
      else if (m.t === 'help') { const p = new W.Image(), bad = () => tell('none', { url: m.url }); p.onerror = bad; p.onload = () => { const k = Math.min(1, 900 / Math.max(p.naturalWidth || 900, p.naturalHeight || 900)); W.createImageBitmap(p, { resizeWidth: Math.max(1, Math.round((p.naturalWidth || 600) * k)), resizeHeight: Math.max(1, Math.round((p.naturalHeight || 900) * k)) }).then(b => { if (one?.live) heminiStage.tell({ t: 'set', id: one.id, url: m.url, bmp: b }, heminiStage.inPage ? undefined : [b]); }).catch(bad); }; p.src = m.url; }
    });
    const fit = new W.ResizeObserver(() => { const w = mount.clientWidth, h = mount.clientHeight; if (w && h && (w !== box[0] || h !== box[1])) { box = [w, h]; tell('size', { w, h }); } }); fit.observe(mount);
    const spot = e => { const r = mount.getBoundingClientRect(); tell('spot', { x: (e.clientX - r.left) / r.width * mount.clientWidth, y: (e.clientY - r.top) / r.height * mount.clientHeight }); }, leave = () => tell('leave'), again = () => tell('again'); mount.addEventListener('pointermove', spot, { passive: true }); mount.addEventListener('pointerleave', leave); mount.addEventListener('click', again);
    const api = { set(u) { u = u ? full(u) : ''; if (u === url) return; url = u; if (one) one.url = u; if (one?.live) tell('set', { url: u }); else plain(u); }, replay: at => tell('replay', { at: at || 0 }), point: (x, y) => tell('point', { x, y }), spread: v => tell('spread', { v }), tone: () => tell('tone', { v: !!pale() }), pop: (v = 1) => tell('pop', { v }), rest(v) { if (v !== resting) { resting = v; tell('rest', { v }); } },
      stop() { if (gone) return; gone = true; off(); fit.disconnect(); mount.removeEventListener('pointermove', spot); mount.removeEventListener('pointerleave', leave); mount.removeEventListener('click', again); if (keep && one?.live) tell('rest', { v: true }); else tell('hend'); } };
    return api;
  }
  return { create, prime };
})();
// ── 界面音效 ── 骨架是电：会张合的锯齿波、往下坠的低音、被降了采样的电子颗粒、左右来回的短回声；表面是一层会发光的玻璃。
// 开关窗动静大，移动、换页、选中只是小小的几粒；出错是另一种低声，好分辨。
// 小的几种现场合成，动静大的几种录成了文件（tools：录音效.cjs）。只在面板里响，「系统」页能关。
const heminiSound = (() => {
  const KEY = 'fort-theme-sound-v1'; let ctx = null, kit = null, low = null, last = 0, rest = 0, free = false;
  const isOn = () => { try { return W.localStorage.getItem(KEY) !== '0'; } catch { return true; } };
  // 声音都从这里出去：一路直达，一路进混响；高频统一压暗，几声叠在一起也不会炸
  const walls = new Map();   // 噪声和混响要一个点一个点地算，十来毫秒；同一种采样率算一次就够，大家共用
  function shell(c) {
    const rate = c.sampleRate, had = walls.get(rate); if (had) return had; const noise = c.createBuffer(1, rate, rate), n = noise.getChannelData(0); for (let i = 0, a = 0, b = 0; i < n.length; i++) { a = a * .82 + (Math.random() * 2 - 1) * .18; b = b * .6 + a * .4; n[i] = b * 3.2; }
    const size = Math.floor(rate * 1.15), hall = c.createBuffer(2, size, rate); for (let ch = 0; ch < 2; ch++) { const d = hall.getChannelData(ch); let a = 0; for (let i = 0; i < size; i++) { const t = i / size, k = .10 + .30 * (1 - t); a += ((Math.random() * 2 - 1) - a) * k; d[i] = i < rate * .011 ? 0 : a * (1 - t) ** 3.2; } }
    const len = Math.floor(rate * 1.9), hallB = c.createBuffer(2, len, rate); for (let ch = 0; ch < 2; ch++) { const d = hallB.getChannelData(ch); let a = 0; for (let i = 0; i < len; i++) { const t = i / len, k = .34 + .40 * (1 - t); a += ((Math.random() * 2 - 1) - a) * k; d[i] = i < rate * .014 ? 0 : a * (1 - t) ** 4 * Math.min(1, (i / rate - .014) / .02); } }
    const grit = c.createBuffer(1, rate, rate), q = grit.getChannelData(0); for (let i = 0, v = 0, left = 0; i < q.length; i++) { if (left-- <= 0) { v = Math.random() * 2 - 1; left = 3 + Math.floor(Math.random() * 7); } q[i] = v; }
    const made = { noise, hall, hallB, grit }; walls.set(rate, made); return made;
  }
  function room(c, dest) {
    const { noise, hall, hallB, grit } = shell(c), inn = c.createGain(), dark = c.createBiquadFilter(), hug = c.createDynamicsCompressor(), verb = c.createConvolver(), wet = c.createGain(), send = c.createGain(); dark.type = 'lowpass'; dark.frequency.value = 5600; dark.Q.value = .4; hug.threshold.value = -20; hug.ratio.value = 3; hug.attack.value = .004; hug.release.value = .16; verb.buffer = hall; wet.gain.value = .62;
    inn.connect(dark); send.connect(verb); verb.connect(wet); wet.connect(dark); dark.connect(hug); hug.connect(dest);
    // 玻璃和碎光单独走一路：不压暗，混响更亮更长，还带一份“被采样过”的噪声，听着像光在数字里碎开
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
  // 动静大的几种要搭一百多条线路、算两套混响，现合成会卡一下，还多占一百多兆内存。所以录成文件，用的时候直接放。
  // 文件在哪儿由外面告诉（tapes）：主题放在 sounds/ 里，设置面板夹在程序里。没有文件、或者浏览器解不开，就趁闲着现场录一份
  const TAKES = { open: 2.8, close: 2.6, window: 2.4, shut: 1.7, gather: 2.3, warp: 3.8, dive: 4.8, sense1: 1.3, sense2: 1.3, sense3: 1.3, sense4: 1.3, sense5: 1.8 }, takes = new Map(), quiet = () => new Promise(r => W.requestIdleCallback ? W.requestIdleCallback(r, { timeout: 1200 }) : W.setTimeout(r, 120));
  let tape = () => ''; const spread = n => n === 'sense' ? [1, 2, 3, 4, 5].map(i => n + i) : [n], takeOf = (n, v) => takes.get(n === 'sense' ? n + Math.max(1, Math.min(5, Math.round((v ?? 1) * 5))) : n);
  const busy = new Map(), record = name => { if (takes.has(name) || !ctx) return Promise.resolve(); if (!busy.has(name)) busy.set(name, load(name).catch(() => { }).finally(() => busy.delete(name))); return busy.get(name); };
  async function load(name) {
    const url = tape(name), c = ctx; if (url) try { const r = await W.fetch(url); if (r.ok) { takes.set(name, await c.decodeAudioData(await r.arrayBuffer())); return; } } catch { /* 解不开，下面现场录 */ }
    if (!W.OfflineAudioContext) return; await quiet(); if (ctx !== c) return; const rate = c.sampleRate, off = new W.OfflineAudioContext(2, Math.ceil(rate * TAKES[name]), rate), m = /^sense(\d)$/.exec(name); write(off, room(off, off.destination), m ? 'sense' : name, .004, m ? m[1] / 5 : undefined); takes.set(name, await off.startRendering());
  }
  function make() { if (ctx) return ctx; const Audio = W.AudioContext || W.webkitAudioContext; if (!Audio) return null; const c = ctx = new Audio(); low = c.createGain(); low.gain.value = .6; low.connect(c.destination); const seen = () => { if (c.state === 'running') free = true; }; c.addEventListener?.('statechange', seen); seen(); return ctx; }
  const live = () => kit ??= room(ctx, low);      // 零碎的小声音是现场合成的，第一次用到才搭线路
  const sleepSoon = () => { W.clearTimeout(rest); rest = W.setTimeout(() => ctx?.suspend?.(), 20000); };
  // 直接打开声音设备，页面会停一两百毫秒：浏览器要先把声音服务叫起来，页面只能干等。先问一句有哪些设备，让它自己在后台起来，再打开就只要一毫秒
  const rouse = async () => { try { if (W.navigator.mediaDevices?.enumerateDevices) await W.navigator.mediaDevices.enumerateDevices(); else { const a = new W.Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='); a.muted = true; a.play()?.catch?.(() => { }); await new Promise(r => W.setTimeout(r, 500)); } } catch { } };
  // 浏览器规定：没点过、没按过键的页面不许出声。所以先把设备备好、把声音读好，玩家头一下点下去就有声。
  // first 里的先准备，备好就返回；more 里的随后趁闲着准备
  let device = null; const start = () => device ??= rouse().then(() => { if (!make()) throw new Error('没有声音设备'); sleepSoon(); });
  async function arm(first = [], more = ['open', 'close', 'window', 'shut']) {
    if (!isOn()) return; try { await start(); await Promise.all(first.flatMap(spread).map(n => record(n))); } catch (err) { console.warn('Hemini 音效', err?.message); return; }
    (async () => { for (const n of more.flatMap(spread)) { await quiet(); if (!ctx) return; await record(n); } await quiet(); if (ctx) live(); })().catch(() => { });
  }
  const wake = () => { if (!ctx || !isOn()) return; if (ctx.state === 'suspended') ctx.resume(); sleepSoon(); };
  // 返回一个能中途收住的把手；from：从第几秒开始放（只有录好的能这样放）
  function play(name, v, from = 0) {
    if (!isOn()) return null; const now = W.performance.now(); if ((name === 'move' || name === 'step') && now - last < 45) return null; last = now; if (!ctx) { start().catch(() => { }); return null; }
    try { if (ctx.state === 'suspended') ctx.resume(); sleepSoon(); const b = takeOf(name, v), t = ctx.currentTime + .008, key = name === 'sense' ? spread(name)[0] : name; if (!b && key in TAKES && tape(key)) { record(name === 'sense' ? 'sense' + Math.max(1, Math.min(5, Math.round((v ?? 1) * 5))) : name).then(() => { if (takeOf(name, v) && W.performance.now() - now < 260) play(name, v, from); }); return null; } if (!b) { if (!from) write(ctx, live(), name, t + .004, v); return null; } const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; if (from) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .03); } s.connect(g); g.connect(low); s.start(t, from); return { stop(len = .1) { try { const n = ctx.currentTime; g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + len); s.stop(n + len + .02); } catch { } } }; } catch { return null; }
  }
  return { play, isOn, set(v) { try { W.localStorage.setItem(KEY, v ? '1' : '0'); } catch { } if (v) arm().then(() => play('on')); }, arm, wake, room, write, tapes(f) { tape = f; }, get locked() { return isOn() && !!ctx && !free; }, end() { W.clearTimeout(rest); try { ctx?.close(); } catch { } ctx = kit = low = device = null; free = false; takes.clear(); busy.clear(); } };
})();
// ── 下拉清单 ── 浏览器自带的下拉菜单长什么样由系统说了算，和界面不是一套。新版 Chrome、Edge 能用样式换掉（见各处的 ::picker(select)）；
// 换不掉的浏览器，还有输入框底下的候选清单，用这里自己画的。按键、滚动、点外面收起，都和系统的一样。手机上仍用系统的滚轮，更顺手。
const heminiPick = (() => {
  const styled = !!W.CSS?.supports?.('appearance', 'base-select'), LOOK = '.hm-pick{position:fixed;inset:auto;box-sizing:border-box;margin:0;padding:4px 0;border:0;overflow:hidden auto;overscroll-behavior:contain;scrollbar-width:thin;font-size:14.5px;line-height:1.45;color:var(--k-ink2);background:var(--k-bg);box-shadow:var(--k-drop),inset 0 0 0 1px var(--k-edge)}.hm-pick button{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:38px;margin:0;padding:6px 18px 6px 12px;border:0;border-radius:0;font:inherit;text-align:start;color:inherit;cursor:pointer;background:linear-gradient(var(--k-fill),var(--k-fill)) 0 0/0% 100% no-repeat;transition:background-size .22s cubic-bezier(.22,1,.36,1),color .1s}.hm-pick button::before{content:"";flex:none;width:8px;height:8px;background:currentColor;visibility:hidden}.hm-pick button[data-now]{color:var(--k-brass);font-weight:600}.hm-pick button[data-now]::before{visibility:visible}.hm-pick button[data-at]{background-size:100% 100%;color:var(--k-on)}.hm-pick button:disabled{opacity:.42;cursor:default}.hm-pick b{display:block;padding:8px 12px 3px 30px;font:500 13px/1.6 inherit;letter-spacing:.1em;color:var(--k-ink3)}';
  let live = null; const shut = quiet => { const l = live; live = null; l?.end(quiet); };
  // el 底下展开一张清单。items：{ v, t, off, head }；now 是眼下选着的；pick(v) 选中时叫
  function show(el, items, now, pick, look, typing) {
    shut(true); const root = el.getRootNode(), box = D.createElement('div'); box.className = 'hm-pick'; box.setAttribute('popover', 'manual'); box.setAttribute('role', 'listbox'); for (const [k, v] of Object.entries(look)) box.style.setProperty('--k-' + k, v); const st = D.createElement('style'); st.textContent = LOOK; box.append(st);
    const opts = []; for (const it of items) { if (it.head != null) { const b = D.createElement('b'); b.textContent = it.head; box.append(b); continue; } const b = D.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('role', 'option'); b.textContent = it.t; b.disabled = !!it.off; if (it.v === now) b.setAttribute('data-now', ''); b.onclick = () => { shut(true); heminiSound.play('pick'); pick(it.v); }; box.append(b); opts.push(b); }
    // 模态窗开着时，窗外的东西点不到：清单要挂在它里面
    (el.closest('dialog') || (root === D ? heminiLayer() : root)).append(box); try { box.showPopover(); } catch { box.removeAttribute('popover'); }
    const r = el.getBoundingClientRect(), low = W.innerHeight - r.bottom - 14, high = r.top - 14, up = low < 200 && high > low; box.style.minWidth = r.width + 'px'; box.style.maxWidth = Math.max(r.width, Math.min(460, W.innerWidth - 24)) + 'px'; box.style.maxHeight = Math.min(440, up ? high : low) + 'px'; const q = box.getBoundingClientRect(); box.style.left = Math.max(10, Math.min(W.innerWidth - q.width - 10, r.left)) + 'px'; if (up) box.style.bottom = W.innerHeight - r.top + 6 + 'px'; else box.style.top = r.bottom + 6 + 'px';
    if (!heminiFx.calm()) box.animate([{ opacity: 0, transform: `translateY(${up ? 8 : -8}px)` }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.22,1,.36,1)' });
    let at = opts.findIndex(b => b.hasAttribute('data-now')); const go = (i, see = true) => { opts[at]?.removeAttribute('data-at'); at = i; const b = opts[i]; if (!b) return; b.setAttribute('data-at', ''); if (see) b.scrollIntoView({ block: 'nearest' }); }, move = d => { for (let i = at < 0 && d < 0 ? 0 : at, n = opts.length; n--;) { i = (i + d + opts.length) % opts.length; if (!opts[i].disabled) return go(i); } }; if (!typing) { go(at); opts[at]?.scrollIntoView({ block: 'center' }); }
    box.addEventListener('pointermove', e => { const i = opts.indexOf(e.target.closest('button')); if (i >= 0 && i !== at && !opts[i].disabled) go(i, false); }); box.addEventListener('mousedown', e => e.preventDefault());
    let word = '', last = 0; const key = e => {
      if (e.isComposing) return; const k = e.key, take = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (k === 'Escape') { take(); return shut(); } if (k === 'Tab') return shut(true); if (k === 'ArrowDown' || k === 'ArrowUp') { take(); return move(k === 'ArrowDown' ? 1 : -1); } if (k === 'Enter' || !typing && k === ' ') { if (typing && at < 0) return shut(true); take(); return opts[at]?.click(); }
      if (typing) return; if (k === 'Home' || k === 'End') { take(); return go(k === 'Home' ? 0 : opts.length - 1); } if (k.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) { take(); const t = Date.now(); word = t - last < 700 ? word + k.toLowerCase() : k.toLowerCase(); last = t; const i = opts.findIndex((b, j) => !b.disabled && (word.length > 1 || j > at) && b.textContent.toLowerCase().startsWith(word)); go(i < 0 ? opts.findIndex(b => b.textContent.toLowerCase().startsWith(word)) : i); }
    };
    const out = e => { const p = e.composedPath(); if (!p.includes(box) && !(typing && p.includes(el))) { if (p.includes(el)) { e.preventDefault(); held = Date.now(); } shut(); } }, roll = e => { if (!e.composedPath().includes(box)) shut(); }, gone = () => shut(true);
    W.addEventListener('keydown', key, true); W.addEventListener('pointerdown', out, true); W.addEventListener('scroll', roll, true); W.addEventListener('resize', gone); el.setAttribute('aria-expanded', 'true');
    live = { el, end(quiet) { W.removeEventListener('keydown', key, true); W.removeEventListener('pointerdown', out, true); W.removeEventListener('scroll', roll, true); W.removeEventListener('resize', gone); el.removeAttribute('aria-expanded'); if (quiet || heminiFx.calm()) return box.remove(); box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110 }).finished.then(() => box.remove(), () => box.remove()); } };
  }
  let held = 0;
  const ask = (sel, look) => { const items = []; for (const n of sel.children) { if (n.nodeName === 'OPTGROUP') { items.push({ head: n.label }); for (const o of n.children) if (!o.hidden) items.push({ v: o.value, t: o.label || o.textContent, off: o.disabled || n.disabled }); } else if (n.nodeName === 'OPTION' && !n.hidden) items.push({ v: n.value, t: n.label || n.textContent, off: n.disabled }); } show(sel, items, sel.value, v => { sel.focus({ preventScroll: true }); if (sel.value === v) return; sel.value = v; for (const t of ['input', 'change']) sel.dispatchEvent(new W.Event(t, { bubbles: true, composed: true })); }, look()); };
  // 看住 root 里的下拉和候选输入框。scope(el) 说归不归我们管；covered(el) 说这一个下拉样式表已经换过了，不用再画；look() 给颜色
  function watch(root, { look, scope = () => true, covered = () => styled } = {}) {
    const fine = W.matchMedia?.('(hover: hover) and (pointer: fine)').matches, mine = e => { const s = e.target; return s?.nodeName === 'SELECT' && !s.multiple && s.size < 2 && !s.disabled && scope(s) && !covered(s) ? s : null; }, offs = [], on = (t, f) => { root.addEventListener(t, f, true); offs.push(() => root.removeEventListener(t, f, true)); }; if (!fine) return () => { };
    {
      on('mousedown', e => { const s = e.button === 0 && mine(e); if (!s) return; e.preventDefault(); s.focus({ preventScroll: true }); if (Date.now() - held > 300) setTimeout(() => ask(s, look), 0); });
      on('keydown', e => { const s = mine(e); if (!s || live || e.metaKey || e.ctrlKey) return; if ([' ', 'Enter', 'F4'].includes(e.key) || /^Arrow(Up|Down)$/.test(e.key) && (e.altKey || /Mac/.test(W.navigator.platform))) { e.preventDefault(); ask(s, look); } });
    }
    // 输入框的候选清单：没有办法用样式改，一律换成自己的。把 list 记号先收起来，浏览器就不会再弹它那一张
    const lists = new Map(), hint = i => { const box = D.getElementById(lists.get(i)); if (!box) return; const w = i.value.trim().toLowerCase(), all = [...box.querySelectorAll('option')].map(o => ({ v: o.value, t: o.label && o.label !== o.value ? `${o.value}　${o.label}` : o.value })).filter(o => o.v), hit = w && !all.some(o => o.v.toLowerCase() === w) ? all.filter(o => o.t.toLowerCase().includes(w)) : all; if (!hit.length) return shut(true); show(i, hit.slice(0, 300), i.value, v => { i.value = v; for (const t of ['input', 'change']) i.dispatchEvent(new W.Event(t, { bubbles: true, composed: true })); i.focus({ preventScroll: true }); shut(true); }, look(), true); };
    on('focusin', e => { const i = e.target; if (i?.nodeName === 'INPUT' && i.hasAttribute('list') && scope(i)) { lists.set(i, i.getAttribute('list')); i.removeAttribute('list'); } if (lists.has(i) && !live) hint(i); }); on('input', e => { if (e.isTrusted && lists.has(e.target)) hint(e.target); }); on('click', e => { if (lists.has(e.target) && !live) hint(e.target); }); on('focusout', e => { if (live?.el === e.target && lists.has(e.target)) shut(); });
    return () => { shut(true); offs.forEach(f => f()); for (const [i, id] of lists) if (!i.hasAttribute('list')) i.setAttribute('list', id); lists.clear(); };
  }
  // 我们自己窗里的颜色
  const tint = () => ({ bg: 'var(--pop)', ink2: 'var(--ink2)', ink3: 'var(--ink3)', fill: 'var(--fill)', on: 'var(--on-fill)', brass: 'var(--brass)', edge: 'var(--edge)', drop: 'var(--drop)' });
  return { watch, show, shut, tint, get open() { return !!live; }, styled };
})();
// ── 气泡引导 ── 圈住界面上的一处，讲一两句，带着做一个小动作，做完肯定一句，再往下走。
// 设置面板自己的引导步骤多、还要改设置，单独写在 panel-guide.js；聊天底栏和创意工坊用这一份，外观是同一套（coach.css）。酒馆拓展包第一次使用的小教程也用它。
const heminiCoach = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), LOGO = '<svg class="glyph" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M16 3 27 16 16 29 5 16ZM16 9.5 21.5 16 16 22.5 10.5 16Z"/></svg>';
  const near = r => r && r.width > 4 && r.height > 4 ? r : null, rectOf = x => { const l = (Array.isArray(x) ? x : [x]).map(e => near(e?.getBoundingClientRect ? e.getBoundingClientRect() : e)).filter(Boolean); return l.length ? { left: Math.min(...l.map(r => r.left)), top: Math.min(...l.map(r => r.top)), right: Math.max(...l.map(r => r.right)), bottom: Math.max(...l.map(r => r.bottom)) } : null; };
  // root：铺满屏幕的一层。steps：和 words.steps 一一对应，at 圈哪里、tap 点哪里、ok 做到了没有、enter 进到这一步先准备什么
  function run({ root, steps, words, onEnd }) {
    const mk = c => { const e = D.createElement('div'); e.className = c; root.append(e); return e; }, spot = mk('co-spot'), ring = mk('co-ring'), tap = mk('co-tap'), bub = mk('co-bub'), all = [spot, ring, tap, bub], n = steps.length;
    const seat = D.activeElement; let i = 0, won = false, box = null, raf = 0, timer = 0, over = false; bub.setAttribute('role', 'dialog'); bub.tabIndex = -1; ring.setAttribute('aria-hidden', 'true'); tap.setAttribute('aria-hidden', 'true');
    const btn = (a, t, c) => '<button type="button" class="' + c + '" data-coach="' + a + '">' + t + '</button>';
    function go(k) { clearTimeout(timer); i = Math.max(0, k); won = false; if (i < n) try { steps[i].enter?.(); } catch { } draw(true); }
    function draw(fresh) {
      const last = i >= n, t = last ? words.done : words.steps[i], bars = '<div class="co-b-bar" aria-hidden="true">' + steps.map((_, k) => '<i' + (k < i || (k === i && (won || !t.task)) ? ' data-ok' : k === i ? ' data-now' : '') + '></i>').join('') + '</div>'; bub.toggleAttribute('data-mid', last); bub.toggleAttribute('data-won', won); bub.setAttribute('aria-label', t.title);
      bub.innerHTML = '<div class="co-b-in">' + (last ? '<div class="co-b-disc" aria-hidden="true"><i></i><i></i><i></i>' + LOGO + '</div><h3>' + esc(t.title) + '</h3>' : '<div class="co-b-hd"><b>' + String(i + 1).padStart(2, '0') + '</b><h3>' + esc(t.title) + '</h3></div>' + bars) + '<p class="co-b-t">' + esc(t.text) + '</p>' + (!last && t.task ? '<div class="co-b-task"' + (won ? ' data-ok' : '') + '><i aria-hidden="true"></i><p>' + esc(won ? t.good : t.task) + '</p></div>' : '') + '</div><div class="co-b-foot">' +
        (last ? btn('end', '完成', 'co-b-go') : (i ? btn('back', '上一步', 'co-b-b') : '<span></span>') + (t.task && !won ? btn('next', '跳过', 'co-b-b') : btn('next', '下一步', 'co-b-go'))) + '</div>' + (last ? '' : '<button type="button" class="co-b-x" data-coach="stop" aria-label="退出引导" title="退出引导"></button>');
      if (fresh && !heminiFx.calm()) for (const e of [bub, ring]) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } place();
      // 键盘跟到气泡上：不然按回车，按的是后面那一页，会直接进存档，甚至发一条空消息出去
      (bub.querySelector('.co-b-go') || bub).focus({ preventScroll: true });
    }
    function check() { const s = steps[i]; if (won || !s?.ok || !words.steps[i]?.task) return; let v = false; try { v = !!s.ok(); } catch { } if (!v) return; won = true; heminiSound.play('win'); draw(); timer = setTimeout(() => { if (!over && won) go(i + 1); }, 1500); }
    function place() {
      const VW = root.clientWidth || W.innerWidth, VH = root.clientHeight || W.innerHeight, s = steps[i]; let raw = null; try { raw = s && rectOf(s.at?.()); } catch { }
      const w = bub.offsetWidth, h = bub.offsetHeight, hold = (v, a, b) => Math.min(b, Math.max(a, v)); if (!raw) { spot.style.clipPath = ''; ring.hidden = tap.hidden = true; box = null; bub.style.transform = 'translate(' + Math.round((VW - w) / 2) + 'px,' + Math.round((VH - h) / 2) + 'px)'; return; }
      const pad = s.pad ?? 8, goal = { left: Math.max(4, raw.left - pad), top: Math.max(4, raw.top - pad), right: Math.min(VW - 4, raw.right + pad), bottom: Math.min(VH - 4, raw.bottom + pad) }, k = box && !heminiFx.calm() ? .22 : 1, r = {}; for (const q of ['left', 'top', 'right', 'bottom']) r[q] = box ? box[q] + (goal[q] - box[q]) * k : goal[q]; box = r;
      const f = v => v.toFixed(1); ring.hidden = false; spot.style.clipPath = 'path(evenodd,"M0 0H' + VW + 'V' + VH + 'H0ZM' + f(r.left) + ' ' + f(r.top) + 'H' + f(r.right) + 'V' + f(r.bottom) + 'H' + f(r.left) + 'Z")'; ring.style.cssText = 'left:' + f(r.left) + 'px;top:' + f(r.top) + 'px;width:' + f(r.right - r.left) + 'px;height:' + f(r.bottom - r.top) + 'px';
      const hot = !won && near(s.tap?.()?.getBoundingClientRect?.()); tap.hidden = !hot; if (hot) tap.style.transform = 'translate(' + Math.round(hot.left + hot.width / 2) + 'px,' + Math.round(hot.top + hot.height / 2) + 'px)';
      const gap = VH <= 480 ? 14 : VW < 760 ? 18 : 30, room = { right: VW - goal.right - gap - w, left: goal.left - gap - w, bottom: VH - goal.bottom - gap - h, top: goal.top - gap - h }, side = [s.side, 'top', 'bottom', 'right', 'left'].find(x => x && room[x] >= 8) || (VH <= 480 ? (room.right > room.left ? 'right' : 'left') : 'top'), cx = (goal.left + goal.right) / 2, cy = (goal.top + goal.bottom) / 2;
      bub.style.transform = 'translate(' + Math.round(hold(side === 'right' ? goal.right + gap : side === 'left' ? goal.left - gap - w : cx - w / 2, VH <= 480 ? 8 : 12, VW - w - (VH <= 480 ? 8 : 12))) + 'px,' + Math.round(hold(side === 'bottom' ? goal.bottom + gap : side === 'top' ? goal.top - gap - h : cy - Math.min(h / 2, 84), VH <= 480 ? 8 : 12, VH - h - (VH <= 480 ? 8 : 12))) + 'px)';
    }
    let beat = 0; const loop = () => { if (over) return; if (!(beat++ % 6)) check(); place(); raf = W.requestAnimationFrame(loop); };
    function stop(done) { if (over) return; over = true; clearTimeout(timer); W.cancelAnimationFrame(raf); const mine = all.some(e => e.contains(root.getRootNode().activeElement)); all.forEach(e => e.remove()); if (mine && seat?.isConnected && seat !== D.body) seat.focus({ preventScroll: true }); onEnd?.(!!done, i); }
    bub.addEventListener('click', e => { const a = e.target.closest('[data-coach]')?.dataset.coach; if (!a) return; e.stopPropagation(); if (a === 'stop') { heminiSound.play('pick'); return stop(); } if (a === 'end') { heminiSound.play('win'); return stop(true); } heminiSound.play('page'); go(a === 'back' ? i - 1 : i + 1); });
    spot.addEventListener('click', e => e.stopPropagation()); go(0); raf = W.requestAnimationFrame(loop);
    return { stop, get step() { return i; } };
  }
  return { run };
})();


return{fx:heminiFx,form:heminiForm,holo:heminiHolo,sound:heminiSound,layer:heminiLayer,lists:heminiPick,lean:heminiLean,coach:heminiCoach,coachCss:COACH_CSS,tapNow,seatNow,sitBack,stage:heminiStage};})();
// ═══ ui/dive.js
const $ui_dive=(()=>{const { calm, mark }=$ui_motion;const { form, sound }=$shared_fx;// 潜入：打开酒馆时的加载画面。身后是飞行的光柱（world-dive.js 画），这里管正中的标志和五样感官的校准。
// 五样都对应真事：视觉＝场景就绪，听觉＝音效就绪，语言＝设置读完，记忆＝角色读完，触觉＝酒馆的程序都装好。
// 冲过去的那一段和收尾同时进行：酒馆一装好就起飞，主题趁飞的这一会儿装上整套界面，标题画面在幕后完整画好了才开门，不让人干等，也不会半截冒出来。



const I = s => `<svg viewBox="0 0 32 32" aria-hidden="true">${s}</svg>`, P = d => `<path d="${d}"/>`;
const SENSE = [
  ['eye', '视觉', I(P('M3.5 16Q16 5 28.5 16Q16 27 3.5 16Z') + '<circle cx="16" cy="16" r="4"/>')],
  ['ear', '听觉', I(P('M5.5 13.5V18.5M10.7 9.5V22.5M16 5V27M21.3 9.5V22.5M26.5 13.5V18.5'))],
  ['hand', '触觉', I('<circle cx="16" cy="17" r="2.6" class="f"/>' + P('M10.7 22.3A7.5 7.5 0 1 1 21.3 22.3M6.8 26.2A13 13 0 1 1 25.2 26.2'))],
  ['mind', '记忆', I(P('M11 4H21L27 10V22L21 28H11L5 22V10ZM11 4 12.6 9H19.4L21 4M27 10 22.4 12.4V19.6L27 22M21 28 19.4 23H12.6L11 28M5 22 9.6 19.6V12.4L5 10'))],
  ['voice', '语言', I(P('M4.5 6H27.5V21.5H15.5L9 27V21.5H4.5ZM10 11.5H22M10 16H18'))]
];
function mountDive(bin, opts, ui) {
  const sea = document.getElementById('preloader'), card = document.querySelector('#loader.splash-screen'); let lift, touch; const open = new Promise(r => { lift = r; }), landed = new Promise(r => { touch = r; });
  // 不是开机（比如中途换成这套主题）：不播，也不等
  if (!sea || !card || !ui.world) { lift(); touch(); return { open, landed, playing: false, begin() {}, shown() {} }; }
  const me = { open, landed, playing: true, begin, shown }, ctx = () => SillyTavern.getContext(), { eventSource: es, eventTypes: ev } = ctx(), box = document.createElement('div'); box.id = 'fort-dive'; if (opts.day) box.className = 'day';
  box.innerHTML = `<div class="core"><i></i><b class="logo"></b></div><ol>${SENSE.map(([k, n, s]) => `<li data-s="${k}">${s}<b>${n}</b><em></em></li>`).join('')}</ol><p role="status"><span>正在同步感官</span></p>`;
  document.body.append(bin.node(box)); mark('diving'); const say = box.querySelector('p span'), li = k => box.querySelector(`[data-s="${k}"]`), plain = () => calm() || ui.world.flat;
  let born = 0, begun = false, ready = false, flying = false, over = false, up = 0, wait = 0; const got = new Set(), line = []; ui.world.ready.then(ok => { if (!ok || over || calm()) return; ui.world.go('dive', { do: 'start' }); box.classList.add('live'); });
  // 画背景的线程半路断了、换到页面里画：还没起飞就从头接着亮，已经在飞就直接落地，不让人干等
  bin.add(ui.world.on('again', () => { if (over || calm()) return; if (flying) return land(); if (!box.classList.contains('live')) return; ui.world.go('dive', { do: 'start' }); ui.world.go('dive', { do: 'progress', p: up / SENSE.length }); }));
  // 一样一样亮：就算同时就绪，也隔一小拍，看得清、听得清。起飞以后剩下的跟着快快亮完，不耽误起飞
  function ok(k) { if (got.has(k) || over) return; got.add(k); line.push(k); if (!wait) pump(); }
  function pump() { wait = 0; if (!line.length || over) return; const e = li(line.shift()); e.classList.add('on'); e.querySelector('em').textContent = '正常'; up++; sound.play('sense', up / SENSE.length); ui.world.go('dive', { do: 'progress', p: up / SENSE.length }); wait = setTimeout(pump, flying ? 55 : 130); }
  // ── 起飞 ── 设置和扩展都读完了。界面这时还没画好，所以先飞着，画好了（shown）门才开
  function begin() { if (begun || over) return; begun = true; for (const [k] of SENSE) ok(k); say.textContent = '同步完成'; if (sound.locked && !touched && !navigator.userActivation?.hasBeenActive && !plain()) return gate(); fly(); }
  // 浏览器不许没点过的页面出声。声音还锁着，就在门口停一下：点一下或按任意键再冲进去，从第一声起就听得到。允许直接出声的电脑上不停
  let waiting = false, touched = false; function gate() { waiting = true; box.classList.add('gate'); const eye = setInterval(() => { if (over || flying) return clearInterval(eye); if (sound.locked) return; clearInterval(eye); fly(); }, 200); bin.add(() => clearInterval(eye)); say.textContent = matchMedia('(hover: hover)').matches ? '点击任意处，或按任意键进入' : '轻触屏幕进入'; }
  let late = false, roar = null; function fly() {
    if (flying || over) return; flying = true; waiting = false; box.classList.remove('gate'); sea.remove(); if (plain()) return void (ready && land()); box.classList.add('go'); roar = sound.play('dive'); born = performance.now(); const t = setTimeout(land, 12000), W = ui.world;
    // 门没能按时开：声音先收住，等开门的时候从那一刻接着放，画面和声音一直对得上
    W.once('held').then(() => { late = true; roar?.stop?.(.16); }); W.once('open').then(() => { if (late) sound.play('dive', 0, .70); }); W.once('landed').then(() => { clearTimeout(t); land(); }); W.go('dive', { do: 'go', hold: true }); if (ready) appoint();
  }
  // 门什么时候开，三方提前约好同一个时刻：背景到点开门，玻璃到点飞来，界面的动画到点淡出来。那一刻主线程再忙，画面也照样往下走。
  // 画布这时就退到后面去：前面的东西都还没到出场的时刻，看不见
  function appoint() { const at = performance.timeOrigin + Math.max(performance.now() + 120, born + 720); ui.world.go('dive', { do: 'free', at }); mark('diving', false); lift(at); }
  // 幕后的画面已经完整画好了
  function shown() { if (ready) return; ready = true; if (!flying || over) return; if (plain()) land(); else appoint(); }
  let down = false; function land() { if (down) return; down = over = true; lift(); touch(); sea.remove(); ui.world.go('dive', { do: 'skip' }); mark('diving', false); me.playing = false; box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: plain() ? 420 : 160, fill: 'both' }).finished.then(() => box.remove(), () => box.remove()); for (const [k, fn] of skip) removeEventListener(k, fn, true); }
  // ── 五样感官 ── 酒馆的 once 会在里面包一层，摘不掉，所以自己包
  const once = (n, fn) => { if (!n) return; const f = () => { es.removeListener(n, f); fn(); }; es.on(n, f); bin.add(() => es.removeListener(n, f)); };
  ui.world.once('plate').then(() => ok('eye')); once(ev.SETTINGS_LOADED, () => ok('voice')); const poll = setInterval(() => { if (over || begun) return clearInterval(poll); if (ctx().characters?.length) { clearInterval(poll); ok('mind'); } }, 250); bin.add(() => clearInterval(poll));
  // 声音设备、录好的音效、画玻璃和投影的后台线程，等加载画面亮出来以后再准备
  setTimeout(() => { if (!over && !plain()) form.stand(true); }, 60);
  setTimeout(() => { if (!over) sound.arm(['dive', 'sense'], ['open', 'close', 'warp', 'gather', 'window', 'shut']).then(() => ok('ear')); }, 160);
  once(ev.APP_READY, () => { begin(); setTimeout(shown, 2600); });
  // 点一下或按任意键：声音先解锁；停在门口的就冲进去，画面已经好了还在飞的直接到
  const skip = ['pointerdown', 'keydown'].map(k => [k, e => { if (/^(F\d+|Meta|Control|Alt|Shift|CapsLock)$/.test(e.key || '') || e.metaKey || e.ctrlKey) return; touched = true; sound.wake(); if (down || !waiting && !(flying && ready)) return; e.preventDefault(); e.stopPropagation(); if (waiting) fly(); else land(); }]); for (const [k, fn] of skip) addEventListener(k, fn, true);
  bin.add(() => { over = true; clearTimeout(wait); land(); }); const slow = () => { if (down) return; if (waiting) return void setTimeout(slow, 5000); land(); }; setTimeout(slow, 60000);
  return me;
}

return{mountDive};})();
// ═══ ui/icons.js
const $ui_icons=(()=>{// 顶栏九枚、输入栏六枚图标。形状沿用酒馆原来的意思（滑杆、插头、字母 A、书、齿轮、画框、方块、衣架、人像），
// 分两种颜色：主体是墨线，会动的那一小块是铜（class="k"）。
const w = (n, s) => `<svg class="fort-ico i-${n}" viewBox="0 0 32 32" aria-hidden="true">${s}</svg>`;
const p = (d, c = '') => `<path d="${d}"${c ? ` class="${c}"` : ''}/>`;
const box = (x, y, c, s = 5.4) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" class="${c}"/>`;
const NAV = {
  sliders: w('sliders', p('M4 8.5H28M4 16H28M4 23.5H28') + box(9, 5.8, 'k f a') + box(18.6, 13.3, 'k f b') + box(6.6, 20.8, 'k f c')),
  plug: w('plug', `<g class="g">${p('M8 10.5H24V15Q24 22.5 16 22.5Q8 22.5 8 15Z')}${p('M16 22.5V29')}${p('M12 4V10.5M20 4V10.5', 'k')}</g>`),
  format: w('format', p('M7.4 23 16 4.6 24.6 23') + p('M10.7 16.4H21.3', 'bar') + p('M4 27.8H28', 'k base')),
  book: w('book', p('M16 27.5Q9.4 22.8 3 24.6V6.4Q10 4.6 16 10Q22 4.6 29 6.4V24.6Q22.6 22.8 16 27.5V10') + p('M7 11.6 12 13.4M7 16.6 12 18.4', 'k l') + p('M20 13.4 25 11.6M20 18.4 25 16.6', 'k r') + p('M16 10Q22 4.6 29 6.4V24.6Q22.6 22.8 16 27.5Z', 'leaf')),
  gear: w('gear', `<g class="g">${p('M16 6.8A9.2 9.2 0 1 0 16.01 6.8M16 2.8V6.8M16 25.2V29.2M2.8 16H6.8M25.2 16H29.2M6.66 6.66 9.5 9.5M22.5 22.5 25.34 25.34M6.66 25.34 9.5 22.5M22.5 9.5 25.34 6.66')}</g>` + p('M16 12.2A3.8 3.8 0 1 0 16.01 12.2', 'k')),
  scene: w('scene', `<clipPath id="fort-sky"><path d="M3 6H29V19H3Z"/></clipPath>` + p('M3 6H29V26H3ZM3 19H29M8 22.6H24') + `<g clip-path="url(#fort-sky)">${p('M10.4 19A5.6 5.6 0 0 1 21.6 19A5.6 5.6 0 0 1 10.4 19', 'k sun')}</g>`),
  modules: w('modules', p('M5 5H14V14H5Z', 'a') + p('M18 5H27V14H18Z', 'b') + p('M5 18H14V27H5Z', 'c') + p('M22.5 17.6V27.4M17.6 22.5H27.4', 'k plus')),
  persona: w('persona', `<g class="g">${p('M16 10.4C16 7.6 20 8.4 20 5.4 20 1.6 12 1.6 12 5.4', 'k')}${p('M16 10.4 2.6 21Q.8 24 4 24H28Q31.2 24 29.4 21Z')}${p('M10.4 15.6Q16 19.4 21.6 15.6')}</g>`),
  people: w('people', `<g class="g">${p('M12 20V18C5.4 10.4 10 4 16 4S26.6 10.4 20 18V20')}</g>` + p('M4 28Q4.4 22.6 12 20L16 24.6 20 20Q27.6 22.6 28 28Z') + p('M9.4 28H22.6', 'k')),
};
const BAR = {
  menu: w('menu', p('M5 9H27', 'a') + p('M5 16H20', 'k b') + p('M5 23H27', 'c')),
  wand: w('wand', p('M5 27 18.6 13.4') + `<path class="k f star" d="M23 3Q23.7 8.3 29 9 23.7 9.7 23 15 22.3 9.7 17 9 22.3 8.3 23 3Z"/>`),
  send: w('send', `<g class="g">${p('M2.6 14 29 3 20 29 14 18ZM14 18 29 3')}</g>`),
  cont: w('cont', p('M3 16H22M15.4 9.4 22 16 15.4 22.6', 'g') + p('M28 7V25', 'k')),
  quill: w('quill', p('M6 26 8 19 22 5 27 10 13 24ZM18 9 23 14', 'g') + p('M4 29H28', 'k')),
  stop: w('stop', `<rect x="8.5" y="8.5" width="15" height="15" class="f"/>`),
};

return{NAV,BAR};})();
// ═══ ui/hints.js
const $ui_hints=(()=>{// 说明文字。酒馆的说明写在 title 里，中文界面下大多有译文；少数控件忘了写翻译键、或译文里没有这一句，就会冒出一长串英文。
// 这里按顺序找：译文库里有没有这句 → 控件自己的中文名 → 很短的英文（文件名、模型名、按钮名）原样留着 → 长英文找不到中文名，就不显示。
const HAN = /[\u3400-\u9fff]/, SKIP = 'input,select,textarea,option,button,.menu_button,.inline-drawer-icon,.fa-solid,.fa-regular';
const clean = s => (s || '').replace(/\s+/g, ' ').trim();
const tr = s => { try { return SillyTavern.getContext().translate?.(s) ?? s; } catch { return s; } };
let zh = false; const chinese = () => zh ||= HAN.test(tr('Cancel'));      // 换语言酒馆会整页重来，问一次就够；日文、韩文界面不归这里管
// 库里的写法和控件上的常差一点点：开头大小写、句尾的冒号句号
function translated(raw) { const s = clean(raw); if (!s || HAN.test(s) || !chinese()) return ''; for (const k of [raw, s, s[0].toUpperCase() + s.slice(1), s.replace(/[:.]$/, ''), s + '.']) { const v = tr(k); if (HAN.test(v)) return v; } return ''; }
const text = e => { let s = ''; for (const n of e.childNodes) s += n.nodeType === 3 ? n.data : n.nodeType === 1 && !n.matches(SKIP) ? ' ' + text(n) : ''; return s; }, named = e => { const s = e ? clean(text(e)).replace(/[:：]$/, '') : ''; return HAN.test(s) && s.length <= 24 ? s : ''; };
// 控件叫什么：先看它自己写着的字，再看管它的那个标签，再往外找两三层。自己写着英文名的、只画着图标的按钮，都不往外找：旁边写的是别人的名字
function nameOf(el) {
  const own = named(el), mine = clean(text(el)); if (own || mine && !HAN.test(mine) || el.matches('button,a,.menu_button,.interactable,.jg-button,[role=button]')) return own;
  let n = named(el.closest('label')) || el.id && named(document.querySelector(`label[for="${CSS.escape(el.id)}"]`)); for (let e = el.parentElement, i = 0; !n && e && i < 3 && !e.matches('.drawer-content,.inline-drawer-content'); e = e.parentElement, i++) n = named(e); return n || '';
}
function wording(el, raw) {
  const s = clean(raw); if (!s || HAN.test(s) || !chinese()) return s; const t = translated(raw) || nameOf(el); if (t) return clean(t);
  return s.length <= 40 && s.split(' ').length <= 5 || /\.\w{2,5}$/.test(s) || s === clean(el.textContent) ? s : '';
}

return{clean,translated,wording};})();
// ═══ ui/menu.js
const $ui_menu=(()=>{const { NAV }=$ui_icons;const { calm, edges, mark, still }=$ui_motion;const { form, fx, sound, tapNow, seatNow, sitBack }=$shared_fx;const { wording }=$ui_hints;// 顶栏和系统菜单。酒馆原来的九个抽屉照旧由酒馆自己开关，这里只认它们的状态：
// 有哪个抽屉开着、又没被钉在旁边，就把大窗在它的图标底下展开；全关上，窗就碎成光。图标一直留在顶上。





const PAGES = {
  'ai-config-button': ['sliders', '参数'], 'sys-settings-button': ['plug', '接口'], 'advanced-formatting-button': ['format', '格式'], 'WI-SP-button': ['book', '世界书'], 'user-settings-button': ['gear', '设置'],
  'backgrounds-button': ['scene', '背景'], 'extensions-settings-button': ['modules', '扩展'], 'persona-management-button': ['persona', '人设'], 'rightNavHolder': ['people', '角色'],
};

function mountMenu(bin, opts, ui) {
  const holder = document.getElementById('top-settings-holder'), root = document.documentElement; if (!holder) return null;
  const mk = (tag, id, html = '') => { const e = document.createElement(tag); if (id) e.id = id; e.innerHTML = html; return e; };
  const beam = bin.node(mk('i', 'fort-beam')), menu = bin.node(mk('div', 'fort-menu', `<div class="veil"></div><section class="frame fort-win"><header class="fort-bar"><h2><i></i><span></span></h2><div class="side"></div></header><footer class="foot"><div class="tip" role="status"></div><div class="keys" aria-hidden="true"><span><kbd>1 – 9</kbd>切换</span><span><kbd>/</kbd>搜索</span><span><kbd>Esc</kbd>关闭</span></div></footer></section><div class="tools"><button type="button" class="fort-x" aria-label="关闭菜单"></button></div>`));
  beam.setAttribute('aria-hidden', 'true'); document.body.append(beam, menu); const frame = menu.querySelector('.frame'), title = menu.querySelector('h2'), panelOf = c => c.el.querySelector(':scope > .drawer-content');
  let cells = [], cur = null, was = '', wait = 0, forming = 0, many = 0; const subs = new Set(), side = menu.querySelector('.side'), PINS = { 'left-nav-panel': 'lm_button_panel_pin', 'right-nav-panel': 'rm_button_panel_pin' };

  function scan() {
    const all = [...holder.querySelectorAll(':scope > .drawer')].filter(e => { const t = e.querySelector('.drawer-toggle'); return t && e.style.display !== 'none' && !e.hidden; }), order = Object.keys(PAGES), rank = e => { const i = order.indexOf(e.id); return i < 0 ? 50 : i; };
    cells = all.sort((a, b) => rank(a) - rank(b)).map((el, i) => {
      const toggle = el.querySelector('.drawer-toggle'), icon = el.querySelector('.drawer-icon'), k = PAGES[el.id]; el.style.setProperty('--i', i); bin.add(() => el.style.removeProperty('--i'));
      if (icon && k && !icon.querySelector('.fort-ico')) { icon.insertAdjacentHTML('afterbegin', NAV[k[0]]); const svg = icon.firstElementChild; icon.classList.add('fort-drawn'); bin.add(() => { svg.remove(); icon.classList.remove('fort-drawn'); }); }
      const name = k?.[1] || icon?.getAttribute('title') || toggle.getAttribute('title') || '更多'; if (!toggle.querySelector('.fort-name')) { const n = mk('span', '', ''); n.className = 'fort-name'; n.textContent = name; toggle.append(bin.node(n)); } return { el, toggle, icon, name, i };
    });
    if (many !== cells.length) { many = cells.length; root.style.setProperty('--fort-n', Math.max(1, many)); } mark('wide', innerWidth > 1000);
  }
  const wide = () => true, isOpen = c => panelOf(c)?.classList.contains('openDrawer'), docked = c => innerWidth > 1000 && !!panelOf(c)?.classList.contains('pinnedOpen');      // 窄屏上没有地方停靠
  const rectOf = () => frame.getBoundingClientRect(), tone = () => ({ light: opts.day, hoop: opts.day ? [222, 138, 14] : [240, 176, 83] });

  function name(c) { title.children[0].textContent = String(c.i + 1).padStart(2, '0'); title.children[1].textContent = c.name; }
  const aim = (r, b) => frame.style.setProperty('--fort-at', Math.max(16, Math.min(r.width - 16, b.left + b.width / 2 - r.left)).toFixed(1) + 'px'), label = c => { name(c); aim(rectOf(), c.toggle.getBoundingClientRect()); };
  // 该改的先一次改完，再一次量齐。量一次，浏览器就得把改过的地方算一遍；边改边量，就要算好几遍
  let seat = null;
  function open(c) {
    seat = seatNow(); cur = c; was = c.el.id; mark('menu'); still('menu', true); name(c); for (const f of subs) f(c);
    const p = panelOf(c), all = rectOf(), b = c.toggle.getBoundingClientRect(), q = p.getBoundingClientRect(), r = ui.library?.wall(all) || all, tap = tapNow(1200), from = tap || { x: b.left + b.width / 2, y: b.top + b.height / 2 }; aim(all, b); if (calm()) return;
    menu.style.setProperty('--ox', from.x + 'px'); menu.style.setProperty('--oy', from.y + 'px'); frame.style.setProperty('--wx', from.x - r.left + 'px'); frame.style.setProperty('--wy', from.y - r.top + 'px'); p.style.setProperty('--wx', from.x - q.left + 'px'); p.style.setProperty('--wy', from.y - q.top + 'px');
    mark('form'); const mine = forming = {}; form.settle(frame, 1250, () => { if (forming === mine) mark('form', false); }); sound.play('open');
    // 一道光从图标落下来，窗沿着它展开
    form.along(frame.getAnimations().find(a => a.animationName === 'fort-dim'), { panes: [[[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]]], from, thread: { x: b.left + b.width / 2, top: b.bottom, bottom: r.bottom }, ...tone() }, [menu, p]);
  }
  // 角色页只有右半扇窗，左边直接看见浮城。从别的页换过来、换回去，窗和背后的暗幕都要变形状：换之前照一份样子，盖在原处淡着换，不硬切
  const veil = menu.querySelector('.veil'), LOOK = ['backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat', 'boxShadow', 'backdropFilter'], FADE = { duration: 300, easing: 'cubic-bezier(.3,0,.3,1)', fill: 'both' };
  function snap() { const half = marked('lib') && marked('live') && !marked('flat'), g = getComputedStyle(frame, half ? '::after' : null), v = getComputedStyle(veil), r = rectOf(), cut = half ? parseFloat(g.left) || 0 : 0, take = c => Object.fromEntries(LOOK.map(k => [k, c[k]])); return { half, glass: { ...take(g), left: r.left + cut + 'px', top: r.top + 'px', width: r.width - cut + 'px', height: r.height + 'px' }, veil: { ...take(v), inset: '0' } }; }
  const shade = look => { const e = mk('i', '', ''); e.className = 'shade'; Object.assign(e.style, look); frame.before(e); return e; };
  let shades = [], shifting = 0; const unshade = () => { for (const e of shades) e.remove(); shades = []; for (const e of [frame, veil]) e.removeAttribute('data-shift'); };
  function shift(old) {
    unshade(); const now = snap(); if (old.half === now.half || !!marked('slow')) return; const mine = ++shifting, end = () => { if (mine === shifting) unshade(); }, out = [{ opacity: 1 }, { opacity: 0 }], into = [{ opacity: 0 }, { opacity: 1 }];
    if (now.half) { shades = [shade(old.veil), shade(old.glass)]; Promise.all(shades.map(e => e.animate(out, FADE).finished)).then(end, end); }      // 变小：新的已经在底下了，旧的淡出去
    else { shades = [shade(old.veil), shade(now.veil), shade(old.glass), shade(now.glass)]; for (const e of [frame, veil]) e.setAttribute('data-shift', ''); Promise.all([shades[1], shades[3]].map(e => e.animate(into, FADE).finished)).then(end, end); }      // 变大：新的淡进来，到齐了再换成真的
  }
  // 换一页：窗不动，内容从左边滑进来
  function turn(c) { const old = calm() ? null : snap(); cur = c; was = c.el.id; forming = null; mark('form', false); name(c); for (const f of subs) f(c); if (old) shift(old); sound.play('page'); aim(rectOf(), c.toggle.getBoundingClientRect()); if (!calm()) for (const e of [panelOf(c), title]) e.animate([{ opacity: 0, transform: 'translateX(-18px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.22,1,.36,1)' }); }
  function close() {
    shifting++; unshade();
    const all = rectOf(), r = ui.library?.wall(all) || all, more = ui.library?.gem() || [], tap = tapNow(420); cur = null; forming = null; still('menu', false); mark('form', false); form.stop(); for (const f of subs) f(null); sound.play('close');
    // 焦点还留在图标或窗里的才还。选了角色进聊天那种，酒馆已经把它放到输入框，不去动。要等聊天解了冻再还：冻着的输入框接不住焦点
    { const a = document.activeElement; if (!a || a === document.body || holder.contains(a) || menu.contains(a)) sitBack(seat); seat = null; }
    // 碎片画上第一笔再收窗，中间不会空一下
    const gone = () => { if (!cur) mark('menu', false); }; if (calm()) gone(); else fx.shatter([r, ...more], menu, tap || { x: r.right, y: r.top }, tone()).then(gone);
  }
  // 酒馆换面板时会先关旧的、过一会儿才开新的。中间这一小段不算关窗
  let switching = 0;
  let last = null, extra = 0, poked = false; const born = performance.now(); bin.on(holder, 'pointerdown', () => { poked = true; }, { capture: true, passive: true }); bin.on(window, 'tt-drawer-bar-activate', () => { poked = true; }, { capture: true });      // 后一句：新版 iOS 上的 TauriTavern 把顶栏画成系统按钮，点它时发的是这个事件
  // 点图标的那一刻光先走出去，窗随后接上：酒馆换面板、浏览器排版都要花时间，不让人干等
  bin.on(holder, 'click', e => { const c = !cur && wide() && cells.find(c => c.toggle.contains(e.target)), tap = c && tapNow(600); if (tap && !isOpen(c) && !docked(c)) form.spark({ from: tap, ...tone() }); }, { capture: true }); bin.on(document, 'keydown', () => { poked = true; }, { capture: true, passive: true }); bin.add(() => clearTimeout(extra));
  function look() {
    unpinBook(); clearTimeout(wait); const front = wide() ? cells.filter(c => isOpen(c) && !docked(c)) : [], next = front.includes(last) ? last : front.find(c => c !== cur) || front[0];
    // 连点太快时，酒馆会把两个面板都打开。留下最后点的那个
    clearTimeout(extra); if (front.length > 1) extra = setTimeout(() => { const l = cells.filter(c => isOpen(c) && !docked(c)); if (l.length < 2) return; const keep = l.includes(last) ? last : l.at(-1); for (const c of l) if (c !== keep) c.icon.click(); }, 260);
    // 以前把世界书钉住过的，酒馆一开机就会自动点开它。没人碰过页面时不弹大窗
    if (next && !cur && !poked && next.el.id === 'WI-SP-button' && performance.now() - born < 15000) { next.icon.click(); return; }
    for (const c of cells) { const on = isOpen(c); c.el.toggleAttribute('data-fort-now', on); c.el.toggleAttribute('data-fort-docked', on && docked(c)); }
    mark('dock-l', wide() && cells.some(c => isOpen(c) && docked(c) && panelOf(c).matches('.fillLeft'))); mark('dock-r', wide() && cells.some(c => isOpen(c) && docked(c) && panelOf(c).matches('.fillRight')));
    if (next) { switching = 0; if (!cur) open(next); else if (next !== cur) turn(next); return; }
    if (!cur) return; if (switching && performance.now() - switching < 900) { wait = setTimeout(look, 920 - (performance.now() - switching)); return; } close();
  }
  // 世界书只能在大窗里看，不能停在旁边：酒馆那边钉着，就当它没钉（换走主题时还回去）
  const book = document.getElementById('WorldInfo'), bookPin = document.getElementById('WI_panel_pin'), unpinBook = () => { if (book?.classList.contains('pinnedOpen')) { book.classList.remove('pinnedOpen'); document.getElementById('WIDrawerIcon')?.classList.remove('drawerPinnedOpen'); } };
  bin.add(() => { if (bookPin?.checked) { book?.classList.add('pinnedOpen'); document.getElementById('WIDrawerIcon')?.classList.add('drawerPinnedOpen'); } });
  // 酒馆换面板时先关旧的，等上 125 毫秒再开新的，这一小段窗里是空的。旧的由这边先收好（它收的时候也只是换这两个名字），酒馆看没有要关的，就立刻开新的
  function clear(c) { for (const x of cells) if (x !== c && isOpen(x) && !docked(x)) { panelOf(x).classList.replace('openDrawer', 'closedDrawer'); x.icon.classList.replace('openIcon', 'closedIcon'); } }
  // 去某一页。它正停在旁边的话，先收回来，再在大窗里打开
  function visit(c) { if (!c || c === cur) return; last = c; if (!docked(c)) return c.icon.click(); document.getElementById(PINS[panelOf(c).id])?.click(); setTimeout(() => { if (!isOpen(c)) c.icon.click(); else look(); }, 0); }
  bin.on(holder, 'click', e => { const c = cells.find(x => x.toggle.contains(e.target)); if (!c) { if (cur && e.target.closest('.hemini-nav')) shut(); return; } if (cur && (e.target.closest('.fort-name') || c !== cur && isOpen(c) && docked(c) && e.isTrusted)) { e.preventDefault(); e.stopImmediatePropagation(); return c === cur ? shut() : visit(c); } last = c; if (cur && c !== cur && !isOpen(c)) { switching = performance.now(); clear(c); label(c); } }, true);
  for (const t of ['mousedown', 'touchstart']) bin.on(holder, t, e => { if (cur && e.target.closest?.('.fort-name')) e.stopPropagation(); }, { capture: true, passive: true });
  const obs = bin.observe(new MutationObserver(look)), listen = () => { for (const c of cells) { const p = panelOf(c); if (p) obs.observe(p, { attributes: true, attributeFilter: ['class'] }); } };
  bin.observe(new MutationObserver(() => { scan(); listen(); look(); }), [holder, { childList: true }]); scan(); listen();

  const fold2 = () => { if (!document.querySelector('.select2-container--open')) return false; try { jQuery('select.select2-hidden-accessible').select2('close'); } catch { /* 没装好的那几个不管 */ } return true; };      // 能多选的那种下拉，开着就收起来
  let folded = false; bin.on(document, 'keyup', e => { if (folded && e.key === 'Escape') { folded = false; e.stopPropagation(); } }, true);      // 按 Esc 收了它，松手那一下它会当成打了字，又自己展开
  for (const t of ['mousedown', 'touchstart']) bin.on(menu, t, e => { if (e.target.classList.contains('veil')) return; e.stopPropagation(); fold2(); }, { passive: true });   // 按在窗框上，不算点了外面
  const shut = () => { if (cur) cur.icon.click(); };
  bin.on(menu.querySelector('.fort-x'), 'click', shut); bin.on(window, 'resize', () => { scan(); if (cur) label(cur); look(); });
  // 1～9 切换、Esc 关闭。正在打字、或者上面还盖着弹窗时不抢键
  const typing = () => { const a = document.activeElement; return a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT|OPTION)$/.test(a.tagName) && !/^(checkbox|radio|range|button)$/.test(a.type)); }, seen = e => e.checkVisibility?.() ?? e.getClientRects().length > 0, covered = () => !!document.querySelector('dialog[open],#hemini-shop-host') || [...document.querySelectorAll('#character_popup,#select_chat_popup,#dialogue_popup')].some(seen), picking = () => { if (document.querySelector('.hm-pick')) return true; try { return !!document.querySelector('select:open'); } catch { return false; } };
  // 正在编辑、生成、或者画面中间还盖着别的东西时，Esc 归它们用
  const BUSY = ':popover-open:not(#fort-tip,canvas),#curEditTextarea,#mes_stop,#select_chat_popup,#character_popup,#dialogue_del_mes_cancel,#options,#extensionsMenu,#floatingPrompt,#cfgConfig,#logprobsViewer,.zoomed_avatar,.autoComplete-wrap,.drawer-content.openDrawer';
  const idle = () => { if (covered() || ui.quick?.open || [...document.querySelectorAll(BUSY)].some(e => e.checkVisibility?.() ?? e.offsetParent)) return false; const a = document.activeElement; if (a && a !== document.body && !(a.id === 'send_textarea' && !a.value) && !a.closest('#chat,#fort-start,.fort-hud,#top-settings-holder')) return false; const t = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !t || !!t.closest('#chat,#sheld,#fort-start,#bg1,#fort-grade') || t === document.body || t === root; };
  bin.on(document, 'keydown', e => { if (picking()) return void e.stopPropagation(); if (!cur && e.key === 'Escape' && !e.isComposing && !e.defaultPrevented && wide() && idle()) { e.preventDefault(); e.stopPropagation(); document.activeElement?.blur?.(); return (cells.find(c => c.el.id === was) || cells[0])?.icon.click(); } if (!cur || covered() || e.isComposing) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (fold2()) return void (folded = true); return typing() ? document.activeElement.blur() : shut(); } if (typing() || e.metaKey || e.ctrlKey || e.altKey) return; const n = +e.key; if (n >= 1 && n <= cells.length) { e.preventDefault(); visit(cells[n - 1]); } }, true);
  bin.on(document, 'fort-menu', () => { if (!cur) (cells.find(c => c.el.id === was) || cells.find(c => c.el.id === 'user-settings-button') || cells[0])?.icon.click(); });
  // 标题栏右边：能停靠的面板给一枚停靠钮；编辑角色时给一枚“返回列表”
  function tools() {
    side.replaceChildren(); if (!cur) return; const p = panelOf(cur), pin = PINS[p.id] && document.getElementById(PINS[p.id]);
    if (p.id === 'right-nav-panel' && p.dataset.menuType !== 'characters') { const b = mk('button', '', '返回列表'); b.type = 'button'; b.className = 'fort-tool back'; b.onclick = () => document.getElementById('rm_button_characters')?.click(); side.append(b); }
    const doc = [...p.querySelectorAll('h3 a[href*="docs.sillytavern"],a.topRightInset[href]')].find(a => !a.getClientRects().length); if (doc) { const a = mk('a', '', '说明文档'); a.className = 'fort-tool doc'; a.href = doc.href; a.target = '_blank'; a.rel = 'noopener'; side.append(a); }
    if (pin && innerWidth >= 1200) { const b = mk('button', '', '停靠到侧边'); b.type = 'button'; b.className = 'fort-tool'; b.dataset.fortTip = '聊天时将此面板固定在侧边显示'; b.setAttribute('aria-pressed', String(pin.checked)); b.onclick = () => { pin.click(); }; side.append(b); }
  }
  // 面板里能滚的那几块，被切住的一头淡出去
  const faded = new WeakSet(); let dim = 0; bin.add(() => clearTimeout(dim)); subs.add(c => { clearTimeout(dim); if (c) dim = setTimeout(() => { for (const e of document.querySelectorAll('#left-nav-panel>.scrollableInner,#completion_prompt_manager_list,#world_popup_entries_list,#rm_print_characters_block,#rm_api_block,#user-settings-block,#AdvancedFormatting,#rm_extensions_block,#PersonaManagement,.persona_management_right_column,#user_avatar_block,#bg_menu_content,#Backgrounds,#right-nav-panel>.scrollableInner')) if (!faded.has(e) && e.offsetParent) { faded.add(e); edges(bin, e); } }, 900); });
  let later = 0; bin.add(() => cancelAnimationFrame(later)); subs.add(c => { side.replaceChildren(); cancelAnimationFrame(later); if (c) later = requestAnimationFrame(tools); }); subs.add(() => { menu.querySelector('.tip').textContent = ''; }); { const p = document.getElementById('right-nav-panel'); if (p) bin.observe(new MutationObserver(tools), [p, { attributes: true, attributeFilter: ['data-menu-type'] }]); }
  // 指着什么，窗底就写着它是干什么的。系统自带的那张灰签由 tooltip.js 收走，收走时原话记在 data-fort-title 里
  const tip = menu.querySelector('.tip'), say = e => { if (!cur) return; const t = e.target.closest?.('[title]:not([title=""]),[data-fort-title]:not([data-fort-title=""]),[data-fort-tip]'); if (!t || !(panelOf(cur)?.contains(t) || side.contains(t))) return; const s = wording(t, (t.getAttribute('data-fort-tip') || t.getAttribute('data-fort-title') || t.getAttribute('title') || '').trim().replace(/^\[(?:Character|Group)\]\s*(.+?)(?:\s+File:.*)?$/s, document.querySelector('.group_overlay_mode_select') ? '选择「$1」' : '进入「$1」').replace(/^\[(?:Folder|Closed Folder|Open Folder)\]\s*/, '文件夹 ')); if (s !== tip.textContent) tip.textContent = s; };
  bin.on(holder, 'pointerover', say, { passive: true, capture: true }); bin.on(side, 'pointerover', say, { passive: true });
  // 拖滑块：每过二十分之一格轻轻一粒，越往右越高
  let notch = -1, knob = null; bin.on(holder, 'input', e => { const t = e.target; if (!e.isTrusted || !cur || t.type !== 'range') return; const u = (t.value - t.min) / ((t.max - t.min) || 1), n = Math.round(u * 20); if (t !== knob) { knob = t; notch = n; return; } if (n !== notch) { notch = n; sound.play('step', u); } }, { capture: true, passive: true });
  // 拨开关、选下拉时轻轻一声。只认玩家自己动的，脚本改的不响
  bin.on(holder, 'change', e => { if (!e.isTrusted || !cur) return; const t = e.target; if (t.type === 'checkbox') sound.play(t.checked ? 'on' : 'off'); else if (t.tagName === 'SELECT') sound.play('pick'); }, true);
  bin.add(() => { clearTimeout(wait); forming = null; still('menu', false); for (const k of ['menu', 'form', 'dock-l', 'dock-r', 'wide']) mark(k, false); for (const c of cells) for (const k of ['data-fort-now', 'data-fort-docked']) c.el.removeAttribute(k); root.style.removeProperty('--fort-n'); });
  queueMicrotask(look);
  return { onChange: f => { subs.add(f); return () => subs.delete(f); }, get page() { return cur; }, cells: () => cells, frame, menu, shut, go: id => visit(cells.find(x => x.el.id === id)) };
}

return{PAGES,mountMenu};})();
// ═══ ui/chat.js
const $ui_chat=(()=>{const { calm, mark, marked }=$ui_motion;// 聊天窗：顶上不留标题，地方全给正文（卡名写在左边那扇窗的抬头，见 hud.js）；新的一层出来时划一道光，生成时有动静。

function mountChat(bin, opts, ui) {
  const chat = document.getElementById('chat'), sheld = document.getElementById('sheld'), root = document.documentElement, ctx = () => SillyTavern.getContext(); if (!chat || !sheld) return null;
  const run = document.createElement('i'); run.id = 'fort-run'; run.setAttribute('aria-hidden', 'true'); document.getElementById('nonQRFormItems')?.closest('#send_form')?.append(bin.node(run));
  // 正在玩的这一局：不管是一张卡还是一个群，都能给出名字、封面和存档名
  function game() {
    const c = ctx(), g = c.groupId != null && c.groups?.find(x => String(x.id) === String(c.groupId)), k = c.characters?.[c.characterId]; if (!g && !k) return null;
    const file = String(g ? g.chat_id : c.chatId || k?.chat || ''), name = g ? g.name : k.name; return { name, file, group: !!g, src: k?.avatar && k.avatar !== 'none' ? '/characters/' + encodeURIComponent(k.avatar) : g?.avatar_url || '', floors: (c.chat || []).length };
  }
  const short = f => { const m = f.match(/(\d{4})-(\d{1,2})-(\d{1,2})[@ T]?\s*(\d{1,2})h?[:.\s]*(\d{1,2})?/); return m ? `${+m[2]}月${+m[3]}日 ${m[4].padStart(2, '0')}:${(m[5] || '00').padStart(2, '0')}` : f; };
  function draw() {
    const g = game() || { name: '临时聊天', file: '', src: '', floors: (ctx().chat || []).length }, home = !!chat.querySelector(':scope>.welcomePanel'); mark('home', home); mark('chat', !home); if (home) return;
    // 页面里只留眼前十来层的时候，一滚动楼层就换一批，每换一批都会走到这里：再去贴底，慢慢往上翻的人会被一次次拽回去。那种时候客户端自己会跟住最底
    const end = chat.dataset.ttChatSurface !== 'bounded' && chat.scrollHeight - chat.scrollTop - chat.clientHeight < 140; ui.world?.look(g.src); if (end) chat.scrollTop = chat.scrollHeight;
  }
  const down = document.createElement('button'); down.type = 'button'; down.id = 'fort-down'; down.setAttribute('aria-label', '回到最新一楼'); down.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.6 8 10.6 13 5.6"/></svg>'; document.getElementById('form_sheld')?.append(bin.node(down)); bin.on(down, 'click', () => {
    // 页面里只留眼前十来层的时候（见 hud.js 的 few），一路滚过去楼层边换边量，高度一变慢滚就断在半路：直接到底，量完了再对两次
    if (chat.dataset.ttChatSurface === 'bounded') { for (const t of [0, 80, 260]) setTimeout(() => { chat.scrollTop = chat.scrollHeight; }, t); return; }
    chat.scrollTo({ top: chat.scrollHeight, behavior: calm() ? 'instant' : 'smooth' });
  });
  let look = 0; bin.on(chat, 'scroll', () => { if (!look) look = requestAnimationFrame(() => { look = 0; down.classList.toggle('on', !marked('start') && chat.scrollHeight - chat.scrollTop - chat.clientHeight > chat.clientHeight * .9); }); }, { passive: true });
  // “…”：酒馆会把一排图标展开在抬头里。这里把那一排搬到最上层，变成一张竖着的菜单，每行写上名字
  const label = b => { for (const m of b.children) if (!m.dataset.label) m.dataset.label = (m.getAttribute('title') || m.getAttribute('data-fort-title') || '').trim(); };
  function place(b, hint) { const r = hint.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, x = r.width ? r.right : lastX; b.style.left = Math.max(12, Math.min(innerWidth - w - 12, x - w + 4)) + 'px'; const low = r.width ? r.bottom + 6 : lastY + 6; b.style.top = Math.max(12, low + h > innerHeight - 12 ? Math.min(innerHeight - h - 12, (r.width ? r.top : lastY - 28) - h - 6) : low) + 'px'; }
  let lastX = 0, lastY = 0, from = 0, shown = null; const folds = bin.observe(new MutationObserver(l => { for (const m of l) { const b = m.target, open = b.classList.contains('visible'); if (open && b.isConnected && !b.matches(':popover-open')) { b.setAttribute('popover', 'manual'); try { b.showPopover(); } catch { continue; } shown = b; from = chat.scrollTop; const hint = b.parentElement.querySelector('.extraMesButtonsHint'); place(b, hint); ui.float?.show(b, { deg: -4.5, from: b.getBoundingClientRect().top < hint.getBoundingClientRect().top ? 1 : -1 }); } else if (!open && b.hasAttribute('popover')) fold(b); } }));
  const fold = b => { ui.float?.hide(b); if (b.matches(':popover-open')) b.hidePopover(); b.removeAttribute('popover'); b.style.removeProperty('left'); b.style.removeProperty('top'); if (shown === b) shown = null; };
  bin.on(chat, 'click', e => { const hint = e.target.closest?.('.extraMesButtonsHint'); if (!hint || document.body.classList.contains('expandMessageActions')) return; const b = hint.parentElement.querySelector('.extraMesButtons'), r = hint.getBoundingClientRect(); if (!b || !b.showPopover) return; lastX = r.right; lastY = r.bottom; label(b); folds.observe(b, { attributes: true, attributeFilter: ['class'] }); }, true);
  // 点了其中一项、或者一滚动，菜单就收起来
  // 展开的那一瞬，楼层会高一下又矮回去，聊天跟着滚几像素，那不算滚走
  const drop = () => { if (shown) document.body.click(); }; bin.on(chat, 'scroll', () => { if (shown && Math.abs(chat.scrollTop - from) > 40) drop(); }, { passive: true });
  // 点外面：酒馆只认传得到页面的点击，点别的楼层的“…”、点进卡片自带的界面，它都不收，会留下两张
  bin.on(document, 'pointerdown', e => { if (shown && !shown.contains(e.target)) drop(); }, true); bin.on(window, 'blur', () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') drop(); }, 0));
  bin.on(document, 'click', e => { if (shown && e.target.closest?.('.extraMesButtons>.mes_button')) setTimeout(drop, 0); }); bin.on(document, 'keydown', e => { if (shown && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); drop(); } }, true); bin.add(() => { if (shown) fold(shown); });
  let soon = 0; const later = () => { clearTimeout(soon); soon = setTimeout(draw, 60); }; bin.add(() => clearTimeout(soon));
  // 新来的一层才划光；翻旧账、换存档时整批出现的不算
  let quiet = 0; const hush = () => { quiet = performance.now() + 900; }; hush();
  bin.observe(new MutationObserver(list => {
    later(); if (performance.now() < quiet || marked('home')) return; const add = list.flatMap(m => [...m.addedNodes]).filter(n => n.classList?.contains('mes') && n === chat.lastElementChild); if (add.length !== 1) return; const m = add[0]; m.classList.add('fort-new'); setTimeout(() => m.classList.remove('fort-new'), 900);
  }), [chat, { childList: true }]);
  const { eventTypes: ev } = ctx(), on = (name, fn) => bin.hear(name, fn);
  // 打开一份存档以后，卡片自己的界面、图片还会陆续长出来，把最新那一句顶到看不见的地方。头几秒替玩家守在最底；他一滚、一点、一按翻页键就松手
  let hold = null; const HANDS = ['wheel', 'touchmove', 'pointerdown', 'keydown'], hug = () => {
    hold?.(); const end = performance.now() + 9000, eye = new ResizeObserver(() => { if (performance.now() > end) return hold?.(); if (chat.scrollHeight - chat.scrollTop - chat.clientHeight > 2) chat.scrollTop = chat.scrollHeight; });
    const free = e => { if (e?.type !== 'keydown' || /^(Arrow(Up|Down)|Page(Up|Down)|Home|End)$/.test(e.key)) hold?.(); }, t = setTimeout(() => hold?.(), 9200); hold = () => { hold = null; clearTimeout(t); eye.disconnect(); for (const k of HANDS) removeEventListener(k, free, true); };
    for (const k of HANDS) addEventListener(k, free, { capture: true, passive: true }); for (const m of chat.querySelectorAll(':scope>.mes[mesid]')) eye.observe(m);
  }; bin.add(() => hold?.());
  on(ev.CHAT_CHANGED, () => { hush(); draw(); chat.scrollTop = chat.scrollHeight; later(); if (ctx().getCurrentChatId?.() != null) hug(); }); on(ev.MESSAGE_DELETED, later); on(ev.CHARACTER_RENAMED, later); on(ev.GROUP_UPDATED, later);
  const talk = v => mark('talking', v); on(ev.GENERATION_STARTED, (type, o, dry) => { if (!dry) talk(true); }); on(ev.GENERATION_ENDED, () => talk(false)); on(ev.GENERATION_STOPPED, () => talk(false));
  bin.add(() => { mark('home', false); mark('chat', false); mark('talking', false); }); draw();
  return { game, draw, short, hug };
}

return{mountChat};})();
// ═══ ui/composer.js
const $ui_composer=(()=>{const { BAR }=$ui_icons;const { seatNow, sitBack }=$shared_fx;// 输入栏：把酒馆那几枚很重的实心图标换成和圆钮同一套笔法的线描


const MAP = { options_button: 'menu', extensionsMenuButton: 'wand', send_but: 'send', mes_continue: 'cont', mes_impersonate: 'quill', mes_stop: 'stop' };
function mountComposer(bin) {
  for (const [id, k] of Object.entries(MAP)) { const e = document.getElementById(id); if (!e || e.querySelector('.fort-ico')) continue; const host = id === 'mes_stop' ? e : e; host.insertAdjacentHTML('afterbegin', BAR[k]); const svg = host.firstElementChild; host.classList.add('fort-drawn'); bin.add(() => { svg.remove(); host.classList.remove('fort-drawn'); }); }
  // 左边两枚按钮的菜单（选项、魔法棒）：点菜单外面任何一处、按 Esc 都收起来。
  // 酒馆自己也会收，可它看焦点还在按钮上，就当鼠标还指着菜单。而在空处按下时，我们为快捷菜单拦掉了默认动作（见 quick.js），焦点一直留在按钮上，点空白就怎么也收不掉；Esc 它本来就不管。
  // 收的时候按一下它自己的按钮，不直接藏：开没开酒馆心里另记着一笔，对不上的话，下次要点两下才打得开
  const POPS = [['options', 'options_button', '#options,#options_button'], ['extensionsMenu', 'extensionsMenuButton', '#extensionsMenu,#extensionsMenuButton,#sd_dropdown']], $ = id => document.getElementById(id);
  const shut = at => POPS.filter(([id, by, own]) => { const m = $(id), b = $(by); if (!m || !b || at?.closest?.(own)) return false; jQuery(m).finish(); if (!m.checkVisibility()) return false; b.click(); return true; }).length > 0;      // 淡到一半的先走到头，再看它开没开
  const loose = () => { const a = document.activeElement; if (a && POPS.some(([id, by]) => a.id === by || $(id)?.contains(a))) a.blur(); };
  bin.on(document, 'pointerdown', e => { if (shut(e.target)) loose(); }, true);
  bin.on(window, 'blur', () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') shut(); }, 0));      // 点进卡片自带的界面：那是另一张网页，这边收不到点击，只看得到焦点过去了
  bin.on(document, 'keydown', e => { if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented || document.querySelector('dialog[open]') || !shut()) return; e.preventDefault(); e.stopPropagation(); sitBack(seatNow()); }, true);
  return {};
}

return{mountComposer};})();
// ═══ ui/tower.js
const $ui_tower=(()=>{const { Spring, calm, clamp, sleep, wake }=$ui_motion;const { sound }=$shared_fx;// 剧情塔：一座倒挂的玻璃塔，聊了多少层，它就有多少层，越聊越长。写得越长的那层越宽；你说的镶琥珀色的边，对方说的是玻璃色。
// 正在读的那一层像抽屉一样滑出来，用一根细线连到旁边列表里的那一行。鼠标在塔上移动，经过哪层哪层就滑出来、列表跟着翻过去，点一下就到；几百层也能一眼看到头。



const GAP = 13, OPEN = 13, X = 32, PAD = 24, SLIDE = 10;
function mountTower(bin, host, { day, jump, probe: tell, aim }) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.className = 'shaft'; cv.setAttribute('aria-hidden', 'true'); host.append(cv); host.tabIndex = 0; host.setAttribute('role', 'slider'); host.setAttribute('aria-orientation', 'vertical'); host.setAttribute('aria-label', '剧情楼层'); host.setAttribute('aria-valuemin', '0');
  let floors = [], here = 0, probe = null, w = 0, h = 0, dpr = 1, wide = 1, talking = 0, born = -1, grow = 1, seen = -1; const c = new Spring(0, 210, 27);
  const C = day ? { glass: '70,130,165', rim: '52,104,136', me: '232,136,20', on: '243,154,31', axis: 'rgba(40,90,120,.34)', top: .15, side: .26, line: .50 } : { glass: '127,206,220', rim: '176,226,234', me: '240,176,83', on: '240,176,83', axis: 'rgba(150,200,210,.30)', top: .10, side: .20, line: .52 };
  function size() { const r = host.getBoundingClientRect(), W = host.clientWidth, H = host.clientHeight; if (!W || !H) return; dpr = Math.min(3, (devicePixelRatio || 1) * (r.width ? 1 : 1)); w = W; h = H; cv.width = Math.round((w + 30) * dpr); cv.height = Math.round(h * dpr); wake(frame); }
  // 第 i 层落在哪儿：从上往下等距叠着，亮着的那一层上下各让出一条缝
  function map() {
    const n = floors.length, k = c.v / 100, s = n > 1 ? Math.min(GAP, (h - PAD * 2 - OPEN * 2 - 14) / (n - 1)) : 0, ajar = d => { const x = clamp(d + 1, 0, 2) / 2; return x * x * (3 - 2 * x); };
    return { k, s, y: i => PAD + 8 + s * i + OPEN * 2 * ajar(i - k), at: y => clamp((y - PAD - 8 - OPEN) / Math.max(1, s), 0, n - 1) };
  }
  const size6 = f => (f.me ? 12 : 15) + 8 * Math.sqrt(Math.min(1, f.len / wide));
  // 一片：六角的薄玻璃，从斜上方看下去。先画朝我们这边的侧面，再画面
  function plate(x, y, r, turn, th, f, k, on) {
    const pts = []; for (let i = 0; i < 6; i++) { const a = turn + i * Math.PI / 3; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * .34]); } const col = on ? C.on : f.me ? C.me : C.glass, rim = on ? C.on : f.me ? C.me : C.rim; if (f.off) k *= .42;
    if (th > .8) for (let i = 0; i < 6; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 6]; if ((ay + by) / 2 <= y) continue; const lit = .55 + .45 * Math.abs(bx - ax) / r; g.fillStyle = `rgba(${col},${(on ? .62 : C.side) * k * lit})`; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(bx, by + th); g.lineTo(ax, ay + th); g.closePath(); g.fill(); }
    g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fillStyle = `rgba(${col},${(on ? .94 : C.top) * k})`; g.fill(); g.lineWidth = on ? 1.3 : th > .8 ? 1 : .7; g.strokeStyle = `rgba(${rim},${(on ? 1 : C.line * (th > .8 ? 1 : .55)) * k})`; g.stroke();
  }
  function frame(dt) {
    if (!host.clientHeight) return false; if (host.clientHeight !== h) size(); const more = c.step(dt); if (grow < 1) grow = Math.min(1, grow + dt / .7); const n = floors.length, M = map(), t = performance.now() / 1000; g.setTransform(dpr, 0, 0, dpr, 30 * dpr, 0); g.clearRect(-30, 0, w + 30, h); if (!n) return false;
    // 塔顶的挂环和正中的光轴
    const yEnd = M.y(n - 1), on = clamp(Math.round(M.k), 0, n - 1), th = clamp(M.s * .42, 0, 5); g.fillStyle = C.axis; g.fillRect(X - .5, 0, 1, yEnd + 20); g.globalAlpha = .4; g.fillRect(X - .5, yEnd + 20, 1, Math.max(0, h - yEnd - 34)); g.globalAlpha = 1; g.strokeStyle = C.axis; g.lineWidth = 1; for (const r of [10, 15]) { g.beginPath(); g.ellipse(X, PAD - 8, r, r * .34, 0, 0, Math.PI * 2); g.stroke(); }
    // 从最底下往上画：上面的压着下面的。太密的时候隔几层画一片
    const skip = Math.max(1, Math.round(1.9 / Math.max(.05, M.s)));
    for (let i = n - 1; i >= 0; i--) { const f = floors[i]; if (i % skip && Math.abs(i - on) > 1 && !f.mark) continue; const out = clamp(1 - Math.abs(i - M.k), 0, 1), e = out * out * (3 - 2 * out), z = i === born ? 1 - Math.pow(1 - grow, 3) : 1, y = M.y(i) + (1 - z) * 34, r = size6(f) * (1 + .12 * e), x = X + SLIDE * e, k = (.62 + .38 * clamp(1 - Math.abs(i - M.k) / 9, 0, 1)) * z; plate(x, y, r, i * .105 + .3 + (1 - z) * 2.6, th + 2.6 * e, f, k, i === on && out > .4); if (f.mark || f.way) { g.save(); g.translate(X - r - 7, y); g.rotate(Math.PI / 4); g.fillStyle = `rgba(${f.mark ? C.me : C.rim},.95)`; g.fillRect(-2.5, -2.5, 5, 5); g.restore(); } }
    // 正在写：下一层的轮廓在最底下一笔一笔描出来
    if (talking) { const y = yEnd + 20, a = (t * 1.3) % 1, R = 23; g.strokeStyle = `rgba(${C.on},${1 - a * .55})`; g.lineWidth = 1.5; g.beginPath(); for (let u = 0; u <= 6 * a + .001; u += .2) { const s = Math.min(u, 6 * a), q = Math.floor(s), v = s - q, A = t * .4 + q * Math.PI / 3, B = A + Math.PI / 3, x = X + (Math.cos(A) * (1 - v) + Math.cos(B) * v) * R, yy = y + (Math.sin(A) * (1 - v) + Math.sin(B) * v) * R * .34; u ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); const q = (t * .6) % 1; g.fillStyle = `rgba(${C.on},.95)`; g.fillRect(X - 1, PAD + (y - PAD) * q - 10, 2, 20); }
    // 细线：从滑出来的那片连到列表里的那一行
    const f = floors[on], y = M.y(on), ty = aim?.(f.id), x0 = X + SLIDE + size6(f) * 1.12 + 3; if (ty != null) { g.strokeStyle = `rgba(${C.on},.85)`; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y); g.lineTo(Math.max(x0 + 2, w - 7), y); g.lineTo(w, ty); g.stroke(); g.fillStyle = `rgba(${C.on},1)`; g.fillRect(w - 3, ty - 1.5, 3, 3); } if (on !== seen) { seen = on; host.setAttribute('aria-valuenow', f.id); host.setAttribute('aria-valuetext', `第 ${f.id} 楼，${f.name}`); if (probe != null) tell?.(f); }
    return more || grow < 1 || talking > 0;
  }
  const to = (i, quick) => { const v = clamp(i, 0, Math.max(0, floors.length - 1)) * 100; if (quick || calm()) c.jump(v); else c.to = v; wake(frame); };
  // 手底下那一层撑开。扫过一层轻轻响一粒
  let tick = 0; const scale = () => { const r = host.getBoundingClientRect(); return [r.top, r.height / host.clientHeight || 1]; };
  let still = null; bin.on(host, 'pointermove', e => { if (floors.length < 2) return; if (still) { if (Math.hypot(e.clientX - still[0], e.clientY - still[1]) < 14) return; still = null; } const [top, k] = scale(), v = map().at((e.clientY - top) / k), n = Math.round(v); if (probe != null && n !== tick) sound.play('step', n / floors.length); tick = n; probe = v; host.classList.add('probe'); to(v); }, { passive: true });
  bin.on(host, 'pointerleave', () => { still = null; probe = null; seen = -1; host.classList.remove('probe'); tell?.(null); to(here); }); const go = () => { const i = Math.round(probe ?? here); if (!floors[i]) return; probe = null; seen = -1; host.classList.remove('probe'); jump(floors[i], i); }; bin.on(host, 'click', go);
  bin.on(host, 'wheel', e => { e.preventDefault(); const i = clamp(Math.round(probe ?? here) + Math.sign(e.deltaY), 0, floors.length - 1); if (performance.now() - tick2 < 70) return; tick2 = performance.now(); still = [e.clientX, e.clientY]; probe = i; to(i); sound.play('step', i / floors.length); }, { passive: false }); let tick2 = 0;
  bin.on(host, 'keydown', e => { const v = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[e.key], all = floors.length - 1; if (v || e.key === 'Home' || e.key === 'End') { e.preventDefault(); e.stopPropagation(); probe = e.key === 'Home' ? 0 : e.key === 'End' ? all : clamp(Math.round(probe ?? here) + v, 0, all); to(probe); sound.play('step', probe / all); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(); } }); bin.on(host, 'blur', () => { if (!host.matches(':hover')) { probe = null; tell?.(null); to(here); } });
  bin.observe(new ResizeObserver(size), [host]); bin.add(() => sleep(frame)); size();
  return {
    // 楼层数据换了。多出来一层，就在最底下盖一片新的
    set(l, chat) { const more = floors.length && l.length === floors.length + 1 && chat; floors = l; const s = l.map(f => f.len).sort((a, b) => a - b); wide = Math.max(200, s[Math.floor(s.length * .92)] || 200); host.setAttribute('aria-valuemax', String(l.at(-1)?.id ?? 0)); if (more && !calm()) { born = l.length - 1; grow = 0; } else if (!chat) born = -1; wake(frame); },
    read(v, quick) { here = v; if (probe == null) to(v, quick); }, talk(v) { talking = v ? 1 : 0; wake(frame); }, draw() { wake(frame); }, get hot() { return probe != null; }
  };
}

return{mountTower};})();
// ═══ ui/prose.js
const $ui_prose=(()=>{// 从一条消息的原文里，取出给人看的那几句：标题画面的存档预览、还没载入页面的老楼层都用它。
// 思维链、变量更新、选项、时间栏这些是给程序或界面看的，整块去掉；去完什么都不剩的，退一步，只去思维链和代码
const block = names => new RegExp(`<(${names})\\b[^>]*>[\\s\\S]*?(?:<\\/\\1\\s*>|$)`, 'gi');
const MIND = block('think|thinking|thought|cot|reasoning|style|script'), DATA = block('draft|init_?data|initvar|updatevariable|jsonpatch|analysis|options?|choices|clock|scene_time|status\\w*|head|title|select|button|textarea');
const bare = t => t.replace(/```[\s\S]*?(?:```|$)|<!--[\s\S]*?(?:-->|$)|<[^>]*>|[*_#>`~|]/g, ' ').replace(/\s+/g, ' ').trim();
function prose(text) {
  let t = String(text || '').slice(0, 40000).replace(MIND, ' ');
  t = t.replace(/^[\s\S]*<\/(?:think|thinking|thought|cot|reasoning)\s*>/i, ' ');      // 开头那个 <think> 有时写在提示词里，回复里只剩收尾的一半：它前面的都是思维链
  return bare(t.replace(DATA, ' ')) || bare(t);
}

return{prose};})();
// ═══ ui/hud.js
const $ui_hud=(()=>{const { BEHIND, FADE, calm, cast, edges, lean, mark, marked }=$ui_motion;const { form, fx, sound }=$shared_fx;const { mountTower }=$ui_tower;const { prose }=$ui_prose;// 聊天两侧的两扇薄窗：左边是剧情（列表旁边立着一座小玻璃塔，整个故事有多少层一眼看到头，见 tower.js），右边是本轮（上下文用了多少、触发了哪些世界书、哪个模型、花了多久）。
// 只放任何一张卡都有的信息。窗口窄的时候自动收走，不挤聊天；玩家也可以把任何一扇收到屏幕边上，点边上那道线再叫回来。




const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const nice = n => n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k' : Math.round(n).toLocaleString('en-US');

function mountHud(bin, opts, ui) {
  const root = document.documentElement, chat = document.getElementById('chat'), ctx = () => SillyTavern.getContext(); if (!chat || !ui.chat) return null;
  const FOLD = '<button type="button" class="fold" data-do="fold"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.4 3 5.4 8l5 5"/></svg></button>', mk = (id, title, body) => { const e = document.createElement('aside'); e.id = id; e.className = 'fort-hud'; e.setAttribute('aria-label', title); e.innerHTML = `<div class="fort-fine"><section class="fort-win"><header class="fort-bar">${FOLD}<h2>${title}</h2><small></small></header>${body}</section></div>`; document.body.append(bin.node(e)); return e; };
  const log = mk('fort-log', '剧情', '<div class="tower"></div><div class="list"><i class="mark" aria-hidden="true"></i><div class="items" role="list"></div></div><footer><button type="button" data-do="saves">存档列表</button><button type="button" data-do="mark">新建检查点</button></footer>');
  const now = mk('fort-now', '本轮', '<div class="body"><section class="ctx"><h3>上下文</h3><p class="big"><b>—</b><span></span></p><i class="gauge"></i><dl class="parts"></dl></section><section class="lore"><h3>触发的世界书<em></em></h3><ul></ul></section><section class="run"><h3>模型</h3><dl></dl></section><section class="memo"><h3>作者注释<button type="button" data-do="memo"></button></h3><p></p></section></div><footer><button type="button" data-do="again">重新生成</button><button type="button" data-do="prompt">查看提示词</button></footer>');
  const back = () => ui.deck?.to(0), list = log.querySelector('.list'), items = list.querySelector('.items'), slide = list.querySelector('.mark'), count = log.querySelector('header small'), head = log.querySelector('header h2'), lore = now.querySelector('.lore ul'), loreN = now.querySelector('.lore em'), big = now.querySelector('.big'), gauge = now.querySelector('.gauge'), parts = now.querySelector('.parts'), runs = now.querySelector('.run dl'), memo = now.querySelector('.memo');
  edges(bin, list); edges(bin, now.querySelector('.body')); let rows = [], at = -1, oaiMod = null, main = null; import('/scripts/openai.js').then(m => { oaiMod = m; }).catch(() => {}); import('/script.js').then(m => { main = m; }).catch(() => {}); const seen = new WeakMap(), state = { used: 0, lore: null, sent: false, parts: null };

  // ── 收起与召回 ── 收起时整扇窗碎成光片散掉，屏幕边上留一道细线和两个字；点它，碎片从那里飞出来，重新拼成窗。收着的样子会记住
  const SIDE = { l: [log, '剧情'], r: [now, '本轮'] }, tone = () => ({ light: opts.day, hoop: opts.day ? [222, 138, 14] : [240, 176, 83] }), tabs = {}; let moving = 0;
  for (const [k, [el, name]] of Object.entries(SIDE)) {
    const b = tabs[k] = document.createElement('button'); b.type = 'button'; b.className = 'fort-tab'; b.dataset.side = k; b.setAttribute('aria-label', '展开「' + name + '」栏'); b.innerHTML = `<i></i><span>${name}</span>`; document.body.append(bin.node(b)); bin.on(b, 'click', () => fold(k, false)); el.querySelector('.fold').setAttribute('aria-label', '收起「' + name + '」栏');
    mark('fold-' + k, String(opts.settings?.folded || '').includes(k)); bin.add(() => mark('fold-' + k, false));
  }
  function fold(k, off) {
    const [el] = SIDE[k], win = el.querySelector('.fort-win'), key = 'fold-' + k, left = k === 'l'; if (marked(key) === off || off && moving) return; const s = opts.settings; if (s) { s.folded = ['l', 'r'].filter(x => x === k ? off : marked('fold-' + x)).join(''); ctx().saveSettingsDebounced(); }
    if (off) {
      const r = win.getBoundingClientRect(), y = r.top + r.height / 2, gone = () => { moving = 0; mark(key); if (calm()) return; const b = tabs[k]; b.firstElementChild.animate([{ transform: 'scaleY(0)', opacity: 0 }, { transform: 'scaleY(1.5)', opacity: 1, offset: .5 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.22,1,.36,1)' }); b.lastElementChild.animate(FADE, { duration: 420, delay: 240, fill: 'backwards' }); };
      sound.play('shut'); if (calm() || !r.width) return gone(); moving = 1; fx.shatter([r], root, { x: left ? r.left : r.right, y }, tone()).then(gone, gone);
    } else {
      mark(key, false); later(0); const r = win.getBoundingClientRect(); sound.play('window'); if (calm() || !r.width) return;
      cast([[win, FADE, BEHIND]], at => form.play({ at, panes: [[[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]]], from: { x: left ? 0 : innerWidth, y: r.top + r.height / 2 }, space: false, cell: 58, ...tone() }));
    }
  }

  // ── 剧情 ── 只列已经载入的楼层，字取自屏幕上真正显示的那一段
  const line = m => { const t = m.querySelector('.mes_text'), key = (t?.textContent.length || 0) + m.getAttribute('swipeid'); const old = seen.get(m); if (old?.key === key) return old.text; let s = ''; for (const p of t?.querySelectorAll('p,li,h1,h2,h3,blockquote') || []) { if (p.closest('pre,details:not([open]),table,style')) continue; const who = p.querySelector('.custom-hm-name')?.textContent.trim() || ''; s = p.textContent.trim(); if (who && s.startsWith(who)) s = who + '：' + s.slice(who.length).trim(); if (s.length > 1) break; } if (!s) s = (t?.textContent || '').trim(); s = s.replace(/\s+/g, ' ').slice(0, 60); seen.set(m, { key, text: s }); return s; };
  const flag = i => { const x = ctx().chat?.[i]?.extra, n = x?.branches?.length; return x?.bookmark_link ? '<u title="已建检查点"></u>' : n ? `<u class="way" title="有 ${n} 条分支"></u>` : ''; };
  // 有的客户端能只把眼前这十来层留在页面里，往哪边翻都会换一批（TauriTavern 的“聊天虚拟化”）。这时别指望楼层一直在，也不能请它“多载入一些”
  const few = () => !!main?.isBoundedChatSurfaceView?.(), mes = id => chat.querySelector(`:scope>.mes[mesid="${id}"]`), mounted = () => [...chat.querySelectorAll(':scope>.mes[mesid]')];
  // 没载入页面的老楼层，就从存档原文里取一句：去掉思维链、标签和记号
  const raw = new WeakMap(), plain = m => { if (raw.has(m)) return raw.get(m); const t = prose(m.mes).slice(0, 60); raw.set(m, t); return t; };
  let lock = -1, aim = 0, rest = -1, whose = null, had = 0; const free = () => { lock = rest = -1; clearTimeout(aim); }; bin.add(() => clearTimeout(aim));
  const row = id => items.querySelector(`[data-i="${id}"]`), mid = b => b.offsetTop + b.offsetHeight / 2;
  // 塔和列表是同一份东西的两种看法：在塔上移动，列表跟着翻到那一层；细线把滑出来的那片和列表里的那一行连起来
  const tower = mountTower(bin, log.querySelector('.tower'), { day: opts.day, jump: f => jump(f.id), probe: f => { const b = f && row(f.id); items.querySelector('.peek')?.classList.remove('peek'); if (b) { b.classList.add('peek'); list.scrollTop = mid(b) - list.clientHeight / 2; } else if (!f && at >= 0) face(true); }, aim: id => { const b = row(id); if (!b) return null; const y = mid(b) - list.scrollTop; return y > 4 && y < list.clientHeight - 4 ? y : null; } });
  bin.on(list, 'scroll', () => tower.draw(), { passive: true });
  function drawLog() {
    if (marked('home') || bin.over) return; const all = ctx().chat || [], live = new Map(mounted().map(m => [+m.getAttribute('mesid'), m])), first = live.size ? Math.min(...live.keys()) : 0; rows = [...live.values()]; const same = whose === (ctx().chatId ?? ''); if (!same || all.length !== had) free(); had = all.length; count.textContent = had + ' 层'; whose = ctx().chatId ?? ''; const g = ui.chat.game(); head.textContent = g?.name || '剧情'; head.title = g?.file ? '存档：' + g.file : '';      // 抬头写正在玩的这张卡，指着它能看见是哪份存档
    // 列表最多列三百层，再早的在塔上点
    const from = Math.max(0, Math.min(first, all.length - 300)); items.innerHTML = all.slice(from).map((m, k) => { const i = from + k, e = live.get(i); return `<button type="button" role="listitem" class="floor${m.is_user ? ' me' : ''}${m.is_system ? ' off' : ''}" data-i="${i}"><i>${i}</i><b>${esc(m.name || '')}</b><span>${esc(e ? line(e) : plain(m)) || '（无文字内容）'}</span>${e || few() ? flag(i) : ''}</button>`; }).join(''); at = -1;
    tower.set(all.map((m, i) => ({ id: i, me: !!m.is_user, off: !!m.is_system, len: String(m.mes || '').length, name: m.name || '', mark: !!m.extra?.bookmark_link, way: !!m.extra?.branches?.length })), same); spy(!same);
  }
  // 列表里亮着的那一行
  function face(jumpy) { const b = row(at); for (const c of ['on', 'peek']) list.querySelector('.' + c)?.classList.remove(c); slide.style.opacity = b ? '' : 0; if (!b) return; b.classList.add('on'); slide.style.transform = `translateY(${b.offsetTop}px)`; slide.style.height = b.offsetHeight + 'px'; const want = mid(b) - list.clientHeight / 2; if (Math.abs(want - list.scrollTop) > 30) list.scrollTo({ top: want, behavior: jumpy || calm() ? 'instant' : 'smooth' }); }
  // 读到哪一层的哪个位置，塔就转到哪儿，列表也亮到哪一行
  function spy(quick) {
    if (lock >= 0 && rest >= 0 && Math.abs(chat.scrollTop - rest) > 6) free();   // 到了之后又往别处滚了：来了新的一层，或者自己翻走了
    if (few()) rows = mounted();
    if (!rows.length) { slide.style.opacity = 0; at = -1; return; }      /* 空存档一层都没有，那道高亮也别留着 */ let id, part = 0; if (lock >= 0) id = lock; else { const last = +rows.at(-1).getAttribute('mesid'), box = chat.getBoundingClientRect(), mark = box.top + Math.min(130, chat.clientHeight * .22); if (chat.scrollHeight - chat.scrollTop - chat.clientHeight < 8) id = last; else { let lo = 0, hi = rows.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (rows[m].getBoundingClientRect().top <= mark) lo = m; else hi = m - 1; } const r = rows[lo].getBoundingClientRect(); part = r.height ? Math.max(0, Math.min(1, (mark - r.top) / r.height) - .5) * .9 : 0; id = +rows[lo].getAttribute('mesid'); } }
    tower.read(id + part, quick); if (id !== at) { at = id; if (!tower.hot) face(quick); }
  }
  // 跳到某一层：还没载入就先载入；路上图片和卡片界面会陆续撑开，落点会偏，到了再对一次
  const gap = m => m.getBoundingClientRect().top - chat.getBoundingClientRect().top - 4;
  async function jump(id) {
    free(); lock = at = id; tower.read(id); face(true);
    let m = mes(id); const there = !!m; if (!m && few()) { try { m = main.jumpBoundedChatSurfaceToMessage(id); } catch (e) { console.warn('[浮城主题] 这会儿跳不过去', e.message); } if (!m) { free(); return spy(true); } rows = mounted(); } else if (!m) { const first = +chat.querySelector(':scope>.mes[mesid]')?.getAttribute('mesid'); if (!(first > id) || !main?.showMoreMessages) return; await main.showMoreMessages(first - id + 4); await new Promise(r => setTimeout(r, 60)); m = mes(id); if (!m) return; rows = mounted(); if (lock !== id) return; }
    const far = !there && few() || Math.abs(gap(m)) > chat.clientHeight * 3; chat.scrollTo({ top: chat.scrollTop + gap(m), behavior: far || calm() ? 'instant' : 'smooth' }); m.classList.remove('fort-hit'); void m.offsetWidth; m.classList.add('fort-hit'); setTimeout(() => m.classList.remove('fort-hit'), 1700);
    clearTimeout(aim); let n = 0; const settle = () => { if (lock !== id) return; if (!m.isConnected) { if (!few()) return; m = mes(id); if (!m) { rest = chat.scrollTop; return; } } if (Math.abs(gap(m)) > 5 && (few() && gap(m) < 0 || chat.scrollHeight - chat.scrollTop - chat.clientHeight > 5)) chat.scrollTo({ top: chat.scrollTop + gap(m), behavior: 'instant' }); if (++n < 4) aim = setTimeout(settle, 220); else rest = chat.scrollTop; }; aim = setTimeout(settle, far ? 80 : 620);
  }
  for (const t of ['wheel', 'touchmove', 'pointerdown', 'keydown']) bin.on(chat, t, free, { passive: true });
  let tick = 0; bin.on(chat, 'scroll', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; if (log.offsetWidth && (!marked('phone') || marked('face') || marked('turning'))) spy(); }); }, { passive: true });
  bin.on(log, 'click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i) { back(); return jump(+b.dataset.i); } act(b.dataset.do, 'l'); });
  const act = (k, side) => { if (ui.deck?.at) { back(); if (k === 'fold') return; } if (k === 'fold') fold(side, true); if (k === 'saves') document.getElementById('option_select_chat')?.click(); if (k === 'mark') chat.querySelector('.last_mes .mes_create_bookmark')?.click(); if (k === 'again') document.getElementById('option_regenerate')?.click(); if (k === 'memo') document.getElementById('option_toggle_AN')?.click(); if (k === 'prompt') { const m = [...chat.querySelectorAll('.mes[is_user=false] .mes_prompt')].filter(x => x.style.display !== 'none').at(-1); if (m) m.click(); else toastr.info('发送消息后即可查看本轮提示词。'); } };
  // 指着一条，旁边就浮出它写了什么：不用离开聊天去翻世界书
  const peek = document.createElement('div'); peek.id = 'fort-peek'; peek.className = 'fort-win'; peek.innerHTML = '<b></b><small></small><p></p>'; document.body.append(bin.node(peek)); let held = 0;
  const show = li => { const x = state.lore?.[+li.dataset.l]; if (!x) return; clearTimeout(held); peek.children[0].textContent = x.name; peek.children[1].textContent = x.world || ''; peek.children[2].textContent = x.text || '（没有内容）'; const r = li.getBoundingClientRect(), w = now.getBoundingClientRect(), h = Math.min(peek.offsetHeight || 200, innerHeight - 24); peek.style.right = innerWidth - w.left + 12 + 'px'; peek.style.top = Math.max(12, Math.min(innerHeight - h - 12, r.top + r.height / 2 - h / 2)) + 'px'; peek.classList.add('on'); }, hide = () => { clearTimeout(held); held = setTimeout(() => peek.classList.remove('on'), 140); };
  bin.on(lore, 'pointerover', e => { const li = e.target.closest('[data-l]'); if (li) show(li); }, { passive: true }); bin.on(lore, 'pointerleave', hide); bin.on(lore, 'focusin', e => { const li = e.target.closest('[data-l]'); if (li) show(li); }); bin.on(lore, 'focusout', hide); bin.on(peek, 'pointerenter', () => clearTimeout(held)); bin.on(peek, 'pointerleave', hide); bin.add(() => clearTimeout(held));
  bin.on(now, 'click', e => { const b = e.target.closest('button'); if (b) act(b.dataset.do, 'r'); });

  // ── 本轮 ──
  function drawNow() {
    const c = ctx(), oai = c.mainApi === 'openai', cap = state.cap || (oai ? c.chatCompletionSettings?.openai_max_context : c.maxContext), last = [...(c.chat || [])].reverse().find(m => !m.is_user && !m.is_system), k = cap ? Math.min(1, state.used / cap) : 0;
    big.innerHTML = state.used ? `<b>${k < .1 ? (k * 100).toFixed(1) : Math.round(k * 100)}<small>%</small></b><span>${nice(state.used)} / ${nice(cap)}</span>` : `<b class="none">—</b><span>发送后显示用量</span>`; gauge.dataset.hot = k > .85 ? '1' : '';
    // 这些字都花在哪儿：条子按用量铺，下面一行一类
    const p = state.parts, sum = p ? p.reduce((a, x) => a + x[1], 0) : 0; gauge.innerHTML = p && sum ? p.map(([, v, c]) => `<i style="--w:${(v / sum * Math.max(.04, k)).toFixed(4)};--c:${c}"></i>`).join('') : state.used ? `<i style="--w:${Math.max(.01, k)};--c:0"></i>` : ''; parts.innerHTML = p && sum ? p.filter(x => x[1]).map(([n, v, c]) => `<dt style="--c:${c}">${n}</dt><dd>${nice(v)}</dd>`).join('') : '';
    const an = c.chatMetadata || {}, words = String(an.note_prompt || '').trim(), every = +an.note_interval; memo.querySelector('p').textContent = words || '尚未填写'; memo.querySelector('p').className = words ? '' : 'none'; memo.querySelector('button').textContent = words ? '编辑' : '填写'; memo.classList.toggle('off', !!words && every === 0);
    const l = state.lore; now.querySelector('.lore').hidden = !l; loreN.textContent = l?.length ? l.length + ' 条' : ''; lore.innerHTML = !l ? '' : !l.length ? '<li class="none">未触发条目</li>' : l.slice(0, 7).map((x, i) => `<li tabindex="0" data-l="${i}">${esc(x.name)}</li>`).join('') + (l.length > 7 ? `<li class="none">另有 ${l.length - 7} 条</li>` : '');
    const span = last?.gen_started && last?.gen_finished ? (new Date(last.gen_finished) - new Date(last.gen_started)) / 1000 : 0, model = last?.extra?.model || (oai ? c.getChatCompletionModel?.() : c.onlineStatus) || '';
    runs.innerHTML = [['名称', model], ['用时', span > 0 && span < 3600 ? span.toFixed(1) + ' 秒' : ''], ['字数', last?.mes ? last.mes.length.toLocaleString('en-US') : '']].filter(x => x[1]).map(([a, b]) => `<dt>${a}</dt><dd title="${esc(b)}">${esc(b)}</dd>`).join('') || '<dt>尚无回复</dt>';
  }
  const { eventTypes: ev } = ctx(), on = (name, fn) => bin.hear(name, fn);
  // 以酒馆自己的“正在生成”记号为准：斜杠命令、没连模型时也会报“开始”，却没有“结束”
  const writing = () => tower.talk(document.body.dataset.generating === 'true'); bin.observe(new MutationObserver(writing), [document.body, { attributes: true, attributeFilter: ['data-generating'] }]); writing();
  let soon = 0; const later = (ms = 90) => { clearTimeout(soon); if (bin.over) return; soon = setTimeout(() => { drawLog(); drawNow(); }, ms); }; bin.add(() => { clearTimeout(soon); cancelAnimationFrame(tick); });
  on(ev.CHAT_CHANGED, () => { state.used = 0; state.lore = null; state.sent = false; state.parts = null; later(160); }); for (const k of ['MESSAGE_RECEIVED', 'MESSAGE_SENT', 'MESSAGE_DELETED', 'MESSAGE_EDITED', 'MESSAGE_SWIPED', 'MESSAGE_UPDATED', 'GENERATION_ENDED', 'MORE_MESSAGES_LOADED', 'CHARACTER_MESSAGE_RENDERED', 'USER_MESSAGE_RENDERED', 'CHATCOMPLETION_MODEL_CHANGED']) on(ev[k], () => later());
  { const n = document.getElementById('extension_floating_prompt'); if (n) bin.on(n, 'input', () => later(400)); }
  let round = []; on(ev.GENERATION_STARTED, (t, o, dry) => { if (!dry) round = []; });
  on(ev.WORLD_INFO_ACTIVATED, l => { round = (l || []).map(x => ({ name: x.comment || (Array.isArray(x.key) ? x.key[0] : x.key) || '未命名条目', world: x.world, text: String(x.content || '').trim() })); state.lore = round; later(); });
  // 酒馆每次试算都会把各段提示词的长度记下来：归成四类
  const KIND = id => id === 'chatHistory' ? 0 : /^worldInfo/.test(id) ? 1 : /^(char|persona|scenario|dialogueExamples|groupNudge)/.test(id) ? 2 : 3;
  function split() { const c = oaiMod?.promptManager?.tokenHandler?.getCounts?.(); if (!c) return null; const v = [0, 0, 0, 0]; for (const [id, n] of Object.entries(c)) if (n > 0 && !['start_chat', 'bias', 'nudge'].includes(id)) v[KIND(id)] += n; return [['剧情', v[0], 0], ['世界书', v[1], 1], ['角色与人设', v[2], 2], ['预设', v[3], 3]]; }
  on(ev.GENERATE_AFTER_DATA, async (data, dry) => { if (dry && state.sent) return; if (!dry) { state.sent = true; state.lore = round; } try { state.cap = main?.getMaxContextTokens?.() || 0; if (ctx().mainApi === 'openai') { state.used = oaiMod?.promptManager?.tokenUsage || 0; state.parts = split(); } else if (typeof data?.prompt === 'string') { const at = ctx().chatId, n = await ctx().getTokenCountAsync(data.prompt); if (ctx().chatId !== at) return; state.used = n; } } catch { state.used = 0; } later(); });
  // 只是翻到别处、换了一批楼层进来，剧情本身没变：列表里已经有的就不重画
  const same = () => few() && whose === (ctx().chatId ?? '') && had === (ctx().chat || []).length && mounted().every(m => row(m.getAttribute('mesid')));
  bin.observe(new MutationObserver(() => { if (!same()) later(200); }), [chat, { childList: true }]); bin.observe(new MutationObserver(() => later(60)), [chat, { subtree: true, attributes: true, attributeFilter: ['is_system'] }]);
  // 聊天放得很宽、旁边只剩一条缝时，两扇窗收起来
  const sheld = document.getElementById('sheld'), room = () => mark('tight', sheld.getBoundingClientRect().left < 252); if (sheld) { bin.observe(new ResizeObserver(room), [sheld]); bin.on(window, 'resize', room); room(); bin.add(() => mark('tight', false)); }
  lean(bin, [[log.querySelector('.fort-win'), 7], [now.querySelector('.fort-win'), -7]], () => { return marked('chat') && !marked('menu') && !marked('nohud') && innerWidth > 1199 && innerHeight > 619; });
  later(200); return { look: () => spy(true), draw: later, fold: (k, off) => { if (marked('fold-' + k) !== !!off) fold(k, !!off); } };
}

return{mountHud};})();
// ═══ ui/phone.js
const $ui_phone=(()=>{const { Spring, calm, mark, marked, sleep, wake }=$ui_motion;const { sound }=$shared_fx;// 手机的底座。三件事：
//   1. 认出是不是手机、竖着还是横着，写成 data-fort-phone / data-fort-land，样式（92-phone.css）和别的模块都看这两个记号。
//   2. 手机没有鼠标，“跟着转”的那点灵动改由倾斜手机来带；拿不到陀螺仪（局域网地址不给、苹果要弹窗问）就跟着手指。
//   3. 毛玻璃是手机上最吃显卡的一样，每一帧都要把后面整个画面重新糊一遍。这里把背景先糊成一张很小的图，当作玻璃的底（--fort-frost），看着一样，不花力气。



const onPhone = () => marked('phone'), onSide = () => marked('land');
// 轻轻一震：转盘过一格、翻过一面。跟着“界面音效”一起开关
const buzz = (ms = 7) => { if (sound.isOn()) try { navigator.vibrate?.(ms); } catch { /* 苹果没有这个，不管 */ } };
const ears = new Set(), sx = new Spring(0, 46, 12), sy = new Spring(0, 46, 12); let last = '';
// 想跟着倾斜的，来这里登记：f(x, y)，都在 -1 到 1 之间
const gaze = f => { ears.add(f); return () => ears.delete(f); };

function mountPhone(bin, opts, ui) {
  const coarse = matchMedia('(pointer: coarse)');
  // 键盘弹出来时页面会变矮，竖着也可能变得比宽还矮。所以横竖先问系统，问不到再比宽高
  const look = () => {
    const w = innerWidth, h = innerHeight, side = screen.orientation?.type ? screen.orientation.type.startsWith('landscape') : w > h * 1.15 && w > 480, small = coarse.matches ? Math.min(screen.width, screen.height) <= 600 : w <= 640; const was = marked('phone') + '' + marked('land');
    mark('phone', small); mark('land', small && side); if (was !== marked('phone') + '' + marked('land')) for (const f of [...turns]) f();
  };
  // 浏览器自己的地址栏、导航条也换成同一个底色，上下不各留一条灰
  const meta = document.querySelector('meta[name=theme-color]'), was = meta?.content; if (meta) { meta.content = opts.day ? '#dbe8f1' : '#0b0e11'; bin.add(() => { meta.content = was; }); }
  const turns = new Set(); look(); bin.on(window, 'resize', look); if (screen.orientation) bin.on(screen.orientation, 'change', look); bin.add(() => { mark('phone', false); mark('land', false); });

  // ── 倾斜 ── 拿着手机的角度人人不一样，也会慢慢变。以最近几秒的平均角度为正，只看偏了多少
  let bx = null, by = null, gyro = 0, ax = 0, ay = 0;
  const step = dt => { if (!ears.size) return false; const a = sx.step(dt), b = sy.step(dt), x = sx.v / 100, y = sy.v / 100, k = x.toFixed(3) + y.toFixed(3); if (k !== last) { last = k; for (const f of ears) f(x, y); } return a || b; };
  const aim = (x, y) => { const c = v => Math.max(-1, Math.min(1, v)) * 100; if (Math.abs(sx.to - c(x)) < 1.2 && Math.abs(sy.to - c(y)) < 1.2) return; sx.to = c(x); sy.to = c(y); wake(step); };
  const tilt = e => { if (e.beta == null || !ears.size || !onPhone() || document.hidden || calm()) return; const side = onSide(), flip = (screen.orientation?.angle ?? 0) === 270 ? -1 : 1, u = side ? e.beta * flip : e.gamma, v = side ? -e.gamma * flip : e.beta; gyro = performance.now(); if (bx == null || Math.abs(u - bx) > 70 || Math.abs(v - by) > 70) { bx = u; by = v; } bx += (u - bx) * .012; by += (v - by) * .012; aim((u - bx) / 16, (v - by) / 16); };
  if (window.DeviceOrientationEvent && !/Apple/.test(navigator.vendor || '')) bin.on(window, 'deviceorientation', tilt, { passive: true });
  bin.on(document, 'touchstart', e => { ax = e.touches[0].clientX; ay = e.touches[0].clientY; }, { passive: true, capture: true });
  bin.on(document, 'touchmove', e => { if (!ears.size || !onPhone() || calm() || performance.now() - gyro < 1500) return; aim((e.touches[0].clientX - ax) / innerWidth * 1.5, (e.touches[0].clientY - ay) / innerHeight * 1.5); }, { passive: true, capture: true });
  for (const t of ['touchend', 'touchcancel']) bin.on(document, t, () => { if (performance.now() - gyro > 1500) aim(0, 0); }, { passive: true, capture: true });
  bin.add(() => { sleep(step); ears.clear(); });

  // ── 糊好的底图 ── 先缩到二十来个点，再放大回来，就是一层很厚的毛玻璃
  let from = '', turn = 0; async function frost(u) {
    if (!u || u === from || !onPhone()) return; from = u; const mine = ++turn;
    try {
      const p = new Image(); p.decoding = 'async'; p.src = u; await p.decode(); if (mine !== turn) return;
      const pass = (src, w, h, sw, sh, x = 0, y = 0) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; g.imageSmoothingQuality = 'high'; g.drawImage(src, x, y, sw, sh, 0, 0, w, h); return c; };
      const W = p.naturalWidth, H = p.naturalHeight, side = Math.min(W, H * 1.4), a = pass(p, 28, Math.round(28 * H / side), side, H, (W - side) / 2), b = pass(a, 140, Math.round(140 * H / side), a.width, a.height);
      const url = b.toDataURL('image/jpeg', .82); document.documentElement.style.setProperty('--fort-frost', `url(${url})`);
    } catch { from = ''; /* 图读不出来：玻璃就用纯色 */ }
  }
  bin.add(() => document.documentElement.style.removeProperty('--fort-frost')); turns.add(() => { const u = from; from = ''; frost(u || ui.world?.pic); });
  ui.world?.on('pic', m => frost(m.url)); frost(ui.world?.pic);

  // ── 停画 ── 聊天盖满整屏时，后面的浮城谁也看不见，让它歇着，省电也省显卡。要翻面、开菜单之前先叫醒
  let nap = 0; const rest = () => { clearTimeout(nap); const can = onPhone() && marked('chat') && !['menu', 'start', 'hold', 'arrive', 'face', 'over', 'diving'].some(marked); if (!can) return ui.world?.rest(false); nap = setTimeout(() => ui.world?.rest(true), 2600); };
  bin.observe(new MutationObserver(rest), [document.documentElement, { attributes: true, attributeFilter: ['phone', 'chat', 'menu', 'start', 'hold', 'arrive', 'face', 'over', 'diving'].map(k => 'data-fort-' + k) }]); rest(); bin.add(() => { clearTimeout(nap); ui.world?.rest?.(false); });

  // 酒馆每打开一份存档都会把光标放进输入框，手机上键盘就自己弹出来，挡掉半屏。刚进来的这几秒，不是玩家自己点的就收回去
  { const c = SillyTavern.getContext(), n = c.eventTypes.CHAT_CHANGED; let since = -1e9, tapped = -1e9; const drop = () => { const a = document.activeElement; if (onPhone() && a?.id === 'send_textarea' && performance.now() - since < 3500 && performance.now() - tapped > 1500) a.blur(); }, came = () => { since = performance.now(); drop(); }; bin.hear(n, came); bin.on(document, 'pointerdown', e => { if (e.target.closest?.('#send_form')) tapped = performance.now(); }, { capture: true, passive: true }); bin.on(document, 'focusin', () => queueMicrotask(drop)); }
  // ── 看不见的楼层不画 ── 聊天一长，哪怕只动一枚图标，浏览器每一帧都要把上百层楼的画面理一遍。排过版、记住了高度的楼层，离开屏幕就跳过。
  // 高度是真量出来的，不是估的，所以滚动条不会跳。转屏以后宽度变了，要重新量一遍；最后一层还在变，不算在内
  { const chat = document.getElementById('chat'); let late = 0; const keep = () => { clearTimeout(late); late = setTimeout(() => { if (!onPhone() || marked('turning')) return keep(); if (chat.dataset.ttChatSurface === 'bounded') return; for (const m of chat.querySelectorAll(':scope>.mes:not([data-fort-kept])')) if (m.offsetHeight) m.setAttribute('data-fort-kept', ''); }, 1500); }, drop = () => { for (const m of chat.querySelectorAll(':scope>[data-fort-kept]')) m.removeAttribute('data-fort-kept'); keep(); };
    if (chat && CSS.supports('content-visibility', 'auto')) { bin.observe(new MutationObserver(l => { if (l.some(m => m.addedNodes.length)) keep(); }), [chat, { childList: true }]); turns.add(drop); keep(); let w = innerWidth; bin.on(window, 'resize', () => { if (innerWidth !== w) { w = innerWidth; drop(); } }); bin.add(() => { clearTimeout(late); for (const m of chat.querySelectorAll('[data-fort-kept]')) m.removeAttribute('data-fort-kept'); }); } }
  // 转屏以后每层楼的高度都变了，原来读到哪儿就对不上了。停下来时记住顶上是哪一层、读到它的几成，转完放回去；本来就在最底下的，还在最底下
  { const chat = document.getElementById('chat'); let seat = null, late = 0, lock = 0; const list = () => chat.querySelectorAll(':scope>.mes'), note = () => { if (!onPhone() || performance.now() < lock) return; const box = chat.getBoundingClientRect(), end = chat.scrollHeight - chat.clientHeight - chat.scrollTop < 40; let a = 0, l = list(), b = l.length - 1; while (a < b) { const m = a + b >> 1; if (l[m].getBoundingClientRect().bottom > box.top + 60) b = m; else a = m + 1; } const e = l[a], r = e?.getBoundingClientRect(); seat = e ? { end, id: e.getAttribute('mesid'), at: (box.top + 60 - r.top) / Math.max(1, r.height) } : null; };
    const back = () => { if (!seat || !onPhone()) return; if (seat.end) { chat.scrollTop = chat.scrollHeight; return; } const e = chat.querySelector(`:scope>.mes[mesid="${seat.id}"]`); if (!e) return; const r = e.getBoundingClientRect(); chat.scrollTop += r.top + r.height * seat.at - chat.getBoundingClientRect().top - 60; };
    if (chat) { bin.on(chat, 'scroll', () => { clearTimeout(late); late = setTimeout(note, 180); }, { passive: true }); let w = innerWidth; bin.on(window, 'resize', () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(late); lock = performance.now() + 900; for (const t of [0, 120, 420, 800]) setTimeout(back, t); setTimeout(note, 1000); }); bin.add(() => clearTimeout(late)); setTimeout(note, 1500); } }
  // 点空白处关菜单时，这一下只管关，不能又点中底下的东西（选项一点就发出去了）
  const open = () => [...document.querySelectorAll('#options,#extensionsMenu')].some(e => e.style.display !== 'none' && e.getClientRects().length) || !!document.querySelector('#chat .extraMesButtons:popover-open'); let guard = 0;
  bin.on(document, 'pointerdown', e => { guard = 0; if (e.pointerType !== 'touch' || !open() || e.target.closest?.('#options,#extensionsMenu,.extraMesButtons,#options_button,#extensionsMenuButton') || e.target.closest?.('.extraMesButtonsHint') && document.querySelector('#chat .extraMesButtons:popover-open')) return; guard = performance.now(); }, true);
  bin.on(document, 'click', e => { if (!guard || performance.now() - guard > 700 || !e.isTrusted) return; guard = 0; e.preventDefault(); e.stopImmediatePropagation(); document.body.click(); }, true);
  return { onTurn: f => { turns.add(f); return () => turns.delete(f); } };
}

return{onPhone,buzz,gaze,mountPhone,onSide};})();
// ═══ ui/library.js
const $ui_library=(()=>{const { calm, hoverable, mark, marked }=$ui_motion;const { buzz, gaze, onPhone, onSide }=$ui_phone;const { holo, lean, sound }=$shared_fx;// 角色库：右边是封面墙，左边不留窗，直接看见浮城；指着哪张，就把它投在那儿。点进去，投影碎开，镜头穿过环门。
// 背景动画用不了的时候，左边改用面板那种投影。




function mountLibrary(bin, opts, ui) {
  const panel = document.getElementById('right-nav-panel'), list = document.getElementById('rm_print_characters_block'), root = document.documentElement, ctx = () => SillyTavern.getContext(); if (!panel || !list || !ui.menu) return null;
  const box = document.createElement('div'); box.id = 'fort-lib'; box.innerHTML = '<div class="stage"></div><div class="info"><h3></h3><p class="meta"></p><p class="note"></p></div>'; ui.menu.frame.append(bin.node(box)); const [stage, info] = box.children, [name, meta, note] = info.children; let h = null, shown = '', timer = 0;
  const card = el => { const c = ctx(), id = el.dataset.chid ?? el.getAttribute('chid'), gid = el.dataset.grid ?? el.getAttribute('grid'); if (gid != null) { const g = c.groups?.find(x => String(x.id) === String(gid)); return g && { key: 'g' + gid, name: g.name, src: g.avatar_url || (() => { const m = c.characters.find(x => x.avatar === g.members?.[0]); return m ? '/characters/' + encodeURIComponent(m.avatar) : ''; })(), meta: ['群聊', (g.members?.length || 0) + ' 个角色'], note: '' }; } const k = c.characters?.[id]; if (!k) return null; const d = k.data || {}; return { key: 'c' + id, name: k.name, src: k.avatar && k.avatar !== 'none' ? '/characters/' + encodeURIComponent(k.avatar) : '', meta: [d.creator && '作者 ' + d.creator, d.character_version && '版本 ' + d.character_version, k.date_last_chat && ago(k.date_last_chat)], note: (d.creator_notes || k.creatorcomment || '').replace(/<[^>]*>|[#*_`>]/g, ' ').replace(/\s+/g, ' ').trim() }; };
  const ago = t => { const s = (Date.now() - t) / 1000; return !(s >= 0) ? '' : s < 3600 ? Math.max(1, Math.round(s / 60)) + ' 分钟前游玩' : s < 86400 ? Math.round(s / 3600) + ' 小时前游玩' : s < 86400 * 60 ? Math.round(s / 86400) + ' 天前游玩' : new Date(t).toLocaleDateString('zh-CN') + ' 游玩'; };
  const W = ui.world, live = () => !!W && !W.flat; let order = 0;
  // 投影摆在左边那一栏里，脚踩在名字上面一点
  const size = r => Math.min(r.height * 1.06, r.width * 1.22); function spot() { const r = stage.getBoundingClientRect(), h = innerHeight, t = size(r); if (r.width < 9) return; W.go('layout', { tall: t / h, solo: { x: (r.left + r.width / 2 - innerWidth / 2) / h, foot: (r.top + r.height / 2 + t * .39) / h, tall: t / h } }); W.go('spot', { v: [(r.left + r.width / 2) / innerWidth, (r.top + r.height / 2 + t * .39) / h, t * .30 / h, 1] }); }
  function show(c, quiet, at = 0) { if (!c || c.key === shown) return; const fresh = !shown; if (shown && !quiet) sound.play('move'); shown = c.key; name.textContent = c.name; meta.textContent = ''; for (const m of c.meta.filter(Boolean)) { const s = document.createElement('span'); s.textContent = m; meta.append(s); } note.textContent = c.note;
    if (live()) { const key = c.src || 'none', one = { id: c.key, key }; W.go('cover', { key, src: c.src }); if (fresh) W.go('gems', { list: [one], i: 0 }); else W.go('swap', { one, dir: at >= order ? 1 : -1 }); order = at; if (!calm()) for (const [n, e] of [name, meta, note].entries()) e.animate([{ opacity: 0, transform: 'translateY(9px)' }, { opacity: 1, transform: 'none' }], { duration: 280, delay: n * 34, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }); } else { h?.set(c.src); h?.pop(.7); } W?.look(c.src); }
  const first = () => { const c = ctx(), el = (c.characterId != null && list.querySelector(`[data-chid="${c.characterId}"]`)) || list.querySelector('.character_select,.group_select'); if (el) show(card(el)); };
  if (!panel.dataset.menuType) panel.dataset.menuType = 'characters';   // 刚打开酒馆时它还没写，摆着的其实就是角色列表
  function sync() {
    const on = ui.menu.page?.el.id === 'rightNavHolder' && panel.dataset.menuType === 'characters'; if (marked('lib') === on) return; mark('lib', on);
    if (on) { if (!live()) h ||= holo.create(stage, { pale: () => opts.day }); shown = ''; if (live()) requestAnimationFrame(() => { spot(); W.go('show', { on: true }); }); first(); } else { h?.stop(); h = null; stage.replaceChildren(); shown = ''; if (live()) W.go('show', { on: false }); const g = ui.chat?.game(); W?.look(g?.src || ''); }
  }
  bin.add(ui.menu.onChange(sync)); bin.observe(new MutationObserver(sync), [panel, { attributes: true, attributeFilter: ['data-menu-type'] }]); bin.add(() => { h?.stop(); clearTimeout(timer); mark('lib', false); });
  bin.on(list, 'pointerover', e => { const el = e.target.closest('.character_select,.group_select'); if (!el || !hoverable()) return; clearTimeout(timer); timer = setTimeout(() => show(card(el), false, [...list.children].indexOf(el)), 70); }, { passive: true }); bin.on(list, 'focusin', e => { const el = e.target.closest('.character_select,.group_select'); if (el) show(card(el)); });
  bin.on(window, 'resize', () => { if (live() && marked('lib')) spot(); });
  W && bin.add(W.on('again', () => { if (!live() || !marked('lib')) return; const was = shown; shown = ''; spot(); W.go('show', { on: true }); const el = [...list.querySelectorAll('.character_select,.group_select')].find(e => card(e)?.key === was); if (el) show(card(el), true); else first(); }));
  bin.on(box, 'pointermove', e => { const r = stage.getBoundingClientRect(); h?.point((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); }, { passive: true });

  // 手机上：投影在上面，左右划它就是翻到前一张、后一张，点它就进去；下面的封面照旧，点哪张进哪张。倾斜手机，投影跟着转
  { let from = null; const all = () => [...list.querySelectorAll('.character_select,.group_select')], at = () => all().findIndex(e => card(e)?.key === shown), step = d => { const l = all(), i = Math.max(0, Math.min(l.length - 1, at() + d)), el = l[i]; if (!el || i === at()) return; show(card(el), false, i); buzz(); el.scrollIntoView({ block: 'nearest', behavior: calm() ? 'instant' : 'smooth' }); };
    bin.on(box, 'pointerdown', e => { from = onPhone() ? [e.clientX, e.clientY] : null; }); bin.on(box, 'pointerup', e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null; if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1); else if (Math.hypot(dx, dy) < 9) all()[at()]?.click(); }); bin.on(box, 'pointercancel', () => { from = null; });
    bin.add(gaze((x, y) => { if (!marked('lib') || !onPhone()) return; if (live()) W.go('point', { x, y }); else h?.point(x, y); })); }
  // ── 铺满整屏 ── 手机竖着时，上面三成是投影，剩下的地方只够看见一排封面。往下翻就让投影让开、窗升到顶上；翻回最顶上再往下拉一把，投影回来。
  // 版面一次换到位，再把窗从原处推上去：每一帧只动位移，不重排
  { const tall = () => onPhone() && !onSide() && marked('lib'), FULL = 'libfull', row = document.getElementById('CharListButtonAndHotSwaps'); let from = null, runs = [], moved = 0;
    const parts = () => [[ui.menu.frame, '::after'], [ui.menu.frame, '::before'], [ui.menu.frame.querySelector('.fort-bar')], [ui.menu.menu.querySelector('.tools')], [panel]].filter(x => x[0]);
    function full(v, quick) {
      if (v === marked(FULL) || v && !tall()) return; for (const a of runs) a.cancel(); runs = []; const away = box.offsetHeight - 4, tuck = v ? row?.offsetHeight || 0 : 0; mark(FULL, v); const back = v ? 0 : row?.offsetHeight || 0; moved = performance.now();
      if (live()) W.go('show', { on: !v }); if (quick || calm() || !away) return; sound.play(v ? 'on' : 'off'); buzz();
      const o = { duration: v ? 380 : 340, easing: 'cubic-bezier(.22,1,.36,1)' };
      for (const [e, pseudo] of parts()) { const d = (v ? away : -away) + (e === panel ? (v ? tuck : -back) : 0); runs.push(e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { ...o, ...(pseudo && { pseudoElement: pseudo }) })); }
      if (back) runs.push(row.animate([{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: 1 }], o.duration + 120));
    }
    const inList = t => list.contains(t);
    bin.on(list, 'scroll', () => { if (!marked(FULL) && list.scrollTop > 18) full(true); }, { passive: true });
    for (const host of [panel, ui.menu.frame.querySelector('.fort-bar')]) { if (!host) continue;
      bin.on(host, 'touchstart', e => { from = tall() && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, top: !inList(e.target) || list.scrollTop <= 1 } : null; }, { passive: true });
      bin.on(host, 'touchmove', e => { if (!from || performance.now() - moved < 420) return; const dx = Math.abs(e.touches[0].clientX - from.x), dy = e.touches[0].clientY - from.y; if (Math.abs(dy) < dx * 1.3) return; if (dy < -26 && !marked(FULL)) { from = null; full(true); } else if (dy > 56 && from.top && marked(FULL) && list.scrollTop <= 1) { from = null; full(false); } }, { passive: true }); }
    // 离开角色列表、关窗、转成横屏：回到平时的样子，下次打开还是先看见投影
    bin.observe(new MutationObserver(() => { if (marked(FULL) && !tall()) full(false, true); }), [root, { attributes: true, attributeFilter: ['lib', 'land', 'phone'].map(k => 'data-fort-' + k) }]); bin.add(() => { for (const a of runs) a.cancel(); mark(FULL, false); });
  }
  // ── 清楚的封面 ── 酒馆给的缩略图只有 96 像素宽，放大就糊。看得见的那几张，悄悄换成按格子大小重画的
  const sharp = new Map(); let busy = 0; const line = [], seen = bin.observe(new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { seen.unobserve(e.target); line.push(e.target); } pump(); }, { root: list, rootMargin: '240px' }));
  function pump() { while (busy < 3 && line.length) { const img = line.shift(); if (!img.isConnected) continue; busy++; redraw(img).finally(() => { busy--; pump(); }); } }
  async function redraw(img) {
    const el = img.closest('.character_select'), k = ctx().characters?.[el?.dataset.chid]; if (!k?.avatar || k.avatar === 'none') return; const key = k.avatar + (k.date_added || ''), old = sharp.get(key); if (old) { img.src = old; return; }
    try { const p = await createImageBitmap(await lean('/characters/' + encodeURIComponent(k.avatar))), w = Math.min(p.width, Math.round(170 * Math.min(2, devicePixelRatio || 1))), c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * p.height / p.width); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, c.width, c.height); p.close(); const b = await new Promise(r => c.toBlob(r, 'image/webp', .88)); if (!b) return; const u = URL.createObjectURL(b); sharp.set(key, u); if (img.isConnected) img.src = u; } catch { /* 图坏了就留着缩略图 */ }
  }
  const comb = () => { for (const img of list.querySelectorAll('.character_select>.avatar>img:not([data-fort])')) { img.dataset.fort = '1'; seen.observe(img); } if (marked('lib') && !shown) first(); };
  bin.observe(new MutationObserver(comb), [list, { childList: true }]); comb(); bin.add(() => { for (const u of sharp.values()) URL.revokeObjectURL(u); });

  // 编辑页那张大封面同理：酒馆放的是缩略图，换成原图
  const face = document.getElementById('avatar_load_preview'), full = () => { const was = face.getAttribute('src') || '', m = was.match(/thumbnail\?type=avatar&file=([^&]+)/); if (m) lean('/characters/' + m[1]).then(b => { if (face.getAttribute('src') !== was) return; const u = URL.createObjectURL(b); face.addEventListener('load', () => URL.revokeObjectURL(u), { once: true }); face.src = u; }, () => {}); }; if (face) { let near = false; const look = () => { if (near) full(); }; bin.observe(new IntersectionObserver(l => { near = l.at(-1).isIntersecting; look(); }), [face]); bin.observe(new MutationObserver(look), [face, { attributes: true, attributeFilter: ['src'] }]); }

  // ── 进入一局 ──
  // 一点下去菜单就碎开，不等存档读完：不然酒馆会先闪一下这张卡的编辑页。正在生成时酒馆不让换卡，那就别动
  const leap = () => { if (!entering || document.body.dataset.generating === 'true') return; setTimeout(() => { if (ui.menu?.page?.el.id !== 'rightNavHolder') return; if (live()) { sound.play('warp'); ui.arrive?.hold(W.fly(1.45, { hold: true })); } else ui.arrive?.hold(); ui.menu.shut(); }, 0); };
  let entering = 0, want = ''; const go = file => { if (!list.classList.contains('bulk_select')) { entering = performance.now(); want = typeof file === 'string' ? file : ''; } };
  // 点的就是眼前这一局，酒馆什么也不会做；正在生成时酒馆不让换。这两种都别去开隧道，不然聊天会白白消失好几秒
  const stay = el => { const c = ctx(), id = el.dataset.chid ?? el.getAttribute('chid'), g = el.dataset.grid ?? el.getAttribute('grid'); return document.body.dataset.generating === 'true' || (g != null ? String(g) === String(c.groupId) : id != null && c.groupId == null && String(id) === String(c.characterId)); };
  bin.on(list, 'click', e => { const el = e.target.closest('.character_select,.group_select'); if (!el || e.target.closest('input,.menu_button,.tag') || stay(el)) return; go(); leap(); }, true); const hot = document.querySelector('#HotSwapWrapper'); if (hot) bin.on(hot, 'click', e => { const el = e.target.closest('.avatar'); if (el && !el.dataset.pid && !stay(el)) { go(); leap(); } }, true);
  const { eventTypes: ev } = ctx(), changed = id => { if (!entering) return; if (performance.now() - entering > 15000 && !ui.arrive?.waiting) { entering = 0; want = ''; return; } if (want && String(id ?? '') !== want && performance.now() - entering < 9000) return ui.arrive?.more(); entering = 0; want = ''; const g = ui.chat?.game(); if (ui.menu.page?.el.id === 'rightNavHolder') setTimeout(() => { ui.menu?.shut(); setTimeout(() => ui.arrive?.play(g), 90); }, 60); else ui.arrive?.play(g); }; bin.hear(ev.CHAT_CHANGED, changed);
  // 楼层全画出来了就可以落地，不等酒馆把“换了聊天”挨个通知完所有扩展：那一圈常常要两三秒，和眼前看到的没有关系。
  // 这份聊天锁了自己的背景时还是照旧等，免得落地以后背景再换一次
  const page = document.getElementById('chat'), early = () => { if (!entering || performance.now() - entering > 15000 && !ui.arrive?.waiting) return; const c = ctx(), l = page.lastElementChild; if (!l?.classList.contains('mes') || !c.chat?.length || Number(l.getAttribute('mesid')) !== c.chat.length - 1 || page.querySelector(':scope>.welcomePanel') || c.chatMetadata?.custom_background) return; const id = c.getCurrentChatId?.(); if (id == null || id === '' || want && String(id) !== want) return; page.scrollTop = page.scrollHeight; ui.chat?.draw(); ui.hud?.draw(); changed(id); };
  if (page) bin.observe(new MutationObserver(early), [page, { childList: true }]);
  const cut = r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
  return { enter: go,
    // 角色库没有整扇窗：开合时只算右边那面墙；投影在的话，它自己碎
    wall(r) { if (!live() || !marked('lib')) return r; if (onPhone() && !onSide()) { const t = marked('libfull') ? 0 : box.offsetHeight - 4; return cut({ ...cut(r), top: r.top + t, height: r.height - t }); } const w = box.offsetWidth; return cut({ ...cut(r), left: r.left + w, width: r.width - w }); },
    gem() { if (!live() || !entering || !marked('lib') || marked('libfull')) return []; const s = stage.getBoundingClientRect(), hh = size(s) * .37, ww = hh * .72, x = s.left + s.width / 2, y = s.top + s.height / 2; W.go('show', { on: false, quick: true }); return [cut({ left: x - ww, right: x + ww, top: y - hh, bottom: y + hh, width: ww * 2, height: hh * 2 })]; } };
}

return{mountLibrary};})();
// ═══ ui/recent.js
const $ui_recent=(()=>{const { calm, clamp }=$ui_motion;const { prose }=$ui_prose;// “最近”那一列：同一张角色卡的存档折成一行，点右边的数字展开其余的。置顶的存档单独留在最上面，不折进去。
// 酒馆自己只给最近 15 份存档，一张卡分支多了，就把别的卡全挤掉。所以标题画面摆好以后，再悄悄多要一些补在后面。



const ROW = 58, KID = 46, MORE = 80;
function recentList(bin, rows, { short, changed, picked, ticked = () => {} }) {
  const ctx = () => SillyTavern.getContext(), cursor = rows.querySelector('.cursor'), post = (path, body) => fetch(path, { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify(body) }).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); });
  let cards = [], view = [], cur = -1, key = '', open = '', round = 0, clock = null; const totals = new Map();
  import('/scripts/utils.js').then(m => { clock = m.timestampToMoment; }).catch(() => {});

  const lang = () => { const l = (localStorage.getItem('language') || navigator.language || 'zh-cn').toLowerCase(); return l.startsWith('zh') ? 'zh-cn' : l; };
  // 有的客户端打包的 moment 不带中文，换了语言也还是英文。它有这门语言就照旧用它，没有就用浏览器自己的说法，分档和用字都照 moment 的来
  const WHEN = [['second', 1, 45], ['minute', 60, 45], ['hour', 3600, 22], ['day', 86400, 26], ['month', 2629746, 11], ['year', 31556952, 1 / 0]];
  const ago = m => { if (!m?.isValid?.()) return ''; const l = lang(), t = m.clone().locale(l); if (t.locale().split('-')[0] === l.split('-')[0]) return t.fromNow().replace(/\s+/g, ' '); const s = (Date.now() - m) / 1000, a = Math.abs(s); for (const [unit, size, most] of WHEN) { const n = Math.round(a / size); if (n >= most) continue; if (unit === 'second' && l === 'zh-cn') return s < 0 ? '几秒后' : '几秒前'; try { return new Intl.RelativeTimeFormat(l).format(s < 0 ? Math.max(1, n) : -Math.max(1, n), unit).replace(/(\d)\s*(?=\p{sc=Han})/gu, '$1 '); } catch { break; } } return t.fromNow(); };
  // 酒馆那一行 → 一份存档
  function fromRow(e) {
    const d = e.querySelector('.chatDate'), M = SillyTavern.libs?.moment, l = (localStorage.getItem('language') || navigator.language || 'zh-cn').toLowerCase(), q = d && M ? M(d.title, ['LL LT', 'LLL', 'LLLL'], l) : null, gid = e.dataset.group || '', avatar = e.dataset.avatar || '';
    return { el: e, id: `${avatar}|${gid}|${e.dataset.file || ''}`, avatar, gid, group: !!gid, name: e.querySelector('.characterName')?.textContent.trim() || '未命名', file: e.dataset.file || '', at: q?.isValid() ? +q : 0, time: q?.isValid() ? ago(q) : d?.textContent.trim() || '', floors: Math.max(0, (parseInt(e.querySelector('.counterBlock small')?.textContent) || 1) - 1), size: e.querySelector('.fileSize')?.textContent.trim() || '', said: clean(e.querySelector('.chatMessage')?.textContent), pin: !!e.querySelector('.recentChatPinned'), src: avatar && !gid ? '/characters/' + encodeURIComponent(avatar) : e.querySelector('.avatar img')?.getAttribute('src') || '' };
  }
  // TauriTavern 给的预览，长回复只有最后四百个字，前面加三个点：第一句多半是断的，从下一句完整的话开始显示
  const tailed = s => { if (document.documentElement.dataset.fortHost !== 'tauri' || !s.startsWith('...') || [...s].length < 400) return s; const t = s.slice(3).replace(/^[^。！？!?\n]{0,160}[。！？!?\n]+[”’」』"'）)]*\s*/, ''); return t.length > 60 ? t : s; };
  const clean = s => prose(tailed((s || '').trim().replace(/\[The (?:message|chat) is empty\]/, '')));
  // 服务器给的一条 → 一份存档
  function fromInfo(x, avatar, gid) {
    if (!x?.file_name) return null; const c = ctx(), k = avatar && c.characters.find(q => q.avatar === avatar), g = gid && c.groups.find(q => String(q.id) === String(gid)); if (!k && !g) return null; const file = String(x.file_name || '').replace(/\.jsonl$/, ''), m = clock?.(x.last_mes);
    return { el: null, id: `${g ? '' : avatar}|${g ? gid : ''}|${file}`, avatar: g ? '' : avatar, gid: g ? String(gid) : '', group: !!g, name: (g || k).name, file, at: m?.isValid?.() ? +m : 0, time: ago(m), floors: Math.max(0, (x.chat_items || 1) - 1), size: x.file_size || '', said: clean(x.mes), pin: false, src: g ? g.avatar_url || '' : k.avatar && k.avatar !== 'none' ? '/characters/' + encodeURIComponent(k.avatar) : '' };
  }
  const cardKey = s => s.group ? 'g' + s.gid : 'c' + s.avatar, late = (a, b) => b.at - a.at;
  function sort(list) {
    const tops = [], by = new Map(); for (const s of list) { if (s.pin) { tops.push({ key: 'p' + s.id, saves: [s] }); continue; } const k = cardKey(s); if (!by.has(k)) by.set(k, { key: k, saves: [], full: false }); by.get(k).saves.push(s); }
    const rest = [...by.values()]; for (const c of rest) c.saves.sort(late); return [...tops, ...rest];
  }
  // 这张卡一共有几份存档：没数过就先按手上的算
  const total = c => c.key[0] === 'p' ? 1 : Math.max(c.saves.length, (totals.get(c.key) || 0) - pinned(c.key)), pinned = k => cards.filter(x => x.key[0] === 'p' && cardKey(x.saves[0]) === k).length;

  // ── 画 ──
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), stamp = s => { const t = s.file.replace(s.name, '').replace(/^\s*-\s*/, '') || s.file, d = short(t); return d === t ? t : d + ' 的存档'; };
  const line = (s, kid) => `<button type="button" role="option" class="${kid ? 'kid' : 'row'}${s.pin ? ' pin' : ''}">${many ? '<s aria-hidden="true"></s>' : ''}<b>${esc(kid ? stamp(s) : s.name)}</b><span>${esc(s.time + (s.said ? ' · ' + s.said.slice(0, 40) : ''))}</span><em><b>${s.floors}</b>楼</em></button>`;
  // ── 多选 ── 勾一张卡，就是勾它名下的全部存档（手上只有最近几份的，先把其余的要齐）；展开以后可以一份一份勾。many 是勾中的那些：id → 存档，不在多选时是 null
  // 勾选集合本身就是这一次多选的凭据：读存档要等，等回来时要是已经退出、或者重新进来过，这一趟就作废
  let many = null, busy = false; const kids = c => many ? c.saves : c.saves.slice(1), whole = v => many && !v.kid && total(v.card) > 1;
  function ticks() { if (many) for (const v of view) { const l = whole(v) ? v.card.saves : [v.s], n = l.filter(s => many.has(s.id)).length; v.el.dataset.on = !n ? '' : n < l.length || whole(v) && !v.card.full ? 'half' : 'all'; v.el.setAttribute('aria-checked', n ? 'true' : 'false'); } ticked(many ? many.size : -1, many ? cards.filter(c => c.key[0] !== 'p').every(c => c.full || total(c) < 2 ? c.saves.every(s => many.has(s.id)) : false) : false, busy); }
  async function tick(v, on) { if (!many || busy) return; const set = many, turn = round, c = v.card, all = whole(v); if (all && !c.full) { v.el.dataset.on = 'half'; await fill(c); if (many !== set || turn !== round || busy) return; } const l = all ? c.saves : [v.s]; on ??= l.some(s => !many.has(s.id)); for (const s of l) if (on) many.set(s.id, s); else many.delete(s.id); ticks(); }
  function choose(on) { if (!!many === on) return; many = on ? new Map() : null; rows.classList.toggle('pick', on); again(); ticks(); }
  // 全选不碰置顶的：特意留在最上面的，多半不想删
  async function every(on) { if (!many || busy) return; const set = many, turn = round, l = cards.filter(c => c.key[0] !== 'p'); if (on && l.some(c => !c.full && total(c) > 1)) { busy = true; ticks(); try { for (let i = 0; i < l.length; i += 4) { await Promise.all(l.slice(i, i + 4).map(c => c.full || total(c) < 2 ? 0 : fill(c))); if (many !== set || turn !== round) break; } } finally { busy = false; } } if (many !== set || turn !== round) { if (many) ticks(); return; } many.clear(); if (on) for (const c of l) for (const s of c.saves) many.set(s.id, s); again(); }
  function draw() {
    rows.classList.toggle('many', cards.some(c => total(c) > 1)); for (const e of [...rows.children]) if (e !== cursor) e.remove();
    const box = document.createElement('div'); box.innerHTML = cards.map(c => { const n = total(c), on = open === c.key; return `<div class="card" data-k="${esc(c.key)}">${line(c.saves[0])}${n > 1 ? `<button type="button" class="fold" tabindex="-1" aria-expanded="${on}" aria-label="${on ? '收起' : '展开'}其余 ${n - 1} 个存档"><i>${n}</i></button>` : ''}${on ? `<div class="kids">${kids(c).map(s => line(s, true)).join('')}${c.full || c.saves.length >= n ? '' : '<p>正在读取…</p>'}</div>` : ''}</div>`; }).join(''); rows.append(...box.children);
    view = []; let y = 0; for (const [i, c] of cards.entries()) { const e = rows.children[i + 1], opts = e.querySelectorAll('[role=option]'); view.push({ s: c.saves[0], card: c, el: opts[0], y, h: ROW }); y += ROW; if (open !== c.key) continue; kids(c).forEach((s, j) => { view.push({ s, card: c, el: opts[j + 1], y, h: KID, kid: true }); y += KID; }); if (e.querySelector('.kids p')) y += KID; }
    view.forEach((v, i) => { v.el.dataset.i = i; }); if (many) ticks(); changed(cards.reduce((n, c) => n + total(c), 0), new Set(cards.map(c => cardKey(c.saves[0]))).size);
  }
  function mark(i) { rows.querySelector('[aria-selected=true]')?.removeAttribute('aria-selected'); rows.querySelector('.card.at')?.classList.remove('at'); const v = view[i]; if (!v) return; v.el.setAttribute('aria-selected', 'true'); if (!v.kid) v.el.parentElement.classList.add('at'); cursor.style.transform = `translateY(${v.y}px)`; cursor.style.height = v.h + 'px'; }
  function pick(i, quiet) { if (!view.length) { cur = -1; return picked(null); } i = clamp(i, 0, view.length - 1); if (i === cur && !quiet) return; const v = view[i], same = v.s.id === key; cur = i; key = v.s.id; mark(i); picked(v, { same, quiet }); }
  const seat = () => Math.max(0, view.findIndex(v => v.s.id === key));

  // ── 展开、收起 ── 一次只展开一张。下面的行整体让开，分支从这一行底下滑出来
  async function fold(c, on = open !== c.key) {
    if (on === (open === c.key) || on && total(c) < 2) return; const was = new Map([...rows.querySelectorAll('.card')].map(e => [e.dataset.k, view.find(v => v.card.key === e.dataset.k && !v.kid).y])); const held = view[cur]?.card.key; open = on ? c.key : ''; draw();
    // 选中的那份跟着收起来了，就落回它自己那张卡上，不能跳到别的卡
    const top = k => Math.max(0, view.findIndex(v => v.card.key === k && !v.kid)), here = view[cur]?.s.id === key ? cur : view.some(v => v.s.id === key) ? seat() : top(held); pick(!on && held === c.key ? top(held) : here, true); slide(was, c, on);
    rows.querySelector(`.card[data-k="${CSS.escape(c.key)}"] .fold`)?.classList.add('hit'); if (!on || c.full) return;
    const turn = round; await fill(c); if (turn !== round) return; const k = key; draw(); key = k; pick(seat(), true);
  }
  // 手上只有最近的几份：把这张卡的全部存档要来
  async function fill(c) {
    const turn = round; try { const l = c.key[0] === 'g' ? await (await import('/scripts/group-chats.js')).getGroupPastChats(c.saves[0].gid) : await post('/api/characters/chats', { avatar_url: c.saves[0].avatar }); if (turn !== round || !Array.isArray(l)) return; const have = new Set(cards.flatMap(x => x.saves).map(s => s.id)), first = c.saves[0]; for (const x of l) { const s = fromInfo(x, first.avatar, first.gid); if (s && !have.has(s.id)) c.saves.push(s); } c.saves.sort(late); if (c.saves[0] !== first) { c.saves.splice(c.saves.indexOf(first), 1); c.saves.unshift(first); } } catch (e) { console.warn('[浮城主题] 读不到这张卡的全部存档', e.message); }
    if (turn !== round) return; c.full = true; totals.set(c.key, c.saves.length + pinned(c.key));
  }
  function slide(was, c, on) {
    if (calm()) return; const E = 'cubic-bezier(.22,1,.36,1)', o = { duration: 320, easing: E }; for (const e of rows.querySelectorAll('.card')) { const v = view.find(v => v.card.key === e.dataset.k && !v.kid), d = (was.get(e.dataset.k) ?? v.y) - v.y; if (d) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], o); }
    if (on) rows.querySelectorAll('.kids>*').forEach((e, i) => e.animate([{ opacity: 0, transform: 'translate(-10px,-14px)' }, { opacity: 1, transform: 'none' }], { ...o, delay: Math.min(i, 8) * 26, fill: 'backwards' }));
  }

  // ── 数据 ──
  // 手上这份名单什么时候不能再用：删了、改了名、角色没了
  let had = [], asked = 0; const stale = () => { asked = 0; }; { const { eventTypes: ev } = ctx(); for (const n of ['CHAT_DELETED', 'GROUP_CHAT_DELETED', 'CHAT_RENAMED', 'CHARACTER_DELETED', 'CHARACTER_RENAMED']) bin.hear(ev[n], stale); }
  // 删掉一份，手上留着的几处名单都跟着去掉，不会过一会儿又冒出来
  const gone = f => { if (many) { for (const [id, s] of many) if (s.file === f) many.delete(id); } extra = extra.filter(s => s.file !== f); for (const c of cards) { const n = c.saves.length; c.saves = c.saves.filter(s => s.file !== f); if (c.saves.length < n && totals.has(c.key)) totals.set(c.key, totals.get(c.key) - 1); } cards = cards.filter(c => c.saves.length); }; { const { eventTypes: ev } = ctx(); for (const n of ['CHAT_DELETED', 'GROUP_CHAT_DELETED']) bin.hear(ev[n], gone); }
  let extra = [], timer = 0; bin.add(() => clearTimeout(timer));
  const merge = l => { const have = new Set(l.map(s => s.id)); return [...l, ...extra.filter(s => !have.has(s.id)).sort(late)]; };
  function build(els) { round++; const l = [...els].map(fromRow), ids = new Set(l.map(s => s.id)); if (had.some(id => !ids.has(id))) stale(); had = [...ids]; extra = extra.filter(s => alive(s)); cards = sort(merge(l)); if (!cards.some(c => c.key === open)) open = ''; draw(); clearTimeout(timer); timer = setTimeout(() => widen(l), 900); void whole_(); return view.length; }
  // 展开着的那张卡，名单换过以后手上又只剩最近几份：接着把其余的要齐，不停在“正在读取…”
  async function whole_() { const turn = round; let did = false; for (let c; turn === round && (c = cards.find(x => x.key === open)) && !c.full && c.saves.length < total(c);) { await fill(c); did = true; if (!c.full) break; } if (did && turn === round) again(); }
  // 换名、删除以后，补来的那些里可能还留着旧名字：角色没了的先去掉，名单随后会重新要一遍
  const alive = s => { const c = ctx(); return s.group ? c.groups.some(g => String(g.id) === s.gid) : c.characters.some(x => x.avatar === s.avatar); };
  async function widen(l) {
    const turn = round;
    // 服务器要把每一份从头读到尾才答得出来，几十份大存档在手机上要好一会儿。十分钟内读过、又没删没改，就用手上的（新开的那几份酒馆自己会给）
    if (!asked || performance.now() - asked > 600000) try { const more = await post('/api/chats/recent', { max: MORE, pinned: [] }); if (turn !== round || !Array.isArray(more)) return; asked = performance.now(); extra = more.map(x => fromInfo(x, x.avatar, x.group)).filter(Boolean); cards = keep(sort(merge(l))); again(); } catch { /* 要不到就只列酒馆给的 */ }
    // 每张卡一共有几份：只数文件，不读内容，一次四张
    const todo = [...new Set(cards.filter(c => c.key[0] !== 'p').map(c => c.key))].slice(0, 40); let moved = false; const one = async () => { for (let k; (k = todo.shift());) { if (turn !== round) return; let n = 0; try { n = k[0] === 'g' ? ctx().groups.find(g => 'g' + g.id === k)?.chats?.length || 0 : (await post('/api/characters/chats', { avatar_url: k.slice(1), simple: true })).length || 0; } catch { continue; } if (n && totals.get(k) !== n) { totals.set(k, n); moved = true; } } }; await Promise.all([one(), one(), one(), one()]); if (moved && turn === round) again();
  }
  const keep = l => { for (const c of l) { const o = cards.find(x => x.key === c.key); if (o?.full) { const have = new Set(c.saves.map(s => s.id)); c.saves.push(...o.saves.filter(s => !have.has(s.id))); c.saves.sort(late); c.full = true; } } return l; };
  function again() { const top = rows.scrollTop, k = key; draw(); key = k; pick(seat(), true); rows.scrollTop = top; }

  return { build, pick, fold, seat, tick, choose, every, get many() { return many; }, get cur() { return cur; }, get at() { return view[cur]; }, get size() { return view.length; }, get view() { return view; }, total,
    clear() { cur = -1; clearTimeout(timer); round++; },
    // 点得到的那一枚：在行上就是那一行，在数字上算它那张卡
    hit(e) { const f = e.target.closest('.fold'); if (f) return { fold: view.find(v => v.card.key === f.parentElement.dataset.k && !v.kid) }; const b = e.target.closest('[role=option]'); return b ? { i: +b.dataset.i } : null; },
    show() { view[cur]?.el.scrollIntoView({ block: 'nearest' }); },
    // 置顶、改名、删除都得按酒馆原来那一行上的按钮；补来的存档酒馆没画出来，先请它多画一些
    async row(s) { if (s.el?.isConnected) return s.el; const find = () => [...document.querySelectorAll('#chat .welcomePanel .recentChat')].find(e => (e.dataset.avatar || '') === s.avatar && (e.dataset.group || '') === s.gid && e.dataset.file === s.file);
      for (const max of [MORE + 10, 400, 2000]) {      // 多半就在最近几十份里；实在很老的才整个要一遍
        const real = window.fetch, wide = function (u, o) { if (typeof u === 'string' && u.endsWith('/api/chats/recent') && o?.body) try { o = { ...o, body: JSON.stringify({ ...JSON.parse(o.body), max }) }; } catch { /* 原样发 */ } return real.call(this, u, o); }; window.fetch = wide; try { await (await import('/scripts/welcome-screen.js')).openWelcomeScreen({ force: true }); } finally { if (window.fetch === wide) window.fetch = real; }
        const e = find(); if (e) return e; if (document.querySelectorAll('#chat .welcomePanel .recentChat').length < max) return null;
      } return null; } };
}

return{recentList};})();
// ═══ ui/words.js
const $ui_words=(()=>{// 后来加的几处功能用到的文案，集中放在这里，改字不用翻代码
const T = {"home.pick":"批量选择","home.count":"已选 {n} 个","home.all":"全选","home.none":"取消全选","home.quit":"完成","home.del":"删除（{n}）","home.ask":"删除所选的 {n} 个存档？","home.warn":"删除后无法恢复，角色卡不受影响。","home.doing":"正在删除（{a} / {b}）","home.done":"已删除 {n} 个存档。","home.fail":"有 {n} 个存档未能删除，请稍后重试。","first.home1.title":"最近的存档","first.home1.text":"左侧列出最近的存档。同一角色的多份存档收拢在一起，点击右侧数字展开；点击存档即可继续游玩。","first.home2.title":"批量选择与删除","first.home2.text":"列表顶部的按钮用于批量选择和删除存档。","first.log.title":"左侧信息栏","first.log.text":"左侧信息栏列出剧情楼层，点击任意楼层可直接跳转；底部可打开存档列表或新建检查点。","first.now.title":"右侧信息栏","first.now.text":"右侧信息栏显示上下文用量、触发的世界书、模型和作者注释。","first.fold.title":"收起信息栏","first.fold.text":"点击信息栏顶部外侧的箭头可将其收起。收起后屏幕边缘保留标签，点击标签可重新展开。","first.fold.task":"点击箭头，收起左侧信息栏。","first.fold.good":"左侧信息栏已收起。","first.right.title":"右键快捷菜单","first.right.text":"在聊天窗外的空白处点击右键可打开快捷菜单，包含继续写、重新生成、存档列表等操作。","first.right.task":"在聊天窗外的空白处点击右键。","first.right.good":"快捷菜单已打开。","first.top.title":"顶栏按钮","first.top.text":"顶栏两端新增两个按钮：左侧打开 Hemini 设置，右侧打开创意工坊。两者均可在 Hemini 设置中隐藏。","first.dial.title":"导航图标","first.dial.text":"顶部弧形图标可左右拨动，点击打开对应页面；正中为 Hemini 设置，旁边为创意工坊。横屏时在屏幕左侧上下拨动。","first.save.title":"存档列表","first.save.text":"此处列出最近存档，点击一次选中，再次点击进入；下方可置顶、重命名或删除。同角色多份存档合并收起，点击右侧数字可展开。","first.brow.title":"图标自动收起","first.brow.text":"向下阅读时顶部图标自动收起。向上滑动或点击屏幕边缘的短线可重新展开，横屏时短线位于屏幕左侧。","first.flip.title":"翻到背面","first.flip.text":"左右滑动聊天区或点击屏幕两侧细线可翻到背面。左侧为剧情楼层，点击可跳转；右侧显示上下文用量、世界书和模型。","first.flip.task":"点击屏幕左边缘的细线。","first.flip.good":"已翻到剧情楼层。","first.swipe.title":"切换候选回复","first.swipe.text":"在最后一条回复上左右滑动，可切换或重新生成候选回复。翻到背面需从屏幕边缘开始滑动。","first.done.title":"引导完成","first.done.text":"其余功能与原版酒馆一致，之后可在酒馆拓展包设置中重新查看引导。","first.again":"重新查看引导","home.wait":"正在读取…"};
const say = (k, o = {}) => String(T[k] || '').replace(/\{(\w+)\}/g, (_, x) => o[x] ?? '');

return{T,say};})();
// ═══ ui/home.js
const $ui_home=(()=>{const { BEHIND, FADE, calm, cast, clamp, drive, edges, hoverable, lean, mark, onStill, painted, sleep, wake }=$ui_motion;const { form, fx, holo, sound, tapNow }=$shared_fx;const { prose }=$ui_prose;const { recentList }=$ui_recent;const { gaze, onPhone, onSide }=$ui_phone;const { say:word }=$ui_words;// 标题画面：左边是最近玩过的几局，正中把指着的那一局投出来，右边是那份存档的详情。
// 列表、置顶、改名、删除都还是酒馆自己的，这里只是换了一张脸：点下去，按的是原来那枚按钮。







function mountHome(bin, opts, ui) {
  const chat = document.getElementById('chat'), root = document.documentElement; if (!chat || !ui.chat) return null;
  const box = document.createElement('div'); box.id = 'fort-start'; box.innerHTML = `<div class="fort-fine">
    <section class="saves fort-win" aria-label="最近玩过"><header class="fort-bar"><h2>最近</h2><small></small><button type="button" class="many" data-do="many" aria-pressed="false"><i></i><span></span></button></header><div class="rows" role="listbox" tabindex="-1"><i class="cursor"></i></div><footer class="bulk"><button type="button" data-do="every"></button><button type="button" data-do="purge" class="grave"></button></footer></section>
    <section class="mid"><i class="lead" aria-hidden="true"></i><div class="stage"></div><h1></h1><p></p><div class="acts"><button type="button" class="main" data-do="go">继续</button><button type="button" data-do="lib">角色库</button><button type="button" data-do="temp">临时聊天</button></div></section>
    <section class="save fort-win" aria-label="存档详情"><header class="fort-bar"><h2>存档</h2><small></small></header><div class="body"><dl></dl><div class="wave" aria-hidden="true"><canvas></canvas></div><div class="talk"><p class="mine"><b></b><span></span></p><p class="last"><b></b><span></span></p></div></div><footer><button type="button" data-do="pin">置顶</button><button type="button" data-do="name">重命名</button><button type="button" data-do="del" class="grave">删除</button></footer></section></div>
    <div class="base"><button type="button" data-do="api"><i></i><span></span></button><div class="keys" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd>选择</span><span class="more"><kbd>→</kbd><i></i></span><span><kbd>Enter</kbd>继续</span><span><kbd>Esc</kbd>菜单</span></div></div>`;
  document.body.append(bin.node(box)); const $ = s => box.querySelector(s), rows = $('.rows'), cursor = $('.cursor'), stage = $('.stage'), title = $('h1'), sub = $('.mid p'), dl = $('dl'), talk = $('.talk'), mine = $('.mine'), last = $('.last'), wave = $('.wave'), lead = $('.lead'), save = $('.save'), saves = $('.saves');
  let h = null, on = false, soon = 0; const tone = { light: opts.day, hoop: opts.day ? '222,138,14' : '240,176,83' };
  // 左边那一列：同一张卡的存档折成一行（recent.js）
  const list = recentList(bin, rows, { short: ui.chat.short, picked: show, ticked: tell, changed: (n, who) => { if (list?.many) return; saves.querySelector('small').textContent = !n ? '' : who < n ? `${who} 个角色 · ${n} 个存档` : `${n} 个存档`; } });
  // ── 批量删除 ── 抬头右边的「多选」平时只是一枚小字，点了才出勾选框和底下那一排按钮
  const multi = $('[data-do=many]'), every = $('[data-do=every]'), purge = $('[data-do=purge]'); let rid = false; multi.lastElementChild.textContent = word('home.pick');
  const single = [...box.querySelectorAll('.save footer [data-do=name],.save footer [data-do=del]')];
  function tell(n, all, wait) {
    const now = n >= 0; saves.classList.toggle('picking', now); multi.setAttribute('aria-pressed', now); multi.lastElementChild.textContent = word(now ? 'home.quit' : 'home.pick'); multi.disabled = rid; for (const b of single) b.disabled = now;      // 多选的时候，右边那扇窗里单独改名、删除先停用，免得勾选的和实际的对不上
    if (!now) return; saves.querySelector('small').textContent = word('home.count', { n }); every.textContent = word(wait ? 'home.wait' : all && n ? 'home.none' : 'home.all'); every.dataset.all = all && n ? '1' : ''; purge.textContent = word('home.del', { n }); purge.disabled = !n || rid || !!wait; every.disabled = rid || !!wait;
  }
  const choose = on => { if (rid) return; list.choose(on); sound.play(on ? 'on' : 'off'); };
  async function sweep() {
    // 删的就是确认框里写明的这几份，确认框开着的时候名单再变也不管
    const now = () => SillyTavern.getContext(), l = [...list.many?.values() || []], by = new Map(); if (!l.length || rid) return; for (const s of l) by.set(s.name, (by.get(s.name) || 0) + 1);
    ui.popups?.about([...by].slice(0, 5).map(([n, k]) => n + '　' + k + ' 个').join('、') + (by.size > 5 ? ' 等' : ''), ''); if (!await now().Popup.show.confirm(word('home.ask', { n: l.length }), word('home.warn')) || !list.many || rid) return;
    rid = true; box.inert = true; let ok = 0;
    try {
      const [core, crowd] = await Promise.all([import('/script.js'), import('/scripts/group-chats.js')]), { eventSource: es, eventTypes: ev } = now(), who = s => now().characters.findIndex(x => x.avatar === s.avatar), last = s => !s.group && now().characters[who(s)]?.chat === s.file ? 1 : 0;
      const open = s => { const c = now(); return c.getCurrentChatId?.() === s.file && (s.group ? String(c.groupId) === s.gid : c.groupId == null && c.characters[c.characterId]?.avatar === s.avatar); };
      const drop = async s => {
        if (open(s)) return false;      // 删到一半，玩家从别处打开了这一份：留着
        // 群聊：酒馆自己的函数每删一份就把整个角色库重新读一遍，几十份要等好几分钟。照它的做法来，只是不重读
        if (s.group) { const g = crowd.groups.find(x => String(x.id) === s.gid); if (!g?.chats?.includes(s.file)) return false; const r = await fetch('/api/chats/group/delete', { method: 'POST', headers: now().getRequestHeaders(), body: JSON.stringify({ id: s.file }) }); if (!r.ok) return false; g.chats.splice(g.chats.indexOf(s.file), 1); if (g.chat_id === s.file) { if (!g.chats.length) g.chats.push(now().humanizedDateTime()); g.chat_id = g.chats.at(-1); } await crowd.editGroup(g.id, true, false); await es.emit(ev.GROUP_CHAT_DELETED, s.file); return true; }
        // 角色：用酒馆自己的函数，删没删成听它报的那一声
        if (who(s) < 0) return false; let gone = false; const hear = f => { if (f === s.file) gone = true; }; es.on(ev.CHAT_DELETED, hear); try { await core.deleteCharacterChatByName(String(who(s)), s.file); } finally { es.removeListener(ev.CHAT_DELETED, hear); } return gone;
      };
      // 角色眼下指着的那一份放在最后：先删它的话，酒馆每次都要重新挑一份接上
      l.sort((a, b) => last(a) - last(b)); for (const [i, s] of l.entries()) { purge.textContent = word('home.doing', { a: i + 1, b: l.length }); try { if (await drop(s)) ok++; } catch (e) { console.warn('[浮城主题] 没删掉', s.file, e); } }
    } catch (e) { console.warn('[浮城主题] 批量删除没能开始', e); } finally { rid = false; box.inert = false; multi.disabled = false; }
    sound.play('shut'); if (ok) toastr.success(word('home.done', { n: ok })); if (ok < l.length) toastr.warning(word('home.fail', { n: l.length - ok })); list.choose(false); if (!on) return; try { await (await import('/scripts/welcome-screen.js')).openWelcomeScreen({ force: true }); } catch { build(); }
  }
  function build() {
    const panel = chat.querySelector(':scope>.welcomePanel'); if (!panel) return leave(); const n = list.build(panel.querySelectorAll('.recentChat'));
    box.classList.toggle('none', !n); $('.main').textContent = n ? '继续' : '选择角色卡'; if (!on) { const back = ever && !calm(); if (back) depart(); on = true; mark('start'); lookAt(); box.classList.add('wait'); h ||= holo.create(stage, { pale: () => opts.day, lay: .46, keep: 'start' }); const go = at => { if (!on) return; floor(); tie(); enter(at); if (back) sound.play('gather'); }; if (back) setTimeout(go, 230); else if (ui.dive?.playing) { ui.dive.open.then(go); painted(() => setTimeout(ui.dive.shown, 90)); } else painted(() => go()); } list.pick(list.seat(), true);
  }
  function floor() { const r = stage.getBoundingClientRect(); if (r.width) ui.world?.go('spot', { v: [(r.left + r.width / 2) / innerWidth, (r.top + r.height * .893) / innerHeight, r.width * .36 / innerHeight] }); } bin.on(window, 'resize', () => { if (on) floor(); }); ui.menu?.onChange(c => { if (!c && on) floor(); }); ui.world && bin.add(ui.world.on('again', () => { if (on) floor(); }));
  // 选中了哪一份：正中投它的封面，右边写它的详情
  function show(v, { same, quiet } = {}) {
    if (!v) { title.textContent = '尚无存档'; sub.textContent = '选择一张角色卡，开始新的故事'; h?.set(''); return; } const s = v.s, n = list.total(v.card); tie();
    title.textContent = s.name; sub.textContent = '第 ' + s.floors + ' 楼 · ' + s.time; dl.innerHTML = ''; for (const [k, v] of [['楼层', s.floors + ' 楼'], ['上次', s.time], ['开始', ui.chat.short(s.file.replace(s.name, '').replace(/^\s*-\s*/, '') || s.file)], ...(n > 1 ? [['存档', '共 ' + n + ' 个']] : [])]) { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; d.textContent = v; d.title = v; dl.append(t, d); } say(s, null); peek(s); box.querySelector('[data-do=pin]').textContent = s.pin ? '取消置顶' : '置顶'; box.querySelector('.keys').dataset.more = v.kid ? 'kid' : n > 1 ? 'card' : '';
    warm(s); ui.world?.look(s.src); if (!same || quiet) h?.set(s.src); if (!same) { h?.pop(.8); if (!quiet) sound.play('move'); if (!calm() && !box.classList.contains('wait')) for (const e of [title, sub, dl, talk]) e.animate([{ opacity: 0, transform: 'translateX(-12px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' }); }
  }
  // ── 先把卡读好 ── 酒馆平时只记每张卡的摘要，点“继续”那一下才去读整张卡。有的卡夹着几十兆素材，一读就是两三秒。
  // 停在一份存档上不动，多半就是要接着玩它：趁还在看标题画面，先请酒馆读好。一次最多替他读两张，免得翻来翻去把内存占满
  let ready = null, warmed = 0, warmer = 0; function warm(s) {
    clearTimeout(warmer); if (s.group || !s.avatar || warmed > 1) return; warmer = setTimeout(() => { const c = SillyTavern.getContext(), i = c.characters?.findIndex(x => x.avatar === s.avatar) ?? -1; if (!on || i < 0 || !c.characters[i].shallow || typeof c.unshallowCharacter !== 'function' || ready) return; warmed++; const p = Promise.resolve(c.unshallowCharacter(i)).catch(() => { }).then(() => { if (ready?.p === p) ready = null; }); ready = { who: s.avatar, p }; }, 1300);
  }
  // ── 这份存档里都说了什么 ── 停下来一会儿才去读：画出每一层的长短，接上最后一来一回。太大的存档不读，只写最后一句
  const heard = new Map(); let ask = 0, bars = [], grow = 1;
  function say(s, d) { mine.hidden = !d?.mine; if (d?.mine) { mine.children[0].textContent = d.me; mine.children[1].textContent = d.mine; } last.children[0].textContent = s.name; last.children[1].textContent = d?.said || s.said.slice(0, 320) || '（无文字内容）'; }
  function peek(s) {
    clearTimeout(ask); const k = s.id + s.size, had = heard.get(k); if (had) { say(s, had); return ripple(had.len); } ripple([]); const big = /MB|GB/i.test(s.size) && parseFloat(s.size) > 4; if (big || !s.file) return;
    ask = setTimeout(async () => { try { const c = SillyTavern.getContext(), r = await fetch(s.group ? '/api/chats/group/get' : '/api/chats/get', { method: 'POST', headers: c.getRequestHeaders(), body: JSON.stringify(s.group ? { id: s.file } : { ch_name: s.name, file_name: s.file, avatar_url: s.avatar }) }); if (!r.ok) return; const l = (await r.json()).filter(m => m && 'mes' in m); if (!Array.isArray(l) || !l.length) return; const back = [...l].reverse(), ai = back.find(m => !m.is_user && !m.is_system), me = back.find(m => m.is_user), d = { len: l.map(m => [String(m.mes || '').length, m.is_user ? 1 : 0]), said: prose(ai?.mes).slice(0, 320), mine: ai && me && l.indexOf(me) < l.indexOf(ai) ? prose(me.mes).slice(0, 80) : '', me: me?.name || '' }; heard.set(k, d); if (heard.size > 40) heard.delete(heard.keys().next().value); if (on && list.at?.s.id === s.id) { say(s, d); ripple(d.len); if (!calm()) talk.animate([{ opacity: .2 }, { opacity: 1 }], { duration: 260 }); } } catch { /* 读不到就只写最后一句 */ } }, 260);
  }
  // 一层一根，像一段声纹：你说的是琥珀色，对方说的是象牙色；从中间往两头长出来
  let tint = null; function ripple(l) { bars = l; grow = calm() ? 1 : 0; tint = null; if (!box.classList.contains('wait')) wake(hum); }
  function hum(dt) { const cv = wave.firstElementChild, w = wave.clientWidth, h = wave.clientHeight, k = Math.min(3, (devicePixelRatio || 1) * 1.5); if (!w) return false; if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); } const g = cv.getContext('2d'), n = bars.length, [a, b] = tint ||= (c => [c.getPropertyValue('--fort-fill'), c.getPropertyValue('--fort-ink3')])(getComputedStyle(root)); grow = Math.min(1, grow + dt / .55); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = b; g.globalAlpha = .45; g.fillRect(0, h / 2 - .5, w, 1); if (!n) return grow < 1; const top = [...bars].map(x => x[0]).sort((x, y) => x - y)[Math.floor(n * .95)] || 1, m = Math.min(n, Math.floor(w / 3)), step = Math.min(7, w / m), x0 = (w - step * m) / 2; for (let i = 0; i < m; i++) { const [v, me] = bars[Math.floor(i * n / m)], late = 1 - Math.pow(1 - Math.min(1, Math.max(0, grow * 1.7 - Math.abs(i / m - .5) * 1.2)), 3), hh = Math.max(2, Math.sqrt(Math.min(1, v / top)) * (h - 4)) * late; g.globalAlpha = me ? 1 : .82; g.fillStyle = me ? a : b; g.fillRect(x0 + i * step, (h - hh) / 2, Math.max(1, Math.min(3, step * .52)), hh); } return grow < 1; }
  function go() {
    if (rid) return;
    const s = list.at?.s; if (!s) return document.querySelector('#rightNavHolder .drawer-icon')?.click(); if (s.el && !s.el.isConnected) return build(); const gone = [saves, save].map(e => e.getBoundingClientRect()).filter(r => r.width > 9), tap = tapNow(420); ui.library?.enter(s.file); sound.play('warp'); if (!calm()) fx.shatter(gone, box, tap || { x: innerWidth / 2, y: innerHeight / 2 }, tone).then(() => { box.dataset.gone = ''; }); ui.arrive?.hold(ui.world?.fly(1.45, { hold: true })); dive(); leave(true);
    // 大卡要先读完才进得去，读多久都接着飞。等的时候改了主意（退回标题、又点了别的、从别处打开了一份），这一次就作废，读完也不再往里跳
    const mine = ++jump, was = inside(); fly_on(mine);
    Promise.resolve(ready?.who === s.avatar ? ready.p : 0).then(() => { if (mine === jump && inside() === was) return into(s, mine); }).finally(() => { if (mine === jump) clearInterval(flying); });
  }
  // 只用一个计时器：每次都单独登记清理的话，旧的那一整屏就一直被它牵着，放不掉
  let flying = 0; const fly_on = mine => { const t0 = performance.now(); clearInterval(flying); flying = setInterval(() => { if (mine === jump && performance.now() - t0 < 90000) ui.arrive?.more(); else clearInterval(flying); }, 4000); }; bin.add(() => clearInterval(flying));
  let jump = 0; const inside = () => String(SillyTavern.getContext().getCurrentChatId?.() ?? '');
  // 照酒馆自己的走法：先选角色，记下现在玩的是谁，再打开这一份。不去点它那一行，因为点了就不知道读完没有
  // 群聊也一样，先选群：只开存档不选群，酒馆不知道自己在哪个群里，之后说的话会落到别处
  async function into(s, mine) {
    const c = SillyTavern.getContext(), core = await import('/script.js').catch(() => null); try {
      // 顺手说明要的是哪一份：听得懂的客户端就直接开它，不用先读一遍上次那份；酒馆不认这一句，照旧两步走
      if (s.group) { const g = await import('/scripts/group-chats.js'); await g.openGroupById(s.gid, { chatId: s.file }); } else await c.selectCharacterById(c.characters.findIndex(x => x.avatar === s.avatar), { chatFile: s.file });
      if (mine !== jump) return; if (s.group) core?.setActiveGroup?.(s.gid); else core?.setActiveCharacter?.(s.avatar); c.saveSettingsDebounced?.(); if (inside() === s.file) return; if (s.group) await c.openGroupChat(s.gid, s.file); else await c.openCharacterChat(s.file);
    } catch (e) { console.warn('[浮城主题] 没能打开这份存档', e); }
  }
  // 手机上：倾斜手机，投影转过来看你，存档那扇窗和身后的浮城跟着挪一点
  let away = null; function lookAt() { away?.(); away = gaze((x, y) => { if (!on || !onPhone()) return; h?.point(x * 1.25, y); ui.world?.go('point', { x: x * .9, y: y * .7 }); const deg = onSide() ? -7 : 0; for (const e of [saves, save]) drive(e, { transform: `perspective(1100px) rotateX(${(-y * 3.4).toFixed(2)}deg) rotateY(${(deg + x * 4.5).toFixed(2)}deg)` }); }); } bin.add(() => away?.());
  // 从选中的那一行牵一根细线到投影：这一份，就是正中那一尊
  function tie() { const v = list.at; if (!v) return; const top = rows.offsetTop, y = top + v.y + v.h / 2 - rows.scrollTop, end = saves.clientHeight, t = Math.max(top + 8, Math.min(end - 14, y)); lead.style.setProperty('--y', t.toFixed(0) + 'px'); lead.classList.toggle('off', y < top || y > end - 6); } bin.on(rows, 'scroll', tie, { passive: true });
  // 投影放大、散开，像走进了那张封面里
  function dive() { if (calm()) return; h?.pop(1); box.dataset.dive = ''; const o = { duration: 420, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'both' }; stage.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.55)', opacity: 0 }], o); }
  // 顶上的图标从正中往两边一枚一枚地亮。不能给整排加透明度：那会改掉前后层次，图标会先落到压暗的那一层后面，动画一完再跳回来
  const icons = () => { const l = [...document.querySelectorAll('#top-settings-holder .drawer-toggle,#top-settings-holder .hemini-nav')].map(e => [e, e.getBoundingClientRect()]).filter(x => x[1].width); return [[document.getElementById('fort-beam'), FADE, { duration: 500, delay: 420 }], ...l.map(([e, r]) => [e, FADE, { duration: 420, delay: 420 + Math.abs(r.left + r.width / 2 - innerWidth / 2) * .45 }])]; };
  // 细线上那颗小光点，是在整条线淡进来的时候起步的，浏览器那时只能用主线程走它，之后也不会自己换回来，静着也每帧都算。
  // 所以头几圈，每走完一圈（那一瞬它是透明的，看不出接缝）就让它重走，等周围都站稳了就交给合成线程了
  let laps = 0; bin.on(lead, 'animationiteration', () => { if (laps-- > 0) for (const a of lead.getAnimations({ subtree: true })) if (a.animationName) { const t = a.currentTime; a.cancel(); a.play(); a.currentTime = t; } });
  function enter(at) {
    laps = 4;
    const panes = [saves, save].map(e => e.getBoundingClientRect()).filter(r => r.width > 9), up = i => [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], late = i => ({ duration: 460, delay: 420 + i * 60 });
    // 这些元素平时变淡变浓带着过渡。过渡和出场动画同时改透明度，浏览器就只好把两个都放回主线程算，酒馆一忙就跟着停。露面这一下先不要过渡
    box.classList.add('cut'); box.classList.remove('wait'); wake(hum); if (calm()) { requestAnimationFrame(() => box.classList.remove('cut')); return; } void getComputedStyle(saves).opacity; painted(() => box.classList.remove('cut')); h?.replay(at ? at + 200 : 0);
    cast([[saves, FADE, BEHIND], [save, FADE, BEHIND], [stage, FADE, { duration: 420, delay: 300 }], [title, up(), late(0)], [sub, up(), late(1)], [$('.acts'), up(), late(2)], [lead, FADE, late(4)], [$('.base'), FADE, late(3)], ...icons()],
      at => { if (on && panes.length) form.play({ panes: panes.map(r => [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]]), from: { x: innerWidth / 2, y: innerHeight * .52 }, light: opts.day, hoop: opts.day ? [222, 138, 14] : [240, 176, 83], at }); }, at);
  }
  // 从聊天里回来：那几扇窗先碎开，标题画面再从碎片里拼出来
  let ever = false; function depart() { ever = false; const l = [document.getElementById('sheld'), ...document.querySelectorAll('.fort-hud .fort-win')].map(e => e.getBoundingClientRect()).filter(r => r.width > 9 && r.height > 9); ui.world?.fly(1.25, { back: true }); if (!l.length) return; sound.play('close'); fx.shatter(l, document.body, tapNow(900) || { x: innerWidth / 2, y: innerHeight / 2 }, tone); }
  bin.add(() => { clearTimeout(ask); sleep(hum); }); function leave(slow) { if (!on) return; on = false; away?.(); away = null; list.choose(false); clearTimeout(ask); clearTimeout(warmer); warmed = 0; mark('start', false); const old = h; h = null; list.clear(); const end = () => { old?.stop(); if (h) return; stage.getAnimations().forEach(a => a.cancel()); stage.replaceChildren(); box.removeAttribute('data-dive'); box.removeAttribute('data-gone'); }; if (slow && !calm()) setTimeout(end, 440); else end(); }

  // 底下一行：模型连上没有。没连上就点它去接口页
  const line = $('.base button'), link = () => { const c = SillyTavern.getContext(), st = c.onlineStatus, ok = !!st && st !== 'no_connection', name = c.mainApi === 'openai' ? c.getChatCompletionModel?.() : st; line.dataset.ok = ok ? '1' : ''; line.children[1].textContent = ok ? (name && name !== 'Valid' ? name + ' ' : '') + '已连接' : '未连接模型，前往接口设置'; };
  { const { eventTypes: ev } = SillyTavern.getContext(); bin.hear(ev.CHAT_CHANGED, () => { if (ui.chat.game()) ever = true; }); for (const k of ['ONLINE_STATUS_CHANGED', 'CHATCOMPLETION_MODEL_CHANGED', 'MAIN_API_CHANGED', 'CHATCOMPLETION_SOURCE_CHANGED']) bin.hear(ev[k], link); } link();
  // 菜单盖着的时候，投影先歇着，不白耗显卡
  bin.add(onStill(v => { box.classList.toggle('away', v); h?.rest(v); }));
  edges(bin, rows); lean(bin, [[saves, 6], [save, -6]], () => on && innerWidth > 1000 && !ui.menu?.page);
  const later = () => { clearTimeout(soon); soon = setTimeout(build, 40); }; bin.observe(new MutationObserver(l => { if (!on && chat.querySelector(':scope>.welcomePanel')) { clearTimeout(soon); build(); } if (l.some(m => m.target === chat || m.target.closest?.('.welcomePanel'))) later(); }), [chat, { childList: true, subtree: true }]); later(); bin.add(() => { clearTimeout(soon); leave(); });
  // 指着谁就选谁。但从列表斜着去按“继续”或“删除”，路上会蹭过下面几行：往右走的时候先不改选，停住了才算
  let px = 0, py = 0, rest = 0; bin.on(rows, 'pointermove', e => { const q = list.hit(e), i = q?.fold ? list.view.indexOf(q.fold) : q?.i, dx = e.clientX - px, dy = Math.abs(e.clientY - py); px = e.clientX; py = e.clientY; clearTimeout(rest); if (!(i >= 0) || !hoverable() || i === list.cur) return; if (dx > 0 && dx > dy * .4) rest = setTimeout(() => list.pick(i), 170); else list.pick(i); }, { passive: true }); bin.on(rows, 'pointerleave', () => clearTimeout(rest)); bin.add(() => clearTimeout(rest)); let held = -1; bin.on(rows, 'pointerdown', () => { held = list.cur; }, true); bin.on(rows, 'focusin', e => { const q = list.hit(e); if (q?.i >= 0) list.pick(q.i); });
  bin.on(box, 'click', e => { const b = e.target.closest('button'); if (!b) return; const s = list.at?.s, hit = q => s && list.row(s).then(e => e?.querySelector(q)?.click(), e => console.warn('[浮城主题]', e)), f = list.hit(e); if (f?.fold) { sound.play(b.getAttribute('aria-expanded') === 'true' ? 'off' : 'on'); return list.fold(f.fold.card); } if (f) { const i = f.i, was = held < 0 ? list.cur : held; held = -1; if (list.many) { if (rid) return; list.pick(i); sound.play('step', .4); return void list.tick(list.view[i]); } if (!hoverable() && i !== was) return list.pick(i); list.pick(i); return go(); } ({ go, many: () => choose(!list.many), every: () => void list.every(!every.dataset.all), purge: () => void sweep(), lib: () => { document.querySelector('#rightNavHolder .drawer-icon')?.click(); }, api: () => { document.querySelector('#sys-settings-button .drawer-icon')?.click(); }, temp: () => chat.querySelector('.openTemporaryChat')?.click(), pin: () => hit('.pinChat'), name: () => hit('.renameChat'), del: () => { if (s) ui.popups?.about(s.name, `第 ${s.floors} 楼 · ${s.time}`); hit('.deleteChat'); } })[b.dataset.do]?.(); });
  bin.on(box, 'pointermove', e => { const r = stage.getBoundingClientRect(); h?.point(clamp((e.clientX - r.left) / r.width * 2 - 1, -1.6, 1.6), clamp((e.clientY - r.top) / r.height * 2 - 1, -1.4, 1.4)); }, { passive: true });
  // 上下挑，右键展开、左键收起；已经展开的，再按右键就走进去
  function step(k) { const v = list.at; if (k === 'Down' || k === 'Up') return list.pick(list.cur + (k === 'Down' ? 1 : -1)); if (!v) return; const next = list.view[list.cur + 1]; if (k === 'Right') { if (v.kid || list.total(v.card) < 2) return; if (next?.kid) return list.pick(list.cur + 1); sound.play('on'); list.fold(v.card, true); } else if (v.kid) list.pick(list.view.findIndex(x => x.card === v.card)); else if (next?.kid) { sound.play('off'); list.fold(v.card, false); } }
  // 上下键挑、回车进；输入框里有字、或上面盖着菜单弹窗时不抢
  // 创意工坊、设置面板、角色库开着，或者正在别处打字时，空格和回车都不是给这里的
  const mineKeys = e => { const a = document.activeElement; return on && list.many && !ui.menu?.page && !ui.quick?.open && !e.isComposing && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector('dialog[open],#hemini-shop-host,#hemini-settings-host,#fort-tour-host') && (!a || a === document.body || !!a.closest('#fort-start,#chat') || a.id === 'send_textarea' && !a.value) && ![...document.querySelectorAll('.drawer-content.openDrawer:not(.pinnedOpen),#options,#extensionsMenu,#character_popup,#select_chat_popup')].some(x => x.checkVisibility?.() ?? x.getClientRects().length); };
  bin.on(window, 'keydown', e => { if (!mineKeys(e)) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); choose(false); } else if ((e.key === 'Enter' || e.key === ' ') && list.at && !document.activeElement?.dataset?.do) { e.preventDefault(); e.stopImmediatePropagation(); if (!rid) void list.tick(list.at); } }, true);
  bin.on(document, 'keydown', e => { if (!on || ui.menu?.page || ui.dive?.playing || ui.quick?.open || document.querySelector('dialog[open],#hemini-shop-host') || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return; const a = document.activeElement; if (a && a !== document.body && !a.closest('#fort-start .rows,#chat') && !(a.id === 'send_textarea' && !a.value)) return; if ([...document.querySelectorAll('.drawer-content.openDrawer:not(.pinnedOpen),#options,#extensionsMenu,#character_popup,#select_chat_popup')].some(x => x.checkVisibility?.() ?? x.getClientRects().length)) return; if (/^Arrow/.test(e.key)) { e.preventDefault(); e.stopPropagation(); step(e.key.slice(5)); list.show(); } else if (e.key === 'Enter' && !e.shiftKey && (list.cur >= 0 || box.classList.contains('none')) && !(a?.closest?.('#fort-start') && a.tagName === 'BUTTON' && a.dataset.do)) { e.preventDefault(); e.stopPropagation(); list.cur >= 0 ? go() : $('.main').click(); } }, true);
  return { build, who: () => list.at?.s.avatar, drop() { jump++; }, get on() { return on; } };
}

return{mountHome};})();
// ═══ ui/popups.js
const $ui_popups=(()=>{const { calm }=$ui_motion;const { form, fx, sound, tapNow }=$shared_fx;// 弹窗的开和关：和大窗同一套动作，从点的地方拼起来，关的时候碎开。


function mountPopups(bin, opts) {
  const tone = { light: opts.day, hoop: opts.day ? [222, 138, 14] : [240, 176, 83] }, held = new WeakSet();
  // 确认框里说的是删除、清空这类事，就标成红的
  const LOSS = /删除|移除|清空|清除|抹掉|不可撤销|无法撤销|无法恢复|\bdelete\b|\bremove\b|\berase\b/i; let which = null;
  function mark(d) {
    const body = d.querySelector('.popup-content'), ok = d.querySelector('.popup-button-ok'), no = d.querySelector('.popup-button-cancel'); if (!body || !ok || !no || ok.offsetParent === null || no.offsetParent === null || d.querySelector('.popup-input')?.offsetParent) return;
    if (LOSS.test((body.innerText || '').slice(0, 160))) { d.dataset.danger = ''; if (which && Date.now() - which.at < 2500) { const w = document.createElement('div'); w.className = 'fort-which'; w.innerHTML = '<span></span><small></small>'; w.children[0].textContent = which.name; w.children[1].textContent = which.note; const h = body.querySelector('h1,h2,h3'); if (h) h.after(w); else body.prepend(w); } } which = null;
  }
  function rise(d) {
    if (held.has(d) || !d.open) return; held.add(d); mark(d); watch.observe(d, { attributes: true, attributeFilter: ['closing'] }); if (calm() || d.classList.contains('transparent_dialogue_popup')) return; const r = d.getBoundingClientRect(); if (r.width < 9) return; const tap = tapNow(1500), from = tap || { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    d.style.setProperty('--ox', (from.x - r.left).toFixed(1) + 'px'); d.style.setProperty('--oy', (from.y - r.top).toFixed(1) + 'px'); d.setAttribute('data-form', ''); form.settle(d, 500, () => d.removeAttribute('data-form')); sound.play('window');
    form.play({ panes: [[[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]]], from, space: false, cell: Math.max(38, Math.min(62, Math.sqrt(r.width * r.height) / 10)), pace: 1.2, ...tone });
  }
  const watch = bin.observe(new MutationObserver(l => { for (const m of l) { const d = m.target; if (!d.hasAttribute('closing')) continue; const r = d.getBoundingClientRect(), tap = tapNow(420); sound.play('shut'); if (!calm() && r.width > 9) fx.shatter([r], document.documentElement, tap && tap.x > r.left - 30 && tap.x < r.right + 30 ? tap : { x: r.right - 32, y: r.top + 28 }, tone); } }));
  // 弹窗先挂上页面、下一步才打开，等它开了再动手
  bin.observe(new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeName === 'DIALOG' && n.classList.contains('popup')) { let left = 6; const wait = () => { if (n.open) rise(n); else if (left--) requestAnimationFrame(wait); }; wait(); } }), [document.body, { childList: true }]);
  // 存档列表和高级定义是老式弹窗，关的时候也碎一下
  for (const [id, cross] of [['select_chat_popup', 'select_chat_cross'], ['character_popup', 'character_cross']]) { const c = document.getElementById(cross), w = document.getElementById(id); if (c && w) bin.on(c, 'click', () => { const r = w.getBoundingClientRect(); if (r.width < 9 || calm()) return; sound.play('shut'); fx.shatter([r], document.documentElement, tapNow(420) || { x: r.right, y: r.top }, tone); }, true); }
  // 出错的提示条，配一声
  const bad = l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches?.('.toast-error') || n.querySelector?.('.toast-error'))) return sound.play('bad'); }; let box = null; const hook = () => { const t = document.getElementById('toast-container'); if (t && t !== box) { box = t; bin.observe(new MutationObserver(bad), [t, { childList: true }]); if (t.querySelector('.toast-error')) sound.play('bad'); } }; bin.observe(new MutationObserver(hook), [document.body, { childList: true }]); hook();
  return { about: (name, note) => { which = { name, note, at: Date.now() }; } };
}

return{mountPopups};})();
// ═══ ui/arrive.js
const $ui_arrive=(()=>{const { BEHIND, FADE, calm, cast, mark }=$ui_motion;const { form, sound }=$shared_fx;// 进入一局：碎片聚成聊天窗，名字先在空窗里单独亮相，散去之后正文才铺开。
// 按任意键、点一下、滚一下都会直接跳到正文，不让人等。
// 存档没读完，镜头就一直在云隧道里飞；读完、在幕后画好了，再约一个时刻：到点穿出云、玻璃聚拢、窗淡出来、名字亮相、正文铺开，各照各的钟走。
// 这时酒馆往往还在忙着跑卡片的脚本，主线程会停好几次，提前约好就谁也不用等它。



function mountArrive(bin, opts, ui) {
  const chat = document.getElementById('chat'), sheld = document.getElementById('sheld'); if (!chat || !sheld) return null;
  let finish = null, held = 0, due = 0, turn = 0;
  // 存档还在读的那一小会儿，聊天窗先不露面，免得闪出一扇空窗。一直没打开（文件坏了、被删了）就回到标题画面
  function hold(flight) { if (calm()) return; turn++; due = flight && !ui.world?.flat ? performance.now() + 1020 : 0; mark('hold'); clearTimeout(held); held = setTimeout(late, 9000); }
  // 太久没读出来（文件坏了、被删了、网断了）：退回标题画面，这一次就算了
  function late() { free(); if (chat.querySelector(':scope>.welcomePanel')) { ui.home?.drop(); ui.home?.build(); } }
  // 还要再等一会儿：先打开的不是要的那一份
  function more() { if (!held) return; clearTimeout(held); held = setTimeout(late, 9000); }
  function free() { clearTimeout(held); held = 0; mark('hold', false); ui.world?.go('land', { at: 0 }); }
  function play(g) {
    finish?.(true); if (!g || calm()) return free(); const me = ++turn;
    // 就在这一帧里排好、约好、交给合成线程。多等一帧看着稳妥，可那一帧常常排在卡片自己的脚本后面，一等就是一秒
    requestAnimationFrame(() => { if (me !== turn) return; stage(g, performance.timeOrigin + Math.max(performance.now() + 260, due)); });
  }
  function stage(g, at) {
    let over = false; due = 0; clearTimeout(held); held = 0; ui.world?.go('land', { at }); mark('hold', false); mark('arrive');
    const from = { x: innerWidth / 2, y: innerHeight * .5 }, glass = [chat, document.getElementById('send_form'), ...document.querySelectorAll('.fort-hud .fort-win')].filter(e => e && e.getBoundingClientRect().width > 9), late = at - performance.timeOrigin - performance.now();
    const s = sheld.getBoundingClientRect(), f = document.getElementById('send_form')?.getBoundingClientRect(), huds = [...document.querySelectorAll('.fort-hud .fort-win')].map(e => e.getBoundingClientRect()).filter(r => r.width > 9), box = r => [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]], c = chat.getBoundingClientRect();
    // 名字：每个字从两边往中间收拢。不改字距、不加模糊：那两样每一帧都要重新排版重画，忙的时候会卡
    const e = document.createElement('div'); e.id = 'fort-enter'; e.innerHTML = '<i></i><b></b><span></span><i></i>'; e.children[1].replaceChildren(...[...g.name].map(ch => { const q = document.createElement('q'); q.textContent = ch; return q; })); e.setAttribute('aria-label', g.name); e.children[2].textContent = g.floors > 1 ? '第 ' + (g.floors - 1) + ' 楼' : '新的故事'; e.style.left = c.left + 'px'; e.style.width = c.width + 'px'; e.style.top = c.top + c.height / 2 + 'px';
    // 名字长的缩小一点，尽量不折行；再长就均匀折成两行
    { const ems = [...g.name].reduce((n, ch) => n + (/[\u2e80-\uffef]/.test(ch) ? 1.2 : .8), .2), most = Math.max(28, Math.min(50, innerWidth * .031)), fit = (c.width - 60) / ems; if (fit < most) e.children[1].style.fontSize = Math.max(20, fit).toFixed(1) + 'px'; }
    document.body.append(bin.node(e));
    const [a, name, sub, z] = e.children, line = [[{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 200 }];
    // 正文：从上到下一层一层落进来。看得见的那几层才动
    const rows = [...chat.querySelectorAll(':scope>.mes')].filter(m => { const r = m.getBoundingClientRect(); return r.bottom > c.top && r.top < c.bottom; }), SAY = 1080;
    const all = cast([...glass.map(x => [x, FADE, { ...BEHIND, delay: 280 }]), [a, ...line], [z, ...line], ...[...name.children].map((q, i, l) => [q, [{ opacity: 0, transform: `translateX(${((i - (l.length - 1) / 2) * .42).toFixed(2)}em)` }, { opacity: 1, transform: 'none' }], { duration: 620, delay: 220 }]), [sub, FADE, { duration: 320, delay: 420 }],
      [e, [{ opacity: 1, transform: 'translateY(-50%)' }, { opacity: 0, transform: 'translateY(calc(-50% - 26px))' }], { duration: 300, delay: SAY, easing: 'ease-in', fill: 'both' }], ...rows.map((m, n) => [m, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: SAY + 90 + 70 * n }])],
      when => form.play({ at: when, panes: [box({ left: s.left, right: s.right, top: c.top, bottom: c.bottom }), ...(f ? [box(f)] : []), ...huds.map(box)], from, cell: 78, pace: 1.12, light: opts.day, hoop: opts.day ? [222, 138, 14] : [240, 176, 83] }), at);
    setTimeout(() => { if (!over) sound.play('gather'); }, Math.max(0, late)); mark('arrive', false);
    // 收场：到时候自己散；中途点了、按了、滚了，就直接到位
    const timer = setTimeout(() => finish?.(), late + SAY + 90 + 70 * rows.length + 460); finish = now => { if (over) return; over = true; finish = null; clearTimeout(timer); for (const [t, fn] of skip) removeEventListener(t, fn, true); if (now) { form.stop(); for (const x of all) x.cancel(); } e.remove(); };
    const skip = ['pointerdown', 'keydown', 'wheel'].map(t => [t, () => finish?.(true)]); setTimeout(() => { if (!over) for (const [t, fn] of skip) addEventListener(t, fn, { capture: true, passive: true }); }, 120);
  }
  bin.add(() => { turn++; finish?.(true); free(); mark('arrive', false); });
  return { play, hold, free, more, get waiting() { return !!held; } };
}

return{mountArrive};})();
// ═══ ui/find.js
const $ui_find=(()=>{const { clean }=$ui_hints;// 搜索全部设置：九个面板里的每一项都收进一张表，打几个字就能找到，回车直接带你过去。

function mountFind(bin, opts, ui) {
  const m = ui.menu; if (!m) return null; const root = document.documentElement, bar = m.menu.querySelector('.tools'), wrap = document.createElement('div'); wrap.id = 'fort-find'; wrap.innerHTML = '<label><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.4 15.4 21 21"/></svg><input type="text" placeholder="搜索全部设置" aria-label="搜索全部设置" autocomplete="off" spellcheck="false"><kbd>/</kbd></label>'; bar.prepend(bin.node(wrap));
  const out = document.createElement('div'); out.id = 'fort-found'; out.className = 'fort-win'; out.setAttribute('role', 'listbox'); out.hidden = true; document.body.append(bin.node(out)); /* 挂在页面最外面：放在菜单里的话，会被那一页自己的按钮压住 */ const input = wrap.querySelector('input'); let items = [], hits = [], at = 0;
  const own = e => clean([...e.childNodes].map(n => n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !/^(INPUT|SELECT|TEXTAREA|OPTION|BUTTON)$/.test(n.nodeName) && !n.matches('.inline-drawer-icon,.menu_button,.fa-solid,.fa-regular') ? n.textContent : '').join(' '));
  function gather() {
    items = []; const seen = new Set();
    for (const c of m.cells()) { const p = c.el.querySelector(':scope>.drawer-content'); if (!p) continue; let group = '';
      for (const e of p.querySelectorAll('h3,h4,.standoutHeader,.inline-drawer-header,.checkbox_label,.range-block-title,label,.menu_button[title],.flex-container>span:first-child,.flex-container>small:first-child')) {
        if (e.closest('.world_entry,.character_select,.group_select,.template_element,.completion_prompt_manager_prompt,.bg_example,.avatar-container,.tag,.paginationjs,.fort-hud,option')) continue; if (e.closest('[style*="display: none"],[style*="display:none"]') && !e.closest('.inline-drawer-content')) continue;
        const head = e.matches('h3,h4,.standoutHeader,.inline-drawer-header'), t = head || !e.matches('.menu_button') ? own(e) : clean(e.getAttribute('title')); if (head && t) group = t.slice(0, 24); if (t.length < 2 || t.length > 46) continue; const key = c.el.id + t; if (seen.has(key)) continue; seen.add(key);
        items.push({ c, e, t, group: head ? '' : group, more: clean(e.getAttribute('title') || e.querySelector('[title]')?.getAttribute('title')).toLowerCase(), low: t.toLowerCase() });
      } }
  }
  function draw() {
    const q = clean(input.value).toLowerCase(); out.hidden = !q; if (!q) return; const w = q.split(' '); hits = items.map(i => ({ i, s: w.every(x => i.low.includes(x)) ? (i.low.startsWith(q) ? 3 : 2) : w.every(x => (i.low + ' ' + i.group.toLowerCase() + ' ' + i.more).includes(x)) ? 1 : 0 })).filter(x => x.s).sort((a, b) => b.s - a.s || a.i.t.length - b.i.t.length).slice(0, 40).map(x => x.i); at = 0; out.replaceChildren();
    if (!hits.length) { const p = document.createElement('p'); p.textContent = '未找到匹配的设置'; out.append(p); return; } hits.forEach((h, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'option'); b.innerHTML = '<b></b><span></span>'; b.children[0].textContent = h.t; b.children[1].textContent = h.c.name + (h.group ? ' · ' + h.group : ''); b.onpointermove = () => mark(i); b.onclick = () => go(h); out.append(b); }); mark(0);
  }
  function mark(i) { at = i; out.querySelector('.on')?.classList.remove('on'); const b = out.children[i]; b?.classList.add('on'); b?.scrollIntoView?.({ block: 'nearest' }); }
  function go(h) {
    input.value = ''; out.hidden = true; input.blur(); m.go(h.c.el.id); setTimeout(() => {
      for (let d = h.e.closest('.inline-drawer-content'); d; d = d.parentElement.closest('.inline-drawer-content')) if (getComputedStyle(d).display === 'none') d.closest('.inline-drawer')?.querySelector(':scope>.inline-drawer-header,:scope>.inline-drawer-toggle')?.click();
      setTimeout(() => { const t = h.e.closest('.checkbox_label,.range-block,.inline-drawer-header,.menu_button') || h.e; t.scrollIntoView({ block: 'center' }); t.classList.add('fort-hit'); setTimeout(() => t.classList.remove('fort-hit'), 1700); }, 320);
    }, m.page === h.c ? 30 : 420);
  }
  bin.on(input, 'focus', gather); bin.on(input, 'input', draw); bin.on(input, 'blur', () => setTimeout(() => { if (document.activeElement !== input) out.hidden = true; }, 160));
  bin.on(input, 'keydown', e => { if (e.isComposing) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mark((at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % (hits.length || 1)); } else if (e.key === 'Enter' && hits[at]) { e.preventDefault(); go(hits[at]); } else if (e.key === 'Escape') { e.stopPropagation(); if (input.value) { input.value = ''; draw(); } else input.blur(); } });
  bin.on(document, 'keydown', e => { if (e.key !== '/' || !m.page || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open],#hemini-shop-host')) return; const a = document.activeElement; if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT|OPTION)$/.test(a.tagName) && !/^(checkbox|radio|range|button)$/.test(a.type))) return; e.preventDefault(); input.focus(); }, true);
  bin.add(m.onChange(() => { input.value = ''; out.hidden = true; }));
  return {};
}

return{mountFind};})();
// ═══ ui/plain.js
const $ui_plain=(()=>{// 酒馆有几处直接用彩色表情当图标（世界书的蓝绿灯、密钥的叉、存档的气泡），和这套线描图标放在一起很跳。换成字和小方灯，意思不变
function mountPlain(bin) {
  // 世界书条目的灯：每一条都是照这份模板复制出来的，改模板就够了。蓝灯常驻、绿灯靠关键词触发、链条是向量化
  const names = { constant: '常驻', normal: '关键词', vectorized: '向量化' }; for (const o of document.querySelectorAll('select[name=entryStateSelector]>option')) { const n = names[o.value], old = o.textContent; if (!n || old === n) continue; o.textContent = n; bin.add(() => { o.textContent = old; }); }
  const EMO = /^[\s\u274C\u2714\u2705\uFE0F]+/u, keys = document.getElementById('viewSecrets'), api = document.getElementById('rm_api_block');
  if (keys) for (const k of ['missing_key_text', 'key_saved_text']) { const old = keys.getAttribute(k); if (old && EMO.test(old)) { keys.setAttribute(k, old.replace(EMO, '')); bin.add(() => keys.setAttribute(k, old)); } }
  if (api) for (const i of api.querySelectorAll('input[placeholder]')) if (EMO.test(i.placeholder)) i.placeholder = i.placeholder.replace(EMO, '');
  // 只改有气泡的那几个字：旁边可能还藏着给读屏软件念的一句，整段重写会把它也翻到明面上
  const list = document.getElementById('select_chat_div'), tidy = () => { for (const e of list.querySelectorAll('.chat_messages_num')) if (e.textContent.includes('💬')) for (const w = document.createTreeWalker(e, 4); w.nextNode();) w.currentNode.data = w.currentNode.data.replace(/\s*💬/u, ' 层'); }; if (list) { bin.observe(new MutationObserver(tidy), [list, { childList: true, subtree: true }]); tidy(); }
  // 酒馆中文里漏掉没翻的几句，顺手补上（只在中文界面）
  if (/^zh/i.test(localStorage.getItem('language') || navigator.language || '')) {
    const fix = (box, sel, map) => { const b = document.querySelector(box); if (!b) return; const run = () => { for (const e of b.querySelectorAll(sel)) for (const [from, to] of map) if (e.childElementCount === 0 && e.textContent.includes(from)) e.textContent = e.textContent.replace(from, to); }; bin.observe(new MutationObserver(run), [b, { childList: true, subtree: true }]); run(); };
    fix('#Backgrounds', '.menu_button,.menu_button *', [['New Folder', '新建文件夹']]); fix('#world_info_pagination', 'option', [['/ page', '/ 页']]); fix('#select_chat_div', '.select_chat_block_mes', [['[The message is empty]', '（无文字内容）']]); fix('#rm_api_block', '#connection_profiles option', [['<None>', '（无）']]);
  }
  return {};
}

return{mountPlain};})();
// ═══ ui/quick.js
const $ui_quick=(()=>{const { calm, clamp, hoverable, marked }=$ui_motion;const { sound }=$shared_fx;// 快捷菜单：在窗外的空处按住往下一划，一串圆钮就从指尖垂下来，划到哪枚松手就是哪枚；点右键也能叫出来，再点一下选。
// 放的都是聊天里最常用的几样，按下去等于按酒馆自己那枚按钮。



const S = d => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`, P = d => `<path d="${d}"/>`, STEP = 62;
const ACT = {
  cont: ['继续写', S(P('M4 16H22M15 9 22 16 15 23M28 7V25')), 'option_continue'], again: ['重新生成', S(P('M26 16A10 10 0 1 1 22.6 8.5M23.5 3.5V9.5H17.5')), 'option_regenerate'], me: ['代我发言', S(P('M6 26 8 19 22 5 27 10 13 24ZM18 9 23 14M4 29H28')), 'option_impersonate'],
  mark: ['新建检查点', S(P('M9 28V5M9 6H25L20.5 11.5 25 17H9')), null], saves: ['存档列表', S(P('M11 4H21L27 10V22L21 28H11L5 22V10ZM10 13H22M10 19H18')), 'option_select_chat'], home: ['标题画面', S(P('M16 3 26 9V23L16 29 6 23V9ZM16 3V13M6 23 16 13 26 23')), 'option_close_chat'],
  lib: ['角色库', S(P('M5 5H14V14H5ZM18 5H27V14H18ZM5 18H14V27H5ZM18 18H27V27H18Z')), null], temp: ['临时聊天', S(P('M4.5 6H27.5V21.5H15.5L9 27V21.5H4.5Z')), null], menu: ['系统菜单', S(P('M5 9H27M5 16H27M5 23H27')), null],
  hemini: ['Hemini 设置', S(P('M16 3 27 16 16 29 5 16ZM16 9.5 21.5 16 16 22.5 10.5 16Z')), null], shop: ['创意工坊', S(P('M16 3 27 9.5V22.5L16 29 5 22.5V9.5ZM5 9.5 16 16 27 9.5M16 16V29')), null]
};
function mountQuick(bin, opts, ui) {
  const root = document.documentElement, box = document.createElement('div'); box.id = 'fort-ask'; box.setAttribute('role', 'menu'); box.hidden = true; document.body.append(bin.node(box)); const $ = id => document.getElementById(id);
  let press = null, open = false, hold = false, at = -1, list = [];
  const usable = id => { const e = $(id); return !!e && e.style.display !== 'none' && !e.classList.contains('disabled'); };
  const mate = () => window.__heminiPanelRuntime?.openShop ? window.__heminiPanelRuntime : null;     // Hemini 预设在用，才有它的两项
  const items = () => ui.home?.on ? ['lib', 'temp', ...mate() ? ['shop', 'hemini'] : [], 'menu'] : ['cont', 'again', 'me', 'mark', 'saves', 'home', ...mate() ? ['hemini'] : [], 'menu'].filter(k => k === 'mark' ? !!document.querySelector('#chat .last_mes .mes_create_bookmark') : !ACT[k][2] || usable(ACT[k][2]));
  // 哪儿算“空处”：看得见背景、没有窗也没有按钮的地方。别的扩展铺在上面的透明大框（比如立绘层）也算
  const SOLID = 'button,a,input,textarea,select,label,img,video,iframe,canvas:not(#fort-world),[role=button],.menu_button,#chat .mes,.welcomePanel,#send_form,.fort-win,.drawer-content,.drawer-toggle,.popup,dialog,.interactable,.cap';
  function blank(t) { if (t === document.body || t === root) return true; if (t?.nodeType !== 1 || t.closest(SOLID)) return false; const r = t.getBoundingClientRect(); if (r.width < 260 || r.height < 200) return false; const s = getComputedStyle(t); return s.backgroundImage === 'none' && /^(transparent|rgba\([^)]*, 0\))$/.test(s.backgroundColor) && /(^|,\s*)(auto|default|grab)$/.test(s.cursor); }
  const free = () => !marked('menu') && !marked('diving') && !document.querySelector('dialog[open],#hemini-shop-host') && innerWidth > 700;
  function show(x, y, sticky) {
    list = items(); if (!list.length) return; open = true; hold = !sticky; at = -1; const h = STEP * list.length, top = clamp(y + (sticky ? 6 : 26), 16, innerHeight - h - 16), left = clamp(x, 44, innerWidth - 220); box.innerHTML = '<i></i>' + list.map((k, i) => `<button type="button" role="menuitem" tabindex="-1" data-k="${k}" style="--n:${i}">${ACT[k][1]}<span>${ACT[k][0]}</span></button>`).join(''); box.hidden = false; box.style.cssText = `left:${left}px;top:${top}px`; box.firstChild.style.cssText = `top:${Math.min(0, y - top)}px;height:${Math.max(0, top - y) + h - STEP / 2}px`; box.classList.remove('out'); void box.offsetWidth; box.classList.add('in'); sound.play('drop'); if (sticky) pick(0, true);
  }
  function pick(i, quiet) { if (i === at) return; at = i; box.querySelectorAll('button').forEach((b, n) => b.classList.toggle('on', n === i)); if (!quiet && i >= 0) sound.play('step', i / list.length); }
  function shut() { if (!open) return; open = hold = false; press = null; box.classList.remove('in'); box.classList.add('out'); setTimeout(() => { if (!open) box.hidden = true; }, calm() ? 0 : 220); }
  function run(k) { shut(); sound.play('pick'); setTimeout(() => { if (k === 'mark') document.querySelector('#chat .last_mes .mes_create_bookmark')?.click(); else if (k === 'lib') document.querySelector('#rightNavHolder .drawer-icon')?.click(); else if (k === 'temp') document.querySelector('#chat .openTemporaryChat')?.click(); else if (k === 'menu') document.dispatchEvent(new CustomEvent('fort-menu')); else if (k === 'hemini') mate()?.open(); else if (k === 'shop') mate()?.openShop(); else $(ACT[k][2])?.click(); }, 60); }
  bin.on(document, 'pointerdown', e => { if (open && !box.contains(e.target)) { shut(); return; } if (e.button || e.pointerType === 'touch' || !hoverable() || open || !free() || !blank(e.target)) return; press = { x: e.clientX, y: e.clientY }; }, true);
  bin.on(document, 'mousedown', e => { if (press && blank(e.target)) e.preventDefault(); }, true);     // 不然往下划会把整页的字选中
  bin.on(document, 'pointermove', e => {
    if (press && !open) { const dx = Math.abs(e.clientX - press.x), dy = e.clientY - press.y; if (dx > 60 || dy < -20) press = null; else if (dy > 34 && dy > dx * 1.4) { getSelection()?.removeAllRanges(); show(press.x, press.y); } }
    if (open && hold) { const r = box.getBoundingClientRect(), i = Math.floor((e.clientY - r.top) / STEP); pick(i >= 0 && i < list.length && e.clientX > r.left - 90 && e.clientX < r.left + 230 ? i : -1); }
  }, true);
  bin.on(document, 'pointerup', () => { press = null; if (!open || !hold) return; hold = false; if (at >= 0) run(list[at]); else shut(); }, true); bin.on(window, 'blur', shut); bin.on(document, 'pointercancel', () => { press = null; if (hold) shut(); }, true);
  bin.on(document, 'contextmenu', e => { if (open) { e.preventDefault(); return; } if (!hoverable() || !free() || !blank(e.target) || e.shiftKey) return; e.preventDefault(); show(e.clientX, e.clientY, true); });
  bin.on(box, 'pointerover', e => { const b = e.target.closest('button'); if (b && !hold) pick([...box.querySelectorAll('button')].indexOf(b)); }, { passive: true }); bin.on(box, 'click', e => { const b = e.target.closest('button'); if (b) run(b.dataset.k); });
  bin.on(document, 'keydown', e => { if (!open) return; const v = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (v) pick((at + v + list.length) % list.length); else if (e.key === 'Enter' && at >= 0) run(list[at]); else if (e.key === 'Escape') shut(); else return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
  bin.add(shut); return { shut, get open() { return open; } };
}

return{mountQuick};})();
// ═══ ui/float.js
const $ui_float=(()=>{const { Spring, calm, marked, sleep, wake }=$ui_motion;// 菜单的悬浮感：从按钮那儿翻起来，斜着浮在画面上，跟着鼠标微微转，和两侧的信息栏是同一种灵动，只是轻一些。
// 菜单放在哪儿归酒馆算（它写在元素自己的 transform 里），这里只在它算好的位置上再叠一层动作，不改位置，也不写元素的 style。

function mountFloat(bin) {
  const live = new Map(), mx = new Spring(0, 60, 15), my = new Spring(0, 60, 15);
  function paint(e, s) { const n = 1 - s.rise.v / 100, x = mx.v / 100, y = my.v / 100, t = `perspective(${s.far}px) translate3d(${(s.dx - x * 4).toFixed(2)}px,${(s.dy + n * 16 * s.from - y * 3).toFixed(2)}px,0) rotateX(${(s.tip - n * 20 * s.from - y * 1.4).toFixed(2)}deg) rotateY(${(s.deg * (1 + n * 1.6) + x * 2.2).toFixed(2)}deg)`; s.a.effect.setKeyframes([{ transform: t }, { transform: t }]); }
  const tick = dt => { if (!live.size) return false; let go = mx.step(dt); go = my.step(dt) || go; for (const [e, s] of live) { go = s.rise.step(dt) || go; paint(e, s); } return go; };
  // 斜着放的东西，浏览器先按一倍大小画好再贴上去，普通屏上字会发虚。fine 是一段要走十一天半才放大到两倍的动画：眼下看不出变化，但浏览器会按两倍的精度去画，字就清楚了
  // deg：平时左右斜多少，正的是右边往远处去；tip：平时前后斜多少；from：1 从下往上翻起来，-1 从上往下翻下来；dx、dy：离酒馆算好的位置再挪开一点
  function show(e, { deg = 4.5, tip = 0, from = 1, far = 1000, dx = 0, dy = 0 } = {}) { hide(e); if (calm()) return; const a = e.animate([{}, {}], { duration: 1, fill: 'both', composite: 'add' }), s = { a, deg, tip, from, far, dx, dy, rise: new Spring(0, 230, 23), fine: marked('crisp') && e.animate([{ scale: 1 }, { scale: 2 }], 1e9) }; a.pause(); s.rise.to = 100; live.set(e, s); paint(e, s); wake(tick); }
  function hide(e) { const s = live.get(e); if (!s) return; live.delete(e); s.a.cancel(); s.fine && s.fine.cancel(); }
  // ≡ 和魔法棒：酒馆把它们显示出来的那一刻就接手，收起之后再放手
  // ≡ 就在聊天窗的左下角：贴着放，它的左边线会和聊天窗的左边线几乎叠成一条，看着像被斜切了一刀。所以让它离开那条线、抬起来一点，转轴放在正中，四条边一起往远处收（见 60-float.css）；按钮和它之间牵一根细线
  const HOW = { options: e => ({ deg: 8, tip: 2.5, far: 900, dx: 20, dy: -Math.max(0, Math.min(18, e.getBoundingClientRect().top - 14)) }), extensionsMenu: () => ({}) };
  for (const id of ['options', 'extensionsMenu']) { const e = document.getElementById(id), knob = document.getElementById(id === 'options' ? 'options_button' : 'extensionsMenuButton'); if (!e) continue; bin.add(() => knob?.removeAttribute('data-fort-open')); let open = false; const look = () => { const v = !!e.style.display && e.style.display !== 'none' || !e.style.display && e.getClientRects().length > 0; if (v === open) return; open = v; knob?.toggleAttribute('data-fort-open', v); if (v) show(e, HOW[id](e)); else hide(e); }; bin.observe(new MutationObserver(look), [e, { attributes: true, attributeFilter: ['style', 'class'] }]); }
  bin.on(document, 'pointermove', e => { if (!live.size) return; mx.to = (e.clientX / innerWidth * 2 - 1) * 100; my.to = (e.clientY / innerHeight * 2 - 1) * 100; wake(tick); }, { passive: true });
  bin.add(() => { sleep(tick); for (const e of [...live.keys()]) hide(e); }); return { show, hide };
}

return{mountFloat};})();
// ═══ ui/tour.js
const $ui_tour=(()=>{const { coach, coachCss, sound }=$shared_fx;const { hoverable, marked }=$ui_motion;const { onPhone }=$ui_phone;const { T }=$ui_words;// 第一次用拓展包的小教程：只讲酒馆原来没有的几样，其余一概不提。标题画面讲两处，第一次进聊天讲四五处；各出现一次，记在扩展设置里，换设备也不会再来。
// 和 Hemini 的引导是同一套气泡（shared/panel-coach.js），两边谁先开了，另一边就等它走完




const BASE = '.coach{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:none;color:var(--fort-ink);pointer-events:none;font-family:var(--fort-sans)} :where(.coach *){box-sizing:border-box} :where(.coach button){appearance:none;border:0;border-radius:0;cursor:pointer;background:none;color:inherit} :where(.coach h3,.coach p){margin:0} .coach>.co-spot,.coach>.co-bub{pointer-events:auto}';
function mountTour(bin, opts, ui) {
  const $ = s => document.querySelector(s), ctx = () => SillyTavern.getContext(), s = opts.settings || {}, seen = k => String(s.toured || '').includes(k), meet = k => { if (!seen(k)) { s.toured = (s.toured || '') + k + ' '; ctx().saveSettingsDebounced(); } }; let live = null, host = null, calm = 0, on = '', cut = false;
  const box = (...l) => { const r = l.flat().filter(Boolean).map(e => e.getBoundingClientRect?.() || e).filter(r => r.width > 4); if (!r.length) return null; const left = Math.min(...r.map(r => r.left)), top = Math.min(...r.map(r => r.top)), right = Math.max(...r.map(r => r.right)), bottom = Math.max(...r.map(r => r.bottom)); return { left, top, right, bottom, width: right - left, height: bottom - top }; };
  const word = k => ({ title: T[`first.${k}.title`], text: T[`first.${k}.text`], task: T[`first.${k}.task`] || '', good: T[`first.${k}.good`] || '' });
  // 屏幕左下、信息栏底下那一块空地：点右键的地方。菜单出来以后，亮着的范围跟着它走
  const ground = () => { const m = $('#fort-ask.in'); if (m) return box(...m.querySelectorAll('button')); const r = $('#fort-log .fort-win')?.getBoundingClientRect(), t = r?.width ? r.bottom + 16 : innerHeight * .6; return { left: 24, top: t, right: 24 + Math.max(200, r?.width || 0), bottom: innerHeight - 24, width: 200, height: innerHeight - 24 - t }; };
  const PLAN = {
    home: () => [{ k: 'home1', at: () => $('#fort-start .saves'), side: 'right' }, { k: 'home2', at: () => $('#fort-start [data-do=many]'), side: 'bottom' }],
    chat: () => { const hud = innerWidth > 1199 && innerHeight > 619 && !marked('nohud') && !marked('tight'), top = [...document.querySelectorAll('#top-settings-holder .hemini-nav')].filter(e => e.getClientRects().length); return [
      ...hud && !marked('dock-l') ? [{ k: 'log', at: () => $('#fort-log .fort-win'), side: 'right', enter: () => ui.hud?.fold('l', false) }] : [], ...hud && !marked('dock-r') ? [{ k: 'now', at: () => $('#fort-now .fort-win'), side: 'left', enter: () => ui.hud?.fold('r', false) }] : [],
      ...hud && !marked('dock-l') ? [{ k: 'fold', at: () => marked('fold-l') ? $('.fort-tab[data-side=l]') : $('#fort-log .fold'), tap: () => marked('fold-l') ? null : $('#fort-log .fold'), ok: () => marked('fold-l'), side: 'right' }] : [],
      ...hoverable() && innerWidth > 1199 && !marked('dock-l') && !marked('tight') ? [{ k: 'right', at: ground, ok: () => !!ui.quick?.open, side: 'right', enter: () => ui.hud?.fold('l', false) }] : [], ...top.length ? [{ k: 'top', at: () => box(top), side: 'bottom', enter: () => ui.quick?.shut() }] : []]; }
  };
  // 手机上讲的是另外几件：转盘、收起的顶栏、翻面。和电脑版分开记，换了设备各看各的
  Object.assign(PLAN, {
    mob1: () => [{ k: 'dial', at: () => $('#fort-pad'), side: 'bottom', enter: () => ui.dial?.show(true) }, { k: 'save', at: () => box($('#fort-start .saves'), $('#fort-start .save')), side: 'top' }],
    mob2: () => [{ k: 'brow', at: () => $('#fort-notch'), side: 'bottom', enter: () => ui.dial?.show(false) }, { k: 'flip', at: () => marked('face') ? $('#fort-log .fort-win') : $('.fort-edge[data-side=l]'), tap: () => marked('face') ? null : $('.fort-edge[data-side=l]'), ok: () => marked('face-l'), side: 'right' },
      ...ctx().powerUserSettings?.gestures !== false ? [{ k: 'swipe', at: () => { const r = $('#chat .last_mes')?.getBoundingClientRect(); return r && { left: r.left + 8, right: r.right - 8, top: Math.max(r.top, innerHeight * .42), bottom: Math.min(r.bottom, innerHeight - 64), width: r.width, height: 90 }; }, side: 'top', enter: () => ui.deck?.to(0) }] : []]
  });
  const where = () => { const w = place(); return w && onPhone() ? w === 'home' ? 'mob1' : 'mob2' : w; }, place = () => ui.home?.on && !$('#fort-start.none') && !$('#fort-start.wait') ? 'home' : marked('chat') && $('#chat>.mes[mesid]') && !$('#fort-enter') ? 'chat' : '';
  // 安静下来才开：没在加载、没在生成、没有别的窗，也没有 Hemini 自己的引导
  const busy = () => document.hidden || ['diving', 'hold', 'arrive', 'menu', 'over', 'form'].some(marked) || document.body.dataset.generating === 'true' || !!$('dialog[open],#preloader,#loader,#hemini-shop-host,#hemini-coach-host,#hemini-news-host,#hemini-pack-host,#hemini-settings-host') || [...document.getElementById('hemini-layer')?.children || []].some(h => h.shadowRoot?.querySelector('dialog[open]')) || ui.quick?.open || !!window.__heminiPanelRuntime?.asking?.() || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) && !!document.activeElement.value;
  function start(k) {
    const steps = PLAN[k](); if (live || !steps.length) return meet(k); host = document.createElement('div'); host.id = 'fort-tour-host'; host.classList.toggle('light-ink', !!opts.day); const root = host.attachShadow({ mode: 'open' }), st = document.createElement('style'), all = document.createElement('div'); st.textContent = BASE + '\n' + coachCss; all.className = 'coach'; root.append(st, all); document.body.append(host); try { all.setAttribute('popover', 'manual'); all.showPopover(); } catch { all.removeAttribute('popover'); }
    const was = ['l', 'r'].filter(x => marked('fold-' + x)); on = k; cut = false; sound.play('open'); addEventListener('keydown', keys, true);
    live = coach.run({ root: all, steps, words: { steps: steps.map(x => word(x.k)), done: word('done') }, onEnd() { live = null; if (!cut) meet(k); host?.remove(); host = null; removeEventListener('keydown', keys, true); ui.quick?.shut(); ui.deck?.to(0); for (const x of ['l', 'r']) ui.hud?.fold(x, was.includes(x)); } });
  }
  const keys = e => { if (e.key !== 'Escape' || !live) return; e.preventDefault(); e.stopImmediatePropagation(); live.stop(); };
  const timer = setInterval(() => { const k = where(); if (live && k !== on) { cut = true; return live.stop(); }      // 讲到一半换了画面：收掉，这一次不算看过
    if (live || !k || seen(k) || busy()) { calm = 0; return; } if (++calm >= 5) { calm = 0; start(k); } }, 350);
  bin.add(() => { clearInterval(timer); live?.stop(); host?.remove(); removeEventListener('keydown', keys, true); });
  return { replay() { s.toured = ''; ctx().saveSettingsDebounced(); }, get live() { return !!live; } };
}

return{mountTour};})();
// ═══ ui/scenes.js
const $ui_scenes=(()=>{const { SCENES }=$ui_world;// “背景”页最上面多一排：主题自带的几处场景。“自动”时标题画面在观测厅、聊天在雾城；点某一处就一直用它。
// 下面酒馆原来的图片照常能选，点了哪张就换成哪张。

function mountScenes(bin, opts, ui) {
  const tab = document.getElementById('bg_global_tab'), page = document.getElementById('Backgrounds'), W = ui.world; if (!tab || !page || !W) return null;
  const at = n => new URL(`../world/${n}${opts.day ? '-d' : ''}-s.webp`, new URL('ui/scenes.js',import.meta.url).href).href, pic = (n, c = '') => `<i${c} style="background-image:url('${at(n)}')"></i>`, box = document.createElement('section'); box.id = 'fort-scenes'; box.setAttribute('aria-label', '浮城景色');
  box.innerHTML = `<h4>浮城景色</h4><div>${[['auto', '自动'], ...Object.entries(SCENES).map(([k, v]) => [k, v[0]])].map(([k, n]) => `<button type="button" data-s="${k}"${k === 'auto' ? ' title="标题画面使用观测厅，聊天界面使用雾城"' : ''}>${k === 'auto' ? pic('hall') + pic('city', ' class="half"') : pic(k)}<b>${n}</b></button>`).join('')}</div><h4>我的图片</h4>`; tab.prepend(bin.node(box));
  const draw = () => { for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.s === W.which)); page.classList.toggle('fort-own-off', W.which !== 'own'); }; W.changed = draw; draw(); bin.add(() => page.classList.remove('fort-own-off'));
  bin.on(box, 'click', e => { const b = e.target.closest('button'); if (b) { W.scene(b.dataset.s); draw(); } });
  // 点了自己的图片（包括本来就选中的那张）：换过去
  bin.on(page, 'click', e => { const t = e.target.closest('.bg_example'); if (!t || e.target.closest('.jg-button,.jg-menu,.mobile-only-menu-toggle,button') || page.classList.contains('bg-selection-mode')) return; setTimeout(() => { if (W.which !== 'own') { W.scene('own'); draw(); } }, 60); });
  return { draw };
}

return{mountScenes};})();
// ═══ ui/cursor.js
const $ui_cursor=(()=>{// 光标：一枚切开的晶石，平时是冰色的，指到能点的地方变成琥珀色。
// 酒馆和各个扩展的样式里到处写着 cursor:pointer 之类，这里把它们扫一遍，每条照原来的选择器补一句，指到哪儿该是什么光标还是什么光标。
// 图在 cursor/night.css、day.css 的 --cur-* 变量里；Hemini 面板在影子结构里，也认这几个变量。
const MAP = { default: 'default', pointer: 'pointer', text: 'text', 'vertical-text': 'text', grab: 'grab', move: 'grab', 'all-scroll': 'grab', grabbing: 'grabbing', 'not-allowed': 'no', 'no-drop': 'no', crosshair: 'cross', cell: 'cross', help: 'help', progress: 'progress', wait: 'progress', 'ew-resize': 'ew', 'e-resize': 'ew', 'w-resize': 'ew', 'col-resize': 'ew', 'ns-resize': 'ns', 'n-resize': 'ns', 's-resize': 'ns', 'row-resize': 'ns', 'nwse-resize': 'nwse', 'nw-resize': 'nwse', 'se-resize': 'nwse', 'nesw-resize': 'nesw', 'ne-resize': 'nesw', 'sw-resize': 'nesw' };
const BASE = `html{cursor:var(--cur-default)}:where(a[href],summary,select,label[for]){cursor:var(--cur-pointer)}:where(input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit],[type=color],[type=file]),textarea,[contenteditable=true],[contenteditable=""]){cursor:var(--cur-text)}#chat :where(.mes_text,.mes_reasoning) :where(p,li,blockquote,pre,td,h1,h2,h3,h4){cursor:var(--cur-text)}`
  + [...new Set(Object.keys(MAP))].map(k => `[style*="cursor: ${k};"],[style$="cursor: ${k}"],[style*="cursor:${k};"],[style$="cursor:${k}"]{cursor:var(--cur-${MAP[k]})!important}`).join('');
function mountCursor(bin, opts) {
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return null;
  const el = document.createElement('style'); el.id = 'fort-cursor'; el.textContent = BASE; const set = on => { el.media = on ? 'all' : 'not all'; }; set(opts.settings?.cursor !== false); document.head.append(bin.node(el)); const kept = new Map(); let soon = 0;
  // 一张样式表：写了 cursor 的规则照抄选择器；套在 @media 里的连条件一起抄
  function read(rules, wrap = '') { let out = ''; for (const r of rules) { if (r.style) { const v = r.style.cursor, k = MAP[v]; if (k && r.selectorText) out += `${r.selectorText}{cursor:var(--cur-${k})${r.style.getPropertyPriority('cursor') ? '!important' : ''}}`; } else if (r.styleSheet) out += sheet(r.styleSheet); else if (r.cssRules && r.conditionText) { const q = read(r.cssRules); if (q) out += `${r.type === 12 ? '@supports' : r.constructor.name === 'CSSContainerRule' ? '@container' : '@media'} ${r.conditionText}{${q}}`; } } return out; }
  function sheet(s) { try { const t = read(s.cssRules); return s.media?.mediaText && t ? `@media ${s.media.mediaText}{${t}}` : t; } catch { return ''; } }   // 别的网站的样式表读不到，跳过
  // 每张样式表抄下来的那份记着；不在页面里的丢掉，内容没变就不重写，表不会越聊越长
  function scan() {
    soon = 0; shade(); const live = new Set(), parts = new Set(); for (const s of document.styleSheets) { const n = s.ownerNode; if (!n || n === el || s.disabled) continue; live.add(n); const stamp = (n.href || '') + '|' + (n.nodeName === 'STYLE' ? n.textContent.length + n.textContent.slice(-40) : ''); let t = kept.get(n); if (!t || t.stamp !== stamp) { t = { stamp, css: sheet(s) }; kept.set(n, t); } if (t.css) parts.add(t.css); }
    for (const n of kept.keys()) if (!live.has(n)) kept.delete(n); const next = BASE + [...parts].join(''); if (next !== el.textContent) el.textContent = next; if (el.nextSibling) document.head.append(el);
  }
  // 角色卡自带的界面多半各自装在一个小网页（iframe）里，光标一移进去就会变回系统的。同一个酒馆里的那些，也给它们换上。
  // 图只备一份，大家引用；一次处理一个，趁页面闲着做
  let face = ''; const urls = [], pics = () => face ||= ':root{' + [...new Set(Object.values(MAP))].map(k => { const v = getComputedStyle(document.documentElement).getPropertyValue('--cur-' + k); return `--cur-${k}:${v.replace(/url\("data:image\/png;base64,([^"]+)"\)/g, (_, b) => { const u = URL.createObjectURL(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'image/png' })); urls.push(u); return `url("${u}")`; })}`; }).join(';') + '}';
  const line = [], worn = new Set(); let busy = 0; const pump = () => { busy = 0; const f = line.shift(); if (!f) return; try { const d = f.isConnected && f.contentDocument, root = d?.head || d?.documentElement; if (root && el.media === 'all' && !d.getElementById('fort-cursor')) { let css = ''; for (const s of d.styleSheets) css += sheet(s); const e = d.createElement('style'); e.id = 'fort-cursor'; e.textContent = pics() + BASE + css; root.append(e); worn.add(new WeakRef(e)); } } catch { /* 别的网站的小网页，碰不到 */ } if (line.length) idle(); }, idle = () => { if (!busy) busy = window.requestIdleCallback ? requestIdleCallback(pump, { timeout: 2500 }) : setTimeout(pump, 300); };
  const wear = f => { if (line.includes(f)) return; line.push(f); idle(); }, meet = f => { if (f.dataset.fortCur) return; f.dataset.fortCur = '1'; f.addEventListener('load', () => setTimeout(() => wear(f), 350)); wear(f); }, look = n => { if (n.nodeName === 'IFRAME') meet(n); else if (n.nodeType === 1) for (const f of n.getElementsByTagName('iframe')) meet(f); };
  const chat = document.getElementById('chat'); if (chat) { bin.observe(new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) look(n); }), [chat, { childList: true, subtree: true }]); look(chat); } bin.add(() => { line.length = 0; for (const r of worn) r.deref()?.remove(); for (const u of urls) URL.revokeObjectURL(u); for (const f of document.querySelectorAll('iframe[data-fort-cur]')) f.removeAttribute('data-fort-cur'); });
  // 还有些界面装在影子结构里（卡片脚本常这么做），外面的样式进不去：在里面补一张。颜色变量能传进去，图不用再带
  const inner = new WeakMap(), shade = () => { if (el.media !== 'all') return; for (const e of document.querySelectorAll('body>*,#hemini-layer>*,#chat .mes_text *')) { const r = e.shadowRoot; if (!r || /^hemini-(settings|shop)-host/.test(e.id)) continue; const all = [...r.styleSheets, ...r.adoptedStyleSheets].filter(x => x.ownerNode?.id !== 'fort-cursor'), stamp = all.length + '|' + all.reduce((n, x) => { try { return n + x.cssRules.length; } catch { return n; } }, 0); if (inner.get(r) === stamp) continue; inner.set(r, stamp); let css = ''; for (const x of all) css += sheet(x); let q = r.getElementById('fort-cursor'); if (!q) { q = document.createElement('style'); q.id = 'fort-cursor'; r.append(q); worn.add(new WeakRef(q)); } q.textContent = BASE.replace('html{', ':host{') + css; } };
  const later = () => { if (!soon) soon = window.requestIdleCallback ? requestIdleCallback(scan, { timeout: 1500 }) : setTimeout(scan, 200); }; later();
  bin.observe(new MutationObserver(l => { if (l.some(m => [...m.addedNodes].some(n => n !== el && /^(LINK|STYLE)$/.test(n.nodeName)))) setTimeout(later, 400); }), [document.head, { childList: true }]);
  const { eventTypes: ev } = SillyTavern.getContext(); for (const n of [ev.CHAT_CHANGED, ev.CHARACTER_MESSAGE_RENDERED, ev.APP_READY]) bin.hear(n, later);
  return { scan, set(on) { set(on); if (on) { for (const f of document.querySelectorAll('#chat iframe')) wear(f); } else for (const r of worn) { const q = r.deref(); if (q) inner.delete(q.getRootNode()); q?.remove(); worn.delete(r); } if (on) shade(); } };
}

return{mountCursor};})();
// ═══ ui/badge.js
const $ui_badge=(()=>{// 标签页图标：酒馆的标志换上限定配色，形状不动。换走主题时还回去。
const ICONS = { night: '夜航', day: '晴空', dusk: '暮色', neon: '霓虹' };
function mountBadge(bin, opts) {
  const old = document.querySelector('link[rel~=icon]'), was = old?.getAttribute('href'), type = old?.getAttribute('type'), link = old || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'icon' }));
  const show = () => { const k = ICONS[opts.settings?.icon] ? opts.settings.icon : opts.day ? 'day' : 'night'; link.type = 'image/svg+xml'; link.href = new URL(`../icons/${k}.svg`, new URL('ui/badge.js',import.meta.url).href).href; }; show();
  bin.add(() => { if (!old) return link.remove(); if (type) link.type = type; else link.removeAttribute('type'); link.setAttribute('href', was || 'favicon.ico'); });
  return { show };
}

return{ICONS,mountBadge};})();
// ═══ ui/cover.js
const $ui_cover=(()=>{const { calm, mark, still }=$ui_motion;const { layer }=$shared_fx;// 设置面板和创意工坊铺满整屏：等它张开、盖严了，后面的聊天和标题画面淡出去、冻住；它一关就原样接上。工坊不透明，连背景也一起停画。


// ── 手机上开关创意工坊 ── 工坊是从图标裁一个圆张开的，每一帧都要把整页重画一遍，手机画不过来，就会整块漏出后面的标题画面，来回闪。
// 这里把那段动画换成淡入淡出（只换画面，时间到了照常收尾），底下再垫一整块纯色：纯色不用画，工坊哪一块漏了一拍，看到的也还是同一个底色。
// 首页那几行字也管一下：网上的清单一回来，工坊会把它们换成新的，入场动画跟着从头放，看着像消失又出现。后来换上的直接显示
const finger = matchMedia('(pointer: coarse)');
function soften(host) {
  const root = host?.shadowRoot, d = root?.querySelector('dialog.mall'); if (!d || !finger.matches || calm()) return; const out = host.id !== 'hemini-shop-host';
  if (!root.querySelector('#fort-soft')) {
    const s = document.createElement('style'), floor = getComputedStyle(d).backgroundColor; s.id = 'fort-soft';
    s.textContent = `dialog.mall{will-change:opacity}dialog.mall::backdrop{background:${floor}!important;will-change:opacity;animation:fort-floor .26s ease-out both}dialog.mall[data-shut]::backdrop{animation:fort-floor-out .22s ease-in both}@keyframes fort-floor{from{opacity:0}}@keyframes fort-floor-out{to{opacity:0}}dialog.mall[data-fort-said] .h-say:not(.new)>*{animation:none!important}`;
    root.append(s); new MutationObserver(l => { if (l.some(m => m.addedNodes.length && m.target.classList?.contains('h-say'))) d.setAttribute('data-fort-said', ''); }).observe(d, { childList: true, subtree: true });
  }
  for (const a of d.getAnimations()) if (a.effect?.getKeyframes?.().some(k => /^circle/.test(k.clipPath || ''))) { a.effect.setKeyframes(out ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }]); a.effect.updateTiming({ duration: out ? 220 : 260, easing: out ? 'ease-in' : 'ease-out' }); }
}
function mountCover(bin, opts, ui) {
  let now = '', timer = 0, deep = 0; const has = id => !!document.getElementById(id);
  function look() {
    const k = has('hemini-shop-host') ? 'shop' : has('hemini-settings-host') ? 'panel' : ''; soften(document.querySelector('#hemini-shop-host,#hemini-shop-host-out')); if (k === now) return; now = k; clearTimeout(timer); clearTimeout(deep);
    if (k !== 'shop') ui.world?.rest(false); else deep = setTimeout(() => ui.world?.rest(true), 1200);
    if (!k) { mark('over', false); still('over', false); return; } timer = setTimeout(() => { mark('over'); still('over', true, 260); }, 720);
  }
  // 窗挂在 #hemini-layer 里；老一点的面板直接挂在 <body> 下面。关窗的一刻它先改名、再散掉，所以连 id 一起看
  const eye = new MutationObserver(look); bin.observe(eye, [document.body, { childList: true }], [layer(), { childList: true, subtree: true, attributes: true, attributeFilter: ['id'] }]); look();
  bin.add(() => { clearTimeout(timer); clearTimeout(deep); mark('over', false); still('over', false); });
  return { get now() { return now; } };
}

return{mountCover};})();
// ═══ ui/relief.js
const $ui_relief=(()=>{// 给酒馆本身减负。每一条都从外面加、随时能撤：先看酒馆现在的样子对不对得上，对不上就不动，照它原来的方式运行。
//   1. 进存档的路上：玩家看到的是隧道，几十层楼先不排版，只排最后一屏，慢电脑上能早一两秒落地。平时滚动不这么做：试过让远处的楼层整个跳过，翻到时再现排，反而掉帧。
//   2. 保存设置：酒馆每次改一个开关，都要把整份设置重新写成文字。预设里夹着的大脚本有一两兆，每次都要逐字转写一遍；转写好的留着，下次直接用。
//   3. 不玩的大卡：玩过的卡，酒馆会把整张一直留在内存里，夹着素材的一张就是一两百兆。换去玩别的，就把它放回“只记摘要”的样子，下次打开再读。
function mountRelief(bin, opts, ui) {
  const chat = document.getElementById('chat'), ctx = () => SillyTavern.getContext(), out = {};

  // ── 1. 进存档的路上 ──
  if (chat && CSS.supports('content-visibility', 'auto') && CSS.supports('contain-intrinsic-height', 'auto 600px')) { const css = document.createElement('style'); css.id = 'fort-relief'; css.textContent = '[data-fort-hold] #chat:not([data-tt-chat-surface=bounded])>.mes:not(.last_mes){content-visibility:auto;contain-intrinsic-height:auto 600px}'; document.head.append(bin.node(css)); }

  // ── 2. 保存设置 ── JSON.rawJSON：把已经写好的一段原样放进去。写出来的结果和原来一字不差
  if (typeof JSON.rawJSON === 'function') {
    const done = new WeakSet(), BIG = 60000, wrap = o => {
      if (!o || typeof o.content !== 'string' || o.content.length < BIG || done.has(o) || Object.hasOwn(o, 'toJSON') || !Object.isExtensible(o)) return; done.add(o); let text = null, raw = null;
      Object.defineProperty(o, 'toJSON', { configurable: true, enumerable: false, writable: true, value() { if (text !== this.content) { text = this.content; raw = typeof text === 'string' ? JSON.rawJSON(JSON.stringify(text)) : text; } return { ...this, content: raw }; } }); for (let i = held.length; i--;) if (!held[i].deref()) held.splice(i, 1); held.push(new WeakRef(o));
    }, held = [];      // 只留弱引用：换了预设，旧的那份大脚本才放得掉
    bin.add(() => { for (const r of held) { const o = r.deref(); if (o) Reflect.deleteProperty(o, 'toJSON'); } });
    const walk = l => { if (Array.isArray(l)) for (const x of l) { wrap(x); if (Array.isArray(x?.scripts)) walk(x.scripts); if (Array.isArray(x?.value)) walk(x.value); else wrap(x?.value); } }, look = () => { try { const c = ctx(); walk(c.chatCompletionSettings?.extensions?.tavern_helper?.scripts); const h = c.extensionSettings?.tavern_helper?.script; walk(h?.scripts); } catch { /* 样子变了就算了 */ } };
    look(); const { eventTypes: ev } = ctx(); for (const n of [ev.SETTINGS_UPDATED, ev.OAI_PRESET_CHANGED_AFTER, ev.PRESET_CHANGED]) bin.hear(n, look);
  }
  // ── 3. 不玩的大卡 ── 只在酒馆本来就是“先记摘要、打开再读”的方式下才动：摘要里有哪几格，照着现成的摘要抄，以后酒馆加了减了都跟得上
  const { eventTypes: ev } = ctx(), slim = (o, like) => { const r = {}; for (const k in like) r[k] = k === 'shallow' ? true : like[k] && typeof like[k] === 'object' && !Array.isArray(like[k]) ? slim(o?.[k] || {}, like[k]) : o?.[k]; return r; };
  let rest = 0; const put = () => { clearTimeout(rest); rest = setTimeout(() => { const c = ctx(), l = c.characters, like = l?.find(x => x?.shallow); if (!like || c.groupId || typeof c.unshallowCharacter !== 'function' || document.body.dataset.generating === 'true') return; const keep = [l[c.characterId]?.avatar, ui.home?.who?.()]; for (let i = 0; i < l.length; i++) { const x = l[i]; if (x && !x.shallow && !keep.includes(x.avatar) && (x.json_data?.length || 0) > 2e6) l[i] = slim(x, like); } }, 9000); };
  bin.hear(ev.CHAT_CHANGED, put); bin.add(() => clearTimeout(rest)); out.put = put;
  return out;
}

return{mountRelief};})();
// ═══ ui/dial.js
const $ui_dial=(()=>{const { Spring, calm, clamp, drive, mark, marked, sleep, undrive, wake }=$ui_motion;const { buzz, onPhone, onSide }=$ui_phone;const { sound }=$shared_fx;// 手机上的顶栏：一只转盘。正中是 Hemini 的徽记，其余图标往两边排开，越靠边越小、越淡，像从弧面的另一头转过来。
// 一拨就转，过一格响一声、震一下；点哪枚就开哪一页，转盘自己把它转到正中。往下读的时候收走，往回滑、或者点一下顶上那道短线就回来。横屏时竖在左边，高度全让给正文。
// 图标还是酒馆自己的那几枚，这里只管它们站在哪儿。




function mountDial(bin, opts, ui) {
  const holder = document.getElementById('top-settings-holder'), chat = document.getElementById('chat'); if (!holder || !ui.menu || !chat) return null;
  const mk = (tag, id, html = '') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; if (tag === 'button') e.type = 'button'; else e.setAttribute('aria-hidden', 'true'); document.body.append(bin.node(e)); return e; };
  const brow = mk('div', 'fort-brow', '<i></i>'), pad = mk('div', 'fort-pad'), tag = mk('div', 'fort-dialname'), notch = mk('button', 'fort-notch', '<i></i>'); notch.setAttribute('aria-label', '显示顶栏');
  const pos = new Spring(0, 150, 21), away = new Spring(0, 190, 26); let items = [], shown = true, held = null, mid = -1, swallow = false, named = 0, safe = [0, 0];
  const inset = () => { const s = getComputedStyle(brow.firstElementChild); safe = [parseFloat(s.paddingTop) || 0, parseFloat(s.paddingLeft) || 0]; };
  function scan() {
    for (const x of items) undrive(x.el); items = []; if (!onPhone()) return; inset();
    const nav = k => { const e = document.getElementById('hemini-nav-' + k); return e?.isConnected ? [{ el: e, name: k === 'shop' ? '创意工坊' : 'Hemini' }] : []; };
    items = [...nav('panel'), ...ui.menu.cells().map(c => ({ el: c.toggle, name: c.name, cell: c })), ...nav('shop')]; for (const x of items) x.el.setAttribute('data-fort-seat', ''); mid = -1; paint();
  }
  // 第 i 枚离正中几格。转盘是连着的，转过头就从另一边回来
  const off = i => { const n = items.length || 1, d = (((i - pos.v / 100) % n) + n * 1.5) % n - n / 2; return d; };
  function paint() {
    const n = items.length; if (!n) return; const side = onSide(), W = innerWidth, H = innerHeight, half = (side ? H : Math.min(W, 520)) / 2, step = 165 / Math.max(9, n) * Math.PI / 180, R = (half - 7) / Math.sin(step * (Math.max(9, n) - 1) / 2), gone = away.v / 100; let best = 0, near = 9;
    for (const [i, x] of items.entries()) {
      const d = off(i), a = d * step, c = Math.cos(a), along = Math.sin(a) * R, dip = (1 - c) * 13, s = (.50 + .50 * c) * (side ? .92 : 1); if (Math.abs(d) < near) { near = Math.abs(d); best = i; }
      // 两头那枚缩小了也不能伸出屏幕，不然整页会被撑宽。往里收会和旁边那枚叠上，所以排到第五格就看不见了
      const edge = 24 * s + 4, inside = (v, len) => clamp(v, edge, len - edge), px = side ? safe[1] + 36 - dip - gone * (90 + safe[1]) : inside(W / 2 + along, W), py = side ? inside(H / 2 + along, H) : safe[0] + 32 - dip - gone * (84 + safe[0]);
      drive(x.el, { transform: `translate3d(${(px - 24).toFixed(2)}px,${(py - 24).toFixed(2)}px,0) scale(${s.toFixed(3)})`, opacity: (clamp((c - .10) * 1.9, 0, 1) * clamp((5 - Math.abs(d)) * 1.4, 0, 1)).toFixed(3), zIndex: 3010 + Math.round(c * 10) });
    }
    drive(brow, { opacity: (1 - gone).toFixed(3), transform: side ? `translate3d(${(-gone * 60).toFixed(1)}px,0,0)` : `translate3d(0,${(-gone * 60).toFixed(1)}px,0)` });
    if (best !== mid) { const first = mid < 0; mid = best; tag.textContent = items[mid].name; if (!first && held?.moved) { sound.play('step', mid / n); buzz(5); } }
  }
  const tick = dt => { const a = held?.moved ? false : pos.step(dt), b = away.step(dt); paint(); return a || b; };
  // 转到第 i 枚：挑近的那边走
  function face(i, quick) { const to = pos.v + off(i) * 100; if (quick || calm()) pos.jump(to); else pos.to = to; wake(tick); }
  // Hemini 那两颗是面板脚本后来才放进来的，也可能换过一批：每次露面前对一遍人数
  const missing = () => [...holder.querySelectorAll('.hemini-nav')].some(e => !e.hasAttribute('data-fort-seat'));
  function show(v, quick) { if (v && missing()) scan(); if (v === shown && !quick) return; shown = v; mark('brow', v); away.to = v ? 0 : 100; if (quick || calm()) away.jump(away.to); wake(tick); }

  // ── 拨 ── 酒馆的设置窗都套在顶栏里面，所以只认落在图标上、或图标之间那一条的手指：在窗里横着划、上下翻，都不算拨转盘
  const onDial = t => pad.contains(t) || items.some(x => x.el.contains(t));
  const down = e => { if (!onPhone() || e.button || !e.isPrimary || !shown || !onDial(e.target) || document.documentElement.hasAttribute('data-tt-drawer-bar')) return; held = { id: e.pointerId, x: e.clientX, y: e.clientY, at: pos.v, v: 0, last: 0, t: performance.now(), moved: false }; };
  const move = e => {
    if (!held || e.pointerId !== held.id) return; const d = onSide() ? e.clientY - held.y : e.clientX - held.x; if (!held.moved) { if (Math.abs(d) < 10) return; held.moved = true; held.zero = d; mark('spin'); clearTimeout(named); try { pad.setPointerCapture(e.pointerId); } catch { /* 手指已经抬了 */ } }
    const now = performance.now(), x = d - held.zero; held.v = held.v * .6 + (x - held.last) / Math.max(1, now - held.t) * .4; held.last = x; held.t = now; pos.jump(held.at - x / 50 * 100); paint();
  };
  const up = e => {
    if (!held || e.pointerId !== held.id) return; const h = held; held = null; if (!h.moved) return; if (e.type === 'pointercancel') { pos.to = Math.round(h.at / 100) * 100; wake(tick); named = setTimeout(() => mark('spin', false), 300); return; } swallow = true; setTimeout(() => { swallow = false; }, 60); if (performance.now() - h.t > 90) h.v = 0;
    pos.s = -h.v * 1000 / 50 * 100 * .5; pos.to = Math.round((pos.v - h.v * 190 / 50 * 100) / 100) * 100; wake(tick); named = setTimeout(() => mark('spin', false), 900);
    // 菜单开着时，转到哪枚就换到哪一页
    const n = items.length, i = ((Math.round(pos.to / 100) % n) + n) % n, c = items[i]?.cell; if (ui.menu.page && c && c.el !== ui.menu.page.el) setTimeout(() => { if (!held && ui.menu?.page && ui.menu.page.el !== c.el) ui.menu.go(c.el.id); }, 170);
  };
  for (const e of [holder, pad]) { bin.on(e, 'pointerdown', down, true); bin.on(e, 'pointermove', move, true); for (const t of ['pointerup', 'pointercancel']) bin.on(e, t, up, true); bin.on(e, 'click', e => { if (swallow) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); }

  // ── 收和放 ── 往下读就让开，往回滑就出来；停在最顶上时总在
  let top = 0, sum = 0, late = 0; const read = () => marked('chat') && !marked('menu') && !marked('start'), typing = () => document.activeElement?.id === 'send_textarea';
  bin.on(chat, 'scroll', () => { const y = chat.scrollTop, d = y - top; top = y; if (!onPhone() || !read()) return; sum = Math.sign(d) === Math.sign(sum) ? sum + d : d; if (y < 10) return show(!marked('face')); if (sum > 22) show(false); else if (sum < -46 && !typing()) show(!marked('face')); }, { passive: true });
  bin.on(notch, 'click', () => { sum = 0; show(true); sound.play('step', .4); buzz(); });
  const state = () => { clearTimeout(late); if (!onPhone()) return; if (marked('face')) return show(false); if (!read()) return show(true); late = setTimeout(() => { if (read() && chat.scrollTop > 10 && !held && !marked('spin')) show(false); }, 2600); };
  bin.observe(new MutationObserver(state), [document.documentElement, { attributes: true, attributeFilter: ['chat', 'menu', 'start', 'face', 'phone'].map(k => 'data-fort-' + k) }]);
  bin.on(document, 'focusin', e => { if (e.target.id === 'send_textarea' && onPhone() && read()) show(false); });
  bin.add(ui.menu.onChange(c => { if (!onPhone()) return; const i = c ? items.findIndex(x => x.cell?.el === c.el) : 0; if (i >= 0) face(i); }));
  const again = () => { for (const e of holder.querySelectorAll('[data-fort-seat]')) e.removeAttribute('data-fort-seat'); scan(); state(); mark('brow', onPhone() && shown); }; bin.add(ui.phone.onTurn(again)); bin.on(window, 'resize', () => { if (onPhone()) { inset(); paint(); } }); let soon = 0; bin.observe(new MutationObserver(() => { clearTimeout(soon); soon = setTimeout(scan, 60); }), [holder, { childList: true }]); again();
  // 菜单开着时，手指落在两枚图标中间也算在拨转盘。酒馆会把它当成“点了外面”，把菜单收掉，所以不让它听见
  for (const t of ['touchstart', 'mousedown']) bin.on(pad, t, e => e.stopPropagation(), { passive: true });
  bin.add(() => { clearTimeout(late); clearTimeout(named); clearTimeout(soon); sleep(tick); for (const x of items) { undrive(x.el); x.el.removeAttribute('data-fort-seat'); } undrive(brow); mark('spin', false); mark('brow', false); });
  return { show, face, get shown() { return shown; } };
}

return{mountDial};})();
// ═══ ui/deck.js
const $ui_deck=(()=>{const { Spring, calm, clamp, drive, mark, marked, sleep, undrive, wake }=$ui_motion;const { buzz, onPhone }=$ui_phone;const { sound }=$shared_fx;// 手机上的三面：正中是聊天，左面是剧情，右面是本轮。横着一划，整面像立方体一样转过去；屏幕两边那道细线点一下也行。
// 平时聊天身上不挂任何变形，转起来才挂上，到位就摘掉：字不发虚，酒馆自己的浮层也不会跟着跑偏。




function mountDeck(bin, opts, ui) {
  const sheld = document.getElementById('sheld'), chat = document.getElementById('chat'), log = document.getElementById('fort-log'), now = document.getElementById('fort-now'); if (!sheld || !chat || !log || !now) return null;
  const faces = [[log, -1, '剧情'], [sheld, 0, ''], [now, 1, '本轮']], turn = new Spring(0, 130, 21); let at = 0, held = null, busy = false; const tabs = [];
  for (const [side, name] of [[-1, '剧情'], [1, '本轮']]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'fort-edge'; b.dataset.side = side < 0 ? 'l' : 'r'; b.setAttribute('aria-label', '打开「' + name + '」'); b.innerHTML = '<i></i>'; document.body.append(bin.node(b)); bin.on(b, 'click', () => to(side)); tabs.push(b); }
  const usable = () => onPhone() && marked('chat') && !marked('menu') && !marked('start') && !marked('hold') && !document.querySelector('dialog[open]');
  // 转过去的那面要暗下来。整面变透明会把后面的浮城透出来，所以面本身不动，上面盖一层暗色
  const veils = faces.map(([e]) => { const i = document.createElement('i'); i.className = 'fort-veil'; i.setAttribute('aria-hidden', 'true'); (e === sheld ? e : e.querySelector('.fort-win') || e).append(bin.node(i)); return i; });
  let W = innerWidth; bin.on(window, 'resize', () => { W = innerWidth; });
  function paint() {
    const t = turn.v / 100;
    for (const [n, [e, k]] of faces.entries()) { const a = k - t, see = Math.abs(a) < .995; drive(veils[n], { opacity: Math.min(.58, Math.abs(a) * .66).toFixed(3) }); drive(e, { transform: `perspective(${Math.round(W * 2.6)}px) translate3d(0,0,${-W / 2}px) rotateY(${(a * 90).toFixed(3)}deg) translate3d(0,0,${W / 2}px)`, opacity: see ? '1' : '0' }); }
  }
  function begin() { if (busy) return; busy = true; mark('face'); mark('turning'); }
  function end() { if (at) ui.hud?.look(); busy = false; mark('turning', false); for (const e of [...faces.map(f => f[0]), ...veils]) undrive(e); mark('face', at !== 0); mark('face-l', at < 0); mark('face-r', at > 0); }
  const tick = dt => { if (held) return false; const more = turn.step(dt) && (Math.abs(turn.v - turn.to) > .3 || Math.abs(turn.s) > 9); if (more) { paint(); return true; } turn.jump(at * 100); end(); return false; };
  function to(k, v = 0) { if (k && !usable()) return; k = clamp(k, -1, 1); const was = at; at = k; begin(); turn.to = k * 100; turn.s = v; if (calm()) { turn.jump(k * 100); return end(); } if (was !== k) { sound.play('page'); buzz(9); } paint(); wake(tick); }

  // ── 划 ── 上下是浏览器的（touch-action: pan-y），左右归这里。能横着滚的代码块、表格，划它自己；正在选字、改消息时不抢
  const sideways = e => { for (let n = e; n && n !== chat && n !== document.body; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; if (/^(INPUT|TEXTAREA|SELECT|IFRAME)$/.test(n.tagName) || n.isContentEditable || n.classList.contains('tower')) return true; } return false; };
  // 最后一条回复上横着划，酒馆原来是换一条候选。这个习惯留着，只有从屏幕两边起手的才算翻面
  const claimed = e => at === 0 && !!e.target.closest?.('.last_mes') && Math.min(e.clientX - (marked('land') && marked('brow') ? 66 : 0), innerWidth - e.clientX) > 46;
  const down = e => { if (e.pointerType === 'mouse' || !e.isPrimary || !onPhone() || !usable() && at === 0 || sideways(e.target) || claimed(e)) return; held = null; start = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; }; let start = null, block = 0;
  const move = e => {
    if (!start || e.pointerId !== start.id) return; const dx = e.clientX - start.x, dy = e.clientY - start.y; if (!held) { if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return; if (Math.abs(dx) < Math.abs(dy) * 1.8 || String(getSelection() || '')) { start = null; return; } held = { base: turn.v, zero: dx, last: dx, v: 0, t: performance.now() }; begin(); }
    const n = performance.now(); held.v = held.v * .6 + (dx - held.last) / Math.max(1, n - held.t) * .4; held.last = dx; held.t = n; let v = held.base - (dx - held.zero) / innerWidth * 118; if (Math.abs(v) > 100) v = Math.sign(v) * (100 + (Math.abs(v) - 100) * .18); turn.jump(v); paint();
  };
  const reach = () => Math.min(80, Math.max(56, innerWidth * .16));
  // 松手翻不翻：慢慢拖，要拖过三成屏宽（横屏最多 140 像素）；快快一甩，要够快，也要划过和换候选一样远（竖屏 62、横屏 80 像素左右）。拖到一半往回收，或者被系统打断，就回原位
  const up = e => { if (!start || e.pointerId !== start.id) return; const h = held; held = start = null; if (!h) return; block = performance.now() + 350; const fast = performance.now() - h.t > 90 ? 0 : h.v, way = -Math.sign(h.last), along = -fast * way, far = Math.abs(h.last), go = e.type !== 'pointercancel' && far >= reach() && along > -.3 && (far > Math.min(innerWidth * .3, 140) || along > .6); to(at + (go ? way : 0), clamp(-fast / innerWidth * 118000, -900, 900)); };
  bin.on(window, 'pointerdown', e => { if (e.target.closest?.('#chat,#fort-log,#fort-now,.fort-edge,#fort-notch')) down(e); }, { passive: true, capture: true });
  bin.on(window, 'pointermove', move, { passive: true }); for (const t of ['pointerup', 'pointercancel']) bin.on(window, t, up, { passive: true });
  bin.on(document, 'click', e => { if (performance.now() < block) { block = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // 酒馆自己也听左右划，而且不管划在哪儿都会换候选回复：划在旧楼层上，会白白多生成一条。翻面的这一下，和划在旧楼层上的，都不让它听见。
  // 它只要横着动过 20 像素就算数，翻页时手指带一点斜也会中；划到最后一条候选还会当场重写，白花一次费用。所以要划得够远、够平，正在横着看代码块和表格、正在选字的也不算
  const slip = e => { const d = e.detail || {}, x = Math.abs(d.xEnd - d.xStart), y = Math.abs(d.yEnd - d.yStart); return x < reach() || x < y * 2 || sideways(e.target) || !!String(getSelection() || ''); };
  for (const t of ['swiped-left', 'swiped-right']) bin.on(document, t, e => { if (onPhone() && (performance.now() < block + 200 || at || !e.target.closest?.('.last_mes') || slip(e))) e.stopImmediatePropagation(); }, true);
  // 离开聊天、开了菜单，就转回正面
  bin.observe(new MutationObserver(() => { if (at && (!marked('chat') || marked('start') || !onPhone())) { at = 0; turn.jump(0); sleep(tick); end(); } }), [document.documentElement, { attributes: true, attributeFilter: ['chat', 'start', 'phone'].map(k => 'data-fort-' + k) }]);
  // 换了一份存档，就转回正面看它
  { const c = SillyTavern.getContext(), n = c.eventTypes.CHAT_CHANGED; let id = c.chatId; const came = v => { if (v === id) return; id = v; if (at && onPhone()) to(0); }; bin.hear(n, came); }
  bin.on(document, 'keydown', e => { if (e.key === 'Escape' && at) { e.preventDefault(); e.stopPropagation(); to(0); } }, true);
  bin.add(() => { sleep(tick); for (const e of [...faces.map(f => f[0]), ...veils]) undrive(e); for (const k of ['face', 'face-l', 'face-r', 'turning']) mark(k, false); });
  return { to, get at() { return at; } };
}

return{mountDeck};})();
// ═══ ui/hand.js
const $ui_hand=(()=>{const { marked }=$ui_motion;// 少些误触：手机的返回键先关掉最上面那层，不会一下退出酒馆；正在写的时候屏幕不熄；切到别的标签页去等，写完了标题上看得见。
// 另外两件跟预设有关的也放在这里：自己发起的刷新，刷完回到原来的聊天；换连接配置时预设被一起换走，能一键换回来


function mountHand(bin, opts, ui) {
  const ctx = () => SillyTavern.getContext(), writing = () => document.body.dataset.generating === 'true', on = (name, fn) => bin.hear(ctx().eventTypes?.[name], fn);

  const shown = q => { const e = document.querySelector(q); return e?.checkVisibility?.() ? e : null; }, over = [['#dialogue_popup', '#dialogue_popup_cancel'], ['#select_chat_popup', '#select_chat_cross'], ['#character_popup', '#character_cross'], ['#options', '#options_button'], ['#extensionsMenu', '#extensionsMenuButton']];
  // ── 返回键 ── 对话框自己就认返回键；菜单、剧情、本轮、右键菜单不是对话框，替它们各登记一次。只在触屏上用，电脑上 Esc 另有安排
  if (window.CloseWatcher && matchMedia('(pointer: coarse)').matches) {
    let w = null, t = 0;
    // 盖在菜单上面的几样是普通的层，不是对话框：先关它们
    const top = () => { const o = over.find(([q, x]) => shown(q) && document.querySelector(x)); return o ? () => document.querySelector(o[1]).click() : base(); }, base = () => ui.quick?.open ? () => ui.quick.shut() : ui.menu?.page ? () => ui.menu.shut() : ui.deck?.at ? () => ui.deck.to(0) : null;
    const sync = () => { const has = !!top(); if (has && !w) { try { const x = w = new CloseWatcher(); x.onclose = () => { if (w === x) w = null; top()?.(); soon(420); }; } catch { w = null; } } else if (!has && w) { const x = w; w = null; x.onclose = null; x.destroy(); } }, soon = (ms = 60) => { clearTimeout(t); t = setTimeout(sync, ms); };
    bin.observe(new MutationObserver(() => soon()), [document.documentElement, { attributes: true }]); bin.on(document, 'click', () => soon(380), true); bin.add(() => { clearTimeout(t); if (w) { w.onclose = null; w.destroy(); w = null; } });
  }

  // 安卓上的 TauriTavern 不走浏览器那一套：按了返回键，它来叫页面上这个函数，弹窗、抽屉、菜单都会替你关，都没有就退出这份聊天。
  // 翻到了剧情、本轮那两面，或者开着 Hemini 自己的窗，它看不出来，会直接把聊天退掉，所以排在它前面先接一下
  { const K = '__TAURITAVERN_HANDLE_BACK__', was = window[K]; if (typeof was === 'function') {
    const mine = () => {
      if (document.querySelector('dialog[open]')) return false; const d = [...document.getElementById('hemini-layer')?.children || []].map(h => h.shadowRoot?.querySelector('dialog[open]')).find(Boolean);
      if (d) { if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close(); return true; } if (over.some(([q]) => shown(q)) || ui.menu?.page || !ui.deck?.at) return false; ui.deck.to(0); return true;
    }, take = () => mine() || was(); window[K] = take; bin.add(() => { if (window[K] === take) window[K] = was; });
  } }

  // ── 滑块 ── 安卓上手指一碰到滑块，浏览器立刻把数值改到手指那儿，哪怕只是想往下翻页。温度、上下文长度就这么被悄悄改掉。
  // 从滑块头上起手、横着拖，才算在调；别的都当没碰过：数值放回去，酒馆也听不见。这中间要是换了预设，就以新的数值为准。角色卡自己画的界面、不会上下滚的浮窗不管：那里没有翻页，也就没有误触
  { let s = null; const at = t => { const r = t.getBoundingClientRect(), rtl = getComputedStyle(t).direction === 'rtl', a = +t.min || 0, b = t.max === '' ? 100 : +t.max; return { r, x: r.left + r.width * Math.max(0, Math.min(1, (t.value - a) / ((b - a) || 1))) * (rtl ? -1 : 1) + (rtl ? r.width : 0) }; }, rolls = l => l.some(n => n.nodeType === 1 && n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY));
    bin.on(window, 'touchstart', e => { const l = e.composedPath(), t = l[0]; s = null; if (e.touches.length > 1 || t.tagName !== 'INPUT' || t.type !== 'range' || l.some(n => n.classList?.contains('mes_text')) || !rolls(l)) return; const { r, x } = at(t), p = e.touches[0]; if (r.height > r.width) return; s = { t, v: t.value, x: p.clientX, y: p.clientY, near: Math.abs(p.clientX - x) < 34, go: false, off: false, till: 0 }; }, { capture: true, passive: true });
    bin.on(window, 'touchmove', e => { if (!s || s.go) return; s.v = s.t.value; if (s.off) return; const p = e.touches[0], dx = Math.abs(p.clientX - s.x), dy = Math.abs(p.clientY - s.y); if (dx < 6 && dy < 6) return; if (s.near && dx > dy) s.go = true; else if (!s.near || dy > 14) s.off = true; }, { capture: true, passive: true });
    for (const t of ['touchend', 'touchcancel']) bin.on(window, t, () => { if (!s) return; if (s.go) s = null; else { s.v = s.t.value; s.till = performance.now() + 700; } }, { capture: true, passive: true });      // 抬手以后浏览器还会补一次鼠标点击，再挡一小会儿
    bin.on(window, 'pointerdown', e => { if (e.pointerType === 'mouse') s = null; }, { capture: true, passive: true });
    for (const t of ['input', 'change']) bin.on(window, t, e => { if (!s || s.go || e.composedPath()[0] !== s.t || !e.isTrusted || s.till && performance.now() > s.till) return; e.stopImmediatePropagation(); if (t === 'input' && s.t.value !== s.v) s.t.value = s.v; }, true);
  }

  // ── 正在写就不熄屏 ── 以酒馆自己的“正在生成”记号为准，最多撑一刻钟；切走时系统会收回去，切回来再要一次
  let lock = null, asking = false, since = 0, title = '', cap = 0, got = false; const drop = () => { clearTimeout(cap); const l = lock; lock = null; l?.release().catch(() => {}); };
  async function hold() { if (lock || asking || document.hidden || !writing() || !navigator.wakeLock || Date.now() - since > 900000) return; asking = true; try { const l = await navigator.wakeLock.request('screen'); if (!writing()) l.release().catch(() => {}); else { lock = l; clearTimeout(cap); cap = setTimeout(drop, Math.max(0, 900000 - (Date.now() - since))); l.addEventListener('release', () => { if (lock === l) lock = null; }); } } catch { /* 没有这项能力，或者不是安全连接 */ } finally { asking = false; } }
  const back = () => { if (title && document.title !== title) document.title = title; title = ''; };
  const look = () => { if (writing()) { if (!since) { since = Date.now(); got = false; } back(); hold(); } else { if (since && got && document.hidden && Date.now() - since > 1500 && !title) { title = document.title; document.title = '回复完成 · ' + title; } since = 0; drop(); } };
  on('MESSAGE_RECEIVED', () => { got = true; });      // 真收到一条才算写完：失败了、被停了，或者后台在总结，都不算
  bin.observe(new MutationObserver(look), [document.body, { attributes: true, attributeFilter: ['data-generating'] }]); bin.on(document, 'visibilitychange', () => { if (document.hidden) return; back(); hold(); }); bin.add(() => { drop(); back(); });

  // ── 刷完回到原来的聊天 ── 字条由发起刷新的那一方写（见 Hemini 面板 care.js），只用一次；五分钟以前的不算
  const KEY = 'hemini-return-v1', sleep = ms => new Promise(r => setTimeout(r, ms));
  async function home() {
    let s = null; try { s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch { } if (!s?.chat || Date.now() - s.at > 300000 || ctx().chatId) return;
    try {
      if (s.group) { const g = ctx().groups?.find(x => x.id === s.group); if (!g?.chats?.includes(s.chat)) return; const m = await import('/scripts/group-chats.js'); await m.openGroupById(s.group); if (ctx().chatId !== s.chat) await ctx().openGroupChat(s.group, s.chat); return; }
      const i = ctx().characters.findIndex(x => x.avatar === s.avatar); if (i < 0) return; ctx().selectCharacterById(i); for (let k = 0; k < 60 && !ctx().chatId; k++) await sleep(100); if (!ctx().chatId || ctx().chatId === s.chat) return;
      const r = await fetch('/api/characters/chats', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ avatar_url: s.avatar, simple: true }) }), l = r.ok ? Object.values(await r.json()) : []; if (l.some(x => String(x?.file_name || '').replace(/\.jsonl$/, '') === s.chat)) await ctx().openCharacterChat(s.chat);
    } catch (e) { console.warn('[酒馆拓展包] 没能回到原来的聊天', e); }
  }
  let went = false; const once = () => { if (went) return; went = true; home(); }; on('APP_READY', once); if (!document.getElementById('preloader') && ctx().characters?.length) once();

  // ── 换连接配置，预设被一起换走 ── 面板是跟着预设走的，那时它已经不在了，只能由这边来说
  // 玩家自己在下拉框里换预设不管；只有刚换了连接配置、而那条配置里正好存着这份预设，才算是被带走的
  const HEM = /^\s*hemini/i, now = () => String(ctx().chatCompletionSettings?.preset_settings_openai || ''), cm = () => ctx().extensionSettings?.connectionManager; let was = now(), line = cm()?.selectedProfile, tell = 0;
  // 预设里也可能存着接口和模型。换回来时只要预设，刚换好的连接不动
  async function regain(pm, v) { const s = ctx().chatCompletionSettings, was = s.bind_preset_to_connection; s.bind_preset_to_connection = false; try { const { eventSource: es, eventTypes: ev } = ctx(); await new Promise(done => { const f = () => { es.removeListener(ev.OAI_PRESET_CHANGED_AFTER, f); done(); }; es.on(ev.OAI_PRESET_CHANGED_AFTER, f); setTimeout(f, 4000); pm.selectPreset(v); }); } finally { ctx().chatCompletionSettings.bind_preset_to_connection = was; } }
  const note = () => { was = now() || was; line = cm()?.selectedProfile; }; for (const k of ['APP_READY', 'CHAT_CHANGED', 'CONNECTION_PROFILE_LOADED']) on(k, note);      // 开机那一刻设置还没读进来，读好了再记
  on('OAI_PRESET_CHANGED_AFTER', () => {
    const n = now(), old = was, c = cm(), p = c?.profiles?.find(x => x.id === c.selectedProfile), taken = HEM.test(old) && !HEM.test(n) && c?.selectedProfile !== line && p?.preset === n && ctx().extensionSettings?.heminiCare?.lines?.[c.selectedProfile] !== 'with'; was = n; if (!taken) return; line = c.selectedProfile; clearTimeout(tell);
    tell = setTimeout(() => { const pm = ctx().getPresetManager('openai'), v = pm?.findPreset?.(old); if (v == null || HEM.test(now())) return; toastr.info('该连接配置包含其他预设，Hemini 已停用。点击此处切回「' + old + '」。', '酒馆拓展包', { timeOut: 15000, extendedTimeOut: 8000, onclick: () => regain(pm, v) }); }, 1200);
  }); bin.add(() => clearTimeout(tell));
  return { sync: look };
}

return{mountHand};})();
// ═══ ui/engine.js
const $ui_engine=(()=>{const { Bin, mark }=$ui_motion;const { mountWorld }=$ui_world;const { mountDive }=$ui_dive;const { mountMenu }=$ui_menu;const { mountChat }=$ui_chat;const { mountComposer }=$ui_composer;const { mountHud }=$ui_hud;const { mountLibrary }=$ui_library;const { mountHome }=$ui_home;const { mountPopups }=$ui_popups;const { mountArrive }=$ui_arrive;const { mountFind }=$ui_find;const { mountPlain }=$ui_plain;const { mountQuick }=$ui_quick;const { mountFloat }=$ui_float;const { mountTour }=$ui_tour;const { mountScenes }=$ui_scenes;const { mountCursor }=$ui_cursor;const { mountBadge }=$ui_badge;const { mountCover }=$ui_cover;const { mountRelief }=$ui_relief;const { mountPhone }=$ui_phone;const { mountDial }=$ui_dial;const { mountDeck }=$ui_deck;const { mountHand }=$ui_hand;const { form, layer, lists, sound, stage }=$shared_fx;const { UI }=$ui_lit;// 浮城界面的总开关：选了浮城主题就 start()，换成别的主题就 stop()，来去都干干净净。




























let bin = null, opts = null, later = null;
// 酒馆自己有两条样式会让整页跟着重算，聊天三十来层，一次就是三四十毫秒。用着浮城时换成等价的写法，换回别的主题再还回去：
// 一条是 body:has(…抽屉开着…)，用来把顶栏抬到放大的面板上面。它挂在 <body> 上，抽屉一开一合、输入框打第一个字，都要重新对一遍整页。浮城的菜单自己管层次，用不上它。
// 一条是“没勾选的开关后面，凡是含有某标记的元素都隐藏”。“凡是……的元素”没有限定是什么，页面里不管哪儿加减一个窗，浏览器都得把整页对一遍。先认出是哪几个，点名写。
function relieve(bin) {
  const seen = new Set(), keep = (r, to) => { const was = r.selectorText; r.selectorText = to; bin.add(() => { r.selectorText = was; }); };
  const walk = s => { let l; try { l = s.cssRules; } catch { return; } if (seen.has(s)) return; seen.add(s);
    for (const r of l) { if (r.styleSheet) walk(r.styleSheet); const q = r.selectorText; if (!q || !q.includes(':has(')) continue;
      if (q.split(/,(?![^(]*\))/).every(x => /^\s*body:has\(.+\)\s+#top-settings-holder/.test(x))) { keep(r, '#fort-x'); continue; }
      if (/~\s*\*?:has\(\[data-cc-toggle\]\)/.test(q)) { for (const e of document.querySelectorAll('#openai_settings input[type=checkbox]~*')) if (e.querySelector('[data-cc-toggle]')) { e.setAttribute('data-fort-cc', ''); bin.add(() => e.removeAttribute('data-fort-cc')); } keep(r, q.replace(/~\s*\*?:has\(\[data-cc-toggle\]\)/, '~ [data-fort-cc]')); } } };
  for (const s of document.styleSheets) if (!s.href || new URL(s.href, location.href).origin === location.origin) walk(s);
}
const ui = {};
const part = (k, fn) => { try { ui[k] = fn(bin, opts, ui); } catch (e) { console.error(`[浮城主题] ${k} 没装上，其余部分照常`, e); } };
// 界面的其余部分。先后有讲究：后面的会用到前面的
const REST = { menu: mountMenu, composer: mountComposer, chat: mountChat, float: mountFloat, hud: mountHud, arrive: mountArrive, library: mountLibrary, home: mountHome, cover: mountCover, popups: mountPopups, find: mountFind, quick: mountQuick, scenes: mountScenes, plain: mountPlain, badge: mountBadge, dial: mountDial, deck: mountDeck, tour: mountTour, hand: mountHand };
// 开机时（opts.boot）先只有背景和加载画面，其余的等 finish()；中途换上主题就一次装齐
function start(o = {}) {
  if (bin) return;
  bin = new Bin(); opts = o; layer(); const root = document.documentElement;
  root.classList.toggle('light-ink', !!opts.day); if ('currentCSSZoom' in Element.prototype && /Chrome\//.test(navigator.userAgent) && devicePixelRatio < 2.1) { mark('crisp'); bin.add(() => mark('crisp', false)); } bin.add(() => root.classList.remove('light-ink'));
  sound.tapes(n => new URL('../sounds/' + n + '.ogg', new URL('ui/engine.js',import.meta.url).href).href);
  mark('nohud', opts.settings?.hud === false); bin.add(() => mark('nohud', false)); bin.add(() => sound.end());
  part('world', mountWorld); part('phone', mountPhone); part('dive', mountDive); if (opts.boot) { later = REST; return; }
  for (const [k, fn] of Object.entries(REST)) part(k, fn); trim(); extras();
}
// 分几口气装完，每口气之间让页面喘一下：加载动画、鼠标、按键都不会被堵住
const breath = () => globalThis.scheduler?.yield ? scheduler.yield() : new Promise(r => setTimeout(r, 0));
async function finish() {
  const l = later, b = bin; later = null; if (!l || !b) return; let t = performance.now(); for (const [k, fn] of Object.entries(l)) { part(k, fn); if (performance.now() - t > 10) { await breath(); if (bin !== b) return; t = performance.now(); } }
  extras(); ui.dive?.landed.then(() => setTimeout(() => idle(trim, b), 900));      // 不影响眼前这一屏的，等标题画面站稳了、页面闲下来再做
}
const idle = (fn, b) => { const run = () => { if (bin === b) fn(); }; window.requestIdleCallback ? requestIdleCallback(run, { timeout: 4000 }) : setTimeout(run, 400); };
function trim() { relieve(bin); part('relief', mountRelief); }
function extras() {
  // 下拉菜单都不用系统的：酒馆界面里的由样式换掉，样式换不了的浏览器、散在外面的几个、输入框底下的候选清单，由 panel-pick.js 画
  bin.add(lists.watch(document, { look: () => ({ bg: 'var(--fort-pop)', ink2: 'var(--fort-ink2)', ink3: 'var(--fort-ink3)', fill: 'var(--fort-fill)', on: 'var(--fort-on-fill)', brass: 'var(--fort-brass)', edge: 'var(--fort-edge)', drop: 'var(--fort-drop)' }), scope: e => !e.closest('.mes_text,.mes_reasoning,.select2-container') && !e.classList.contains('select2-hidden-accessible'), covered: e => lists.styled && !!e.closest(UI) }));
  bin.add(form.start({ near: '#top-settings-holder .drawer-toggle' })); part('cursor', mountCursor);
}
// 投影收尾时还要跟画面线程说一声，那条线程这时可能刚关掉、又被叫起来；最后再关一遍
function stop() { bin?.empty(); bin = null; later = null; for (const k of Object.keys(ui)) delete ui[k]; stage.end(); }
const running = () => !!bin;

return{ui,start,finish,stop,running};})();
const { fortTooltips }=$tooltip;const { start:startUi, finish:finishUi, stop:stopUi, ui }=$ui_engine;const { sound }=$shared_fx;const { mark, marked }=$ui_motion;const { translated }=$ui_hints;// 浮城主题 · SillyTavern 扩展入口
//
//   1. 样式：当前「自定义 CSS」里带着 fort-theme:night / fort-theme:paper 记号时，挂上对应的样式表并启动界面；
//      记号来自扩展自带的两套主题文件（浮城·夜 / 浮城·昼），所以在「UI 主题」里选它们就是开关。
//   2. 主题文件：第一次加载时自动导进「UI 主题」列表；以后主题文件（配色、开关）有改动，自动换成新的。
//   3. 悬停提示：把浏览器自带的灰色悬停提示换成自己的（可在扩展设置里关掉）。
//   4. 自动更新：每 6 小时最多问一次 GitHub 有没有新版，有就用酒馆自己的扩展更新接口悄悄下载好，下次打开酒馆时换上。从不刷新页面。
//   5. 接替「潮痕主题」：这个仓库以前放的是潮痕，装过的人会自动更新到这里。第一次启动按原来的深浅换成浮城；
//      潮痕的样式还留着（styles/night.css、paper.css），在「UI 主题」里选回潮痕·夜 / 潮痕·纸照样能用。
//   6. 给别的扩展和脚本用的接口：window.fortTheme（Hemini 设置面板靠它启用主题、显示状态）。
//
// 样式表插在酒馆的 #custom-style 前面，用户在「自定义 CSS」里写的东西仍然能盖过主题。






// TauriTavern 的版面有几处和酒馆不一样，给样式留个记号。这两个量都是它写明的对外标记，酒馆里没有
if (window.__TAURI_RUNNING__ === true || window.__TAURITAVERN__) document.documentElement.dataset.fortHost = 'tauri';

const VERSION = "4.2.8";
const THEME_REV = 5;          // 主题文件改过就加一（build.mjs 里维护）
const NS = 'fort_theme';
const BASE = new URL('.', new URL('index.js',import.meta.url).href);
const FOLDER = decodeURIComponent(BASE.pathname.replace(/\/$/, '').split('/').pop());
const THEMES = { night: '浮城·夜', paper: '浮城·昼' };
const MARK = /fort-theme:(night|paper)/;
const TIDE = { night: '潮痕·夜', paper: '潮痕·纸' };
const TIDE_MARK = /tide-theme:(night|paper)/, TIDE_FULL = /^\/\* 潮痕 · (夜|纸)/;
const WANT = 'fort-theme-want';     // 别人替玩家装好扩展时，在 sessionStorage 里留一句“装好直接换上哪一套”
const CHECK_EVERY = 6 * 3600 * 1000;
const DEFAULTS = { tooltips: true, hud: true, folded: '', toured: '', cursor: true, icon: 'auto', autoUpdate: true, themeRev: 0, welcomed: false, moved: false, before: '', own: '', lastCheck: 0, lastResult: '', updatedTo: '' };

const ctx = () => SillyTavern.getContext();
// 1.13.2 以前的酒馆用另一套方式开合面板，浮城的系统菜单在那里会打开成空的。所以老酒馆上不启用浮城，继续用潮痕；等酒馆升级了再换。
// generateRaw 是 1.13.2 起才有的接口，借它认版本：版本号要联网问服务器，开机这一下等不及
const able = typeof ctx().generateRaw === 'function';
const TOO_OLD = '酒馆拓展包需要 SillyTavern 1.13.2 或更新版本。更新酒馆前，可继续使用旧版界面「潮痕·夜」与「潮痕·纸」。';
const url = p => new URL(p.split('/').map(encodeURIComponent).join('/'), BASE).href;
let settings = DEFAULTS;
let active = null;          // 现在真正用着的：'night' | 'paper' | null
let wanted = null;          // 该换成的那一套（它的样式可能还在下载）
let moving = null;          // 从潮痕升级上来的头一次：'night' | 'paper'，换好就清掉
let asked = null;           // 替玩家装好扩展的那一位点名要的那一套
const links = {};
const BOOT = {"night":"\n:root{--fort-ink:#f0ede4;--fort-ink2:#c8d0cd;--fort-ink3:#9fabab;--fort-brass:#f0b964;--fort-fill:#f0b053;--fort-fill2:#ffc261;--fort-on-fill:#241502;--fort-hoop:240,176,83;--fort-teal:#7fd3dd;--fort-rose:#f5838f;--fort-halt:#b23c49;--fort-on-halt:#fff0ec;--fort-edge:rgba(255,255,255,.17);--fort-edge2:rgba(255,255,255,.085);--fort-shine:rgba(255,255,255,.42);--fort-win2:rgba(255,255,255,.055);--fort-pit:rgba(0,0,0,.30);--fort-solid:rgb(21,24,28);--fort-pop:rgb(24,27,31);--fort-deep:0 40px 90px -20px rgba(0,0,0,.72),0 12px 30px -10px rgba(0,0,0,.45);--fort-drop:0 24px 60px -16px rgba(0,0,0,.75),0 6px 18px -6px rgba(0,0,0,.5);--fort-brass-wash:rgba(240,176,83,.13);--fort-teal-wash:rgba(127,211,221,.14);--fort-rose-wash:rgba(245,131,143,.14);--fort-slab:linear-gradient(90deg,transparent,rgba(255,255,255,.62) 14%,rgba(255,255,255,.26) 58%,transparent) 0 0/100% 1px no-repeat,linear-gradient(90deg,transparent,rgba(255,255,255,.14) 30%,rgba(255,255,255,.06) 80%,transparent) 0 100%/100% 1px no-repeat,linear-gradient(112deg,transparent 22%,rgba(255,255,255,.055) 34%,rgba(255,255,255,.015) 47%,transparent 47.2%),linear-gradient(180deg,rgba(255,255,255,.088),rgba(255,255,255,.034) 46%,rgba(170,205,220,.06));--fort-slab-side:inset 1px 0 0 rgba(255,255,255,.075),inset -1px 0 0 rgba(255,255,255,.075);--fort-slab-drop:0 14px 26px -20px rgba(0,0,0,.75);color-scheme:dark;--fort-scheme:dark;\n  --fort-bg:#090c0f;--fort-surface:#181b20;--fort-raise:#22262c;\n  \n  --hoop:240,176,83;\n  --fort-quote:#f3cf94;--fort-user:rgba(240,176,83,.07);--fort-line2:rgba(255,255,255,.17);\n  --fort-hush:rgba(6,9,12,.60);--fort-hush2:rgba(0,0,0,.8);--fort-lift:0 0 14px rgba(0,0,0,.8),0 1px 3px rgba(0,0,0,.6);\n  --fort-halo:rgba(3,10,13,.9);\n  \n  --fort-aura:96,128,138;\n}\n%LIT%{--fort-win:rgba(17,20,24,calc(.76 + .14*var(--fort-lum)));--fort-glass:rgba(15,18,22,calc(.60 + .27*var(--fort-lum)));}\n#fort-menu .veil{--fort-veil:radial-gradient(46vw 70vh at 4% 34%,rgba(var(--fort-aura),.20),transparent 74%),radial-gradient(90vw 96vh at 50% 50%,rgba(7,9,12,.34),transparent 78%),rgba(7,9,12,calc(.22 + .34*var(--fort-lum)));}\n#fort-grade{--fort-grade:linear-gradient(rgba(7,9,12,calc(max(0,var(--fort-lum) - .28)*.72)),rgba(7,9,12,calc(max(0,var(--fort-lum) - .28)*.72))),radial-gradient(60vw 90vh at 50% 46%,rgba(7,9,12,.30),transparent 70%),linear-gradient(180deg,rgba(7,9,12,.58),rgba(7,9,12,.20) 26% 66%,rgba(7,9,12,.62));}\n#preloader,#fort-curtain{position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;z-index:999999;margin:0;padding:0;overflow:hidden;color:#f0ede4;opacity:1;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background:radial-gradient(34vw 15vh at 50% 63%,rgba(240,176,83,.16),transparent 72%),radial-gradient(60vw 70vh at 50% 44%,rgba(96,128,138,.24),transparent 72%),#090c0f!important}\n#fort-curtain{pointer-events:none}\n:is(#preloader,#fort-curtain)::before,:is(#preloader,#fort-curtain)::after{content:\"\";position:absolute;left:50%;top:63%;width:var(--d);height:var(--d);margin:calc(var(--d)/-2) 0 0 calc(var(--d)/-2);border-radius:50%;pointer-events:none}\n:is(#preloader,#fort-curtain)::before{--d:min(420px,78vw);background:repeating-conic-gradient(rgba(214,236,240,.62) 0 .7deg,transparent .7deg 5deg);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 13px),#000 calc(100% - 12px) calc(100% - 1px),transparent);mask:radial-gradient(closest-side,transparent calc(100% - 13px),#000 calc(100% - 12px) calc(100% - 1px),transparent);animation:fort-disc 26s linear infinite}\n:is(#preloader,#fort-curtain)::after{--d:min(330px,61vw);background:conic-gradient(#f0b053 0 118deg,transparent 118deg 180deg,#f0b053 180deg 250deg,transparent 250deg);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 6px),#000 calc(100% - 5px) calc(100% - 1px),transparent);mask:radial-gradient(closest-side,transparent calc(100% - 6px),#000 calc(100% - 5px) calc(100% - 1px),transparent);animation:fort-disc 3.4s linear infinite reverse}\n@keyframes fort-disc{from{transform:perspective(900px) rotateX(74deg) rotateZ(0)}to{transform:perspective(900px) rotateX(74deg) rotateZ(360deg)}}\n.popup.transparent_dialogue_popup.popup.popup{background:none!important;border:0!important;box-shadow:none!important;outline:0!important} .popup.transparent_dialogue_popup[open]::backdrop{background:rgba(4,6,9,.5)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important} .popup.transparent_dialogue_popup:has(#loader.splash-screen)[open]::backdrop{background:none!important}\n:root{--fort-stlogo:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 660 600'%3E%3Cg transform='rotate(-13 320 352)' fill='none' stroke-linecap='butt'%3E%3Cpath d='M20 352A300 82 0 0 1 620 352' stroke='%239fd6de' stroke-width='10' stroke-opacity='0.55'/%3E%3Cpath d='M29 352A291 77 0 0 1 611 352' stroke='%23ffc56b' stroke-width='3.4' stroke-dasharray='30 12' stroke-opacity='0.7'/%3E%3C/g%3E%3Cg transform='translate(72.99 59.27) scale(1.5) translate(-349.59 -9.8201)'%3E%3Cpath d='m647.8 18.2-1.9 3.5-45 0.1-36.5 42.6c-20.2-12.3-43-0.7-48.7 9.8-1 1.8-1.4 1.5-5.9-3.1-14.2-15-34.2-11.1-39.7-8.4-4.7 2.3-4.9 2.3-6.6 0.5-12.3-13.8-24.3-27.7-36.4-41.5l-44.3-0.1-2-3.2c-8.1-12.9-28.1-9.2-30.9 5.7-3.4 18.1 22.4 28.1 31.1 11.8l1.8-3.2h39.3l34 39c-2.7 5.4-6 10.6-7.3 16.6-0.5 3.2-1.4 4.3-4.8 6.3-5 3-9.2 7.1-13.5 11.1-10.6 0.1-23.9 1.6-25.6-12-0.4-14.2-13.9-20.4-24.7-14.7-11.9 6.3-11.7 24.3 0.4 30.1 4.2 2 10.8 2.1 14.5 0.2 7.5-3.9 4.9 7.4 21.5 7.4 6.2 0 6.9 0.2 6.2 1.8-1 13.1-3.6 10.8-10.2 38.8l-24.5 0.6-4.2-4.4c-11.8-12.6-29.6-5.5-29.6 10.5 0 16.3 20.2 24.6 31.3 8.1l2.9-4.3 24.2 0.6c5.7 25.5 10.2 17.2 7.7 27.1-1.9 18.1-6.8 13.4-21.7 13.4l-12 8.9c-27.2-8.2-33.1 21.6-18.3 29.1 11.7 6 24.9-1.8 24.9-14.6 0-5.1 0.1-5.4 4.7-8.9 6-5.1 14.3-3.3 21.6-3 5.3 9.6 12.3 18.6 24 20.1 9.1 1.2 4.4 5.9 14.5 18l-31.9 36.4h-30.6l-2.4-3.7c-6.3-9.5-21.8-10.7-28.7 1.3-8 14 7.1 29.9 21.3 23.5 3.8-1.7 9.5-7.2 9.5-9.2 12-1.6 24.4-0.9 36.5-0.9l17.4-20.1c14.3-16.5 17.8-20 19.5-19.6 20.4 5.4 32.4 0 45.7-14.6 2.9 3.8 17 20.1 39 14.8 6.9-1.7 7-1.7 8.7 0.3 11.2 13 22.5 26 33.7 39l36.2 0.1 2.4 3.8c9 14 32.2 8.1 30.7-10.4-1.5-18.4-23.8-19.2-30.8-7.9l-2.2 3.5h-30.7l-32-37.1c4.1-4.8 7.2-10 9.2-16 1.3-4.1 17 1.6 29.6-21.9 10.6-0.2 25.6-1.4 27.1 12.4 0 12.9 13.2 20.6 24.9 14.6 14.8-7.5 11.1-39.7-18.3-29.1-10.3-8.2-9.6-8.9-21.7-8.9-14.3 1.2-9.6-5.6-12.1-15.1-2.5-8.3 1.7-1.7 7.4-25.9h25.6l1.2 3c5.8 13.9 32 13.5 32-7.1 0-19.1-23.6-21.3-30.4-9.8l-1.7 2.9c-4.7-0.4-26.5 1.8-26.9-2.3 0-10.3-7.7-17.7-9-37.7 6.7 0 12.9 0.5 18.2-4.7 5.3-4 6.3-4.5 8-3.4 12.7 7.9 33.4-9.6 21.3-25.4-9.5-12.5-31.4-5.7-30.4 11.2-0.4 12.3-14.3 11.3-23.3 11.3-4.8-4.3-9.6-8.9-15.2-12.1-8.9-4.7-2.6-7.7-12.6-21.7 11.2-13 22.3-26.1 33.5-39.1h40l2 3.2c10 15.8 35.5 5.4 30.5-13.1-4.8-18-24-15.5-30.5-4.8zm-84.2 59.5c6.4 7.1 8.3 15.9 5.5 25.2-1.5 5.1-8.2 12.6-13.3 14.9-14.8 6.7-2.7-13.1-13.5-13.1-4.8 0-5.6 2-4.1 10.1 1.1 6.4 0.4 12.6-0.5 19 2.8 0 8.7 1.8 10.5-0.2 0.3-0.5 1.8-4 4.1-4.4 21.3-3.4 27.1-26.6 28-26.6 2.1 0 24.8 17.7 13.8 37.2-6.5-1.8-21.6-21.7-24.8-7.4 0 3.7 22.3 19.3 21.5 26.5-1 9.3 5.3 9.7 7.9 7.1 1.3-1.3 1.6-3.3 1.4-10 1.4-31.4 10.3 28.3-1.6 22.5-6.4-5.6-20-8.6-24.8-5.4-3.9 2.5-4.2 10.6 3.8 9.1 7.5-1.4 15.7 3.3 19.2 11 6.5 14.3 2.4 30.5-9.1 35.7-17.5 7.9-2.6-46.6-54.6-12.9-5.9 5.2-7.2 8.1-4.8 10.6 3.8 2.7 27.5-9.9 32.5-11.9 12.3 5.4 14.8 35-7.5 42.6-12.4 4.2-25.4-1.4-31.4-13.4-2.3-4.5-2.3-5-2.6-49.3v-84c0.4-23.8 1-26.2 7.6-33.1 9.3-9.7 26-11.8 36.8 0.2zm-55.3 163.3c-0.1 5.9-9.8 17.8-24.5 17.8-16.2 0-41.9-21.7-10.9-53.5 6.7 7.1 11.7 16.1 19.9 21.6 7.5 4.7 10.5-1.9 8.1-5.6-1-1.5-10.4-12.7-16.6-19.1 0.1-6.2 0-13.1 0-19.3-0.7 0-8.7-0.2-9 0-0.3 0.3-0.5 6.1-0.5 10-0.9 9.4-21.7 8.8-25.2 34.6-1.4 9.9-16.6-1-19.1-9.4-1.5-5.2-1.5-16.4 0-21.6 3.3-10.9 17.3-15.3 21.2-16.4-2.1-2.5-4.8-4.9-5.9-8.1 0-3.8-17.3 9.8-18.6 7.8-9.4-14.6 2.1-52.8 1.1-22.2-0.3 8.2 0.7 10.2 5 10.2 3.6 0 4.9-2.4 4.2-7.6-0.6-4.3 8.7-25.5 21.1-25.5-4-19.2-24 14.8-27-0.7-3.6-18.7 15.7-30.2 16.5-30.2 0.5 0 5.3 15.4 17.5 22.5 7.8 4.6 16.2 7.4 25.2 7.4-3.8-25.1 4.9-28.9-4.2-28.9-9 0-1.8 17.9-11.8 14.5-14.2-4.9-20.9-22.1-13.8-35.6 11.6-22.2 42.9-14.1 44.8 0.6z' fill='%23f3b25a'/%3E%3Cpath d='m461.3 217.7c-20-1-19-0.4-19-10.1 0-4.4 0.4-7.8 0.8-7.5s11.1 0.8 23.8 1.1c27.9 0.8 26.9 1.1 26.9-9.7v-7.3h-17.5c-25.1 0-30.4-2.1-33.7-13.4-2.4-8.1-1.5-24.5 1.5-29.4 4.3-6.9 7.7-8.1 25.1-8.9 9.7-0.4 15.7-0.6 39 0.5v15.7h-18.9c-18.3 0-23.6 0.7-25.3 3.3-1.3 2-0.9 10.2 0.6 12.2 3.5 4.8 31.3-0.3 41.5 5.4 6.9 3.8 7.9 8.6 8.3 21.4 0.4 12.6-0.2 17.1-4.4 21.4-6.1 6.2-12.7 6.9-48.9 5.1zm78.9-0.7c0.5-22.6-0.3-45.2-0.4-67.8l-25.5 0.2v-17.2h72.5l0.6 16.4-25.6 0.6c-0.5 22.2 0.5 45.5-0.3 67.8-0.3 3.3-21.3 2.3-21.3 0z' fill='%23fff7ea'/%3E%3C/g%3E%3Cg transform='rotate(-13 320 352)' fill='none' stroke-linecap='butt'%3E%3Cpath d='M20 352A300 82 0 0 0 620 352' stroke='%239fd6de' stroke-width='13' stroke-opacity='1'/%3E%3Cpath d='M29 352A291 77 0 0 0 611 352' stroke='%23ffc56b' stroke-width='4.5' stroke-dasharray='30 12' stroke-opacity='1'/%3E%3C/g%3E%3Cg transform='translate(600 62) rotate(16)'%3E%3Cpath d='M-17.0 -38.0L17.0 -38.0L10.2 -26.6L-10.2 -26.6Z' fill='%238fd3de'/%3E%3Cpath d='M17.0 -38.0L26.0 -29.0L15.6 -21.2L10.2 -26.6Z' fill='%23dff6f8'/%3E%3Cpath d='M26.0 -29.0L26.0 29.0L15.6 21.2L15.6 -21.2Z' fill='%234fa3b4'/%3E%3Cpath d='M26.0 29.0L17.0 38.0L10.2 26.6L15.6 21.2Z' fill='%232c7486'/%3E%3Cpath d='M17.0 38.0L-17.0 38.0L-10.2 26.6L10.2 26.6Z' fill='%234fa3b4'/%3E%3Cpath d='M-17.0 38.0L-26.0 29.0L-15.6 21.2L-10.2 26.6Z' fill='%232c7486'/%3E%3Cpath d='M-26.0 29.0L-26.0 -29.0L-15.6 -21.2L-15.6 21.2Z' fill='%238fd3de'/%3E%3Cpath d='M-26.0 -29.0L-17.0 -38.0L-10.2 -26.6L-15.6 -21.2Z' fill='%23dff6f8'/%3E%3Cpath d='M-10.2 -26.6L10.2 -26.6L15.6 -21.2L15.6 21.2L10.2 26.6L-10.2 26.6L-15.6 21.2L-15.6 -21.2Z' fill='%23c4ecf1'/%3E%3Cpath d='M-15.6 -21.2L-10.2 -26.6H2.3L-15.6 12.0Z' fill='%23fff' fill-opacity='.55'/%3E%3C/g%3E%3Cpath d='M626 6Q627.92 16.08 638 18Q627.92 19.92 626 30Q624.08 19.92 614 18Q624.08 16.08 626 6Z' fill='%23fff' fill-opacity='0.95'/%3E%3C/svg%3E\")}\nhtml #loader#loader.splash-screen{position:fixed;inset:auto;top:0;left:0;width:100vw;height:100vh;height:100dvh;box-sizing:border-box;display:block;margin:0;padding:0;border:0;background:none!important;box-shadow:none;color:#f0ede4;transition:opacity .3s}\n#loader#loader .splash-logo{content:var(--fort-stlogo);position:absolute;z-index:1;left:calc(50% - 58px);top:calc(63% - 176px);width:116px;height:auto;margin:0;filter:none}\n#loader#loader .splash-message{box-sizing:border-box;position:absolute;z-index:1;left:0;right:0;top:calc(63% + 84px);margin:0;padding:0 20px;text-align:center;font:400 15px/1.6 \"PingFang SC\",\"HarmonyOS Sans SC\",\"MiSans\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",system-ui,sans-serif;letter-spacing:.12em;color:#9fabab;opacity:1} #loader#loader.splash-screen #load-spinner{display:none!important}\nhtml #loader#loader:not(.splash-screen){position:fixed;inset:0;box-sizing:border-box;margin:auto;padding:0;border:0;width:84px;height:84px;border-radius:50%;background:rgb(21,24,28)!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.17)} #loader#loader:not(.splash-screen) #load-spinner{position:absolute!important;inset:0!important;width:auto!important;height:auto!important;margin:0;font-size:0!important;opacity:1;animation:none!important;transform:none!important}\n#loader#loader:not(.splash-screen) #load-spinner::before{content:\"\"!important;position:absolute;inset:18px;border-radius:50%;background:conic-gradient(#f0b053 0 110deg,transparent 110deg 180deg,#f0b053 180deg 290deg,transparent 290deg);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.4px));mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.4px));animation:fort-spin 1.1s linear infinite} @keyframes fort-spin{to{rotate:360deg}}\n@media (prefers-reduced-motion:reduce){:is(#preloader,#fort-curtain)::before,:is(#preloader,#fort-curtain)::after{animation:none!important;transform:perspective(900px) rotateX(74deg)}}\n:root{--fort-stlogo:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 660 600'%3E%3Cg transform='rotate(-13 320 352)' fill='none' stroke-linecap='butt'%3E%3Cpath d='M20 352A300 82 0 0 1 620 352' stroke='%239fd6de' stroke-width='10' stroke-opacity='0.55'/%3E%3Cpath d='M29 352A291 77 0 0 1 611 352' stroke='%23ffc56b' stroke-width='3.4' stroke-dasharray='30 12' stroke-opacity='0.7'/%3E%3C/g%3E%3Cg transform='translate(72.99 59.27) scale(1.5) translate(-349.59 -9.8201)'%3E%3Cpath d='m647.8 18.2-1.9 3.5-45 0.1-36.5 42.6c-20.2-12.3-43-0.7-48.7 9.8-1 1.8-1.4 1.5-5.9-3.1-14.2-15-34.2-11.1-39.7-8.4-4.7 2.3-4.9 2.3-6.6 0.5-12.3-13.8-24.3-27.7-36.4-41.5l-44.3-0.1-2-3.2c-8.1-12.9-28.1-9.2-30.9 5.7-3.4 18.1 22.4 28.1 31.1 11.8l1.8-3.2h39.3l34 39c-2.7 5.4-6 10.6-7.3 16.6-0.5 3.2-1.4 4.3-4.8 6.3-5 3-9.2 7.1-13.5 11.1-10.6 0.1-23.9 1.6-25.6-12-0.4-14.2-13.9-20.4-24.7-14.7-11.9 6.3-11.7 24.3 0.4 30.1 4.2 2 10.8 2.1 14.5 0.2 7.5-3.9 4.9 7.4 21.5 7.4 6.2 0 6.9 0.2 6.2 1.8-1 13.1-3.6 10.8-10.2 38.8l-24.5 0.6-4.2-4.4c-11.8-12.6-29.6-5.5-29.6 10.5 0 16.3 20.2 24.6 31.3 8.1l2.9-4.3 24.2 0.6c5.7 25.5 10.2 17.2 7.7 27.1-1.9 18.1-6.8 13.4-21.7 13.4l-12 8.9c-27.2-8.2-33.1 21.6-18.3 29.1 11.7 6 24.9-1.8 24.9-14.6 0-5.1 0.1-5.4 4.7-8.9 6-5.1 14.3-3.3 21.6-3 5.3 9.6 12.3 18.6 24 20.1 9.1 1.2 4.4 5.9 14.5 18l-31.9 36.4h-30.6l-2.4-3.7c-6.3-9.5-21.8-10.7-28.7 1.3-8 14 7.1 29.9 21.3 23.5 3.8-1.7 9.5-7.2 9.5-9.2 12-1.6 24.4-0.9 36.5-0.9l17.4-20.1c14.3-16.5 17.8-20 19.5-19.6 20.4 5.4 32.4 0 45.7-14.6 2.9 3.8 17 20.1 39 14.8 6.9-1.7 7-1.7 8.7 0.3 11.2 13 22.5 26 33.7 39l36.2 0.1 2.4 3.8c9 14 32.2 8.1 30.7-10.4-1.5-18.4-23.8-19.2-30.8-7.9l-2.2 3.5h-30.7l-32-37.1c4.1-4.8 7.2-10 9.2-16 1.3-4.1 17 1.6 29.6-21.9 10.6-0.2 25.6-1.4 27.1 12.4 0 12.9 13.2 20.6 24.9 14.6 14.8-7.5 11.1-39.7-18.3-29.1-10.3-8.2-9.6-8.9-21.7-8.9-14.3 1.2-9.6-5.6-12.1-15.1-2.5-8.3 1.7-1.7 7.4-25.9h25.6l1.2 3c5.8 13.9 32 13.5 32-7.1 0-19.1-23.6-21.3-30.4-9.8l-1.7 2.9c-4.7-0.4-26.5 1.8-26.9-2.3 0-10.3-7.7-17.7-9-37.7 6.7 0 12.9 0.5 18.2-4.7 5.3-4 6.3-4.5 8-3.4 12.7 7.9 33.4-9.6 21.3-25.4-9.5-12.5-31.4-5.7-30.4 11.2-0.4 12.3-14.3 11.3-23.3 11.3-4.8-4.3-9.6-8.9-15.2-12.1-8.9-4.7-2.6-7.7-12.6-21.7 11.2-13 22.3-26.1 33.5-39.1h40l2 3.2c10 15.8 35.5 5.4 30.5-13.1-4.8-18-24-15.5-30.5-4.8zm-84.2 59.5c6.4 7.1 8.3 15.9 5.5 25.2-1.5 5.1-8.2 12.6-13.3 14.9-14.8 6.7-2.7-13.1-13.5-13.1-4.8 0-5.6 2-4.1 10.1 1.1 6.4 0.4 12.6-0.5 19 2.8 0 8.7 1.8 10.5-0.2 0.3-0.5 1.8-4 4.1-4.4 21.3-3.4 27.1-26.6 28-26.6 2.1 0 24.8 17.7 13.8 37.2-6.5-1.8-21.6-21.7-24.8-7.4 0 3.7 22.3 19.3 21.5 26.5-1 9.3 5.3 9.7 7.9 7.1 1.3-1.3 1.6-3.3 1.4-10 1.4-31.4 10.3 28.3-1.6 22.5-6.4-5.6-20-8.6-24.8-5.4-3.9 2.5-4.2 10.6 3.8 9.1 7.5-1.4 15.7 3.3 19.2 11 6.5 14.3 2.4 30.5-9.1 35.7-17.5 7.9-2.6-46.6-54.6-12.9-5.9 5.2-7.2 8.1-4.8 10.6 3.8 2.7 27.5-9.9 32.5-11.9 12.3 5.4 14.8 35-7.5 42.6-12.4 4.2-25.4-1.4-31.4-13.4-2.3-4.5-2.3-5-2.6-49.3v-84c0.4-23.8 1-26.2 7.6-33.1 9.3-9.7 26-11.8 36.8 0.2zm-55.3 163.3c-0.1 5.9-9.8 17.8-24.5 17.8-16.2 0-41.9-21.7-10.9-53.5 6.7 7.1 11.7 16.1 19.9 21.6 7.5 4.7 10.5-1.9 8.1-5.6-1-1.5-10.4-12.7-16.6-19.1 0.1-6.2 0-13.1 0-19.3-0.7 0-8.7-0.2-9 0-0.3 0.3-0.5 6.1-0.5 10-0.9 9.4-21.7 8.8-25.2 34.6-1.4 9.9-16.6-1-19.1-9.4-1.5-5.2-1.5-16.4 0-21.6 3.3-10.9 17.3-15.3 21.2-16.4-2.1-2.5-4.8-4.9-5.9-8.1 0-3.8-17.3 9.8-18.6 7.8-9.4-14.6 2.1-52.8 1.1-22.2-0.3 8.2 0.7 10.2 5 10.2 3.6 0 4.9-2.4 4.2-7.6-0.6-4.3 8.7-25.5 21.1-25.5-4-19.2-24 14.8-27-0.7-3.6-18.7 15.7-30.2 16.5-30.2 0.5 0 5.3 15.4 17.5 22.5 7.8 4.6 16.2 7.4 25.2 7.4-3.8-25.1 4.9-28.9-4.2-28.9-9 0-1.8 17.9-11.8 14.5-14.2-4.9-20.9-22.1-13.8-35.6 11.6-22.2 42.9-14.1 44.8 0.6z' fill='%23f3b25a'/%3E%3Cpath d='m461.3 217.7c-20-1-19-0.4-19-10.1 0-4.4 0.4-7.8 0.8-7.5s11.1 0.8 23.8 1.1c27.9 0.8 26.9 1.1 26.9-9.7v-7.3h-17.5c-25.1 0-30.4-2.1-33.7-13.4-2.4-8.1-1.5-24.5 1.5-29.4 4.3-6.9 7.7-8.1 25.1-8.9 9.7-0.4 15.7-0.6 39 0.5v15.7h-18.9c-18.3 0-23.6 0.7-25.3 3.3-1.3 2-0.9 10.2 0.6 12.2 3.5 4.8 31.3-0.3 41.5 5.4 6.9 3.8 7.9 8.6 8.3 21.4 0.4 12.6-0.2 17.1-4.4 21.4-6.1 6.2-12.7 6.9-48.9 5.1zm78.9-0.7c0.5-22.6-0.3-45.2-0.4-67.8l-25.5 0.2v-17.2h72.5l0.6 16.4-25.6 0.6c-0.5 22.2 0.5 45.5-0.3 67.8-0.3 3.3-21.3 2.3-21.3 0z' fill='%23fff7ea'/%3E%3C/g%3E%3Cg transform='rotate(-13 320 352)' fill='none' stroke-linecap='butt'%3E%3Cpath d='M20 352A300 82 0 0 0 620 352' stroke='%239fd6de' stroke-width='13' stroke-opacity='1'/%3E%3Cpath d='M29 352A291 77 0 0 0 611 352' stroke='%23ffc56b' stroke-width='4.5' stroke-dasharray='30 12' stroke-opacity='1'/%3E%3C/g%3E%3Cg transform='translate(600 62) rotate(16)'%3E%3Cpath d='M-17.0 -38.0L17.0 -38.0L10.2 -26.6L-10.2 -26.6Z' fill='%238fd3de'/%3E%3Cpath d='M17.0 -38.0L26.0 -29.0L15.6 -21.2L10.2 -26.6Z' fill='%23dff6f8'/%3E%3Cpath d='M26.0 -29.0L26.0 29.0L15.6 21.2L15.6 -21.2Z' fill='%234fa3b4'/%3E%3Cpath d='M26.0 29.0L17.0 38.0L10.2 26.6L15.6 21.2Z' fill='%232c7486'/%3E%3Cpath d='M17.0 38.0L-17.0 38.0L-10.2 26.6L10.2 26.6Z' fill='%234fa3b4'/%3E%3Cpath d='M-17.0 38.0L-26.0 29.0L-15.6 21.2L-10.2 26.6Z' fill='%232c7486'/%3E%3Cpath d='M-26.0 29.0L-26.0 -29.0L-15.6 -21.2L-15.6 21.2Z' fill='%238fd3de'/%3E%3Cpath d='M-26.0 -29.0L-17.0 -38.0L-10.2 -26.6L-15.6 -21.2Z' fill='%23dff6f8'/%3E%3Cpath d='M-10.2 -26.6L10.2 -26.6L15.6 -21.2L15.6 21.2L10.2 26.6L-10.2 26.6L-15.6 21.2L-15.6 -21.2Z' fill='%23c4ecf1'/%3E%3Cpath d='M-15.6 -21.2L-10.2 -26.6H2.3L-15.6 12.0Z' fill='%23fff' fill-opacity='.55'/%3E%3C/g%3E%3Cpath d='M626 6Q627.92 16.08 638 18Q627.92 19.92 626 30Q624.08 19.92 614 18Q624.08 16.08 626 6Z' fill='%23fff' fill-opacity='0.95'/%3E%3C/svg%3E\");--cur-default:default;--cur-pointer:pointer;--cur-default:image-set(url(\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAFU0lEQVR4nLxXe0xbZRT/3ZZHJ2sLk5dmLxiOIcMgmwYHomQ0wUcmYky2oTEmLlkyE/3TJca4DKND/tFoiMQlmiy4RINzatyYODIVmHFmcbDx0A0mTJtCn7S0hRbPuQ+8vb0tLLid5Me99+t3v/M753e+810MkMxIqCOkE1IIBtwmM4jOc3IO25546ozZnBtEdvYRGjMT0nAbiHDk6QgErJs2b3nW9nQDCkrvf2h8YOi1sGWVmcb76PcFFW4JAU55qeMf1zPNbxzENls9vJEItpZvr9QhcksIMJzhVSl1L+5tyru3qACmwmKUVFRg8/YK5OetlYiYTRZkZNRqyKyYFDsXwHqbTE2T1yfz97/wHHIzTBjz+JF9190ikV379iFlwVg5/stvVUQkk4g8QkR+/j+IsHMuNAthNxVhm9drF39wBII4O26Pe+HLox/j2/Z2+NIibRCEAKam3qThECFCiOImzShfmYQzPT3j5aqHq7Bh/TpkpFJpCIJIRG3rtpRgU20dZcTwwPTA0A7KSNZKMmJU3adQHdhIhrzn9+4WB3LvMMWRSEtNxUxgFrmFRXiwoXHFRARVBqyEPSTDh4oMig1OeTDocC8+j45PEIlAzJz+k5240NmpluYQJGnmkUQao4ZMjAyKcSYcgRD8c/Pic3paKpweb8xCa4tLYjJC6xxcTi8xap7jZFBsY+bqRRKKDOG5Oe16i0SilFMiUklEkjY1davlKg7C42lHAivNsWK5VrmrEQc+OYZtjY0whwyvkrRuuc2vhtT8dDPAhIqoKzZoZWDjnaH0CD0Z9EybkXDYP0TDf0CqjYUUzXwe7PEZQpfoWqa3YA7VQ+2GPN0eobWJ4SvitffkF3AMDsMnBIfp8SqBthdmCVFB8w4TyiTsodPx/a5vTiRcnHfGiV8HYnaD1iEbOR2HwXAVbjf/+CNhhHCNwOmLaDPA24U3va//XB+SWWm2FTMlhfig43PRIZsc5Ti4yHze7+l6mbBejHbNmgI4nezYDjl6JWK1cXVyaYsynPupt6ymekdCEmeOH8NXb7dKTr2iQ353HllZBbBYqs0Lppd4XmV5NvovTsFntd5DRf4kVH1B0FmXSd0Jq/WUrfrR8mQyWCx58BnDPZTeAXqwkcNixWFNWS5q7iOUZSPksqP+0Hn0/Bn4jLLADWqCwNrFFSFkdiFi+hHJ0JbIefORdznyMbi9xym9O22l+cWvN20VHaqNnTd3XMKFoTAJ6+RoYr6y9D65WAaajbP8QDLoEmh5q5U2sZG31A2Kqo9T7L8xJDpUzP/3KIKuSfHelzLXBanwfJCkSkqAJ/ioDn5vfqcFutEbw91wuT4VCQDdNHeg5Tun6JBJsPP5WZ84/72v6RxxuS7S7RRhBnIPSESAjbviLMuARNELwqzs3C4uTB2U09w7GhBJKM5biRSR5QLlU9IJaZfptmJtFvgk+4G3o1oGTfQO/JfWLqqJQc6C2sToBSEIKXqvOvqlCLAMXq0MqujtqogYLtqKi1lQohfN5eqgv3ye83sRtaNk3/1xh5Mmeo7IL0cUke9Pq7PA0cvFxwMeSMUdcyQbkdxiDqcD+19B2Bi9jGCQF+W9PCM7V45YAaFQaNpneixqWMD5kSDCnunDkPq/HRr9lyIgyJiib4Sd/I1wZfLaaYr+KI1xu53WRKSQcIRNxlqDYMgdcQdPEdlueb4bmvQrTpIZNyr+CNhIeJzAp+RfhOvygnM68/kwKyDUE3jrjckEOFvRmyUg/c8gkbDKC7CWXPVxeiaYz0Tjql/9wlImyJEpbZujVnRf8fzlENCbt9Tn9rLn/wsAAP//gwPZBwAAAAZJREFUAwAMZ69BmWjYUwAAAABJRU5ErkJggg==\") 1x,url(\"data:image/png;base64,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\") 2x) 3 2,default;--cur-pointer:image-set(url(\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAFPklEQVR4nLyXX0xbZRTAz/1DWyxt140BwW2s4iTGEA2TWCjUzI1EZVET4xZjdJnRGKMPxgfdom/jQZc96cPi/jwYM+Pb9MHEsTEJ6pghwLINmM4wQJkWSkt7W7i9/ec537233t7eAoZtJznc2+9+9zu/8+c734UHVQTUPah2VBGVh3skPDO+efORrqf8512uGhmqqz/FMReqDe4BCHluh6UlT6Nvy0v7Ak7obBDaRqeEQ4q70oXjg/g8b9C7AkAhf2Q+rLz40cEW2LfTDplcCoKNlX4LkLsCQBpRKsU9B58P1vpqKqC1bgnad1SC/yE7+LwVKojL4Qanc5cJZt1QZJwDyrfD8crsXKruQHcziHY7pKUF2LqpgoG83+0FMc/5R8dTAQTZgCBPIsgvdwJE0K4ipFIpTMPew293A5+Ng1jpZhC6GEBaEaQdQbx3AkQHoGqP2O3OdwNPPAwN1RXA83kMDQ8ZWSp6oWWrAPsfy4GY41snbuXWDSIY7kWsg67Zv+O1rz7XDpAKYxSqSiBEUaBgwaP1HLzeYVs3iFB0r6ahm9IA6QQA7gYriGRyGTKZHLvfuU0oB3LJAJFfCwAVo5qGxxuhYUsdiwLzGiGycgJyGaUQhWRSLlrIDILrHF5LLxFMv4vToEWBxObaVIDQ06BHwQoki+4giB9BVmxqxlabRZUhFjtRGLmvvmhxu7ce1ipvBmzw84dVcABhXCn+PWzzi1qbrwK1+VlGgIAexDp4oZAGQxR40VbYnlZpsBJzRBQleQOH/0DNoOZF03wa7Jf41DW8NoMehVi8MEF0OMFZ3wRw+7dVjY/8pV5PXUrA1VsAEifTS5OoDtRl1JwRgPJCaUhiGk72nDz/We/xtywXJgiH935whCIgy5myBknQ6DQ2lUmQFifw50+oS7r3bC3T2lRVFFfp8tCkOlLhsoSwe2uhdrsMZy9MMIMkmpfTbHEpfgGv46jbmLcbN/ogEiGsEGjeWwEQVRq0NAyMTDYHWx5ACDeOxksgPr+YhKNnEqrRODOYZt55vT5wuztceccbNM8fbIPLA4MgeTw7MLp7dePlALIaYRbTAOXSQHL0q3GQBKUfFuPX0WAXGmxiBtvbINgZgGAAtaMdxsIxeG3/yzBy5dff8bGHIqzBlgCARpdC0i8wDcfLGe85M06eT6HxbzC8u7vaOps+PvQBM2gUMt7zyTG4OTSMZiPfgukry+qTi6JALe9H+oFpsKwD8h4EgbbUbcztIIW4f+YfZlCX/ukQjM0vsntJTPfiJW70fiUAmiBhHVylNJgBmPeC0gfR6JcMAKAP517/7vQpZpAgyPjcktonvj+BvS0avYK31NupYgu7oNxHp1oHmAarh8x7jlvWjIfYwthBKcw3RocZhG78LEIhLBUonZIRUHeZZSs2R4Ha30XajgPX5st5Tw/0sPZiTYxRFIzCvOc4GVTv40bvVwOgNMQLaSj1PmTwiDSKW7EQBd17JtHo1/iXioHtLqOhlb77iw8n7AUm78mjpOZRVrs/Z4wCea8VH4FSdSpgOpIFWFn+O5yaPfDOsSFQhNw49l9alBpvQjOuH7EcndOJcPyZLM/BzeFhUGILR0Dt/yEw5X81AE7TMH4j7J6dk2snwrFz6P1pHKN2u2DySIeYVxzCLhsv1kzPzfyAsH3a/EUwhV83spJQo6LOtR31WVQ6Jf9EndEWTFvM34DqQ30albbelAZA0cr9XwD1fwYVwqMtQLmkqi/JZ5n5BFpS/cYXVhNO80xv2+S1nvd1z18LgNW81T631zz/XwAAAP//IutW8AAAAAZJREFUAwAuosAE4OQpOgAAAABJRU5ErkJggg==\") 1x,url(\"data:image/png;base64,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\") 2x) 3 2,pointer}html{cursor:var(--cur-default)}\n#fort-world{position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;z-index:0;pointer-events:none;background:var(--fort-bg) center/cover no-repeat} [data-fort-diving] #fort-world{z-index:999990}\n[data-fort-diving] :is(#preloader,#fort-curtain){opacity:0!important;transition:opacity .35s} [data-fort-diving] #loader.splash-screen{opacity:0!important}\n[data-fort-diving] #load-spinner{transition:none!important}\n#fort-dive{position:fixed;inset:0;height:100dvh;z-index:999995;overflow:hidden;color:#f0ede4;font-family:var(--fort-head);opacity:0;animation:fort-dim-in .5s ease-out .1s forwards;--c:#f0b053;--on:#241502;--line:rgba(214,236,240,.34);--soft:rgba(214,236,240,.62)} #fort-dive.day{color:#24323a;--c:#f39a1f;--on:#2a1600;--line:rgba(40,70,90,.30);--soft:rgba(40,60,74,.72)}\n@keyframes fort-dim-in{to{opacity:1}}\n#fort-dive .core{position:absolute;left:50%;top:57.5%;width:0;height:0} #fort-dive .core .logo{position:absolute;left:-62px;top:-62px;width:124px;height:124px;background:var(--fort-stlogo) center/contain no-repeat;filter:drop-shadow(0 0 26px rgba(0,0,0,.55))} #fort-dive.day .core .logo{filter:drop-shadow(0 8px 20px rgba(40,70,100,.28))}\n#fort-dive .core>i{position:absolute;left:-98px;top:-98px;width:196px;height:196px;border-radius:50%;background:conic-gradient(var(--c) 0 34%,transparent 34% 50%,var(--c) 50% 62%,transparent 62%);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.3px) calc(100% - .7px),transparent);mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.3px) calc(100% - .7px),transparent);animation:fort-turn 2.6s linear infinite} @keyframes fort-turn{to{rotate:360deg}}\n#fort-dive ol{position:absolute;left:0;right:0;top:calc(57.5% + 136px);display:flex;justify-content:center;gap:clamp(18px,3.4vw,46px);margin:0;padding:0;list-style:none} #fort-dive li{position:relative;display:grid;justify-items:center;width:58px;font-size:14px;line-height:1.3}\n#fort-dive li svg{box-sizing:border-box;width:46px;height:46px;padding:11px;border-radius:50%;fill:none;stroke:var(--soft);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;box-shadow:inset 0 0 0 1px var(--line);transition:background .18s,box-shadow .18s} #fort-dive li svg .f{fill:var(--soft);stroke:none}\n#fort-dive li b{margin-top:10px;font-weight:560;letter-spacing:.08em;text-indent:.08em;color:var(--soft);transition:color .2s} #fort-dive li em{height:1.4em;font-style:normal;font-size:12.5px;color:var(--soft)}\n#fort-dive li.on svg{background:var(--c);stroke:var(--on);box-shadow:none} #fort-dive li.on svg .f{fill:var(--on)} #fort-dive li.on b{color:inherit} #fort-dive li.off svg{background:none;stroke:var(--c);box-shadow:inset 0 0 0 1.5px var(--c)} #fort-dive li.off svg .f{fill:var(--c)}\n#fort-dive li::before{content:\"\";position:absolute;left:6px;top:0;width:46px;height:46px;border-radius:50%;box-shadow:0 0 0 1.5px var(--c);opacity:0} #fort-dive li.on::before{animation:fort-ping .62s cubic-bezier(.2,.7,.2,1)} @keyframes fort-ping{0%{opacity:.95;transform:none}to{opacity:0;transform:scale(2.3)}}\n#fort-dive p{position:absolute;left:0;right:0;top:calc(57.5% + 262px);margin:0;text-align:center;font-size:14.5px;letter-spacing:.16em;text-indent:.16em;color:var(--soft)}\n#fort-dive.gate{cursor:pointer} #fort-dive.gate .core>i{background:var(--c)} #fort-dive.gate p{display:flex;align-items:center;justify-content:center;gap:20px;font-size:17px;letter-spacing:.2em;text-indent:.2em;color:inherit;animation:fort-breathe 2.4s ease-in-out infinite} #fort-dive.gate p::before,#fort-dive.gate p::after{content:\"\";width:64px;height:1px;background:linear-gradient(90deg,transparent,var(--c))} #fort-dive.gate p::after{rotate:180deg} @keyframes fort-breathe{50%{opacity:.42}}\n#fort-dive.go ol{animation:fort-suck .52s cubic-bezier(.6,0,.9,.35) both;transform-origin:50% -110px} #fort-dive.go p{animation:fort-gone .2s both} @keyframes fort-suck{to{transform:scale(.05);opacity:0}} @keyframes fort-gone{to{opacity:0}}\n#fort-dive.go .core .logo{animation:fort-pull .78s cubic-bezier(.5,-.35,.85,.4) both} #fort-dive.go .core>i{animation:fort-burst .7s cubic-bezier(.3,0,.8,.4) both} @keyframes fort-pull{to{transform:scale(0) rotate(26deg);opacity:0}} @keyframes fort-burst{to{transform:scale(7);opacity:0}}\n@media (max-width:640px){#fort-dive ol{gap:8px}} @media (max-height:640px){#fort-dive .core{top:42%} #fort-dive ol{top:calc(42% + 120px)} #fort-dive p{top:calc(42% + 236px)}}\n@media (max-height:460px){#fort-dive .core{top:36%;scale:.7} #fort-dive ol{top:calc(36% + 84px)} #fort-dive li svg{width:38px;height:38px;padding:9px} #fort-dive li::before{left:10px;width:38px;height:38px} #fort-dive li b{margin-top:5px;font-size:13px} #fort-dive li em{display:none} #fort-dive p{top:auto;bottom:max(12px,env(safe-area-inset-bottom))} #fort-dive.gate p{font-size:15.5px}}\n@media (prefers-reduced-motion:reduce){#fort-dive{background:#0a0e12} #fort-dive.day{background:#eef3f7} #fort-dive .core>i{animation:none}}\n[data-fort-diving] :is(#sheld,#top-bar,#top-settings-holder,#movingDivs,#bg1){content-visibility:hidden}","paper":"\n:root{--fort-ink:#15232d;--fort-ink2:#3d505d;--fort-ink3:#5a6e7b;--fort-brass:#b04f00;--fort-fill:#f5a52e;--fort-fill2:#fbb44a;--fort-on-fill:#2a1600;--fort-hoop:236,146,24;--fort-teal:#04789f;--fort-rose:#c21f41;--fort-halt:#d63a50;--fort-on-halt:#ffffff;--fort-edge:rgba(44,96,136,.26);--fort-edge2:rgba(44,96,136,.15);--fort-shine:#fff;--fort-win2:rgba(255,255,255,.42);--fort-pit:rgba(52,112,156,.085);--fort-solid:rgb(251,253,254);--fort-pop:rgb(252,254,255);--fort-deep:-14px 36px 74px -26px rgba(24,72,116,.50),-4px 12px 26px -14px rgba(24,72,116,.34);--fort-drop:-10px 26px 54px -20px rgba(24,72,116,.50),-3px 8px 18px -10px rgba(24,72,116,.32);--fort-brass-wash:rgba(245,165,46,.20);--fort-teal-wash:rgba(4,120,159,.12);--fort-rose-wash:rgba(194,31,65,.09);--fort-slab:linear-gradient(90deg,rgba(255,255,255,0),#fff 6%,#ffe3b0 22%,#ffc9c0 36%,#d9c8ff 52%,#b4dcff 68%,#b9f1ea 82%,#fff 94%,rgba(255,255,255,0)) 0 0/100% 1.5px no-repeat,linear-gradient(112deg,transparent 22%,rgba(255,255,255,.7) 34%,rgba(255,255,255,.12) 47%,transparent 47.2%),linear-gradient(180deg,rgba(255,255,255,.80),rgba(255,255,255,.42) 50%,rgba(214,232,244,.55));--fort-slab-side:inset 0 0 0 1px rgba(44,96,136,.13);--fort-slab-drop:-5px 14px 26px -18px rgba(24,72,116,.40);color-scheme:light;--fort-scheme:light;\n  --fort-bg:#dbe8f1;--fort-surface:#fbfdfe;--fort-raise:#ffffff;\n  --hoop:236,146,24;\n  --fort-quote:#9a4600;--fort-user:rgba(255,168,48,.13);--fort-line2:rgba(44,96,136,.26);\n  --fort-hush:rgba(240,247,252,.86);--fort-hush2:rgba(255,255,255,.9);--fort-lift:0 0 12px rgba(255,255,255,.95),0 0 3px rgba(255,255,255,.85);\n  --fort-veil2:rgba(232,243,251,.10);\n  --fort-halo:rgba(255,255,255,.95);\n  --fort-aura:150,170,178;\n}\n%LIT%{--fort-win:rgba(246,250,253,.84);--fort-glass:rgba(246,250,253,.74);}\n#fort-menu .veil{--fort-veil:radial-gradient(52vw 76vh at 12% 40%,rgba(var(--fort-aura),.30),transparent 72%),radial-gradient(56vw 80vh at 92% 86%,rgba(var(--fort-aura),.16),transparent 70%),rgba(226,234,240,.76);}\n#fort-grade{--fort-grade:linear-gradient(180deg,rgba(236,243,248,.50),rgba(236,243,248,.14) 26% 66%,rgba(236,243,248,.50));}\n#preloader,#fort-curtain{position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;z-index:999999;margin:0;padding:0;overflow:hidden;color:#f0ede4;opacity:1;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background:radial-gradient(34vw 15vh at 50% 63%,rgba(240,176,83,.16),transparent 72%),radial-gradient(60vw 70vh at 50% 44%,rgba(96,128,138,.24),transparent 72%),#090c0f!important}\n#fort-curtain{pointer-events:none}\n:is(#preloader,#fort-curtain)::before,:is(#preloader,#fort-curtain)::after{content:\"\";position:absolute;left:50%;top:63%;width:var(--d);height:var(--d);margin:calc(var(--d)/-2) 0 0 calc(var(--d)/-2);border-radius:50%;pointer-events:none}\n:is(#preloader,#fort-curtain)::before{--d:min(420px,78vw);background:repeating-conic-gradient(rgba(214,236,240,.62) 0 .7deg,transparent .7deg 5deg);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 13px),#000 calc(100% - 12px) calc(100% - 1px),transparent);mask:radial-gradient(closest-side,transparent calc(100% - 13px),#000 calc(100% - 12px) calc(100% - 1px),transparent);animation:fort-disc 26s linear infinite}\n:is(#preloader,#fort-curtain)::after{--d:min(330px,61vw);background:conic-gradient(#f0b053 0 118deg,transparent 118deg 180deg,#f0b053 180deg 250deg,transparent 250deg);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 6px),#000 calc(100% - 5px) calc(100% - 1px),transparent);mask:radial-gradient(closest-side,transparent calc(100% - 6px),#000 calc(100% - 5px) calc(100% - 1px),transparent);animation:fort-disc 3.4s linear infinite reverse}\n@keyframes fort-disc{from{transform:perspective(900px) rotateX(74deg) rotateZ(0)}to{transform:perspective(900px) rotateX(74deg) rotateZ(360deg)}}\n.popup.transparent_dialogue_popup.popup.popup{background:none!important;border:0!important;box-shadow:none!important;outline:0!important} .popup.transparent_dialogue_popup[open]::backdrop{background:rgba(4,6,9,.5)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important} .popup.transparent_dialogue_popup:has(#loader.splash-screen)[open]::backdrop{background:none!important}\n:root{--fort-stlogo:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 660 600'%3E%3Cg transform='rotate(-13 320 352)' fill='none' stroke-linecap='butt'%3E%3Cpath d='M20 352A300 82 0 0 1 620 352' stroke='%239fd6de' stroke-width='10' stroke-opacity='0.55'/%3E%3Cpath d='M29 352A291 77 0 0 1 611 352' stroke='%23ffc56b' stroke-width='3.4' stroke-dasharray='30 12' stroke-opacity='0.7'/%3E%3C/g%3E%3Cg transform='translate(72.99 59.27) scale(1.5) translate(-349.59 -9.8201)'%3E%3Cpath d='m647.8 18.2-1.9 3.5-45 0.1-36.5 42.6c-20.2-12.3-43-0.7-48.7 9.8-1 1.8-1.4 1.5-5.9-3.1-14.2-15-34.2-11.1-39.7-8.4-4.7 2.3-4.9 2.3-6.6 0.5-12.3-13.8-24.3-27.7-36.4-41.5l-44.3-0.1-2-3.2c-8.1-12.9-28.1-9.2-30.9 5.7-3.4 18.1 22.4 28.1 31.1 11.8l1.8-3.2h39.3l34 39c-2.7 5.4-6 10.6-7.3 16.6-0.5 3.2-1.4 4.3-4.8 6.3-5 3-9.2 7.1-13.5 11.1-10.6 0.1-23.9 1.6-25.6-12-0.4-14.2-13.9-20.4-24.7-14.7-11.9 6.3-11.7 24.3 0.4 30.1 4.2 2 10.8 2.1 14.5 0.2 7.5-3.9 4.9 7.4 21.5 7.4 6.2 0 6.9 0.2 6.2 1.8-1 13.1-3.6 10.8-10.2 38.8l-24.5 0.6-4.2-4.4c-11.8-12.6-29.6-5.5-29.6 10.5 0 16.3 20.2 24.6 31.3 8.1l2.9-4.3 24.2 0.6c5.7 25.5 10.2 17.2 7.7 27.1-1.9 18.1-6.8 13.4-21.7 13.4l-12 8.9c-27.2-8.2-33.1 21.6-18.3 29.1 11.7 6 24.9-1.8 24.9-14.6 0-5.1 0.1-5.4 4.7-8.9 6-5.1 14.3-3.3 21.6-3 5.3 9.6 12.3 18.6 24 20.1 9.1 1.2 4.4 5.9 14.5 18l-31.9 36.4h-30.6l-2.4-3.7c-6.3-9.5-21.8-10.7-28.7 1.3-8 14 7.1 29.9 21.3 23.5 3.8-1.7 9.5-7.2 9.5-9.2 12-1.6 24.4-0.9 36.5-0.9l17.4-20.1c14.3-16.5 17.8-20 19.5-19.6 20.4 5.4 32.4 0 45.7-14.6 2.9 3.8 17 20.1 39 14.8 6.9-1.7 7-1.7 8.7 0.3 11.2 13 22.5 26 33.7 39l36.2 0.1 2.4 3.8c9 14 32.2 8.1 30.7-10.4-1.5-18.4-23.8-19.2-30.8-7.9l-2.2 3.5h-30.7l-32-37.1c4.1-4.8 7.2-10 9.2-16 1.3-4.1 17 1.6 29.6-21.9 10.6-0.2 25.6-1.4 27.1 12.4 0 12.9 13.2 20.6 24.9 14.6 14.8-7.5 11.1-39.7-18.3-29.1-10.3-8.2-9.6-8.9-21.7-8.9-14.3 1.2-9.6-5.6-12.1-15.1-2.5-8.3 1.7-1.7 7.4-25.9h25.6l1.2 3c5.8 13.9 32 13.5 32-7.1 0-19.1-23.6-21.3-30.4-9.8l-1.7 2.9c-4.7-0.4-26.5 1.8-26.9-2.3 0-10.3-7.7-17.7-9-37.7 6.7 0 12.9 0.5 18.2-4.7 5.3-4 6.3-4.5 8-3.4 12.7 7.9 33.4-9.6 21.3-25.4-9.5-12.5-31.4-5.7-30.4 11.2-0.4 12.3-14.3 11.3-23.3 11.3-4.8-4.3-9.6-8.9-15.2-12.1-8.9-4.7-2.6-7.7-12.6-21.7 11.2-13 22.3-26.1 33.5-39.1h40l2 3.2c10 15.8 35.5 5.4 30.5-13.1-4.8-18-24-15.5-30.5-4.8zm-84.2 59.5c6.4 7.1 8.3 15.9 5.5 25.2-1.5 5.1-8.2 12.6-13.3 14.9-14.8 6.7-2.7-13.1-13.5-13.1-4.8 0-5.6 2-4.1 10.1 1.1 6.4 0.4 12.6-0.5 19 2.8 0 8.7 1.8 10.5-0.2 0.3-0.5 1.8-4 4.1-4.4 21.3-3.4 27.1-26.6 28-26.6 2.1 0 24.8 17.7 13.8 37.2-6.5-1.8-21.6-21.7-24.8-7.4 0 3.7 22.3 19.3 21.5 26.5-1 9.3 5.3 9.7 7.9 7.1 1.3-1.3 1.6-3.3 1.4-10 1.4-31.4 10.3 28.3-1.6 22.5-6.4-5.6-20-8.6-24.8-5.4-3.9 2.5-4.2 10.6 3.8 9.1 7.5-1.4 15.7 3.3 19.2 11 6.5 14.3 2.4 30.5-9.1 35.7-17.5 7.9-2.6-46.6-54.6-12.9-5.9 5.2-7.2 8.1-4.8 10.6 3.8 2.7 27.5-9.9 32.5-11.9 12.3 5.4 14.8 35-7.5 42.6-12.4 4.2-25.4-1.4-31.4-13.4-2.3-4.5-2.3-5-2.6-49.3v-84c0.4-23.8 1-26.2 7.6-33.1 9.3-9.7 26-11.8 36.8 0.2zm-55.3 163.3c-0.1 5.9-9.8 17.8-24.5 17.8-16.2 0-41.9-21.7-10.9-53.5 6.7 7.1 11.7 16.1 19.9 21.6 7.5 4.7 10.5-1.9 8.1-5.6-1-1.5-10.4-12.7-16.6-19.1 0.1-6.2 0-13.1 0-19.3-0.7 0-8.7-0.2-9 0-0.3 0.3-0.5 6.1-0.5 10-0.9 9.4-21.7 8.8-25.2 34.6-1.4 9.9-16.6-1-19.1-9.4-1.5-5.2-1.5-16.4 0-21.6 3.3-10.9 17.3-15.3 21.2-16.4-2.1-2.5-4.8-4.9-5.9-8.1 0-3.8-17.3 9.8-18.6 7.8-9.4-14.6 2.1-52.8 1.1-22.2-0.3 8.2 0.7 10.2 5 10.2 3.6 0 4.9-2.4 4.2-7.6-0.6-4.3 8.7-25.5 21.1-25.5-4-19.2-24 14.8-27-0.7-3.6-18.7 15.7-30.2 16.5-30.2 0.5 0 5.3 15.4 17.5 22.5 7.8 4.6 16.2 7.4 25.2 7.4-3.8-25.1 4.9-28.9-4.2-28.9-9 0-1.8 17.9-11.8 14.5-14.2-4.9-20.9-22.1-13.8-35.6 11.6-22.2 42.9-14.1 44.8 0.6z' fill='%23f3b25a'/%3E%3Cpath d='m461.3 217.7c-20-1-19-0.4-19-10.1 0-4.4 0.4-7.8 0.8-7.5s11.1 0.8 23.8 1.1c27.9 0.8 26.9 1.1 26.9-9.7v-7.3h-17.5c-25.1 0-30.4-2.1-33.7-13.4-2.4-8.1-1.5-24.5 1.5-29.4 4.3-6.9 7.7-8.1 25.1-8.9 9.7-0.4 15.7-0.6 39 0.5v15.7h-18.9c-18.3 0-23.6 0.7-25.3 3.3-1.3 2-0.9 10.2 0.6 12.2 3.5 4.8 31.3-0.3 41.5 5.4 6.9 3.8 7.9 8.6 8.3 21.4 0.4 12.6-0.2 17.1-4.4 21.4-6.1 6.2-12.7 6.9-48.9 5.1zm78.9-0.7c0.5-22.6-0.3-45.2-0.4-67.8l-25.5 0.2v-17.2h72.5l0.6 16.4-25.6 0.6c-0.5 22.2 0.5 45.5-0.3 67.8-0.3 3.3-21.3 2.3-21.3 0z' fill='%23fff7ea'/%3E%3C/g%3E%3Cg transform='rotate(-13 320 352)' fill='none' stroke-linecap='butt'%3E%3Cpath d='M20 352A300 82 0 0 0 620 352' stroke='%239fd6de' stroke-width='13' stroke-opacity='1'/%3E%3Cpath d='M29 352A291 77 0 0 0 611 352' stroke='%23ffc56b' stroke-width='4.5' stroke-dasharray='30 12' stroke-opacity='1'/%3E%3C/g%3E%3Cg transform='translate(600 62) rotate(16)'%3E%3Cpath d='M-17.0 -38.0L17.0 -38.0L10.2 -26.6L-10.2 -26.6Z' fill='%238fd3de'/%3E%3Cpath d='M17.0 -38.0L26.0 -29.0L15.6 -21.2L10.2 -26.6Z' fill='%23dff6f8'/%3E%3Cpath d='M26.0 -29.0L26.0 29.0L15.6 21.2L15.6 -21.2Z' fill='%234fa3b4'/%3E%3Cpath d='M26.0 29.0L17.0 38.0L10.2 26.6L15.6 21.2Z' fill='%232c7486'/%3E%3Cpath d='M17.0 38.0L-17.0 38.0L-10.2 26.6L10.2 26.6Z' fill='%234fa3b4'/%3E%3Cpath d='M-17.0 38.0L-26.0 29.0L-15.6 21.2L-10.2 26.6Z' fill='%232c7486'/%3E%3Cpath d='M-26.0 29.0L-26.0 -29.0L-15.6 -21.2L-15.6 21.2Z' fill='%238fd3de'/%3E%3Cpath d='M-26.0 -29.0L-17.0 -38.0L-10.2 -26.6L-15.6 -21.2Z' fill='%23dff6f8'/%3E%3Cpath d='M-10.2 -26.6L10.2 -26.6L15.6 -21.2L15.6 21.2L10.2 26.6L-10.2 26.6L-15.6 21.2L-15.6 -21.2Z' fill='%23c4ecf1'/%3E%3Cpath d='M-15.6 -21.2L-10.2 -26.6H2.3L-15.6 12.0Z' fill='%23fff' fill-opacity='.55'/%3E%3C/g%3E%3Cpath d='M626 6Q627.92 16.08 638 18Q627.92 19.92 626 30Q624.08 19.92 614 18Q624.08 16.08 626 6Z' fill='%23fff' fill-opacity='0.95'/%3E%3C/svg%3E\")}\nhtml #loader#loader.splash-screen{position:fixed;inset:auto;top:0;left:0;width:100vw;height:100vh;height:100dvh;box-sizing:border-box;display:block;margin:0;padding:0;border:0;background:none!important;box-shadow:none;color:#f0ede4;transition:opacity .3s}\n#loader#loader .splash-logo{content:var(--fort-stlogo);position:absolute;z-index:1;left:calc(50% - 58px);top:calc(63% - 176px);width:116px;height:auto;margin:0;filter:none}\n#loader#loader .splash-message{box-sizing:border-box;position:absolute;z-index:1;left:0;right:0;top:calc(63% + 84px);margin:0;padding:0 20px;text-align:center;font:400 15px/1.6 \"PingFang SC\",\"HarmonyOS Sans SC\",\"MiSans\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",system-ui,sans-serif;letter-spacing:.12em;color:#9fabab;opacity:1} #loader#loader.splash-screen #load-spinner{display:none!important}\nhtml #loader#loader:not(.splash-screen){position:fixed;inset:0;box-sizing:border-box;margin:auto;padding:0;border:0;width:84px;height:84px;border-radius:50%;background:rgb(21,24,28)!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.17)} #loader#loader:not(.splash-screen) #load-spinner{position:absolute!important;inset:0!important;width:auto!important;height:auto!important;margin:0;font-size:0!important;opacity:1;animation:none!important;transform:none!important}\n#loader#loader:not(.splash-screen) #load-spinner::before{content:\"\"!important;position:absolute;inset:18px;border-radius:50%;background:conic-gradient(#f0b053 0 110deg,transparent 110deg 180deg,#f0b053 180deg 290deg,transparent 290deg);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.4px));mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.4px));animation:fort-spin 1.1s linear infinite} @keyframes fort-spin{to{rotate:360deg}}\n@media (prefers-reduced-motion:reduce){:is(#preloader,#fort-curtain)::before,:is(#preloader,#fort-curtain)::after{animation:none!important;transform:perspective(900px) rotateX(74deg)}}\n:root{--fort-stlogo:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 660 600'%3E%3Cg transform='rotate(-13 320 352)' fill='none' stroke-linecap='butt'%3E%3Cpath d='M20 352A300 82 0 0 1 620 352' stroke='%236dbdec' stroke-width='10' stroke-opacity='0.55'/%3E%3Cpath d='M29 352A291 77 0 0 1 611 352' stroke='%23ff9410' stroke-width='3.4' stroke-dasharray='30 12' stroke-opacity='0.7'/%3E%3C/g%3E%3Cg transform='translate(72.99 59.27) scale(1.5) translate(-349.59 -9.8201)'%3E%3Cpath d='m647.8 18.2-1.9 3.5-45 0.1-36.5 42.6c-20.2-12.3-43-0.7-48.7 9.8-1 1.8-1.4 1.5-5.9-3.1-14.2-15-34.2-11.1-39.7-8.4-4.7 2.3-4.9 2.3-6.6 0.5-12.3-13.8-24.3-27.7-36.4-41.5l-44.3-0.1-2-3.2c-8.1-12.9-28.1-9.2-30.9 5.7-3.4 18.1 22.4 28.1 31.1 11.8l1.8-3.2h39.3l34 39c-2.7 5.4-6 10.6-7.3 16.6-0.5 3.2-1.4 4.3-4.8 6.3-5 3-9.2 7.1-13.5 11.1-10.6 0.1-23.9 1.6-25.6-12-0.4-14.2-13.9-20.4-24.7-14.7-11.9 6.3-11.7 24.3 0.4 30.1 4.2 2 10.8 2.1 14.5 0.2 7.5-3.9 4.9 7.4 21.5 7.4 6.2 0 6.9 0.2 6.2 1.8-1 13.1-3.6 10.8-10.2 38.8l-24.5 0.6-4.2-4.4c-11.8-12.6-29.6-5.5-29.6 10.5 0 16.3 20.2 24.6 31.3 8.1l2.9-4.3 24.2 0.6c5.7 25.5 10.2 17.2 7.7 27.1-1.9 18.1-6.8 13.4-21.7 13.4l-12 8.9c-27.2-8.2-33.1 21.6-18.3 29.1 11.7 6 24.9-1.8 24.9-14.6 0-5.1 0.1-5.4 4.7-8.9 6-5.1 14.3-3.3 21.6-3 5.3 9.6 12.3 18.6 24 20.1 9.1 1.2 4.4 5.9 14.5 18l-31.9 36.4h-30.6l-2.4-3.7c-6.3-9.5-21.8-10.7-28.7 1.3-8 14 7.1 29.9 21.3 23.5 3.8-1.7 9.5-7.2 9.5-9.2 12-1.6 24.4-0.9 36.5-0.9l17.4-20.1c14.3-16.5 17.8-20 19.5-19.6 20.4 5.4 32.4 0 45.7-14.6 2.9 3.8 17 20.1 39 14.8 6.9-1.7 7-1.7 8.7 0.3 11.2 13 22.5 26 33.7 39l36.2 0.1 2.4 3.8c9 14 32.2 8.1 30.7-10.4-1.5-18.4-23.8-19.2-30.8-7.9l-2.2 3.5h-30.7l-32-37.1c4.1-4.8 7.2-10 9.2-16 1.3-4.1 17 1.6 29.6-21.9 10.6-0.2 25.6-1.4 27.1 12.4 0 12.9 13.2 20.6 24.9 14.6 14.8-7.5 11.1-39.7-18.3-29.1-10.3-8.2-9.6-8.9-21.7-8.9-14.3 1.2-9.6-5.6-12.1-15.1-2.5-8.3 1.7-1.7 7.4-25.9h25.6l1.2 3c5.8 13.9 32 13.5 32-7.1 0-19.1-23.6-21.3-30.4-9.8l-1.7 2.9c-4.7-0.4-26.5 1.8-26.9-2.3 0-10.3-7.7-17.7-9-37.7 6.7 0 12.9 0.5 18.2-4.7 5.3-4 6.3-4.5 8-3.4 12.7 7.9 33.4-9.6 21.3-25.4-9.5-12.5-31.4-5.7-30.4 11.2-0.4 12.3-14.3 11.3-23.3 11.3-4.8-4.3-9.6-8.9-15.2-12.1-8.9-4.7-2.6-7.7-12.6-21.7 11.2-13 22.3-26.1 33.5-39.1h40l2 3.2c10 15.8 35.5 5.4 30.5-13.1-4.8-18-24-15.5-30.5-4.8zm-84.2 59.5c6.4 7.1 8.3 15.9 5.5 25.2-1.5 5.1-8.2 12.6-13.3 14.9-14.8 6.7-2.7-13.1-13.5-13.1-4.8 0-5.6 2-4.1 10.1 1.1 6.4 0.4 12.6-0.5 19 2.8 0 8.7 1.8 10.5-0.2 0.3-0.5 1.8-4 4.1-4.4 21.3-3.4 27.1-26.6 28-26.6 2.1 0 24.8 17.7 13.8 37.2-6.5-1.8-21.6-21.7-24.8-7.4 0 3.7 22.3 19.3 21.5 26.5-1 9.3 5.3 9.7 7.9 7.1 1.3-1.3 1.6-3.3 1.4-10 1.4-31.4 10.3 28.3-1.6 22.5-6.4-5.6-20-8.6-24.8-5.4-3.9 2.5-4.2 10.6 3.8 9.1 7.5-1.4 15.7 3.3 19.2 11 6.5 14.3 2.4 30.5-9.1 35.7-17.5 7.9-2.6-46.6-54.6-12.9-5.9 5.2-7.2 8.1-4.8 10.6 3.8 2.7 27.5-9.9 32.5-11.9 12.3 5.4 14.8 35-7.5 42.6-12.4 4.2-25.4-1.4-31.4-13.4-2.3-4.5-2.3-5-2.6-49.3v-84c0.4-23.8 1-26.2 7.6-33.1 9.3-9.7 26-11.8 36.8 0.2zm-55.3 163.3c-0.1 5.9-9.8 17.8-24.5 17.8-16.2 0-41.9-21.7-10.9-53.5 6.7 7.1 11.7 16.1 19.9 21.6 7.5 4.7 10.5-1.9 8.1-5.6-1-1.5-10.4-12.7-16.6-19.1 0.1-6.2 0-13.1 0-19.3-0.7 0-8.7-0.2-9 0-0.3 0.3-0.5 6.1-0.5 10-0.9 9.4-21.7 8.8-25.2 34.6-1.4 9.9-16.6-1-19.1-9.4-1.5-5.2-1.5-16.4 0-21.6 3.3-10.9 17.3-15.3 21.2-16.4-2.1-2.5-4.8-4.9-5.9-8.1 0-3.8-17.3 9.8-18.6 7.8-9.4-14.6 2.1-52.8 1.1-22.2-0.3 8.2 0.7 10.2 5 10.2 3.6 0 4.9-2.4 4.2-7.6-0.6-4.3 8.7-25.5 21.1-25.5-4-19.2-24 14.8-27-0.7-3.6-18.7 15.7-30.2 16.5-30.2 0.5 0 5.3 15.4 17.5 22.5 7.8 4.6 16.2 7.4 25.2 7.4-3.8-25.1 4.9-28.9-4.2-28.9-9 0-1.8 17.9-11.8 14.5-14.2-4.9-20.9-22.1-13.8-35.6 11.6-22.2 42.9-14.1 44.8 0.6z' fill='%231b7fc2'/%3E%3Cpath d='m461.3 217.7c-20-1-19-0.4-19-10.1 0-4.4 0.4-7.8 0.8-7.5s11.1 0.8 23.8 1.1c27.9 0.8 26.9 1.1 26.9-9.7v-7.3h-17.5c-25.1 0-30.4-2.1-33.7-13.4-2.4-8.1-1.5-24.5 1.5-29.4 4.3-6.9 7.7-8.1 25.1-8.9 9.7-0.4 15.7-0.6 39 0.5v15.7h-18.9c-18.3 0-23.6 0.7-25.3 3.3-1.3 2-0.9 10.2 0.6 12.2 3.5 4.8 31.3-0.3 41.5 5.4 6.9 3.8 7.9 8.6 8.3 21.4 0.4 12.6-0.2 17.1-4.4 21.4-6.1 6.2-12.7 6.9-48.9 5.1zm78.9-0.7c0.5-22.6-0.3-45.2-0.4-67.8l-25.5 0.2v-17.2h72.5l0.6 16.4-25.6 0.6c-0.5 22.2 0.5 45.5-0.3 67.8-0.3 3.3-21.3 2.3-21.3 0z' fill='%23ff8a00'/%3E%3C/g%3E%3Cg transform='rotate(-13 320 352)' fill='none' stroke-linecap='butt'%3E%3Cpath d='M20 352A300 82 0 0 0 620 352' stroke='%236dbdec' stroke-width='13' stroke-opacity='1'/%3E%3Cpath d='M29 352A291 77 0 0 0 611 352' stroke='%23ff9410' stroke-width='4.5' stroke-dasharray='30 12' stroke-opacity='1'/%3E%3C/g%3E%3Cg transform='translate(600 62) rotate(16)'%3E%3Cpath d='M-17.0 -38.0L17.0 -38.0L10.2 -26.6L-10.2 -26.6Z' fill='%23bfe3f7'/%3E%3Cpath d='M17.0 -38.0L26.0 -29.0L15.6 -21.2L10.2 -26.6Z' fill='%23f4fbff'/%3E%3Cpath d='M26.0 -29.0L26.0 29.0L15.6 21.2L15.6 -21.2Z' fill='%236db6e2'/%3E%3Cpath d='M26.0 29.0L17.0 38.0L10.2 26.6L15.6 21.2Z' fill='%232f86bd'/%3E%3Cpath d='M17.0 38.0L-17.0 38.0L-10.2 26.6L10.2 26.6Z' fill='%236db6e2'/%3E%3Cpath d='M-17.0 38.0L-26.0 29.0L-15.6 21.2L-10.2 26.6Z' fill='%232f86bd'/%3E%3Cpath d='M-26.0 29.0L-26.0 -29.0L-15.6 -21.2L-15.6 21.2Z' fill='%23bfe3f7'/%3E%3Cpath d='M-26.0 -29.0L-17.0 -38.0L-10.2 -26.6L-15.6 -21.2Z' fill='%23f4fbff'/%3E%3Cpath d='M-10.2 -26.6L10.2 -26.6L15.6 -21.2L15.6 21.2L10.2 26.6L-10.2 26.6L-15.6 21.2L-15.6 -21.2Z' fill='%23e2f4fd'/%3E%3Cpath d='M-15.6 -21.2L-10.2 -26.6H2.3L-15.6 12.0Z' fill='%23fff' fill-opacity='.55'/%3E%3C/g%3E%3Cpath d='M626 6Q627.92 16.08 638 18Q627.92 19.92 626 30Q624.08 19.92 614 18Q624.08 16.08 626 6Z' fill='%23ff9410' fill-opacity='0.95'/%3E%3C/svg%3E\");--cur-default:default;--cur-pointer:pointer;--cur-default:image-set(url(\"data:image/png;base64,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\") 1x,url(\"data:image/png;base64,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\") 2x) 3 2,default;--cur-pointer:image-set(url(\"data:image/png;base64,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\") 1x,url(\"data:image/png;base64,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\") 2x) 3 2,pointer}html{cursor:var(--cur-default)}\n#fort-world{position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;z-index:0;pointer-events:none;background:var(--fort-bg) center/cover no-repeat} [data-fort-diving] #fort-world{z-index:999990}\n[data-fort-diving] :is(#preloader,#fort-curtain){opacity:0!important;transition:opacity .35s} [data-fort-diving] #loader.splash-screen{opacity:0!important}\n[data-fort-diving] #load-spinner{transition:none!important}\n#fort-dive{position:fixed;inset:0;height:100dvh;z-index:999995;overflow:hidden;color:#f0ede4;font-family:var(--fort-head);opacity:0;animation:fort-dim-in .5s ease-out .1s forwards;--c:#f0b053;--on:#241502;--line:rgba(214,236,240,.34);--soft:rgba(214,236,240,.62)} #fort-dive.day{color:#24323a;--c:#f39a1f;--on:#2a1600;--line:rgba(40,70,90,.30);--soft:rgba(40,60,74,.72)}\n@keyframes fort-dim-in{to{opacity:1}}\n#fort-dive .core{position:absolute;left:50%;top:57.5%;width:0;height:0} #fort-dive .core .logo{position:absolute;left:-62px;top:-62px;width:124px;height:124px;background:var(--fort-stlogo) center/contain no-repeat;filter:drop-shadow(0 0 26px rgba(0,0,0,.55))} #fort-dive.day .core .logo{filter:drop-shadow(0 8px 20px rgba(40,70,100,.28))}\n#fort-dive .core>i{position:absolute;left:-98px;top:-98px;width:196px;height:196px;border-radius:50%;background:conic-gradient(var(--c) 0 34%,transparent 34% 50%,var(--c) 50% 62%,transparent 62%);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.3px) calc(100% - .7px),transparent);mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.3px) calc(100% - .7px),transparent);animation:fort-turn 2.6s linear infinite} @keyframes fort-turn{to{rotate:360deg}}\n#fort-dive ol{position:absolute;left:0;right:0;top:calc(57.5% + 136px);display:flex;justify-content:center;gap:clamp(18px,3.4vw,46px);margin:0;padding:0;list-style:none} #fort-dive li{position:relative;display:grid;justify-items:center;width:58px;font-size:14px;line-height:1.3}\n#fort-dive li svg{box-sizing:border-box;width:46px;height:46px;padding:11px;border-radius:50%;fill:none;stroke:var(--soft);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;box-shadow:inset 0 0 0 1px var(--line);transition:background .18s,box-shadow .18s} #fort-dive li svg .f{fill:var(--soft);stroke:none}\n#fort-dive li b{margin-top:10px;font-weight:560;letter-spacing:.08em;text-indent:.08em;color:var(--soft);transition:color .2s} #fort-dive li em{height:1.4em;font-style:normal;font-size:12.5px;color:var(--soft)}\n#fort-dive li.on svg{background:var(--c);stroke:var(--on);box-shadow:none} #fort-dive li.on svg .f{fill:var(--on)} #fort-dive li.on b{color:inherit} #fort-dive li.off svg{background:none;stroke:var(--c);box-shadow:inset 0 0 0 1.5px var(--c)} #fort-dive li.off svg .f{fill:var(--c)}\n#fort-dive li::before{content:\"\";position:absolute;left:6px;top:0;width:46px;height:46px;border-radius:50%;box-shadow:0 0 0 1.5px var(--c);opacity:0} #fort-dive li.on::before{animation:fort-ping .62s cubic-bezier(.2,.7,.2,1)} @keyframes fort-ping{0%{opacity:.95;transform:none}to{opacity:0;transform:scale(2.3)}}\n#fort-dive p{position:absolute;left:0;right:0;top:calc(57.5% + 262px);margin:0;text-align:center;font-size:14.5px;letter-spacing:.16em;text-indent:.16em;color:var(--soft)}\n#fort-dive.gate{cursor:pointer} #fort-dive.gate .core>i{background:var(--c)} #fort-dive.gate p{display:flex;align-items:center;justify-content:center;gap:20px;font-size:17px;letter-spacing:.2em;text-indent:.2em;color:inherit;animation:fort-breathe 2.4s ease-in-out infinite} #fort-dive.gate p::before,#fort-dive.gate p::after{content:\"\";width:64px;height:1px;background:linear-gradient(90deg,transparent,var(--c))} #fort-dive.gate p::after{rotate:180deg} @keyframes fort-breathe{50%{opacity:.42}}\n#fort-dive.go ol{animation:fort-suck .52s cubic-bezier(.6,0,.9,.35) both;transform-origin:50% -110px} #fort-dive.go p{animation:fort-gone .2s both} @keyframes fort-suck{to{transform:scale(.05);opacity:0}} @keyframes fort-gone{to{opacity:0}}\n#fort-dive.go .core .logo{animation:fort-pull .78s cubic-bezier(.5,-.35,.85,.4) both} #fort-dive.go .core>i{animation:fort-burst .7s cubic-bezier(.3,0,.8,.4) both} @keyframes fort-pull{to{transform:scale(0) rotate(26deg);opacity:0}} @keyframes fort-burst{to{transform:scale(7);opacity:0}}\n@media (max-width:640px){#fort-dive ol{gap:8px}} @media (max-height:640px){#fort-dive .core{top:42%} #fort-dive ol{top:calc(42% + 120px)} #fort-dive p{top:calc(42% + 236px)}}\n@media (max-height:460px){#fort-dive .core{top:36%;scale:.7} #fort-dive ol{top:calc(36% + 84px)} #fort-dive li svg{width:38px;height:38px;padding:9px} #fort-dive li::before{left:10px;width:38px;height:38px} #fort-dive li b{margin-top:5px;font-size:13px} #fort-dive li em{display:none} #fort-dive p{top:auto;bottom:max(12px,env(safe-area-inset-bottom))} #fort-dive.gate p{font-size:15.5px}}\n@media (prefers-reduced-motion:reduce){#fort-dive{background:#0a0e12} #fort-dive.day{background:#eef3f7} #fort-dive .core>i{animation:none}}\n[data-fort-diving] :is(#sheld,#top-bar,#top-settings-holder,#movingDivs,#bg1){content-visibility:hidden}"};          // 加载画面用的一小段样式，深浅各一份（build.mjs 从 05-dive.css 拼进来）
let boot = null;            // 正在开机：{ v, style }。酒馆忙着读文件时只有加载画面，别的都等它忙完

// ── 1. 样式 ──────────────────────────────────────────────
function customCssText() {
  return document.getElementById('custom-style')?.textContent ?? ctx().powerUserSettings?.custom_css ?? '';
}
// 样式表的开和关，要改样式表自己的，别改标签上的 media：Safari 那一系内核（iPhone、Mac 上的客户端也是）碰到标签变了会把整张表重新取一遍，
// 中间有一会儿新的旧的都不在，图标先缩回酒馆原来的样子、再从左上角飞回来，开机时量的尺寸也不对。表还没下载到时才改标签
const lay = (l, on) => { const m = on ? 'all' : 'not all'; if (l.sheet) l.sheet.media.mediaText = m; else l.media = m; };
function link(v) {
  if (!links[v]) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.id = `fort-theme-css-${v}`;
    l.media = 'not all';      // 先下载着，不生效
    l.href = `${url(`styles/v41-${v}.css`)}?v=${encodeURIComponent(VERSION)}`;
    const anchor = document.getElementById('custom-style');
    l.coming = arrive(l); if (anchor) anchor.before(l); else document.head.append(l);
    links[v] = l;
  }
  return links[v];
}
// Hemini 预设的设置面板里能选“酒馆外观：同步配色 / 浮城美化”，它会往页面末尾塞一份自己的颜色，正好盖住我们的：
// 浅色主题配上它的“黑色”，就成了白字白底。浮城开着时让它靠边站，换成别的主题再还给它
function hushGuests() {
  const e = document.getElementById('hemini-tavern-appearance');
  if (!e) return;
  if (wanted) e.media = 'not all'; else e.removeAttribute('media');
}
const lost = {};      // 哪一份没下载下来、什么时候：一分钟内不再反复试，也不反复弹提示
function setActive(v) {
  if (v === wanted || v && performance.now() < lost[v]) return;
  wanted = v;
  hushGuests();
  const root = document.documentElement, l = v ? link(v) : null;
  const mark = () => { if (v) root.dataset.fortTheme = v; else root.removeAttribute('data-fort-theme'); };
  if (boot && boot.v !== v) endBoot(true);
  if (v && !active && !boot && document.getElementById('preloader') && ctx().eventTypes?.APP_INITIALIZED) return bootUp(v, l, mark);
  const go = () => {
    if (wanted !== v || (v && active === v)) return;       // 等样式的工夫又换了别的；或者已经换好了
    const swap = () => {
      if (wanted !== v) return;                            // 等这一帧的工夫，又换成别的了
      for (const k of Object.keys(links)) lay(links[k], k === v);
      if (active) stopUi();                                // 夜换纸、纸换夜：画布上的颜色要重画一遍
      active = v;
      mark();
      if (v) startUi({ day: v === 'paper', settings, save: () => ctx().saveSettingsDebounced() });
      renderStatus();
      document.dispatchEvent(new CustomEvent('fort-theme-change', { detail: { active } }));
    };
    // 夜和纸互换：整个画面慢慢化过去，像天亮、像天黑。浏览器不支持、或开了“减少动态”，就直接换
    // 窗口被别的窗口盖住时浏览器不肯做这段过渡，会报一声错；画面照样换好了，那一声不用管
    if (active && v && document.startViewTransition && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('reduced-motion')) { const t = document.startViewTransition(swap); for (const p of [t.ready, t.finished]) p?.catch(() => {}); } else swap();
  };
  if (!l) return go();
  if (curtain) return void Promise.all([opened(l), curtain.closed]).then(([ok]) => {
    if (wanted !== v) return; if (!ok) return failed(v);
    // 上次的聊天可能已经自动打开了，那一声“换了聊天”我们没赶上：照平时进存档的规矩，守到最新一句。已经自己翻到别处的不动
    const c = document.getElementById('chat'), fresh = !!c && ctx().getCurrentChatId?.() != null && (c.scrollTop < 4 || c.scrollHeight - c.scrollTop - c.clientHeight < 140); go(); if (fresh) ui.chat?.hug();
  }).finally(raise);
  if (!active) { lay(l, true); mark(); }                // 刚开机，或从别的主题换过来：样式先挂上
  if (full(l)) return go();
  // 版面尺寸要照着样式量，所以等样式到了再开工；夜和纸互换时也等新的到位才切，中间不闪
  opened(l).then(ok => { if (ok) go(); else if (wanted === v) failed(v); });
}
// 样式下载好了没有。失败了隔一会儿再要一次；网慢就等着，不拿没有样式的界面出来见人
// 下载失败的样式表也会留下一个空壳，所以要看里面有没有东西，而且从创建那一刻就盯着，不然会错过“失败了”那一声
const full = l => { try { return l.sheet?.cssRules.length > 20; } catch { return false; } };      // 失败的那种连读都不让读
const arrive = (l, more = 1) => new Promise(r => { l.addEventListener('load', () => r(full(l)), { once: true }); l.addEventListener('error', () => { if (!more) return r(false); setTimeout(() => { arrive(l, more - 1).then(r); l.href += '&again=1'; }, 900); }, { once: true }); });
const opened = l => full(l) ? Promise.resolve(true) : Promise.race([l.coming, new Promise(r => setTimeout(() => r(full(l)), 45000))]);
// 实在要不到：不装，酒馆照它原来的样子用；下次再选这个主题、或者刷新，会重新下载
function failed(v) { lost[v] = performance.now() + 60000; wanted = active; links[v]?.remove(); delete links[v]; if (!active) document.documentElement.removeAttribute('data-fort-theme'); console.warn('[浮城主题] 样式没有下载下来，这次先不装'); globalThis.toastr?.warning('样式文件下载失败，暂时使用酒馆原有界面。刷新页面后会重新加载。', '酒馆拓展包', { timeOut: 12000 }); renderStatus(); }
// ── 开机 ── 第一步只挂加载画面（一小段样式、一块画布），主样式表先下载着不生效；
// 酒馆的程序和扩展都装好以后（APP_INITIALIZED，酒馆会等这里做完再往下走），才挂上主样式、装上整套界面。
// 这样酒馆读文件的那几秒里，主题几乎不占用它的时间；慢电脑上差别最大。
function bootUp(v, l, mark) {
  const style = document.createElement('style'); style.id = 'fort-boot'; style.textContent = BOOT[v]; document.head.append(style); mark();
  const me = boot = { v, style, l }, { eventSource: es, eventTypes: ev } = ctx();
  startUi({ day: v === 'paper', settings, save: () => ctx().saveSettingsDebounced(), boot: true });
  const go = async () => { es.removeListener(ev.APP_INITIALIZED, go); es.removeListener(ev.APP_READY, go); if (boot !== me) return; ui.dive?.begin(); const ok = await opened(l); if (boot !== me) return; if (!ok) { endBoot(true); return failed(v); } lay(l, true); active = v; await finishUi(); if (boot !== me) return; endBoot(); renderStatus(); document.dispatchEvent(new CustomEvent('fort-theme-change', { detail: { active } })); };
  const off = () => { es.removeListener(ev.SETTINGS_LOADED, off); if (boot === me) ui.dive?.begin(); };      // 设置和扩展都读完了，剩下的很快：先起飞，门等画面好了再开
  es.on(ev.SETTINGS_LOADED, off); es.on(ev.APP_INITIALIZED, go); es.on(ev.APP_READY, go);
}
function endBoot(cut) { const b = boot; boot = null; if (!b) return; b.style.remove(); if (cut && !active) { stopUi(); lay(b.l, false); } }
// ── 晚到的开场 ── 有的客户端先把酒馆整个开好、画出来，才装第三方扩展。这时没有加载画面可接，直接换上，原来的界面会一下子跳成浮城。
// 所以样式下载、界面装起来的这一小会儿，盖一层同底色的幕布，装好就淡开。只在刚打开页面时用一次；一秒半还没好、样式没下载到，都自己撤
let curtain = null;
function drape(v) {
  const e = document.createElement('div'); e.id = 'fort-curtain'; e.setAttribute('aria-hidden', 'true'); e.style.cssText = `position:fixed;inset:0;z-index:2147483600;pointer-events:none;background:${v === 'paper' ? '#dbe8f1' : '#0b0e11'}`; document.body.append(e);
  curtain = { e, closed: Promise.race([e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' }).finished.catch(() => {}), new Promise(r => setTimeout(r, 400))]) }; setTimeout(lift, 1500);
}
function lift() { const c = curtain; curtain = null; if (!c) return; const gone = () => c.e.remove(); c.e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease-out', fill: 'forwards' }).finished.then(gone, gone); setTimeout(gone, 700); }
// 等背景画出第一张、标题画面摆好再淡开；背景迟迟不来也不多等
function raise() { if (curtain) Promise.race([ui.world?.once('plate'), new Promise(r => setTimeout(r, 420))]).then(() => requestAnimationFrame(() => requestAnimationFrame(lift))); }
// 旧版「潮痕」：只挂它原来的样式表和悬停纸签，浮城的界面程序不启动
const tide = { on: null, links: {}, tips: null };
function setTide(v) {
  if (v === tide.on) return;
  tide.on = v;
  if (v && !tide.links[v]) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.id = `tide-theme-css-${v}`;
    l.href = `${url(`styles/${v}.css`)}?v=${encodeURIComponent(VERSION)}`;
    const anchor = document.getElementById('custom-style');
    if (anchor) anchor.before(l); else document.head.append(l);
    tide.links[v] = l;
  }
  for (const [k, l] of Object.entries(tide.links)) lay(l, k === v);
  if (v) document.documentElement.dataset.tideTheme = v; else document.documentElement.removeAttribute('data-tide-theme');
  if (v) tide.tips ??= import('./legacy/tide-tooltip.js').then(m => m.tideTooltips(window, () => !!tide.on && settings.tooltips)).catch(e => console.warn('[浮城主题] 潮痕的悬停纸签没装上', e));
}
// 自定义 CSS 里是哪一套潮痕：扩展版只有一句记号，更早的压缩包版是整套样式
const tideOf = css => css.match(TIDE_MARK)?.[1] ?? (TIDE_FULL.test(css) && css.includes('--tide-ink:') ? (css.startsWith('/* 潮痕 · 纸') ? 'paper' : 'night') : null);
function sync() {
  const css = customCssText(), mine = css.match(MARK)?.[1] ?? null;
  if (!able) { setTide(css.match(TIDE_MARK)?.[1] ?? mine); return; }
  // 刚升级上来、或者别人替玩家点名要了哪一套：开机就直接挂上，不先闪一下旧界面；主题列表等酒馆准备好了再换
  const early = mine ? null : moving ?? asked;
  setTide(mine || early ? null : css.match(TIDE_MARK)?.[1] ?? null);
  setActive(mine ?? early);
}
function watchCustomCss() {
  const observer = new MutationObserver(() => {
    const el = document.getElementById('custom-style');
    if (el && el !== watched) { watched = el; observer.observe(el, { childList: true, characterData: true, subtree: true }); }
    sync();
    hushGuests();
  });
  let watched = document.getElementById('custom-style');
  observer.observe(document.head, { childList: true });
  if (watched) observer.observe(watched, { childList: true, characterData: true, subtree: true });
}

// ── 开机先到标题画面 ─────────────────────────────────────
// 酒馆有个“自动打开上次的聊天”。用着浮城时先按下它，由玩家自己挑从哪儿开始。这个开关本身不改：这会儿要是存设置，
// 写进去的仍是玩家原来的值；开完机就放回去，换回别的主题一切照旧
function startAtTitle() {
  const u = ctx().powerUserSettings;
  if (!wanted || !u?.auto_load_chat || !document.getElementById('preloader')) return;
  u.auto_load_chat = false;
  Object.defineProperty(u, 'toJSON', { configurable: true, enumerable: false, value() { return { ...this, auto_load_chat: true }; } });
  const { eventSource, eventTypes } = ctx(), back = () => { if (!Object.hasOwn(u, 'toJSON')) return; Reflect.deleteProperty(u, 'toJSON'); u.auto_load_chat = true; };
  eventSource.once(eventTypes.APP_READY, back);
  setTimeout(back, 120000);
}

// ── 2. 主题文件 ──────────────────────────────────────────
function hasTheme(name) {
  return [...document.querySelectorAll('#themes option')].some(o => o.value === name);
}
async function themeJson(v) {
  return fileJson(`themes/${THEMES[v]}.json`);
}
async function fileJson(path) {
  const r = await fetch(`${url(path)}?v=${encodeURIComponent(VERSION)}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`读不到主题文件 ${path.split('/').pop()}（${r.status}）`);
  return r.json();
}
async function importTheme(obj) {
  // 用酒馆自己的“导入主题文件”流程，主题会直接出现在下拉框里，不用刷新
  const input = document.getElementById('ui_preset_import_file');
  if (!input) throw new Error('找不到酒馆的“导入主题文件”按钮');
  const dt = new DataTransfer();
  dt.items.add(new File([JSON.stringify(obj)], `${obj.name}.json`, { type: 'application/json' }));
  input.files = dt.files;
  // 酒馆每导入一个主题都会弹一条英文的“Theme imported”。这几个是扩展自己放进去的，不用报
  const say = toastr.success, now = ctx().powerUserSettings, was = now?.theme;
  toastr.success = function (text, title, ...rest) { return title === 'Theme imported' ? undefined : say.call(this, text, title, ...rest); };
  try {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    for (let i = 0; i < 50 && !hasTheme(obj.name); i++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r, 60));
  } finally {
    toastr.success = say;
    // 酒馆导入主题时，会顺手把“当前主题”记成刚导入的那一个，可界面并没有换；下次打开，列表里选着的就对不上了。记回原来的
    if (now && was !== undefined) { now.theme = was; ctx().saveSettingsDebounced(); }
  }
  if (!hasTheme(obj.name)) throw new Error(`导入 ${obj.name} 没有成功`);
}
async function saveThemeFile(obj) {
  const r = await fetch('/api/themes/save', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify(obj) });
  if (!r.ok) throw new Error(`保存 ${obj.name} 失败（${r.status}）`);
}
async function ensureThemes() {
  let changed = false;
  if (!able) {
    for (const name of Object.values(TIDE)) if (!hasTheme(name)) { const obj = await fileJson(`themes/${name}.json`); await importTheme(obj); await saveThemeFile(obj); changed = true; }
    return changed;
  }
  for (const v of Object.keys(THEMES)) {
    const obj = await themeJson(v);
    // 酒馆导入时会把玩家当时的字号、聊天宽度也一起写进主题文件，以后换主题就会被改回去。再存一遍，只留我们自己的那几项
    if (!hasTheme(obj.name)) { await importTheme(obj); await saveThemeFile(obj); changed = true; }
    else if (settings.themeRev < THEME_REV) { await saveThemeFile(obj); changed = true; }  // 已有同名主题：换成扩展里的新版（刷新后生效）
  }
  settings.themeRev = THEME_REV;
  ctx().saveSettingsDebounced();
  return changed;
}

// ── 换上、换回 ───────────────────────────────────────────
// 换主题时，酒馆会用新主题的内容盖掉颜色、几个开关和「自定义 CSS」。现在这套界面要是没有存过（自己写了样式、或改过颜色），
// 先替玩家另存成一个主题，随时能换回去。返回存成的名字；本来就存着的不重复存，返回空
const LOOK = 'blur_strength main_text_color italics_text_color underline_text_color quote_text_color blur_tint_color chat_tint_color user_mes_blur_tint_color bot_mes_blur_tint_color shadow_color shadow_width border_color font_scale fast_ui_mode waifuMode avatar_style chat_display toastr_position noShadows chat_width timer_enabled timestamps_enabled timestamp_model_icon mesIDDisplay_enabled hideChatAvatars_enabled message_token_count_enabled expand_message_actions enableZenSliders enableLabMode hotswap_enabled custom_css bogus_folders zoomed_avatar_magnification reduced_motion compact_input_area show_swipe_num_all_messages click_to_edit media_display'.split(' ');
const KEEP_NAME = '启用浮城前的界面';
const plain = v => v === '' ? 'false' : /^rgba?\(/i.test(v) ? (v.match(/[\d.]+/g) ?? []).concat('1').slice(0, 4).map(Number).join() : String(v);      // “.5”和“0.5”、rgb 和 rgba 算同一个颜色；自带主题里没开的开关写的是空字
function lookNow() {
  const now = ctx().powerUserSettings;
  if (!now || MARK.test(now.custom_css ?? '')) return null;                       // 本来就是浮城，不用存
  const look = {}; for (const k of LOOK) if (now[k] !== undefined && now[k] !== null) look[k] = now[k];
  return { name: String(now.theme ?? ''), look };
}
async function keepLook(was) {
  if (!was) return '';
  const r = await fetch('/api/settings/get', { method: 'POST', headers: ctx().getRequestHeaders(), body: '{}' });
  if (!r.ok) throw new Error(`读不到已保存的主题（${r.status}）`);
  const list = (await r.json()).themes ?? [], ours = await themeJson('night'), same = (x, y) => plain(x) === plain(y);
  // 和某个主题文件对不上的有哪些：值不一样的；还有我们会改动、它却没记下来的
  const odd = x => LOOK.filter(k => was.look[k] !== undefined && ((x[k] ?? null) !== null ? !same(x[k], was.look[k]) : k in ours && !same(ours[k], was.look[k])));
  const mine = list.find(x => x?.name === was.name), hit = [mine, ...list].find(x => x?.name && !odd(x).length);
  if (hit) { settings.before = hit.name; return ''; }
  console.info(`[浮城主题] 当前界面和「${was.name}」的主题文件不一致，先另存一份：${mine ? odd(mine).join('、') : '没有这个主题文件'}`);
  let label = KEEP_NAME; for (let i = 2; hasTheme(label); i++) label = `${KEEP_NAME} ${i}`;
  const obj = { name: label, ...was.look };
  if (/@import/.test(obj.custom_css ?? '')) {       // 带 @import 的，酒馆导入时会弹窗盘问；直接存成文件，刷新后就在列表里
    await saveThemeFile(obj);
    document.getElementById('themes')?.append(new Option(label, label));
  } else await importTheme(obj);
  settings.before = label;
  return label;
}
// 玩家写在浮城记号下面的样式：酒馆换主题时会整份清掉，所以换走之前记下来，换到浮城的哪一套都给他接回去
const ownCss = css => MARK.test(css) ? css.replace(/^\s*\/\*[^]*?fort-theme:(?:night|paper)[^]*?\*\/[ \t]*\n?/, '') : null;
function noteOwn() { const own = ownCss(customCssText()); if (own !== null) settings.own = own.trim() ? own : ''; }
function bringOwn() {
  const css = customCssText(), box = document.getElementById('customCSS');
  if (!settings.own || !box || !MARK.test(css) || css.includes(settings.own.trim())) return;
  box.value = css.replace(/\n*$/, '\n') + settings.own;
  box.dispatchEvent(new Event('input', { bubbles: true }));       // 走酒馆自己的流程：立即生效，也存进设置
}
const toneNow = () => { const m = getComputedStyle(document.documentElement).getPropertyValue('--SmartThemeBodyColor').match(/[\d.]+/g); return m && (+m[0] * .299 + +m[1] * .587 + +m[2] * .114) < 128 ? 'paper' : 'night'; };   // 正文是深色字，就是浅色界面
let switching = false;
async function useTheme(v, { quiet = false } = {}) {
  if (!able) throw new Error(TOO_OLD);
  if (v === 'auto') v = tideOf(customCssText()) ?? toneNow();
  if (!THEMES[v]) throw new Error('没有这一套主题');
  if (customCssText().match(MARK)?.[1] === v) return true;
  if (!hasTheme(THEMES[v])) await ensureThemes();
  let kept = '';
  try { kept = await keepLook(lookNow()); }
  catch (e) {
    // 没能另存：自己写过样式的，先问一声再换，别把人家的东西盖掉
    console.warn('[浮城主题] 没能另存当前界面', e);
    if (customCssText().trim() && !MARK.test(customCssText()) && !TIDE_MARK.test(customCssText())) {
      const { Popup, POPUP_TYPE, POPUP_RESULT } = ctx();
      const ok = await new Popup('<h3>切换主题</h3><p>切换主题时，「用户设置」中的「自定义 CSS」将被新主题的内容替换。</p><p>检测到当前已有自定义样式，且未能自动保存。如需保留，请先复制备份。</p>',
        POPUP_TYPE.CONFIRM, '', { okButton: '继续切换', cancelButton: '取消' }).show();
      if (ok !== POPUP_RESULT.AFFIRMATIVE) return false;
    }
  }
  noteOwn();
  switching = true;
  try { $('#themes').val(THEMES[v]).trigger('change'); } finally { switching = false; }
  bringOwn();
  // 样式要下载一会儿：等界面真的换好了才算完，叫这个接口的人才好接着往下做
  for (let i = 0; i < 80 && active !== v; i++) await new Promise(r => setTimeout(r, 100));
  if (kept && !quiet) toastr.info(`原来的界面已保存为主题「${kept}」，可在「用户设置 → UI 主题」中换回。`, '酒馆拓展包', { timeOut: 9000 });
  return true;
}
// 换回启用浮城之前的那一套。那个主题已经被删掉的话，换成列表里的第一个
async function leaveTheme() {
  const ours = Object.values(THEMES), list = [...document.querySelectorAll('#themes option')].map(o => o.value).filter(n => !ours.includes(n));
  const to = [settings.before, 'Dark Lite'].find(n => n && list.includes(n)) ?? list[0];
  if (!to) return false;
  noteOwn();
  $('#themes').val(to).trigger('change');
  return true;
}
// 玩家自己在「UI 主题」里换来换去，也照样先存一份。要赶在酒馆换主题之前把现在的样子记下来，所以在捕获阶段听
document.addEventListener('change', e => {
  if (switching || e.target?.id !== 'themes') return;
  noteOwn();
  if (!Object.values(THEMES).includes(e.target.value)) return;
  setTimeout(bringOwn, 0);
  const was = lookNow();
  if (was) setTimeout(() => keepLook(was).then(kept => { ctx().saveSettingsDebounced(); if (kept) toastr.info(`原来的界面已保存为主题「${kept}」，可在「用户设置 → UI 主题」中换回。`, '酒馆拓展包', { timeOut: 9000 }); }).catch(e => console.warn('[浮城主题] 没能另存当前界面', e)), 0);
}, true);

// ── 3. 自动更新 ──────────────────────────────────────────
async function extApi(path, global) {
  const r = await fetch(`/api/extensions/${path}`, {
    method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ extensionName: FOLDER, global }),
  });
  if (!r.ok) { const e = new Error(`${r.status}`); e.status = r.status; throw e; }
  return r.json();
}
let checking = false;
async function checkUpdate(manual) {
  if (checking) return;
  checking = true;
  setUpdateStatus('正在检查更新…');
  try {
    let global = false;
    let info;
    try { info = await extApi('version', false); }
    catch (e) { if (e.status !== 404) throw e; global = true; info = await extApi('version', true); }
    settings.lastCheck = Date.now();
    if (!info.currentCommitHash) {
      settings.lastResult = '这份扩展不是用「安装扩展」粘贴链接装的，没法自动更新';
    } else if (info.isUpToDate) {
      settings.lastResult = `已是最新（${VERSION}）`;
      if (manual) toastr.success('已经是最新版了', '酒馆拓展包');
    } else {
      setUpdateStatus('发现新版本，正在下载…');
      await extApi('update', global);
      const m = await (await fetch(`${url('manifest.json')}?t=${Date.now()}`, { cache: 'no-store' })).json();
      // 样式和程序是配套的，这一页还跑着旧程序，不能先换样式。也不催玩家刷新：玩到一半整个页面重来最扫兴，下次打开酒馆时一起换上就好
      settings.lastResult = `${m.version} 已下载，下次打开酒馆时启用`;
      settings.updatedTo = m.version;
      if (manual) toastr.success(`${m.version} 已下载，下次打开酒馆时启用。`, '酒馆拓展包');
    }
  } catch (e) {
    settings.lastCheck = Date.now();
    settings.lastResult = e.status === 403 ? '这份扩展是给所有用户装的，只有管理员能更新' : '检查失败（可能是连不上 GitHub），下次再试';
    console.warn('[浮城主题] 检查更新失败', e);
    if (manual) toastr.warning(settings.lastResult, '酒馆拓展包');
  } finally {
    checking = false;
    ctx().saveSettingsDebounced();
    setUpdateStatus();
  }
}

// ── 扩展设置面板 ────────────────────────────────────────
function panel() {
  return `
<div id="fort-theme-settings">
  <div class="inline-drawer">
    <div class="inline-drawer-toggle inline-drawer-header">
      <b>酒馆拓展包</b>
      <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
    </div>
    <div class="inline-drawer-content"><div class="fort-panel">
      <p class="fort-panel-status" id="fort-theme-status"></p>
      <div class="fort-pick">
        <button type="button" class="fort-mini" data-fort-use="night"><i></i><b>浮城·夜</b><span>烟灰玻璃</span></button>
        <button type="button" class="fort-mini" data-fort-use="paper"><i></i><b>浮城·昼</b><span>白玻璃</span></button>
      </div>
      <label class="checkbox_label" for="fort-theme-tips">
        <input type="checkbox" id="fort-theme-tips"><span>按钮说明：鼠标悬停时显示按钮用途</span>
      </label>
      <label class="checkbox_label" for="fort-theme-hud">
        <input type="checkbox" id="fort-theme-hud"><span>两侧信息栏：聊天时显示剧情楼层与本轮用量</span>
      </label>
      <label class="checkbox_label" for="fort-theme-cursor">
        <input type="checkbox" id="fort-theme-cursor"><span>鼠标指针：使用与界面一致的样式</span>
      </label>
      <label class="fort-icon-pick" for="fort-theme-icon"><span>标签页图标</span>
        <select id="fort-theme-icon" class="text_pole"><option value="auto">跟随深浅色</option><option value="night">夜航</option><option value="day">晴空</option><option value="dusk">暮色</option><option value="neon">霓虹</option></select>
      </label>
      <label class="checkbox_label" for="fort-theme-sound">
        <input type="checkbox" id="fort-theme-sound"><span>界面音效：打开、关闭与切换窗口时播放</span>
      </label>
      <label class="checkbox_label" for="fort-theme-autoupdate">
        <input type="checkbox" id="fort-theme-autoupdate"><span>自动更新：启动时检查新版本，每 6 小时最多一次</span>
      </label>
      <div class="fort-panel-update">
        <div class="menu_button" id="fort-theme-tour">重新查看引导</div>
        <div class="menu_button" id="fort-theme-check">现在检查更新</div>
        <small id="fort-theme-update"></small>
      </div>
      <small class="fort-panel-note" id="fort-theme-old" hidden>旧版界面「潮痕·夜」「潮痕·纸」仍可在「用户设置 → UI 主题」中选用。</small>
      <small class="fort-panel-note">版本 ${VERSION}。启动最初几秒的加载画面需要手动放置一个文件，方法见扩展主页。</small>
    </div></div>
  </div>
</div>`;
}
// 这一段在没换上浮城时也要好看，所以颜色都带备用值；两枚小海景各用各的颜色画死，换不换主题都看得出它长什么样
const PANEL_CSS = `
#fort-theme-settings .fort-panel{display:flex;flex-direction:column;gap:10px}
#fort-theme-settings .fort-icon-pick{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0}
#fort-theme-settings .fort-icon-pick select{width:auto;min-width:132px;margin:0}
#fort-theme-settings .fort-panel-status{margin:0 0 2px;line-height:1.7}
#fort-theme-settings .fort-pick{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:6px}
#fort-theme-settings .fort-mini.fort-mini{appearance:none;box-sizing:border-box;position:relative;overflow:hidden;width:auto;min-width:0;aspect-ratio:300/170;margin:0;padding:0 0 13px 18px;border:0;border-radius:0;box-shadow:0 0 0 1px rgba(150,170,178,.34);font:inherit;text-align:left;cursor:pointer;display:flex;flex-direction:column;justify-content:flex-end;gap:1px;transition:box-shadow .2s}
#fort-theme-settings .fort-mini[data-fort-use=night]{color:#f0ede4;background:linear-gradient(180deg,transparent 40%,rgba(7,9,12,.72)),url("${url('world/hall-s.webp')}") 50% 38%/cover no-repeat}
#fort-theme-settings .fort-mini[data-fort-use=paper]{color:#15232d;background:linear-gradient(180deg,transparent 40%,rgba(244,249,252,.86)),url("${url('world/hall-d-s.webp')}") 50% 38%/cover no-repeat}
#fort-theme-settings .fort-mini i{position:absolute;left:50%;top:15%;width:46%;height:44%;margin-left:-23%;background:linear-gradient(#f0b053,#f0b053) 0 36%/100% 17% no-repeat,rgba(17,20,24,.80);box-shadow:inset 0 0 0 1px rgba(255,255,255,.24)} #fort-theme-settings .fort-mini[data-fort-use=paper] i{background:linear-gradient(#f5a52e,#f5a52e) 0 36%/100% 17% no-repeat,rgba(248,251,253,.90);box-shadow:inset 0 0 0 1px rgba(44,96,136,.26)}
#fort-theme-settings .fort-mini b{position:relative;font-weight:640;font-size:17px;line-height:1.4;letter-spacing:.06em}
#fort-theme-settings .fort-mini span{position:relative;font-size:13px;line-height:1.5;opacity:.82}
#fort-theme-settings .fort-mini[aria-pressed=true]{box-shadow:0 0 0 2px #f0b053}
#fort-theme-settings .fort-mini[aria-pressed=true]::after{content:"使用中";position:absolute;right:0;top:0;padding:3px 11px 4px;font-size:12.5px;font-weight:600;line-height:1.4;color:#241502;background:#f0b053}
#fort-theme-settings .fort-mini:disabled{opacity:.45;cursor:not-allowed}
#fort-theme-settings .fort-mini:focus-visible{outline:2px solid currentColor;outline-offset:4px}
@media (hover:hover){#fort-theme-settings .fort-mini:hover:enabled{box-shadow:0 0 0 2px rgba(240,176,83,.7)}}
#fort-theme-settings .menu_button{width:auto;min-width:0;margin:0;justify-content:center;white-space:nowrap}
#fort-theme-settings .fort-panel-update{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:6px}
#fort-theme-settings .fort-panel-update small{flex:1 1 150px;opacity:.8;line-height:1.5}
#fort-theme-settings .fort-panel-note{line-height:1.6}`;
function renderStatus() {
  for (const b of document.querySelectorAll('#fort-theme-settings [data-fort-use]')) b.setAttribute('aria-pressed', String(b.dataset.fortUse === active));
  const el = document.getElementById('fort-theme-status'), old = document.getElementById('fort-theme-old');
  if (old) old.hidden = !Object.values(TIDE).some(hasTheme);
  if (!el) return;
  el.textContent = !able ? TOO_OLD : active
    ? `当前使用「${THEMES[active]}」。切换至其他主题后，界面将恢复原样。`
    : '当前未使用酒馆拓展包。可在下方选择，或在「用户设置 → UI 主题」中切换。';
}
function setUpdateStatus(text) {
  const el = document.getElementById('fort-theme-update');
  if (!el) return;
  const when = settings.lastCheck ? `（${new Date(settings.lastCheck).toLocaleString()}）` : '';
  el.textContent = text ?? (settings.lastResult ? settings.lastResult + when : '');
}
function mountPanel() {
  const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
  if (!host || document.getElementById('fort-theme-settings')) return;
  if (!document.getElementById('fort-theme-panel-style')) {
    const st = document.createElement('style');
    st.id = 'fort-theme-panel-style';
    st.textContent = PANEL_CSS;
    document.head.append(st);
  }
  host.insertAdjacentHTML('beforeend', panel());
  const root = document.getElementById('fort-theme-settings');
  if (!able) for (const b of root.querySelectorAll('[data-fort-use]')) b.disabled = true;
  const tips = root.querySelector('#fort-theme-tips');
  const auto = root.querySelector('#fort-theme-autoupdate');
  tips.checked = settings.tooltips;
  auto.checked = settings.autoUpdate;
  const hud = root.querySelector('#fort-theme-hud'), snd = root.querySelector('#fort-theme-sound');
  hud.checked = settings.hud; snd.checked = sound.isOn();
  const cur = document.getElementById('fort-theme-cursor'), ico = document.getElementById('fort-theme-icon'); cur.checked = settings.cursor !== false; ico.value = settings.icon || 'auto';
  cur.addEventListener('change', () => { settings.cursor = cur.checked; ui.cursor?.set(cur.checked); ctx().saveSettingsDebounced(); }); ico.addEventListener('change', () => { settings.icon = ico.value; ui.badge?.show(); ctx().saveSettingsDebounced(); });
  hud.addEventListener('change', () => { settings.hud = hud.checked; mark('nohud', !hud.checked); ctx().saveSettingsDebounced(); });
  snd.addEventListener('change', () => sound.set(snd.checked));
  tips.addEventListener('change', () => { settings.tooltips = tips.checked; ctx().saveSettingsDebounced(); });
  auto.addEventListener('change', () => { settings.autoUpdate = auto.checked; ctx().saveSettingsDebounced(); });
  root.querySelector('#fort-theme-tour').addEventListener('click', () => { if (!active) return toastr.info('请先启用酒馆拓展包的界面。', '酒馆拓展包'); ui.tour?.replay(); document.querySelector('#extensions-settings-button.openDrawer .drawer-icon,#extensions-settings-button:has(.openDrawer) .drawer-icon')?.click(); });
  root.querySelector('#fort-theme-check').addEventListener('click', () => checkUpdate(true));
  for (const b of root.querySelectorAll('[data-fort-use]')) b.addEventListener('click', () => useTheme(b.dataset.fortUse).catch(fail));
  renderStatus();
  setUpdateStatus();
}
function fail(e) {
  console.error('[浮城主题]', e);
  toastr.error(String(e.message || e), '酒馆拓展包');
}

// ── 第一次装好时问一句 ──────────────────────────────────
async function welcome() {
  if (wanted) return;
  const { Popup, POPUP_TYPE } = ctx();
  if (!able) { await new Popup(`<h3>当前酒馆版本过低</h3><p>${TOO_OLD}</p><p>旧版界面已添加至「用户设置 → UI 主题」列表。</p>`, POPUP_TYPE.TEXT, '', { okButton: '知道了' }).show(); return; }
  const popup = new Popup(
    `<h3>酒馆拓展包已安装</h3><p>「浮城·夜」与「浮城·昼」已添加至「用户设置 → UI 主题」列表。是否立即启用？</p><p><small>启用前会自动保存当前界面，可随时换回。后续也可在「扩展 → 酒馆拓展包」中切换。</small></p>`,
    POPUP_TYPE.TEXT, '', {
      okButton: false, cancelButton: '暂不启用',
      customButtons: [{ text: '启用浮城·夜（深色）', result: 2 }, { text: '启用浮城·昼（浅色）', result: 3 }],
    });
  const result = await popup.show();
  const v = result === 2 ? 'night' : result === 3 ? 'paper' : null;
  if (v) await useTheme(v);
}
// 从潮痕升级上来：按原来的深浅换成浮城，说一声，并留一个一键换回的按钮
async function moveIn(v) {
  await useTheme(v, { quiet: true });
  const back = hasTheme(settings.before) ? settings.before : TIDE[v];
  if (!hasTheme(back)) try { await importTheme(await fileJson(`themes/${TIDE[v]}.json`)); } catch (e) { console.warn('[浮城主题] 旧主题没能放回列表', e); }
  const { Popup, POPUP_TYPE, POPUP_RESULT } = ctx();
  const result = await new Popup(
    `<h3>潮痕主题已升级为酒馆拓展包</h3><p>界面已全面更新，并按原来的深浅启用「${THEMES[v]}」。</p><p>旧版界面仍保留在「用户设置 → UI 主题」中，名称为「${back}」，可随时换回。</p>`,
    POPUP_TYPE.CONFIRM, '', { okButton: '继续使用', cancelButton: '换回旧版界面' }).show();
  if (result === POPUP_RESULT.NEGATIVE && hasTheme(back)) $('#themes').val(back).trigger('change');
}

// ── 启动 ────────────────────────────────────────────────
function whenReady(fn) {
  const { eventSource, eventTypes } = ctx();
  if (eventSource && eventTypes?.APP_READY) eventSource.once(eventTypes.APP_READY, fn);
  else setTimeout(fn, 3000);
}

function takeWant() {
  try { const v = sessionStorage.getItem(WANT); sessionStorage.removeItem(WANT); return v === 'auto' ? toneNow() : THEMES[v] ? v : null; } catch { return null; }
}
// 给别的扩展和脚本用的接口。换上、换下时，document 上会有 fort-theme-change 事件，detail.active 是现在用着的那一套
window.fortTheme = Object.freeze({
  version: VERSION,
  names: { ...THEMES },
  supported: able,                                                // 酒馆太老时是 false，use() 会直接报错
  get active() { return active; },                                // 'night' | 'paper' | null
  get settled() { return !asked && !moving; },                    // 刚装好时会先挂上样子、再正式换主题；这里是 true 才算全办妥
  use: (v = 'auto') => useTheme(v),                               // 换上；'auto' 按现在界面的深浅挑一套。原来的界面会自动另存
  off: () => leaveTheme(),                                        // 换回启用之前的那一套
});

(function start() {
  const all = ctx().extensionSettings, was = all.tide_theme;
  // 从潮痕升级上来的，原来关掉的开关照样关着
  all[NS] = Object.assign({}, DEFAULTS, !all[NS] && was ? { tooltips: was.tooltips !== false, autoUpdate: was.autoUpdate !== false, lastCheck: was.lastCheck || 0, welcomed: !!was.welcomed } : {}, all[NS]);
  settings = all[NS];
  // 上次下载好的那一版，这次打开已经用上了：状态那一行跟着改口，不然还写着“下次打开时启用”
  if (settings.updatedTo === VERSION) { settings.updatedTo = ''; settings.lastResult = `已更新至 ${VERSION}`; ctx().saveSettingsDebounced(); }
  document.documentElement.dataset.tideExt = VERSION;   // 早期压缩包里的「潮痕 · 悬停纸签」脚本看到这个就不再接管
  asked = takeWant();
  if (!settings.moved) moving = tideOf(customCssText());
  { const css = customCssText(), v = able && (css.match(MARK)?.[1] ?? moving ?? asked); if (v && !document.getElementById('preloader')) drape(v); }
  sync();                 // 尽早挂上样式，开机时少闪一下
  startAtTitle();
  watchCustomCss();
  // 系统菜单里，说明写在窗底那一行：浏览器自带的灰签照样收走，自己的签平时也不弹；窗底两行还写不下的，才弹出来给人看全
  const inWindow = el => marked('menu') && !!el.closest('#top-settings-holder,#fort-menu .side,.select2-container'), cut = el => { const t = document.querySelector('#fort-menu .tip'); return !!t && t.scrollHeight > t.clientHeight + 1 && !el.closest('.select2-container'); };
  fortTooltips(window, el => !!active && (settings.tooltips || inWindow(el)), (t, el) => inWindow(el) && !(settings.tooltips && cut(el)) ? '' : translated(t) || t);
  whenReady(async () => {
    mountPanel();
    try {
      const first = !settings.welcomed, from = moving, want = asked;
      await ensureThemes();
      if (!able) { Object.assign(settings, { welcomed: true }); moving = asked = null; sync(); renderStatus(); ctx().saveSettingsDebounced(); if (first && !from) await welcome(); return; }     // 不记“已经换过”：酒馆升级以后再换
      if (want) await useTheme(want);
      else if (from) { settings.moved = settings.welcomed = true; await moveIn(from); }
      Object.assign(settings, { moved: true, welcomed: true });
      moving = asked = null;
      sync();
      renderStatus();
      ctx().saveSettingsDebounced();
      if (first && !want && !from) await welcome();
    } catch (e) { moving = asked = null; sync(); fail(e); }
    finally { if (settings.autoUpdate && Date.now() - settings.lastCheck > CHECK_EVERY) setTimeout(() => checkUpdate(false), 8000); }
  });
})();
