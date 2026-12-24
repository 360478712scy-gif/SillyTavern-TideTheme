// 角色库：右边是封面墙，左边不留窗，直接看见浮城；指着哪张，就把它投在那儿。点进去，投影碎开，镜头穿过环门。
// 背景动画用不了的时候，左边改用面板那种投影。
import { calm, hoverable } from './motion.js';
import { holo, sound } from '../shared/fx.js';

export function mountLibrary(bin, opts, ui) {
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
    const on = ui.menu.page?.el.id === 'rightNavHolder' && panel.dataset.menuType === 'characters'; if (root.classList.contains('fort-lib') === on) return; root.classList.toggle('fort-lib', on);
    if (on) { if (!live()) h ||= holo.create(stage, { pale: () => opts.day }); shown = ''; if (live()) requestAnimationFrame(() => { spot(); W.go('show', { on: true }); }); first(); } else { h?.stop(); h = null; stage.replaceChildren(); shown = ''; if (live() && !ui.home?.on) W.go('show', { on: false }); const g = ui.chat?.game(); W?.look(g?.src || ''); }
  }
  bin.add(ui.menu.onChange(sync)); bin.observe(new MutationObserver(sync), [panel, { attributes: true, attributeFilter: ['data-menu-type'] }]); bin.add(() => { h?.stop(); clearTimeout(timer); root.classList.remove('fort-lib'); });
  bin.on(list, 'pointerover', e => { const el = e.target.closest('.character_select,.group_select'); if (!el || !hoverable()) return; clearTimeout(timer); timer = setTimeout(() => show(card(el), false, [...list.children].indexOf(el)), 70); }, { passive: true }); bin.on(list, 'focusin', e => { const el = e.target.closest('.character_select,.group_select'); if (el) show(card(el)); });
  bin.on(window, 'resize', () => { if (live() && root.classList.contains('fort-lib')) spot(); });
  bin.on(box, 'pointermove', e => { const r = stage.getBoundingClientRect(); h?.point((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); }, { passive: true });

  // ── 清楚的封面 ── 酒馆给的缩略图只有 96 像素宽，放大就糊。看得见的那几张，悄悄换成按格子大小重画的
  const sharp = new Map(); let busy = 0; const line = [], seen = bin.observe(new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { seen.unobserve(e.target); line.push(e.target); } pump(); }, { root: list, rootMargin: '240px' }));
  function pump() { while (busy < 3 && line.length) { const img = line.shift(); if (!img.isConnected) continue; busy++; redraw(img).finally(() => { busy--; pump(); }); } }
  async function redraw(img) {
    const el = img.closest('.character_select'), k = ctx().characters?.[el?.dataset.chid]; if (!k?.avatar || k.avatar === 'none') return; const key = k.avatar + (k.date_added || ''), old = sharp.get(key); if (old) { img.src = old; return; }
    try { const p = new Image(); p.decoding = 'async'; p.src = '/characters/' + encodeURIComponent(k.avatar); await p.decode(); const w = Math.min(p.naturalWidth, Math.round(170 * Math.min(2, devicePixelRatio || 1))), c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * p.naturalHeight / p.naturalWidth); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, c.width, c.height); const b = await new Promise(r => c.toBlob(r, 'image/webp', .88)); if (!b) return; const u = URL.createObjectURL(b); sharp.set(key, u); if (img.isConnected) img.src = u; } catch { /* 图坏了就留着缩略图 */ }
  }
  const comb = () => { for (const img of list.querySelectorAll('.character_select>.avatar>img:not([data-fort])')) { img.dataset.fort = '1'; seen.observe(img); } if (root.classList.contains('fort-lib') && !shown) first(); };
  bin.observe(new MutationObserver(comb), [list, { childList: true }]); comb(); bin.add(() => { for (const u of sharp.values()) URL.revokeObjectURL(u); });

  // 编辑页那张大封面同理：酒馆放的是缩略图，换成原图
  const face = document.getElementById('avatar_load_preview'), full = () => { const m = (face.getAttribute('src') || '').match(/thumbnail\?type=avatar&file=([^&]+)/); if (m) face.src = '/characters/' + m[1]; }; if (face) { bin.observe(new MutationObserver(full), [face, { attributes: true, attributeFilter: ['src'] }]); full(); }

  // ── 进入一局 ──
  // 一点下去菜单就碎开，不等存档读完：不然酒馆会先闪一下这张卡的编辑页。正在生成时酒馆不让换卡，那就别动
  const leap = () => { if (!entering || document.body.dataset.generating === 'true') return; setTimeout(() => { if (ui.menu.page?.el.id !== 'rightNavHolder') return; if (live()) { sound.play('warp'); ui.arrive?.hold(W.fly(1.45)); } else ui.arrive?.hold(); ui.menu.shut(); }, 0); };
  let entering = 0; const go = () => { if (!list.classList.contains('bulk_select')) entering = performance.now(); };
  bin.on(list, 'click', e => { const el = e.target.closest('.character_select,.group_select'); if (!el || e.target.closest('input,.menu_button,.tag')) return; const c = ctx(); if (el.dataset.chid != null && String(el.dataset.chid) === String(c.characterId) && c.groupId == null) return; go(); leap(); }, true); const hot = document.querySelector('#HotSwapWrapper'); if (hot) bin.on(hot, 'click', e => { if (e.target.closest('.avatar')) { go(); leap(); } }, true);
  const { eventSource: es, eventTypes: ev } = ctx(), changed = () => { if (!entering || performance.now() - entering > 15000) return; entering = 0; const g = ui.chat?.game(); if (ui.menu.page?.el.id === 'rightNavHolder') setTimeout(() => { ui.menu.shut(); setTimeout(() => ui.arrive?.play(g), 90); }, 60); else ui.arrive?.play(g); }; es.on(ev.CHAT_CHANGED, changed); bin.add(() => es.removeListener(ev.CHAT_CHANGED, changed));
  const cut = r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
  return { enter: go,
    // 角色库没有整扇窗：开合时只算右边那面墙；投影在的话，它自己碎
    wall(r) { if (!live() || !root.classList.contains('fort-lib')) return r; const w = box.offsetWidth; return cut({ ...cut(r), left: r.left + w, width: r.width - w }); },
    gem() { if (!live() || !entering || !root.classList.contains('fort-lib')) return []; const s = stage.getBoundingClientRect(), hh = size(s) * .37, ww = hh * .72, x = s.left + s.width / 2, y = s.top + s.height / 2; W.go('show', { on: false, quick: true }); return [cut({ left: x - ww, right: x + ww, top: y - hh, bottom: y + hh, width: ww * 2, height: hh * 2 })]; } };
}
