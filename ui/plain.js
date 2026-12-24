// 酒馆有几处直接用彩色表情当图标（世界书的蓝绿灯、密钥的叉、存档的气泡），和这套线描图标放在一起很跳。换成字和小方灯，意思不变
export function mountPlain(bin) {
  // 世界书条目的灯：每一条都是照这份模板复制出来的，改模板就够了。蓝灯常驻、绿灯靠关键词触发、链条是向量化
  const names = { constant: '常驻', normal: '关键词', vectorized: '向量化' }; for (const o of document.querySelectorAll('select[name=entryStateSelector]>option')) { const n = names[o.value], old = o.textContent; if (!n || old === n) continue; o.textContent = n; bin.add(() => { o.textContent = old; }); }
  const EMO = /^[\s\u274C\u2714\u2705\uFE0F]+/u, keys = document.getElementById('viewSecrets'), api = document.getElementById('rm_api_block');
  if (keys) for (const k of ['missing_key_text', 'key_saved_text']) { const old = keys.getAttribute(k); if (old && EMO.test(old)) { keys.setAttribute(k, old.replace(EMO, '')); bin.add(() => keys.setAttribute(k, old)); } }
  if (api) for (const i of api.querySelectorAll('input[placeholder]')) if (EMO.test(i.placeholder)) i.placeholder = i.placeholder.replace(EMO, '');
  const list = document.getElementById('select_chat_div'), tidy = () => { for (const e of list.querySelectorAll('.chat_messages_num')) if (e.textContent.includes('💬')) e.textContent = e.textContent.replace(/\s*💬/u, ' 层'); }; if (list) { bin.observe(new MutationObserver(tidy), [list, { childList: true, subtree: true }]); tidy(); }
  // 酒馆中文里漏掉没翻的几句，顺手补上（只在中文界面）
  if (/^zh/i.test(localStorage.getItem('language') || navigator.language || '')) {
    const fix = (box, sel, map) => { const b = document.querySelector(box); if (!b) return; const run = () => { for (const e of b.querySelectorAll(sel)) for (const [from, to] of map) if (e.childElementCount === 0 && e.textContent.includes(from)) e.textContent = e.textContent.replace(from, to); }; bin.observe(new MutationObserver(run), [b, { childList: true, subtree: true }]); run(); };
    fix('#Backgrounds', '.menu_button,.menu_button *', [['New Folder', '新建文件夹']]); fix('#world_info_pagination', 'option', [['/ page', '/ 页']]); fix('#select_chat_div', '.select_chat_block_mes', [['[The message is empty]', '（无文字内容）']]); fix('#rm_api_block', '#connection_profiles option', [['<None>', '（无）']]);
  }
  return {};
}
