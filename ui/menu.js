// 顶栏和系统菜单。酒馆原来的九个抽屉照旧由酒馆自己开关，这里只认它们的状态：
// 有哪个抽屉开着、又没被钉在旁边，就把大窗在它的图标底下展开；全关上，窗就碎成光。图标一直留在顶上。
import { NAV } from './icons.js';
import { calm, edges } from './motion.js';
import { form, fx, sound, tapNow } from '../shared/fx.js';

export const PAGES = {
  'ai-config-button': ['sliders', '参数'], 'sys-settings-button': ['plug', '接口'], 'advanced-formatting-button': ['format', '格式'], 'WI-SP-button': ['book', '世界书'], 'user-settings-button': ['gear', '设置'],
  'backgrounds-button': ['scene', '背景'], 'extensions-settings-button': ['modules', '扩展'], 'persona-management-button': ['persona', '人设'], 'rightNavHolder': ['people', '角色'],
};

export function mountMenu(bin, opts, ui) {
  const holder = document.getElementById('top-settings-holder'), root = document.documentElement; if (!holder) return null;
  const mk = (tag, id, html = '') => { const e = document.createElement(tag); if (id) e.id = id; e.innerHTML = html; return e; };
  const beam = bin.node(mk('i', 'fort-beam')), menu = bin.node(mk('div', 'fort-menu', `<div class="veil"></div><section class="frame fort-win"><header class="fort-bar"><h2><i></i><span></span></h2><div class="side"></div></header><footer class="foot"><div class="tip" role="status"></div><div class="keys" aria-hidden="true"><span><kbd>1 – 9</kbd>切换</span><span><kbd>/</kbd>搜索</span><span><kbd>Esc</kbd>关闭</span></div></footer></section><div class="tools"><button type="button" class="fort-x" aria-label="关闭菜单"></button></div>`));
  beam.setAttribute('aria-hidden', 'true'); document.body.append(beam, menu); const frame = menu.querySelector('.frame'), title = menu.querySelector('h2'), panelOf = c => c.el.querySelector(':scope > .drawer-content');
  let cells = [], cur = null, was = '', turning = 0, wait = 0, forming = 0; const subs = new Set(), side = menu.querySelector('.side'), PINS = { 'left-nav-panel': 'lm_button_panel_pin', 'right-nav-panel': 'rm_button_panel_pin' };

  function scan() {
    const all = [...holder.querySelectorAll(':scope > .drawer')].filter(e => { const t = e.querySelector('.drawer-toggle'); return t && e.style.display !== 'none' && !e.hidden; }), order = Object.keys(PAGES), rank = e => { const i = order.indexOf(e.id); return i < 0 ? 50 : i; };
    cells = all.sort((a, b) => rank(a) - rank(b)).map((el, i) => {
      const toggle = el.querySelector('.drawer-toggle'), icon = el.querySelector('.drawer-icon'), k = PAGES[el.id]; el.style.setProperty('--i', i); bin.add(() => el.style.removeProperty('--i'));
      if (icon && k && !icon.querySelector('.fort-ico')) { icon.insertAdjacentHTML('afterbegin', NAV[k[0]]); const svg = icon.firstElementChild; icon.classList.add('fort-drawn'); bin.add(() => { svg.remove(); icon.classList.remove('fort-drawn'); }); }
      const name = k?.[1] || icon?.getAttribute('title') || toggle.getAttribute('title') || '更多'; if (!toggle.querySelector('.fort-name')) { const n = mk('span', '', ''); n.className = 'fort-name'; n.textContent = name; toggle.append(bin.node(n)); } return { el, toggle, icon, name, i };
    });
    root.style.setProperty('--fort-n', Math.max(1, cells.length));
  }
  const wide = () => innerWidth > 1000, isOpen = c => panelOf(c)?.classList.contains('openDrawer'), docked = c => panelOf(c)?.classList.contains('pinnedOpen');
  const rectOf = () => frame.getBoundingClientRect(), tone = () => ({ light: opts.day, hoop: opts.day ? [222, 138, 14] : [240, 176, 83] });

  function label(c) { title.children[0].textContent = String(c.i + 1).padStart(2, '0'); title.children[1].textContent = c.name; const b = c.toggle.getBoundingClientRect(), r = rectOf(); frame.style.setProperty('--fort-at', Math.max(16, Math.min(r.width - 16, b.left + b.width / 2 - r.left)).toFixed(1) + 'px'); }
  function open(c) {
    cur = c; was = c.el.id; root.classList.remove('fort-turn'); root.classList.add('fort-menu'); label(c); for (const f of subs) f(c);
    if (calm()) return; const r = ui.library?.wall(rectOf()) || rectOf(), tap = tapNow(1200), b = c.toggle.getBoundingClientRect(), from = tap || { x: b.left + b.width / 2, y: b.top + b.height / 2 }, p = panelOf(c), q = p.getBoundingClientRect();
    menu.style.setProperty('--ox', from.x + 'px'); menu.style.setProperty('--oy', from.y + 'px'); frame.style.setProperty('--wx', from.x - r.left + 'px'); frame.style.setProperty('--wy', from.y - r.top + 'px'); p.style.setProperty('--wx', from.x - q.left + 'px'); p.style.setProperty('--wy', from.y - q.top + 'px');
    clearTimeout(forming); root.classList.add('fort-form'); forming = setTimeout(() => root.classList.remove('fort-form'), 1250); sound.play('open');
    // 一道光从图标落下来，窗沿着它展开
    form.play({ panes: [[[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]]], from, thread: { x: b.left + b.width / 2, top: b.bottom, bottom: r.bottom }, ...tone() });
  }
  function turn(c) { cur = c; was = c.el.id; label(c); for (const f of subs) f(c); sound.play('page'); if (calm()) return; root.classList.remove('fort-turn'); void frame.offsetWidth; root.classList.add('fort-turn'); clearTimeout(turning); turning = setTimeout(() => root.classList.remove('fort-turn'), 420); }
  function close() {
    const r = ui.library?.wall(rectOf()) || rectOf(), more = ui.library?.gem() || [], tap = tapNow(420); cur = null; clearTimeout(forming); root.classList.remove('fort-form', 'fort-turn', 'fort-menu'); form.stop(); for (const f of subs) f(null); sound.play('close');
    if (!calm()) fx.shatter([r, ...more], menu, tap || { x: r.right, y: r.top });
  }
  // 酒馆换面板时会先关旧的、过一会儿才开新的。中间这一小段不算关窗
  let switching = 0;
  let last = null, extra = 0, poked = false; const born = performance.now(); bin.on(holder, 'pointerdown', () => { poked = true; }, { capture: true, passive: true }); bin.on(document, 'keydown', () => { poked = true; }, { capture: true, passive: true }); bin.add(() => clearTimeout(extra));
  function look() {
    unpinBook(); clearTimeout(wait); const front = wide() ? cells.filter(c => isOpen(c) && !docked(c)) : [], next = front.includes(last) ? last : front.find(c => c !== cur) || front[0];
    // 连点太快时，酒馆会把两个面板都打开。留下最后点的那个
    clearTimeout(extra); if (front.length > 1) extra = setTimeout(() => { const l = cells.filter(c => isOpen(c) && !docked(c)); if (l.length < 2) return; const keep = l.includes(last) ? last : l.at(-1); for (const c of l) if (c !== keep) c.icon.click(); }, 260);
    // 以前把世界书钉住过的，酒馆一开机就会自动点开它。没人碰过页面时不弹大窗
    if (next && !cur && !poked && next.el.id === 'WI-SP-button' && performance.now() - born < 15000) { next.icon.click(); return; }
    root.classList.toggle('fort-dock-l', wide() && cells.some(c => isOpen(c) && docked(c) && panelOf(c).matches('.fillLeft'))); root.classList.toggle('fort-dock-r', wide() && cells.some(c => isOpen(c) && docked(c) && panelOf(c).matches('.fillRight')));
    if (next) { switching = 0; if (!cur) open(next); else if (next !== cur) turn(next); return; }
    if (!cur) return; if (switching && performance.now() - switching < 900) { wait = setTimeout(look, 920 - (performance.now() - switching)); return; } close();
  }
  // 世界书只能在大窗里看，不能停在旁边：酒馆那边钉着，就当它没钉（换走主题时还回去）
  const book = document.getElementById('WorldInfo'), bookPin = document.getElementById('WI_panel_pin'), unpinBook = () => { if (book?.classList.contains('pinnedOpen')) { book.classList.remove('pinnedOpen'); document.getElementById('WIDrawerIcon')?.classList.remove('drawerPinnedOpen'); } };
  bin.add(() => { if (bookPin?.checked) { book?.classList.add('pinnedOpen'); document.getElementById('WIDrawerIcon')?.classList.add('drawerPinnedOpen'); } });
  // 去某一页。它正停在旁边的话，先收回来，再在大窗里打开
  function visit(c) { if (!c || c === cur) return; last = c; if (!docked(c)) return c.icon.click(); document.getElementById(PINS[panelOf(c).id])?.click(); setTimeout(() => { if (!isOpen(c)) c.icon.click(); else look(); }, 0); }
  bin.on(holder, 'click', e => { const c = cells.find(x => x.toggle.contains(e.target)); if (!c) { if (cur && e.target.closest('.hemini-nav')) shut(); return; } if (cur && (e.target.closest('.fort-name') || c !== cur && isOpen(c) && docked(c) && e.isTrusted)) { e.preventDefault(); e.stopImmediatePropagation(); return c === cur ? shut() : visit(c); } last = c; if (cur && c !== cur && !isOpen(c)) { switching = performance.now(); label(c); } }, true);
  for (const t of ['mousedown', 'touchstart']) bin.on(holder, t, e => { if (cur && e.target.closest?.('.fort-name')) e.stopPropagation(); }, { capture: true, passive: true });
  const obs = bin.observe(new MutationObserver(look)), listen = () => { for (const c of cells) { const p = panelOf(c); if (p) obs.observe(p, { attributes: true, attributeFilter: ['class'] }); } };
  bin.observe(new MutationObserver(() => { scan(); listen(); look(); }), [holder, { childList: true }]); scan(); listen();

  for (const t of ['mousedown', 'touchstart']) bin.on(menu, t, e => { if (e.target.classList.contains('veil')) return; e.stopPropagation(); if (document.querySelector('.select2-container--open')) try { jQuery('select.select2-hidden-accessible').select2('close'); } catch { /* 没装好的那几个不管 */ } }, { passive: true });   // 按在窗框上，不算点了外面
  const shut = () => { if (cur) cur.icon.click(); };
  bin.on(menu.querySelector('.fort-x'), 'click', shut); bin.on(window, 'resize', () => { scan(); if (cur) label(cur); look(); });
  // 1～9 切换、Esc 关闭。正在打字、或者上面还盖着弹窗时不抢键
  const typing = () => { const a = document.activeElement; return a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT|OPTION)$/.test(a.tagName) && !/^(checkbox|radio|range|button)$/.test(a.type)); }, seen = e => e.checkVisibility?.() ?? e.getClientRects().length > 0, covered = () => !!document.querySelector('dialog[open],#hemini-shop-host') || [...document.querySelectorAll('#character_popup,#select_chat_popup,#dialogue_popup')].some(seen), picking = () => { try { return !!document.querySelector('select:open'); } catch { return false; } };
  // 正在编辑、生成、或者画面中间还盖着别的东西时，Esc 归它们用
  const BUSY = ':popover-open:not(#fort-tip,canvas),#curEditTextarea,#mes_stop,#select_chat_popup,#character_popup,#dialogue_del_mes_cancel,#options,#extensionsMenu,#floatingPrompt,#cfgConfig,#logprobsViewer,.zoomed_avatar,.autoComplete-wrap,.drawer-content.openDrawer';
  const idle = () => { if (covered() || [...document.querySelectorAll(BUSY)].some(e => e.checkVisibility?.() ?? e.offsetParent)) return false; const a = document.activeElement; if (a && a !== document.body && !(a.id === 'send_textarea' && !a.value) && !a.closest('#chat,#fort-start,.fort-hud,#top-settings-holder')) return false; const t = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !t || !!t.closest('#chat,#sheld,#fort-start,#bg1,#fort-grade') || t === document.body || t === root; };
  bin.on(document, 'keydown', e => { if (picking()) return void e.stopPropagation(); if (!cur && e.key === 'Escape' && !e.isComposing && !e.defaultPrevented && wide() && idle()) { e.preventDefault(); e.stopPropagation(); document.activeElement?.blur?.(); return (cells.find(c => c.el.id === was) || cells[0])?.icon.click(); } if (!cur || covered() || e.isComposing) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return typing() ? document.activeElement.blur() : shut(); } if (typing() || e.metaKey || e.ctrlKey || e.altKey) return; const n = +e.key; if (n >= 1 && n <= cells.length) { e.preventDefault(); visit(cells[n - 1]); } }, true);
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
  subs.add(tools); subs.add(() => { menu.querySelector('.tip').textContent = ''; }); { const p = document.getElementById('right-nav-panel'); if (p) bin.observe(new MutationObserver(tools), [p, { attributes: true, attributeFilter: ['data-menu-type'] }]); }
  // 指着什么，窗底就写着它是干什么的
  const tip = menu.querySelector('.tip'), say = e => { if (!cur) return; const t = e.target.closest?.('[title],[data-fort-tip]'); if (!t || !(panelOf(cur)?.contains(t) || side.contains(t))) return; const s = (t.getAttribute('data-fort-tip') || t.getAttribute('title') || '').trim().replace(/^\[(?:Character|Group)\]\s*(.+?)(?:\s+File:.*)?$/s, document.querySelector('.group_overlay_mode_select') ? '选择「$1」' : '进入「$1」').replace(/^\[(?:Folder|Closed Folder|Open Folder)\]\s*/, '文件夹 '); if (s && s !== tip.textContent) tip.textContent = s.replace(/\s+/g, ' '); };
  bin.on(holder, 'pointerover', say, { passive: true, capture: true }); bin.on(side, 'pointerover', say, { passive: true });
  // 拖滑块：每过二十分之一格轻轻一粒，越往右越高
  let notch = -1, knob = null; bin.on(holder, 'input', e => { const t = e.target; if (!e.isTrusted || !cur || t.type !== 'range') return; const u = (t.value - t.min) / ((t.max - t.min) || 1), n = Math.round(u * 20); if (t !== knob) { knob = t; notch = n; return; } if (n !== notch) { notch = n; sound.play('step', u); } }, { capture: true, passive: true });
  // 拨开关、选下拉时轻轻一声。只认玩家自己动的，脚本改的不响
  bin.on(holder, 'change', e => { if (!e.isTrusted || !cur) return; const t = e.target; if (t.type === 'checkbox') sound.play(t.checked ? 'on' : 'off'); else if (t.tagName === 'SELECT') sound.play('pick'); }, true);
  bin.add(() => { clearTimeout(wait); clearTimeout(forming); clearTimeout(turning); root.classList.remove('fort-menu', 'fort-form', 'fort-turn', 'fort-dense', 'fort-dock-l', 'fort-dock-r'); root.style.removeProperty('--fort-n'); });
  queueMicrotask(look);
  return { onChange: f => { subs.add(f); return () => subs.delete(f); }, get page() { return cur; }, cells: () => cells, frame, menu, shut, go: id => visit(cells.find(x => x.el.id === id)) };
}
