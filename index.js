// 潮痕主题 · SillyTavern 扩展入口
//
// 这个扩展做五件事：
//   1. 样式：当前「自定义 CSS」里带着 tide-theme:night / tide-theme:paper 记号时，挂上对应的潮痕样式表；
//      记号来自扩展自带的两套主题文件（潮痕·夜 / 潮痕·纸），所以在「UI 主题」里选它们就是开关。
//   2. 主题文件：第一次加载时自动导进「UI 主题」列表；以后主题文件（配色、开关）有改动，自动换成新的。
//   3. 悬停纸签：把浏览器自带的灰色悬停提示换成潮痕纸签（可在扩展设置里关掉）。
//   4. 背景：扩展设置里一键换上配套背景（用酒馆自己的“上传背景”流程）。
//   5. 自动更新：每 6 小时最多问一次 GitHub 有没有新版，有就用酒馆自己的扩展更新接口下载好，提示刷新。
//
// 样式表插在酒馆的 #custom-style 前面：位置和以前“样式写在主题里”时一样，用户在自定义 CSS 里写的东西仍然能盖过主题。
import { tideTooltips } from './tooltip.js';

const VERSION = "1.0.0";
const THEME_REV = 1;          // 主题文件改过就加一（build.mjs 里维护）
const NS = 'tide_theme';
const BASE = new URL('.', import.meta.url);
const FOLDER = decodeURIComponent(BASE.pathname.replace(/\/$/, '').split('/').pop());
const THEMES = { night: '潮痕·夜', paper: '潮痕·纸' };
const BGS = { night: '潮痕·港口.jpg', paper: '潮痕·滩涂.jpg' };
const MARK = /tide-theme:(night|paper)/;
const OLD_FULL = /^\/\* 潮痕 · (夜|纸)/;      // 旧版（压缩包 / 主题文件自带整套样式）留在自定义 CSS 里的开头
const CHECK_EVERY = 6 * 3600 * 1000;
const DEFAULTS = { tooltips: true, autoUpdate: true, themeRev: 0, welcomed: false, lastCheck: 0, lastResult: '', updatedTo: '' };

const ctx = () => SillyTavern.getContext();
const url = p => new URL(p.split('/').map(encodeURIComponent).join('/'), BASE).href;
let settings = DEFAULTS;
let active = null;          // 'night' | 'paper' | null
let cssVersion = VERSION;
const links = {};

// ── 1. 样式 ──────────────────────────────────────────────
function customCssText() {
  return document.getElementById('custom-style')?.textContent ?? ctx().powerUserSettings?.custom_css ?? '';
}
function isOldFull(css) {
  return OLD_FULL.test(css) && css.includes('--tide-ink:');
}
function slimCss(v) {
  return `/* ${THEMES[v]} —— 样式由「潮痕主题」扩展提供（tide-theme:${v}）\n   想加自己的样式，写在这段注释下面即可。 */\n`;
}
function link(v) {
  if (!links[v]) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.id = `tide-theme-css-${v}`;
    l.href = `${url(`styles/${v}.css`)}?v=${encodeURIComponent(cssVersion)}`;
    const anchor = document.getElementById('custom-style');
    if (anchor) anchor.before(l); else document.head.append(l);
    links[v] = l;
  }
  return links[v];
}
function setActive(v) {
  if (v) link(v);
  for (const k of Object.keys(links)) links[k].disabled = k !== v;
  if (v === active) return;
  active = v;
  document.documentElement.dataset.tideTheme = v || '';
  renderStatus();
}
function setCustomCss(text) {
  const box = document.getElementById('customCSS');
  if (!box) return false;
  box.value = text;
  box.dispatchEvent(new Event('input', { bubbles: true }));   // 走酒馆自己的流程：存设置 + 立即生效
  return true;
}
function sync() {
  const css = customCssText();
  if (isOldFull(css)) {
    // 旧版把整套样式写在自定义 CSS 里，会和扩展的样式叠在一起：换成只带记号的短版本
    const v = css.startsWith('/* 潮痕 · 纸') ? 'paper' : 'night';
    if (setCustomCss(slimCss(v))) { setActive(v); return; }
  }
  setActive(css.match(MARK)?.[1] ?? null);
}
function watchCustomCss() {
  const observer = new MutationObserver(() => {
    const el = document.getElementById('custom-style');
    if (el && el !== watched) { watched = el; observer.observe(el, { childList: true, characterData: true, subtree: true }); }
    sync();
  });
  let watched = document.getElementById('custom-style');
  observer.observe(document.head, { childList: true });
  if (watched) observer.observe(watched, { childList: true, characterData: true, subtree: true });
}

// ── 2. 主题文件 ──────────────────────────────────────────
function hasTheme(name) {
  return [...document.querySelectorAll('#themes option')].some(o => o.value === name);
}
async function themeJson(v) {
  const r = await fetch(`${url(`themes/${THEMES[v]}.json`)}?v=${encodeURIComponent(cssVersion)}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`读不到主题文件 ${THEMES[v]}.json（${r.status}）`);
  return r.json();
}
async function importTheme(obj) {
  // 用酒馆自己的“导入主题文件”流程，主题会直接出现在下拉框里，不用刷新
  const input = document.getElementById('ui_preset_import_file');
  if (!input) throw new Error('找不到酒馆的“导入主题文件”按钮');
  const dt = new DataTransfer();
  dt.items.add(new File([JSON.stringify(obj)], `${obj.name}.json`, { type: 'application/json' }));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  for (let i = 0; i < 50 && !hasTheme(obj.name); i++) await new Promise(r => setTimeout(r, 100));
  if (!hasTheme(obj.name)) throw new Error(`导入 ${obj.name} 没有成功`);
}
async function saveThemeFile(obj) {
  const r = await fetch('/api/themes/save', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify(obj) });
  if (!r.ok) throw new Error(`保存 ${obj.name} 失败（${r.status}）`);
}
async function ensureThemes() {
  let changed = false;
  for (const v of Object.keys(THEMES)) {
    const obj = await themeJson(v);
    if (!hasTheme(obj.name)) { await importTheme(obj); changed = true; }
    else if (settings.themeRev < THEME_REV) { await saveThemeFile(obj); changed = true; }  // 已有同名主题：换成扩展里的新版（刷新后生效）
  }
  settings.themeRev = THEME_REV;
  ctx().saveSettingsDebounced();
  return changed;
}

async function useTheme(v) {
  const css = customCssText();
  if (css.trim() && !MARK.test(css) && !isOldFull(css)) {
    const { Popup, POPUP_TYPE, POPUP_RESULT } = ctx();
    const ok = await new Popup('<h3>换上潮痕主题</h3><p>换主题时，酒馆会用新主题的内容替换「用户设置」里「自定义 CSS」框的内容。</p><p>你那里现在写着自己的样式，需要的话先复制出来存好。</p>',
      POPUP_TYPE.CONFIRM, '', { okButton: '继续换上', cancelButton: '先不换' }).show();
    if (ok !== POPUP_RESULT.AFFIRMATIVE) return;
  }
  if (!hasTheme(THEMES[v])) await ensureThemes();
  $('#themes').val(THEMES[v]).trigger('change');
}

// ── 4. 背景 ──────────────────────────────────────────────
async function useBackground(v) {
  const input = document.getElementById('add_bg_button');
  if (!input) throw new Error('找不到酒馆的“添加背景”按钮');
  const r = await fetch(url(`backgrounds/${BGS[v]}`));
  if (!r.ok) throw new Error(`读不到背景图（${r.status}）`);
  const dt = new DataTransfer();
  dt.items.add(new File([await r.blob()], BGS[v], { type: 'image/jpeg' }));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));   // 酒馆会上传、设成当前背景、刷新背景列表
}

// ── 5. 自动更新 ──────────────────────────────────────────
async function extApi(path, global) {
  const r = await fetch(`/api/extensions/${path}`, {
    method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ extensionName: FOLDER, global }),
  });
  if (!r.ok) { const e = new Error(`${r.status}`); e.status = r.status; throw e; }
  return r.json();
}
let checking = false;
async function checkUpdate(manual) {
  if (checking) return;
  checking = true;
  setUpdateStatus('正在检查更新…');
  try {
    let global = false;
    let info;
    try { info = await extApi('version', false); }
    catch (e) { if (e.status !== 404) throw e; global = true; info = await extApi('version', true); }
    settings.lastCheck = Date.now();
    if (!info.currentCommitHash) {
      settings.lastResult = '这份扩展不是用「安装扩展」粘贴链接装的，没法自动更新';
    } else if (info.isUpToDate) {
      settings.lastResult = `已是最新（${VERSION}）`;
      if (manual) toastr.success('已经是最新版了', '潮痕主题');
    } else {
      setUpdateStatus('发现新版本，正在下载…');
      await extApi('update', global);
      const m = await (await fetch(`${url('manifest.json')}?t=${Date.now()}`, { cache: 'no-store' })).json();
      // 样式马上换成新版；扩展自己的程序要刷新页面才换
      cssVersion = m.version;
      for (const [v, l] of Object.entries(links)) l.href = `${url(`styles/${v}.css`)}?v=${encodeURIComponent(cssVersion)}`;
      settings.lastResult = `已更新到 ${m.version}`;
      settings.updatedTo = m.version;
      toastr.success(`已更新到 ${m.version}，样式已经换上。点这里刷新页面，其余部分也换成新版。`, '潮痕主题', {
        timeOut: 0, extendedTimeOut: 0, onclick: () => location.reload(),
      });
    }
  } catch (e) {
    settings.lastCheck = Date.now();
    settings.lastResult = e.status === 403 ? '这份扩展是给所有用户装的，只有管理员能更新' : '检查失败（可能是连不上 GitHub），下次再试';
    console.warn('[潮痕主题] 检查更新失败', e);
    if (manual) toastr.warning(settings.lastResult, '潮痕主题');
  } finally {
    checking = false;
    ctx().saveSettingsDebounced();
    setUpdateStatus();
  }
}

// ── 扩展设置面板 ────────────────────────────────────────
function panel() {
  return `
<div id="tide-theme-settings">
  <div class="inline-drawer">
    <div class="inline-drawer-toggle inline-drawer-header">
      <b>潮痕主题</b>
      <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
    </div>
    <div class="inline-drawer-content tide-panel">
      <p class="tide-panel-status" id="tide-theme-status"></p>
      <div class="tide-panel-label">主题</div>
      <div class="tide-panel-row">
        <div class="menu_button" data-tide-use="night" title="换上深色的潮痕·夜">潮痕·夜</div>
        <div class="menu_button" data-tide-use="paper" title="换上浅色的潮痕·纸">潮痕·纸</div>
      </div>
      <div class="tide-panel-label">配套背景</div>
      <div class="tide-panel-row">
        <div class="menu_button" data-tide-bg="night" title="换上港口背景（适合配夜）">港口</div>
        <div class="menu_button" data-tide-bg="paper" title="换上滩涂背景（适合配纸）">滩涂</div>
      </div>
      <label class="checkbox_label" for="tide-theme-tips">
        <input type="checkbox" id="tide-theme-tips"><span>悬停纸签：鼠标停在按钮上时，提示换成潮痕纸签</span>
      </label>
      <label class="checkbox_label" for="tide-theme-autoupdate">
        <input type="checkbox" id="tide-theme-autoupdate"><span>自动更新：打开酒馆时检查新版（每 6 小时最多一次）</span>
      </label>
      <div class="tide-panel-update">
        <div class="menu_button" id="tide-theme-check">现在检查更新</div>
        <small id="tide-theme-update"></small>
      </div>
      <small class="tide-panel-note">版本 ${VERSION}。开机最开始那几秒的加载画面需要手动放一个文件，见扩展主页的说明。</small>
    </div>
  </div>
</div>`;
}
const PANEL_CSS = `
#tide-theme-settings .tide-panel{display:flex;flex-direction:column;gap:8px;padding:2px 0 10px}
#tide-theme-settings .tide-panel-status{margin:0;line-height:1.6}
#tide-theme-settings .tide-panel-label{margin-top:4px;font-size:.85em;letter-spacing:.12em;opacity:.7}
#tide-theme-settings .tide-panel-row{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#tide-theme-settings .menu_button{width:auto;min-width:0;margin:0;justify-content:center;white-space:nowrap}
#tide-theme-settings .menu_button[aria-pressed="true"]{color:var(--tide-brass,var(--SmartThemeQuoteColor));border-color:currentColor}
#tide-theme-settings .tide-panel-update{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}
#tide-theme-settings .tide-panel-update small{flex:1 1 150px;opacity:.8;line-height:1.5}
#tide-theme-settings .tide-panel-note{opacity:.65;line-height:1.5}`;
function renderStatus() {
  for (const b of document.querySelectorAll('#tide-theme-settings [data-tide-use]')) b.setAttribute('aria-pressed', String(b.dataset.tideUse === active));
  const el = document.getElementById('tide-theme-status');
  if (!el) return;
  el.textContent = active
    ? `正在用${THEMES[active]}。换成别的主题时，扩展就不再改动界面。`
    : '现在没在用潮痕主题。点下面的按钮换上，或者到「用户设置 → UI 主题」里选潮痕·夜 / 潮痕·纸。';
}
function setUpdateStatus(text) {
  const el = document.getElementById('tide-theme-update');
  if (!el) return;
  const when = settings.lastCheck ? `（${new Date(settings.lastCheck).toLocaleString()}）` : '';
  const pending = settings.updatedTo && settings.updatedTo !== VERSION && settings.lastResult.startsWith('已更新') ? '，刷新页面后完整生效' : '';
  el.textContent = text ?? (settings.lastResult ? settings.lastResult + pending + when : '');
}
function mountPanel() {
  const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
  if (!host || document.getElementById('tide-theme-settings')) return;
  if (!document.getElementById('tide-theme-panel-style')) {
    const st = document.createElement('style');
    st.id = 'tide-theme-panel-style';
    st.textContent = PANEL_CSS;
    document.head.append(st);
  }
  host.insertAdjacentHTML('beforeend', panel());
  const root = document.getElementById('tide-theme-settings');
  const tips = root.querySelector('#tide-theme-tips');
  const auto = root.querySelector('#tide-theme-autoupdate');
  tips.checked = settings.tooltips;
  auto.checked = settings.autoUpdate;
  tips.addEventListener('change', () => { settings.tooltips = tips.checked; ctx().saveSettingsDebounced(); });
  auto.addEventListener('change', () => { settings.autoUpdate = auto.checked; ctx().saveSettingsDebounced(); });
  root.querySelector('#tide-theme-check').addEventListener('click', () => checkUpdate(true));
  for (const b of root.querySelectorAll('[data-tide-use]')) b.addEventListener('click', () => useTheme(b.dataset.tideUse).catch(fail));
  for (const b of root.querySelectorAll('[data-tide-bg]')) b.addEventListener('click', () => useBackground(b.dataset.tideBg).catch(fail));
  renderStatus();
  setUpdateStatus();
}
function fail(e) {
  console.error('[潮痕主题]', e);
  toastr.error(String(e.message || e), '潮痕主题');
}

// ── 第一次装好时问一句 ──────────────────────────────────
async function welcome() {
  settings.welcomed = true;
  ctx().saveSettingsDebounced();
  if (active) return;
  const { Popup, POPUP_TYPE } = ctx();
  const css = customCssText();
  const warn = css.trim() && !MARK.test(css)
    ? '<p>注意：换主题时，酒馆会替换「用户设置」里「自定义 CSS」框的内容。你那里现在写着自己的样式，需要的话先复制出来存好。</p>' : '';
  const popup = new Popup(
    `<h3>潮痕主题装好了</h3><p>「潮痕·夜」和「潮痕·纸」已经放进「用户设置 → UI 主题」的列表里。现在换上吗？</p>${warn}<p><small>以后也可以在「扩展 → 潮痕主题」里换。</small></p>`,
    POPUP_TYPE.TEXT, '', {
      okButton: false, cancelButton: '先不用',
      customButtons: [{ text: '换上潮痕·夜', result: 2 }, { text: '换上潮痕·纸', result: 3 }],
      customInputs: [{ id: 'tide_theme_with_bg', label: '同时换上配套背景（夜配港口，纸配滩涂）', defaultState: true }],
    });
  const result = await popup.show();
  const v = result === 2 ? 'night' : result === 3 ? 'paper' : null;
  if (!v) return;
  $('#themes').val(THEMES[v]).trigger('change');
  if (popup.inputResults?.get('tide_theme_with_bg')) await useBackground(v);
}

function warnOldScript() {
  const scripts = ctx().extensionSettings?.tavern_helper?.script?.scripts;
  if (Array.isArray(scripts) && scripts.some(s => s?.id === 'tide-hover-tags' && s.enabled)) {
    toastr.info('酒馆助手里还开着「潮痕 · 悬停纸签」脚本。扩展已经自带悬停纸签，请到酒馆助手的脚本库里关掉或删掉它，免得同时冒出两枚纸签。', '潮痕主题', { timeOut: 15000 });
  }
}

// ── 启动 ────────────────────────────────────────────────
function whenReady(fn) {
  const { eventSource, eventTypes } = ctx();
  if (eventSource && eventTypes?.APP_READY) eventSource.once(eventTypes.APP_READY, fn);
  else setTimeout(fn, 3000);
}

(function start() {
  const all = ctx().extensionSettings;
  all[NS] = Object.assign({}, DEFAULTS, all[NS]);
  settings = all[NS];
  document.documentElement.dataset.tideExt = VERSION;   // 压缩包里的酒馆助手纸签脚本看到这个就不再接管
  sync();                 // 尽早挂上样式，开机时少闪一下
  watchCustomCss();
  tideTooltips(window, () => !!active && settings.tooltips);
  whenReady(async () => {
    mountPanel();
    try {
      const firstTime = !settings.welcomed;
      await ensureThemes();
      sync();
      if (firstTime) await welcome();
    } catch (e) { fail(e); }
    warnOldScript();
    if (settings.autoUpdate && Date.now() - settings.lastCheck > CHECK_EVERY) setTimeout(() => checkUpdate(false), 8000);
  });
})();
