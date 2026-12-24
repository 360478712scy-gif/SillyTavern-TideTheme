// 光标：和界面同一套的切面玻璃，形状照着系统光标来，一眼能认。
// 酒馆和各个扩展的样式里到处写着 cursor:pointer 之类，这里把它们扫一遍，每条照原来的选择器补一句，指到哪儿该是什么光标还是什么光标。
// 图在 cursor/night.css、day.css 的 --cur-* 变量里；Hemini 面板在影子结构里，也认这几个变量。
const MAP = { default: 'default', pointer: 'pointer', text: 'text', 'vertical-text': 'text', grab: 'grab', move: 'grab', 'all-scroll': 'grab', grabbing: 'grabbing', 'not-allowed': 'no', 'no-drop': 'no', crosshair: 'cross', cell: 'cross', help: 'help', progress: 'progress', wait: 'progress', 'ew-resize': 'ew', 'e-resize': 'ew', 'w-resize': 'ew', 'col-resize': 'ew', 'ns-resize': 'ns', 'n-resize': 'ns', 's-resize': 'ns', 'row-resize': 'ns', 'nwse-resize': 'nwse', 'nw-resize': 'nwse', 'se-resize': 'nwse', 'nesw-resize': 'nesw', 'ne-resize': 'nesw', 'sw-resize': 'nesw' };
const BASE = `html{cursor:var(--cur-default)}:where(a[href],summary,select,label[for]){cursor:var(--cur-pointer)}:where(input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit],[type=color],[type=file]),textarea,[contenteditable=true],[contenteditable=""]){cursor:var(--cur-text)}#chat :where(.mes_text,.mes_reasoning) :where(p,li,blockquote,pre,td,h1,h2,h3,h4){cursor:var(--cur-text)}`
  + [...new Set(Object.keys(MAP))].map(k => `[style*="cursor: ${k};"],[style$="cursor: ${k}"],[style*="cursor:${k};"],[style$="cursor:${k}"]{cursor:var(--cur-${MAP[k]})!important}`).join('');
export function mountCursor(bin, opts) {
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return null;
  const el = document.createElement('style'); el.id = 'fort-cursor'; el.textContent = BASE; const set = on => { el.media = on ? 'all' : 'not all'; }; set(opts.settings?.cursor !== false); document.head.append(bin.node(el)); const kept = new Map(); let soon = 0;
  // 一张样式表：写了 cursor 的规则照抄选择器；套在 @media 里的连条件一起抄
  function read(rules, wrap = '') { let out = ''; for (const r of rules) { if (r.style) { const v = r.style.cursor, k = MAP[v]; if (k && r.selectorText) out += `${r.selectorText}{cursor:var(--cur-${k})${r.style.getPropertyPriority('cursor') ? '!important' : ''}}`; } else if (r.styleSheet) out += sheet(r.styleSheet); else if (r.cssRules && r.conditionText) { const q = read(r.cssRules); if (q) out += `${r.type === 12 ? '@supports' : r.constructor.name === 'CSSContainerRule' ? '@container' : '@media'} ${r.conditionText}{${q}}`; } } return out; }
  function sheet(s) { try { const t = read(s.cssRules); return s.media?.mediaText && t ? `@media ${s.media.mediaText}{${t}}` : t; } catch { return ''; } }   // 别的网站的样式表读不到，跳过
  // 每张样式表抄下来的那份记着；不在页面里的丢掉，内容没变就不重写，表不会越聊越长
  function scan() {
    soon = 0; const live = new Set(), parts = new Set(); for (const s of document.styleSheets) { const n = s.ownerNode; if (!n || n === el || s.disabled) continue; live.add(n); const stamp = (n.href || '') + '|' + (n.nodeName === 'STYLE' ? n.textContent.length + n.textContent.slice(-40) : ''); let t = kept.get(n); if (!t || t.stamp !== stamp) { t = { stamp, css: sheet(s) }; kept.set(n, t); } if (t.css) parts.add(t.css); }
    for (const n of kept.keys()) if (!live.has(n)) kept.delete(n); const next = BASE + [...parts].join(''); if (next !== el.textContent) el.textContent = next; if (el.nextSibling) document.head.append(el);
  }
  const later = () => { if (!soon) soon = window.requestIdleCallback ? requestIdleCallback(scan, { timeout: 1500 }) : setTimeout(scan, 200); }; scan();
  bin.observe(new MutationObserver(l => { if (l.some(m => [...m.addedNodes].some(n => n !== el && /^(LINK|STYLE)$/.test(n.nodeName)))) setTimeout(later, 400); }), [document.head, { childList: true }]);
  const { eventSource: es, eventTypes: ev } = SillyTavern.getContext(); for (const n of [ev.CHAT_CHANGED, ev.CHARACTER_MESSAGE_RENDERED, ev.APP_READY]) if (n) { es.on(n, later); bin.add(() => es.removeListener(n, later)); }
  return { scan, set };
}
