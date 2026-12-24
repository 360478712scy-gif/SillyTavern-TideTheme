// 浮城 · 悬停提示：把酒馆里浏览器自带的圆角灰色悬停提示，换成浮城的小签：一粒光指着它说的那个按钮。
// 只换样子：签上的字就是酒馆原来那句提示；鼠标一离开，原来的提示原样还回去。
// 触屏设备不接管（没有悬停这回事）。
// 这一段由两处共用（build.mjs 负责拼装）：
//   · 浮城主题扩展：fortTooltips(window, 扩展判断是否开着)
//   · 酒馆助手全局脚本（压缩包里那份）：fortTooltips(window.parent, 主题开着且没装扩展)
// win 是酒馆页面的 window；isOn() 返回 false 时什么也不做，浏览器自带提示照常出现。
// 返回一个收尾函数：调用后把藏起来的提示全部还回去，页面上不留东西。
function fortTooltips(win, isOn) {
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
    if (cur) restore(cur);
    cur = null;
  }
  function show(el) {
    const text = (el.getAttribute(KEY) || '').trim();
    if (!text || !el.isConnected || el.dataset.label === text) return;   // 菜单里已经写着名字的，不再弹一遍
    // 别的脚本把纸签从页面上摘掉了的话，挂回去
    if (!style.isConnected) doc.head.appendChild(style);
    if (!tip.isConnected) doc.body.appendChild(tip);
    tip.textContent = text;
    tip.classList.toggle('fort-long', text.length > 18 || text.includes('\n'));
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
    }
    tip.dataset.side = side;
    tip.style.left = `${Math.round(x)}px`;
    tip.style.top = `${Math.round(y)}px`;
    tip.style.setProperty('--fort-tick', `${Math.round(Math.max(8, Math.min(cx - x, w - 8)))}px`);
    void tip.offsetWidth;
    tip.classList.add('fort-on');
  }

  // 刚点完、鼠标还没挪：按钮在手底下换了（发送变停止），这不算“指着它”，不弹
  let pressed = null;
  function onDown(e) { pressed = [e.clientX, e.clientY]; hide(e); }
  const still = e => { if (pressed && Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > 4) pressed = null; return !!pressed; };

  function onOver(e) {
    if (e.pointerType !== 'mouse' || !canHover.matches || still(e)) return;
    const el = e.target && e.target.nodeType === 1 ? e.target.closest(`[title]:not([title=""]),[${KEY}]`) : null;
    if (el === cur) return;
    leave();
    if (!el || !isOn()) return;
    cur = el;
    stash(el);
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

  doc.addEventListener('pointerover', onOver, true);
  doc.addEventListener('pointerout', onOut, true);
  doc.addEventListener('pointerdown', onDown, true);
  doc.addEventListener('keydown', hide, true);
  doc.addEventListener('wheel', hide, { capture: true, passive: true });
  win.addEventListener('blur', leave);

  return function stop() {
    doc.removeEventListener('pointerover', onOver, true);
    doc.removeEventListener('pointerout', onOut, true);
    doc.removeEventListener('pointerdown', onDown, true);
    doc.removeEventListener('keydown', hide, true);
    doc.removeEventListener('wheel', hide, { capture: true });
    win.removeEventListener('blur', leave);
    leave();
    for (const el of doc.querySelectorAll(`[${KEY}]`)) restore(el);
    tip.remove();
    style.remove();
  };
}

export { fortTooltips };
