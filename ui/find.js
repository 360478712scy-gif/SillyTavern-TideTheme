// 搜索全部设置：九个面板里的每一项都收进一张表，打几个字就能找到，回车直接带你过去。
export function mountFind(bin, opts, ui) {
  const m = ui.menu; if (!m) return null; const root = document.documentElement, bar = m.menu.querySelector('.tools'), wrap = document.createElement('div'); wrap.id = 'fort-find'; wrap.innerHTML = '<label><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.4 15.4 21 21"/></svg><input type="text" placeholder="搜索全部设置" aria-label="搜索全部设置" autocomplete="off" spellcheck="false"><kbd>/</kbd></label>'; bar.prepend(bin.node(wrap));
  const out = document.createElement('div'); out.id = 'fort-found'; out.className = 'fort-win'; out.setAttribute('role', 'listbox'); out.hidden = true; m.menu.append(bin.node(out)); const input = wrap.querySelector('input'); let items = [], hits = [], at = 0;
  const clean = s => (s || '').replace(/\s+/g, ' ').trim(), own = e => clean([...e.childNodes].map(n => n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !/^(INPUT|SELECT|TEXTAREA|OPTION|BUTTON)$/.test(n.nodeName) && !n.matches('.inline-drawer-icon,.menu_button,.fa-solid,.fa-regular') ? n.textContent : '').join(' '));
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
