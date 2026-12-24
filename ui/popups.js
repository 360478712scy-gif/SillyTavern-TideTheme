// 弹窗的开和关：和大窗同一套动作，从点的地方拼起来，关的时候碎开。
import { calm } from './motion.js';
import { form, fx, sound, tapNow } from '../shared/fx.js';
export function mountPopups(bin, opts) {
  const tone = { light: opts.day, hoop: opts.day ? [222, 138, 14] : [240, 176, 83] }, held = new WeakSet();
  // 确认框里说的是删除、清空这类事，就标成红的
  const LOSS = /删除|移除|清空|清除|抹掉|不可撤销|无法撤销|无法恢复|\bdelete\b|\bremove\b|\berase\b/i; let which = null;
  function mark(d) {
    const body = d.querySelector('.popup-content'), ok = d.querySelector('.popup-button-ok'), no = d.querySelector('.popup-button-cancel'); if (!body || !ok || !no || ok.offsetParent === null || no.offsetParent === null || d.querySelector('.popup-input')?.offsetParent) return;
    if (LOSS.test((body.innerText || '').slice(0, 160))) { d.dataset.danger = ''; if (which && Date.now() - which.at < 2500) { const w = document.createElement('div'); w.className = 'fort-which'; w.innerHTML = '<span></span><small></small>'; w.children[0].textContent = which.name; w.children[1].textContent = which.note; const h = body.querySelector('h1,h2,h3'); if (h) h.after(w); else body.prepend(w); } } which = null;
  }
  function rise(d) {
    if (held.has(d) || !d.open) return; held.add(d); mark(d); watch.observe(d, { attributes: true, attributeFilter: ['closing'] }); if (calm() || d.classList.contains('transparent_dialogue_popup')) return; const r = d.getBoundingClientRect(); if (r.width < 9) return; const tap = tapNow(1500), from = tap || { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    d.style.setProperty('--ox', (from.x - r.left).toFixed(1) + 'px'); d.style.setProperty('--oy', (from.y - r.top).toFixed(1) + 'px'); d.setAttribute('data-form', ''); setTimeout(() => d.removeAttribute('data-form'), 850); sound.play('window');
    form.play({ panes: [[[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]]], from, space: false, cell: Math.max(38, Math.min(62, Math.sqrt(r.width * r.height) / 10)), pace: 1.2, ...tone });
  }
  const watch = bin.observe(new MutationObserver(l => { for (const m of l) { const d = m.target; if (!d.hasAttribute('closing')) continue; const r = d.getBoundingClientRect(), tap = tapNow(420); sound.play('shut'); if (!calm() && r.width > 9) fx.shatter([r], document.documentElement, tap && tap.x > r.left - 30 && tap.x < r.right + 30 ? tap : { x: r.right - 32, y: r.top + 28 }); } }));
  // 弹窗先挂上页面、下一步才打开，等它开了再动手
  bin.observe(new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeName === 'DIALOG' && n.classList.contains('popup')) { let left = 6; const wait = () => { if (n.open) rise(n); else if (left--) requestAnimationFrame(wait); }; wait(); } }), [document.body, { childList: true }]);
  // 存档列表和高级定义是老式弹窗，关的时候也碎一下
  for (const [id, cross] of [['select_chat_popup', 'select_chat_cross'], ['character_popup', 'character_cross']]) { const c = document.getElementById(cross), w = document.getElementById(id); if (c && w) bin.on(c, 'click', () => { const r = w.getBoundingClientRect(); if (r.width < 9 || calm()) return; sound.play('shut'); fx.shatter([r], document.documentElement, tapNow(420) || { x: r.right, y: r.top }); }, true); }
  // 出错的提示条，配一声
  const bad = l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches?.('.toast-error') || n.querySelector?.('.toast-error'))) return sound.play('bad'); }; let box = null; const hook = () => { const t = document.getElementById('toast-container'); if (t && t !== box) { box = t; bin.observe(new MutationObserver(bad), [t, { childList: true }]); if (t.querySelector('.toast-error')) sound.play('bad'); } }; bin.observe(new MutationObserver(hook), [document.body, { childList: true }]); hook();
  return { about: (name, note) => { which = { name, note, at: Date.now() }; } };
}
