// 聊天两侧的两扇薄窗：左边是剧情（列表旁边立着一座小玻璃塔，整个故事有多少层一眼看到头，见 tower.js），右边是本轮（上下文用了多少、触发了哪些世界书、哪个模型、花了多久）。
// 只放任何一张卡都有的信息。窗口窄的时候自动收走，不挤聊天。
import { calm, edges, lean } from './motion.js';
import { mountTower } from './tower.js';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const nice = n => n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k' : Math.round(n).toLocaleString('en-US');

export function mountHud(bin, opts, ui) {
  const root = document.documentElement, chat = document.getElementById('chat'), ctx = () => SillyTavern.getContext(); if (!chat || !ui.chat) return null;
  const mk = (id, title, body) => { const e = document.createElement('aside'); e.id = id; e.className = 'fort-hud'; e.setAttribute('aria-label', title); e.innerHTML = `<div class="fort-fine"><section class="fort-win"><header class="fort-bar"><h2>${title}</h2><small></small></header>${body}</section></div>`; document.body.append(bin.node(e)); return e; };
  const log = mk('fort-log', '剧情', '<div class="tower"></div><div class="list"><i class="mark" aria-hidden="true"></i><div class="items" role="list"></div></div><footer><button type="button" data-do="saves">存档列表</button><button type="button" data-do="mark">新建检查点</button></footer>');
  const now = mk('fort-now', '本轮', '<div class="body"><section class="ctx"><h3>上下文</h3><p class="big"><b>—</b><span></span></p><i class="gauge"></i><dl class="parts"></dl></section><section class="lore"><h3>触发的世界书<em></em></h3><ul></ul></section><section class="run"><h3>模型</h3><dl></dl></section><section class="memo"><h3>作者注释<button type="button" data-do="memo"></button></h3><p></p></section></div><footer><button type="button" data-do="again">重新生成</button><button type="button" data-do="prompt">查看提示词</button></footer>');
  const list = log.querySelector('.list'), items = list.querySelector('.items'), slide = list.querySelector('.mark'), count = log.querySelector('header small'), lore = now.querySelector('.lore ul'), loreN = now.querySelector('.lore em'), big = now.querySelector('.big'), gauge = now.querySelector('.gauge'), parts = now.querySelector('.parts'), runs = now.querySelector('.run dl'), memo = now.querySelector('.memo');
  edges(bin, list); edges(bin, now.querySelector('.body')); let rows = [], at = -1, oaiMod = null, main = null; import('/scripts/openai.js').then(m => { oaiMod = m; }).catch(() => {}); import('/script.js').then(m => { main = m; }).catch(() => {}); const seen = new WeakMap(), state = { used: 0, lore: null, sent: false, parts: null };

  // ── 剧情 ── 只列已经载入的楼层，字取自屏幕上真正显示的那一段
  const line = m => { const t = m.querySelector('.mes_text'), key = (t?.textContent.length || 0) + m.getAttribute('swipeid'); const old = seen.get(m); if (old?.key === key) return old.text; let s = ''; for (const p of t?.querySelectorAll('p,li,h1,h2,h3,blockquote') || []) { if (p.closest('pre,details:not([open]),table,style')) continue; s = p.textContent.trim(); if (s.length > 1) break; } if (!s) s = (t?.textContent || '').trim(); s = s.replace(/\s+/g, ' ').slice(0, 60); seen.set(m, { key, text: s }); return s; };
  const flag = m => { const x = ctx().chat?.[+m.getAttribute('mesid')]?.extra, n = x?.branches?.length; return x?.bookmark_link ? '<u title="已建检查点"></u>' : n ? `<u class="way" title="有 ${n} 条分支"></u>` : ''; };
  // 没载入页面的老楼层，就从存档原文里取一句：去掉思维链、标签和记号
  const raw = new WeakMap(), plain = m => { if (raw.has(m)) return raw.get(m); const t = String(m.mes || '').slice(0, 6000).replace(/<(think|thinking|cot|style|script)[\s\S]*?(<\/\1>|$)/gi, ' ').replace(/```[\s\S]*?(```|$)|<[^>]*>|[*_#>`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); raw.set(m, t); return t; };
  let lock = -1, aim = 0, rest = -1, whose = null, had = 0; const free = () => { lock = rest = -1; clearTimeout(aim); }; bin.add(() => clearTimeout(aim));
  const row = id => items.querySelector(`[data-i="${id}"]`), mid = b => b.offsetTop + b.offsetHeight / 2;
  // 塔和列表是同一份东西的两种看法：在塔上移动，列表跟着翻到那一层；细线把滑出来的那片和列表里的那一行连起来
  const tower = mountTower(bin, log.querySelector('.tower'), { day: opts.day, jump: f => jump(f.id), probe: f => { const b = f && row(f.id); items.querySelector('.peek')?.classList.remove('peek'); if (b) { b.classList.add('peek'); list.scrollTop = mid(b) - list.clientHeight / 2; } else if (!f && at >= 0) face(true); }, aim: id => { const b = row(id); if (!b) return null; const y = mid(b) - list.scrollTop; return y > 4 && y < list.clientHeight - 4 ? y : null; } });
  bin.on(list, 'scroll', () => tower.draw(), { passive: true });
  function drawLog() {
    if (root.classList.contains('fort-home')) return; const all = ctx().chat || [], live = new Map([...chat.querySelectorAll(':scope>.mes[mesid]')].map(m => [+m.getAttribute('mesid'), m])), first = live.size ? Math.min(...live.keys()) : 0; rows = [...live.values()]; const same = whose === (ctx().chatId ?? ''); if (!same || all.length !== had) free(); had = all.length; count.textContent = '共 ' + had + ' 层'; whose = ctx().chatId ?? '';
    // 列表最多列三百层，再早的在塔上点
    const from = Math.max(0, Math.min(first, all.length - 300)); items.innerHTML = all.slice(from).map((m, k) => { const i = from + k, e = live.get(i); return `<button type="button" role="listitem" class="floor${m.is_user ? ' me' : ''}${m.is_system ? ' off' : ''}" data-i="${i}"><i>${i}</i><b>${esc(m.name || '')}</b><span>${esc(e ? line(e) : plain(m)) || '（无文字内容）'}</span>${e ? flag(e) : ''}</button>`; }).join(''); at = -1;
    tower.set(all.map((m, i) => ({ id: i, me: !!m.is_user, off: !!m.is_system, len: String(m.mes || '').length, name: m.name || '', mark: !!m.extra?.bookmark_link, way: !!m.extra?.branches?.length })), same); spy(!same);
  }
  // 列表里亮着的那一行
  function face(jumpy) { const b = row(at); for (const c of ['on', 'peek']) list.querySelector('.' + c)?.classList.remove(c); slide.style.opacity = b ? '' : 0; if (!b) return; b.classList.add('on'); slide.style.transform = `translateY(${b.offsetTop}px)`; slide.style.height = b.offsetHeight + 'px'; const want = mid(b) - list.clientHeight / 2; if (Math.abs(want - list.scrollTop) > 30) list.scrollTo({ top: want, behavior: jumpy || calm() ? 'instant' : 'smooth' }); }
  // 读到哪一层的哪个位置，塔就转到哪儿，列表也亮到哪一行
  function spy(quick) {
    if (lock >= 0 && rest >= 0 && Math.abs(chat.scrollTop - rest) > 6) free();   // 到了之后又往别处滚了：来了新的一层，或者自己翻走了
    if (!rows.length) return; let id, part = 0; if (lock >= 0) id = lock; else { const last = +rows.at(-1).getAttribute('mesid'), box = chat.getBoundingClientRect(), mark = box.top + Math.min(130, chat.clientHeight * .22); if (chat.scrollHeight - chat.scrollTop - chat.clientHeight < 8) id = last; else { let lo = 0, hi = rows.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (rows[m].getBoundingClientRect().top <= mark) lo = m; else hi = m - 1; } const r = rows[lo].getBoundingClientRect(); part = r.height ? Math.max(0, Math.min(1, (mark - r.top) / r.height) - .5) * .9 : 0; id = +rows[lo].getAttribute('mesid'); } }
    tower.read(id + part, quick); if (id !== at) { at = id; if (!tower.hot) face(quick); }
  }
  // 跳到某一层：还没载入就先载入；路上图片和卡片界面会陆续撑开，落点会偏，到了再对一次
  const gap = m => m.getBoundingClientRect().top - chat.getBoundingClientRect().top - 4;
  async function jump(id) {
    free(); lock = at = id; tower.read(id); face(true);
    let m = chat.querySelector(`:scope>.mes[mesid="${id}"]`); if (!m) { const first = +chat.querySelector(':scope>.mes[mesid]')?.getAttribute('mesid'); if (!(first > id) || !main?.showMoreMessages) return; await main.showMoreMessages(first - id + 4); await new Promise(r => setTimeout(r, 60)); m = chat.querySelector(`:scope>.mes[mesid="${id}"]`); if (!m) return; rows = [...chat.querySelectorAll(':scope>.mes[mesid]')]; if (lock !== id) return; }
    const far = Math.abs(gap(m)) > chat.clientHeight * 3; chat.scrollTo({ top: chat.scrollTop + gap(m), behavior: far || calm() ? 'instant' : 'smooth' }); m.classList.remove('fort-hit'); void m.offsetWidth; m.classList.add('fort-hit'); setTimeout(() => m.classList.remove('fort-hit'), 1700);
    clearTimeout(aim); let n = 0; const settle = () => { if (!m.isConnected || lock !== id) return; if (Math.abs(gap(m)) > 5 && chat.scrollHeight - chat.scrollTop - chat.clientHeight > 5) chat.scrollTo({ top: chat.scrollTop + gap(m), behavior: 'instant' }); if (++n < 4) aim = setTimeout(settle, 220); else rest = chat.scrollTop; }; aim = setTimeout(settle, far ? 80 : 620);
  }
  for (const t of ['wheel', 'touchmove', 'pointerdown', 'keydown']) bin.on(chat, t, free, { passive: true });
  let tick = 0; bin.on(chat, 'scroll', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; if (log.offsetWidth) spy(); }); }, { passive: true });
  bin.on(log, 'click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.i) return jump(+b.dataset.i); act(b.dataset.do); });
  const act = k => { if (k === 'saves') document.getElementById('option_select_chat')?.click(); if (k === 'mark') chat.querySelector('.last_mes .mes_create_bookmark')?.click(); if (k === 'again') document.getElementById('option_regenerate')?.click(); if (k === 'memo') document.getElementById('option_toggle_AN')?.click(); if (k === 'prompt') { const m = [...chat.querySelectorAll('.mes[is_user=false] .mes_prompt')].filter(x => x.style.display !== 'none').at(-1); if (m) m.click(); else toastr.info('发送消息后即可查看本轮提示词。'); } };
  // 指着一条，旁边就浮出它写了什么：不用离开聊天去翻世界书
  const peek = document.createElement('div'); peek.id = 'fort-peek'; peek.className = 'fort-win'; peek.innerHTML = '<b></b><small></small><p></p>'; document.body.append(bin.node(peek)); let held = 0;
  const show = li => { const x = state.lore?.[+li.dataset.l]; if (!x) return; clearTimeout(held); peek.children[0].textContent = x.name; peek.children[1].textContent = x.world || ''; peek.children[2].textContent = x.text || '（没有内容）'; const r = li.getBoundingClientRect(), w = now.getBoundingClientRect(), h = Math.min(peek.offsetHeight || 200, innerHeight - 24); peek.style.right = innerWidth - w.left + 12 + 'px'; peek.style.top = Math.max(12, Math.min(innerHeight - h - 12, r.top + r.height / 2 - h / 2)) + 'px'; peek.classList.add('on'); }, hide = () => { clearTimeout(held); held = setTimeout(() => peek.classList.remove('on'), 140); };
  bin.on(lore, 'pointerover', e => { const li = e.target.closest('[data-l]'); if (li) show(li); }, { passive: true }); bin.on(lore, 'pointerleave', hide); bin.on(lore, 'focusin', e => { const li = e.target.closest('[data-l]'); if (li) show(li); }); bin.on(lore, 'focusout', hide); bin.on(peek, 'pointerenter', () => clearTimeout(held)); bin.on(peek, 'pointerleave', hide); bin.add(() => clearTimeout(held));
  bin.on(now, 'click', e => { const b = e.target.closest('button'); if (b) act(b.dataset.do); });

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
  const { eventSource: es, eventTypes: ev } = ctx(), on = (name, fn) => { if (!name) return; es.on(name, fn); bin.add(() => es.removeListener(name, fn)); };
  // 以酒馆自己的“正在生成”记号为准：斜杠命令、没连模型时也会报“开始”，却没有“结束”
  const writing = () => tower.talk(document.body.dataset.generating === 'true'); bin.observe(new MutationObserver(writing), [document.body, { attributes: true, attributeFilter: ['data-generating'] }]); writing();
  let soon = 0; const later = (ms = 90) => { clearTimeout(soon); soon = setTimeout(() => { drawLog(); drawNow(); }, ms); }; bin.add(() => { clearTimeout(soon); cancelAnimationFrame(tick); });
  on(ev.CHAT_CHANGED, () => { state.used = 0; state.lore = null; state.sent = false; state.parts = null; later(160); }); for (const k of ['MESSAGE_RECEIVED', 'MESSAGE_SENT', 'MESSAGE_DELETED', 'MESSAGE_EDITED', 'MESSAGE_SWIPED', 'MESSAGE_UPDATED', 'GENERATION_ENDED', 'MORE_MESSAGES_LOADED', 'CHARACTER_MESSAGE_RENDERED', 'USER_MESSAGE_RENDERED', 'CHATCOMPLETION_MODEL_CHANGED']) on(ev[k], () => later());
  { const n = document.getElementById('extension_floating_prompt'); if (n) bin.on(n, 'input', () => later(400)); }
  let round = []; on(ev.GENERATION_STARTED, (t, o, dry) => { if (!dry) round = []; });
  on(ev.WORLD_INFO_ACTIVATED, l => { round = (l || []).map(x => ({ name: x.comment || (Array.isArray(x.key) ? x.key[0] : x.key) || '未命名条目', world: x.world, text: String(x.content || '').trim() })); state.lore = round; later(); });
  // 酒馆每次试算都会把各段提示词的长度记下来：归成四类
  const KIND = id => id === 'chatHistory' ? 0 : /^worldInfo/.test(id) ? 1 : /^(char|persona|scenario|dialogueExamples|groupNudge)/.test(id) ? 2 : 3;
  function split() { const c = oaiMod?.promptManager?.tokenHandler?.getCounts?.(); if (!c) return null; const v = [0, 0, 0, 0]; for (const [id, n] of Object.entries(c)) if (n > 0 && !['start_chat', 'bias', 'nudge'].includes(id)) v[KIND(id)] += n; return [['剧情', v[0], 0], ['世界书', v[1], 1], ['角色与人设', v[2], 2], ['预设', v[3], 3]]; }
  on(ev.GENERATE_AFTER_DATA, async (data, dry) => { if (dry && state.sent) return; if (!dry) { state.sent = true; state.lore = round; } try { state.cap = main?.getMaxContextTokens?.() || 0; if (ctx().mainApi === 'openai') { state.used = oaiMod?.promptManager?.tokenUsage || 0; state.parts = split(); } else if (typeof data?.prompt === 'string') { const at = ctx().chatId, n = await ctx().getTokenCountAsync(data.prompt); if (ctx().chatId !== at) return; state.used = n; } } catch { state.used = 0; } later(); });
  bin.observe(new MutationObserver(() => later(200)), [chat, { childList: true }]); bin.observe(new MutationObserver(() => later(60)), [chat, { subtree: true, attributes: true, attributeFilter: ['is_system'] }]);
  // 聊天放得很宽、旁边只剩一条缝时，两扇窗收起来
  const sheld = document.getElementById('sheld'), room = () => root.classList.toggle('fort-tight', sheld.getBoundingClientRect().left < 252); if (sheld) { bin.observe(new ResizeObserver(room), [sheld]); bin.on(window, 'resize', room); room(); bin.add(() => root.classList.remove('fort-tight')); }
  lean(bin, [[log.querySelector('.fort-win'), 7], [now.querySelector('.fort-win'), -7]], () => { const c = root.classList; return c.contains('fort-chat') && !c.contains('fort-menu') && !c.contains('fort-nohud') && innerWidth > 1199 && innerHeight > 619; });
  later(200); return { draw: later };
}
