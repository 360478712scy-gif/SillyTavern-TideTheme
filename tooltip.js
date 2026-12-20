// 潮痕 · 悬停纸签：把酒馆里浏览器自带的圆角灰色悬停提示，换成潮痕的直角纸签。
// 只换样子：纸签上的字就是酒馆原来那句提示；鼠标一离开，原来的提示原样还回去。
// 触屏设备不接管（没有悬停这回事）。
// 这一段由两处共用（build.mjs 负责拼装）：
//   · 潮痕主题扩展：tideTooltips(window, 扩展判断是否开着)
//   · 酒馆助手全局脚本（压缩包里那份）：tideTooltips(window.parent, 主题开着且没装扩展)
// win 是酒馆页面的 window；isOn() 返回 false 时什么也不做，浏览器自带提示照常出现。
// 返回一个收尾函数：调用后把藏起来的提示全部还回去，页面上不留东西。
function tideTooltips(win, isOn) {
  const doc = win.document;
  const KEY = 'data-tide-title';
  const DELAY = 450;
  const canHover = win.matchMedia('(hover: hover) and (pointer: fine)');

  // 上一次没来得及收尾时，把藏起来的提示先还回去
  for (const el of doc.querySelectorAll(`[${KEY}]`)) restore(el);
  doc.getElementById('tide-tip')?.remove();
  doc.getElementById('tide-tip-style')?.remove();

  const style = doc.createElement('style');
  style.id = 'tide-tip-style';
  style.textContent = `
#tide-tip{position:fixed;inset:auto;left:0;top:0;margin:0;z-index:2147483000;box-sizing:border-box;
  max-width:min(340px,calc(100vw - 12px));width:max-content;height:auto;overflow:visible;padding:6px 12px;
  font:600 13px/1.45 var(--tide-serif,serif);letter-spacing:.1em;text-align:center;white-space:pre-line;overflow-wrap:anywhere;
  color:var(--tide-ink);background:var(--tide-raise);border:1px solid var(--tide-line2);border-radius:0;box-shadow:none;
  pointer-events:none;opacity:0;transform:translateY(-3px);transition:opacity .12s,transform .12s}
#tide-tip.tide-long{letter-spacing:.03em;text-align:left;font-weight:400}
#tide-tip::before{content:"";position:absolute;left:var(--tide-tick,50%);top:-1px;width:1px;height:6px;background:var(--tide-line3)}
#tide-tip[data-side="above"]{transform:translateY(3px)}
#tide-tip[data-side="above"]::before{top:auto;bottom:-1px}
#tide-tip.tide-on{opacity:1;transform:none;transition:opacity .16s,transform .16s}
@media (prefers-reduced-motion:reduce){#tide-tip,#tide-tip.tide-on{transition:none;transform:none}}`;
  doc.head.appendChild(style);

  const tip = doc.createElement('div');
  tip.id = 'tide-tip';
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
    tip.classList.remove('tide-on');
    if (usePopover && tip.matches(':popover-open')) tip.hidePopover();
  }
  function leave() {
    hide();
    if (cur) restore(cur);
    cur = null;
  }
  function show(el) {
    const text = (el.getAttribute(KEY) || '').trim();
    if (!text || !el.isConnected) return;
    // 别的脚本把纸签从页面上摘掉了的话，挂回去
    if (!style.isConnected) doc.head.appendChild(style);
    if (!tip.isConnected) doc.body.appendChild(tip);
    tip.textContent = text;
    tip.classList.toggle('tide-long', text.length > 18 || text.includes('\n'));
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
    tip.style.setProperty('--tide-tick', `${Math.round(Math.max(8, Math.min(cx - x, w - 8)))}px`);
    void tip.offsetWidth;
    tip.classList.add('tide-on');
  }

  function onOver(e) {
    if (e.pointerType !== 'mouse' || !canHover.matches) return;
    const el = e.target && e.target.nodeType === 1 ? e.target.closest(`[title]:not([title=""]),[${KEY}]`) : null;
    if (el === cur) return;
    leave();
    if (!el || !isOn()) return;
    cur = el;
    stash(el);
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
  doc.addEventListener('pointerdown', hide, true);
  doc.addEventListener('keydown', hide, true);
  doc.addEventListener('wheel', hide, { capture: true, passive: true });
  win.addEventListener('blur', leave);

  return function stop() {
    doc.removeEventListener('pointerover', onOver, true);
    doc.removeEventListener('pointerout', onOut, true);
    doc.removeEventListener('pointerdown', hide, true);
    doc.removeEventListener('keydown', hide, true);
    doc.removeEventListener('wheel', hide, { capture: true });
    win.removeEventListener('blur', leave);
    leave();
    for (const el of doc.querySelectorAll(`[${KEY}]`)) restore(el);
    tip.remove();
    style.remove();
  };
}

export { tideTooltips };
