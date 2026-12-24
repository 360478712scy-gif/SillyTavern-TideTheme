// 聊天窗：顶上那条标题（正在玩哪张卡、第几楼、哪个存档），新的一层出来时划一道光，生成时有动静。
import { calm } from './motion.js';
export function mountChat(bin, opts, ui) {
  const chat = document.getElementById('chat'), sheld = document.getElementById('sheld'), root = document.documentElement, ctx = () => SillyTavern.getContext(); if (!chat || !sheld) return null;
  const bar = document.createElement('header'); bar.id = 'fort-title'; bar.className = 'fort-bar'; bar.innerHTML = '<div class="l"></div><button type="button" aria-label="打开存档列表"><span></span></button><div class="r"></div>'; chat.before(bin.node(bar)); const [left, title, right] = bar.children;
  const run = document.createElement('i'); run.id = 'fort-run'; run.setAttribute('aria-hidden', 'true'); document.getElementById('nonQRFormItems')?.closest('#send_form')?.append(bin.node(run));
  // 正在玩的这一局：不管是一张卡还是一个群，都能给出名字、封面和存档名
  function game() {
    const c = ctx(), g = c.groupId != null && c.groups?.find(x => String(x.id) === String(c.groupId)), k = c.characters?.[c.characterId]; if (!g && !k) return null;
    const file = String(g ? g.chat_id : c.chatId || k?.chat || ''), name = g ? g.name : k.name; return { name, file, group: !!g, src: k?.avatar && k.avatar !== 'none' ? '/characters/' + encodeURIComponent(k.avatar) : g?.avatar_url || '', floors: (c.chat || []).length };
  }
  const short = f => { const m = f.match(/(\d{4})-(\d{1,2})-(\d{1,2})[@ T]?\s*(\d{1,2})h?[:.\s]*(\d{1,2})?/); return m ? `${+m[2]}月${+m[3]}日 ${m[4].padStart(2, '0')}:${(m[5] || '00').padStart(2, '0')}` : f; };
  function draw() {
    const g = game() || { name: '临时聊天', file: '', src: '', floors: (ctx().chat || []).length }, home = !!chat.querySelector(':scope>.welcomePanel'), end = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 140; root.classList.toggle('fort-home', home); root.classList.toggle('fort-chat', !home); if (home) return;
    const n = Math.max(0, g.floors - 1); const was = +left.dataset.n, one = left.dataset.f === g.file; left.innerHTML = '第<b></b>楼'; left.children[0].textContent = n; left.dataset.n = n; left.dataset.f = g.file; if (one && n > was && !calm()) left.children[0].animate([{ transform: 'translateY(70%)', opacity: 0, color: 'var(--fort-ink)' }, { transform: 'none', opacity: 1, color: 'var(--fort-brass)' }], { duration: 460, easing: 'cubic-bezier(.22,1,.36,1)' }); title.firstElementChild.textContent = g.name; right.textContent = g.file ? '存档 ' + short(g.file.replace(g.name, '').replace(/^\s*-\s*/, '') || g.file) : ''; right.title = g.file; ui.world?.look(g.src); if (end) chat.scrollTop = chat.scrollHeight;
  }
  const down = document.createElement('button'); down.type = 'button'; down.id = 'fort-down'; down.textContent = '回到最新'; document.getElementById('form_sheld')?.append(bin.node(down)); bin.on(down, 'click', () => { chat.scrollTo({ top: chat.scrollHeight, behavior: calm() ? 'instant' : 'smooth' }); });
  let look = 0; bin.on(chat, 'scroll', () => { if (!look) look = requestAnimationFrame(() => { look = 0; down.classList.toggle('on', !root.classList.contains('fort-start') && chat.scrollHeight - chat.scrollTop - chat.clientHeight > chat.clientHeight * .9); }); }, { passive: true });
  // “…”：酒馆会把一排图标展开在抬头里。这里把那一排搬到最上层，变成一张竖着的菜单，每行写上名字
  const label = b => { for (const m of b.children) if (!m.dataset.label) m.dataset.label = (m.getAttribute('title') || m.getAttribute('data-fort-title') || '').trim(); };
  function place(b, hint) { const r = hint.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, x = r.width ? r.right : lastX; b.style.left = Math.max(12, Math.min(innerWidth - w - 12, x - w + 4)) + 'px'; const low = r.width ? r.bottom + 6 : lastY + 6; b.style.top = Math.max(12, low + h > innerHeight - 12 ? Math.min(innerHeight - h - 12, (r.width ? r.top : lastY - 28) - h - 6) : low) + 'px'; }
  let lastX = 0, lastY = 0, shown = null; const folds = bin.observe(new MutationObserver(l => { for (const m of l) { const b = m.target, open = b.classList.contains('visible'); if (open && b.isConnected && !b.matches(':popover-open')) { b.setAttribute('popover', 'manual'); try { b.showPopover(); } catch { continue; } shown = b; place(b, b.parentElement.querySelector('.extraMesButtonsHint')); } else if (!open && b.hasAttribute('popover')) fold(b); } }));
  const fold = b => { if (b.matches(':popover-open')) b.hidePopover(); b.removeAttribute('popover'); b.style.removeProperty('left'); b.style.removeProperty('top'); if (shown === b) shown = null; };
  bin.on(chat, 'click', e => { const hint = e.target.closest?.('.extraMesButtonsHint'); if (!hint || document.body.classList.contains('expandMessageActions')) return; const b = hint.parentElement.querySelector('.extraMesButtons'), r = hint.getBoundingClientRect(); if (!b || !b.showPopover) return; lastX = r.right; lastY = r.bottom; label(b); folds.observe(b, { attributes: true, attributeFilter: ['class'] }); }, true);
  // 点了其中一项、或者一滚动，菜单就收起来
  const drop = () => { if (shown) document.body.click(); }; bin.on(chat, 'scroll', drop, { passive: true }); bin.on(document, 'click', e => { if (shown && e.target.closest?.('.extraMesButtons>.mes_button')) setTimeout(drop, 0); }); bin.on(document, 'keydown', e => { if (shown && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); drop(); } }, true); bin.add(() => { if (shown) fold(shown); });
  let soon = 0; const later = () => { clearTimeout(soon); soon = setTimeout(draw, 60); }; bin.add(() => clearTimeout(soon));
  bin.on(title, 'click', () => document.getElementById('option_select_chat')?.click());
  // 新来的一层才划光；翻旧账、换存档时整批出现的不算
  let quiet = 0; const hush = () => { quiet = performance.now() + 900; }; hush();
  bin.observe(new MutationObserver(list => {
    later(); if (performance.now() < quiet || root.classList.contains('fort-home')) return; const add = list.flatMap(m => [...m.addedNodes]).filter(n => n.classList?.contains('mes') && n === chat.lastElementChild); if (add.length !== 1) return; const m = add[0]; m.classList.add('fort-new'); setTimeout(() => m.classList.remove('fort-new'), 900);
  }), [chat, { childList: true }]);
  const { eventSource: es, eventTypes: ev } = ctx(), on = (name, fn) => { if (!name) return; es.on(name, fn); bin.add(() => es.removeListener(name, fn)); };
  on(ev.CHAT_CHANGED, () => { hush(); draw(); chat.scrollTop = chat.scrollHeight; later(); }); on(ev.MESSAGE_DELETED, later); on(ev.CHARACTER_RENAMED, later); on(ev.GROUP_UPDATED, later);
  const talk = v => root.classList.toggle('fort-talking', v); on(ev.GENERATION_STARTED, (type, o, dry) => { if (!dry) talk(true); }); on(ev.GENERATION_ENDED, () => talk(false)); on(ev.GENERATION_STOPPED, () => talk(false));
  bin.add(() => root.classList.remove('fort-home', 'fort-chat', 'fort-talking')); draw();
  return { game, draw, short };
}
