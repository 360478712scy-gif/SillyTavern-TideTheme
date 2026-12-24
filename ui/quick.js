// 快捷菜单：在窗外的空处按住往下一划，一串圆钮就从指尖垂下来，划到哪枚松手就是哪枚；点右键也能叫出来，再点一下选。
// 放的都是聊天里最常用的几样，按下去等于按酒馆自己那枚按钮。
import { calm, clamp, hoverable } from './motion.js';
import { sound } from '../shared/fx.js';

const S = d => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`, P = d => `<path d="${d}"/>`, STEP = 62;
const ACT = {
  cont: ['继续写', S(P('M4 16H22M15 9 22 16 15 23M28 7V25')), 'option_continue'], again: ['重新生成', S(P('M26 16A10 10 0 1 1 22.6 8.5M23.5 3.5V9.5H17.5')), 'option_regenerate'], me: ['代我发言', S(P('M6 26 8 19 22 5 27 10 13 24ZM18 9 23 14M4 29H28')), 'option_impersonate'],
  mark: ['新建检查点', S(P('M9 28V5M9 6H25L20.5 11.5 25 17H9')), null], saves: ['存档列表', S(P('M11 4H21L27 10V22L21 28H11L5 22V10ZM10 13H22M10 19H18')), 'option_select_chat'], home: ['标题画面', S(P('M16 3 26 9V23L16 29 6 23V9ZM16 3V13M6 23 16 13 26 23')), 'option_close_chat'],
  lib: ['角色库', S(P('M5 5H14V14H5ZM18 5H27V14H18ZM5 18H14V27H5ZM18 18H27V27H18Z')), null], temp: ['临时聊天', S(P('M4.5 6H27.5V21.5H15.5L9 27V21.5H4.5Z')), null], menu: ['系统菜单', S(P('M5 9H27M5 16H27M5 23H27')), null],
  hemini: ['Hemini 设置', S(P('M16 3 27 16 16 29 5 16ZM16 9.5 21.5 16 16 22.5 10.5 16Z')), null], shop: ['创意工坊', S(P('M16 3 27 9.5V22.5L16 29 5 22.5V9.5ZM5 9.5 16 16 27 9.5M16 16V29')), null]
};
export function mountQuick(bin, opts, ui) {
  const root = document.documentElement, box = document.createElement('div'); box.id = 'fort-ask'; box.setAttribute('role', 'menu'); box.hidden = true; document.body.append(bin.node(box)); const $ = id => document.getElementById(id);
  let press = null, open = false, hold = false, at = -1, list = [];
  const usable = id => { const e = $(id); return !!e && e.style.display !== 'none' && !e.classList.contains('disabled'); };
  const mate = () => window.__heminiPanelRuntime?.openShop ? window.__heminiPanelRuntime : null;     // Hemini 预设在用，才有它的两项
  const items = () => ui.home?.on ? ['lib', 'temp', ...mate() ? ['shop', 'hemini'] : [], 'menu'] : ['cont', 'again', 'me', 'mark', 'saves', 'home', ...mate() ? ['hemini'] : [], 'menu'].filter(k => k === 'mark' ? !!document.querySelector('#chat .last_mes .mes_create_bookmark') : !ACT[k][2] || usable(ACT[k][2]));
  // 哪儿算“空处”：看得见背景、没有窗也没有按钮的地方。别的扩展铺在上面的透明大框（比如立绘层）也算
  const SOLID = 'button,a,input,textarea,select,label,img,video,iframe,canvas:not(#fort-world),[role=button],.menu_button,#chat .mes,.welcomePanel,#send_form,.fort-win,#fort-title,.drawer-content,.drawer-toggle,.popup,dialog,.interactable,.cap';
  function blank(t) { if (t === document.body || t === root) return true; if (t?.nodeType !== 1 || t.closest(SOLID)) return false; const r = t.getBoundingClientRect(); if (r.width < 260 || r.height < 200) return false; const s = getComputedStyle(t); return s.backgroundImage === 'none' && /^(transparent|rgba\([^)]*, 0\))$/.test(s.backgroundColor) && /(^|,\s*)(auto|default|grab)$/.test(s.cursor); }
  const free = () => !root.classList.contains('fort-menu') && !root.classList.contains('fort-diving') && !document.querySelector('dialog[open],#hemini-shop-host') && innerWidth > 700;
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
  bin.add(shut); return { get open() { return open; } };
}
