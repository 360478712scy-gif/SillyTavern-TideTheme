// 浮城主题 · SillyTavern 扩展入口
//
//   1. 样式：当前「自定义 CSS」里带着 fort-theme:night / fort-theme:paper 记号时，挂上对应的样式表并启动界面；
//      记号来自扩展自带的两套主题文件（浮城·夜 / 浮城·昼），所以在「UI 主题」里选它们就是开关。
//   2. 主题文件：第一次加载时自动导进「UI 主题」列表；以后主题文件（配色、开关）有改动，自动换成新的。
//   3. 悬停提示：把浏览器自带的灰色悬停提示换成自己的（可在扩展设置里关掉）。
//   4. 自动更新：每 6 小时最多问一次 GitHub 有没有新版，有就用酒馆自己的扩展更新接口下载好，提示刷新。
//   5. 接替「潮痕主题」：这个仓库以前放的是潮痕，装过的人会自动更新到这里。第一次启动按原来的深浅换成浮城；
//      潮痕的样式还留着（styles/night.css、paper.css），在「UI 主题」里选回潮痕·夜 / 潮痕·纸照样能用。
//   6. 给别的扩展和脚本用的接口：window.fortTheme（Hemini 设置面板靠它启用主题、显示状态）。
//
// 样式表插在酒馆的 #custom-style 前面，用户在「自定义 CSS」里写的东西仍然能盖过主题。
import { fortTooltips } from './tooltip.js';
import { start as startUi, stop as stopUi, ui } from './ui/engine.js';
import { sound } from './shared/fx.js';

const VERSION = "4.0.1";
const THEME_REV = 5;          // 主题文件改过就加一（build.mjs 里维护）
const NS = 'fort_theme';
const BASE = new URL('.', import.meta.url);
const FOLDER = decodeURIComponent(BASE.pathname.replace(/\/$/, '').split('/').pop());
const THEMES = { night: '浮城·夜', paper: '浮城·昼' };
const MARK = /fort-theme:(night|paper)/;
const TIDE = { night: '潮痕·夜', paper: '潮痕·纸' };
const TIDE_MARK = /tide-theme:(night|paper)/, TIDE_FULL = /^\/\* 潮痕 · (夜|纸)/;
const WANT = 'fort-theme-want';     // 别人替玩家装好扩展时，在 sessionStorage 里留一句“装好直接换上哪一套”
const CHECK_EVERY = 6 * 3600 * 1000;
const DEFAULTS = { tooltips: true, hud: true, cursor: true, icon: 'auto', autoUpdate: true, themeRev: 0, welcomed: false, moved: false, before: '', own: '', lastCheck: 0, lastResult: '', updatedTo: '' };

const ctx = () => SillyTavern.getContext();
// 1.13.2 以前的酒馆用另一套方式开合面板，浮城的系统菜单在那里会打开成空的。所以老酒馆上不启用浮城，继续用潮痕；等酒馆升级了再换。
// generateRaw 是 1.13.2 起才有的接口，借它认版本：版本号要联网问服务器，开机这一下等不及
const able = typeof ctx().generateRaw === 'function';
const TOO_OLD = '浮城主题需要 SillyTavern 1.13.2 或更新版本。更新酒馆前，可继续使用旧版界面「潮痕·夜」与「潮痕·纸」。';
const url = p => new URL(p.split('/').map(encodeURIComponent).join('/'), BASE).href;
let settings = DEFAULTS;
let active = null;          // 现在真正用着的：'night' | 'paper' | null
let wanted = null;          // 该换成的那一套（它的样式可能还在下载）
let moving = null;          // 从潮痕升级上来的头一次：'night' | 'paper'，换好就清掉
let asked = null;           // 替玩家装好扩展的那一位点名要的那一套
const links = {};

// ── 1. 样式 ──────────────────────────────────────────────
function customCssText() {
  return document.getElementById('custom-style')?.textContent ?? ctx().powerUserSettings?.custom_css ?? '';
}
function link(v) {
  if (!links[v]) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.id = `fort-theme-css-${v}`;
    l.media = 'not all';      // 先下载着，不生效
    l.href = `${url(`styles/fort-${v}.css`)}?v=${encodeURIComponent(VERSION)}`;
    const anchor = document.getElementById('custom-style');
    if (anchor) anchor.before(l); else document.head.append(l);
    links[v] = l;
  }
  return links[v];
}
// Hemini 预设的设置面板里能选“酒馆外观：同步配色 / 浮城美化”，它会往页面末尾塞一份自己的颜色，正好盖住我们的：
// 浅色主题配上它的“黑色”，就成了白字白底。浮城开着时让它靠边站，换成别的主题再还给它
function hushGuests() {
  const e = document.getElementById('hemini-tavern-appearance');
  if (!e) return;
  if (wanted) e.media = 'not all'; else e.removeAttribute('media');
}
function setActive(v) {
  if (v === wanted) return;
  wanted = v;
  hushGuests();
  const root = document.documentElement, l = v ? link(v) : null;
  const mark = () => { if (v) root.dataset.fortTheme = v; else root.removeAttribute('data-fort-theme'); };
  const go = () => {
    if (wanted !== v || (v && active === v)) return;       // 等样式的工夫又换了别的；或者已经换好了
    const swap = () => {
      if (wanted !== v) return;                            // 等这一帧的工夫，又换成别的了
      for (const k of Object.keys(links)) links[k].media = k === v ? 'all' : 'not all';
      if (active) stopUi();                                // 夜换纸、纸换夜：画布上的颜色要重画一遍
      active = v;
      mark();
      if (v) startUi({ day: v === 'paper', settings, save: () => ctx().saveSettingsDebounced() });
      renderStatus();
      document.dispatchEvent(new CustomEvent('fort-theme-change', { detail: { active } }));
    };
    // 夜和纸互换：整个画面慢慢化过去，像天亮、像天黑。浏览器不支持、或开了“减少动态”，就直接换
    if (active && v && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('reduced-motion')) document.startViewTransition(swap); else swap();
  };
  if (!l) return go();
  if (!active) { l.media = 'all'; mark(); }                // 刚开机，或从别的主题换过来：样式先挂上
  if (l.sheet) return go();
  // 版面尺寸要照着样式量，所以等样式到了再开工；夜和纸互换时也等新的到位才切，中间不闪
  l.addEventListener('load', go, { once: true });
  l.addEventListener('error', go, { once: true });
  setTimeout(go, 6000);
}
// 旧版「潮痕」：只挂它原来的样式表和悬停纸签，浮城的界面程序不启动
const tide = { on: null, links: {}, tips: null };
function setTide(v) {
  if (v === tide.on) return;
  tide.on = v;
  if (v && !tide.links[v]) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.id = `tide-theme-css-${v}`;
    l.href = `${url(`styles/${v}.css`)}?v=${encodeURIComponent(VERSION)}`;
    const anchor = document.getElementById('custom-style');
    if (anchor) anchor.before(l); else document.head.append(l);
    tide.links[v] = l;
  }
  for (const [k, l] of Object.entries(tide.links)) l.disabled = k !== v;
  if (v) document.documentElement.dataset.tideTheme = v; else document.documentElement.removeAttribute('data-tide-theme');
  if (v) tide.tips ??= import('./legacy/tide-tooltip.js').then(m => m.tideTooltips(window, () => !!tide.on && settings.tooltips)).catch(e => console.warn('[浮城主题] 潮痕的悬停纸签没装上', e));
}
// 自定义 CSS 里是哪一套潮痕：扩展版只有一句记号，更早的压缩包版是整套样式
const tideOf = css => css.match(TIDE_MARK)?.[1] ?? (TIDE_FULL.test(css) && css.includes('--tide-ink:') ? (css.startsWith('/* 潮痕 · 纸') ? 'paper' : 'night') : null);
function sync() {
  const css = customCssText(), mine = css.match(MARK)?.[1] ?? null;
  if (!able) { setTide(css.match(TIDE_MARK)?.[1] ?? mine); return; }
  // 刚升级上来、或者别人替玩家点名要了哪一套：开机就直接挂上，不先闪一下旧界面；主题列表等酒馆准备好了再换
  const early = mine ? null : moving ?? asked;
  setTide(mine || early ? null : css.match(TIDE_MARK)?.[1] ?? null);
  setActive(mine ?? early);
}
function watchCustomCss() {
  const observer = new MutationObserver(() => {
    const el = document.getElementById('custom-style');
    if (el && el !== watched) { watched = el; observer.observe(el, { childList: true, characterData: true, subtree: true }); }
    sync();
    hushGuests();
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
  return fileJson(`themes/${THEMES[v]}.json`);
}
async function fileJson(path) {
  const r = await fetch(`${url(path)}?v=${encodeURIComponent(VERSION)}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`读不到主题文件 ${path.split('/').pop()}（${r.status}）`);
  return r.json();
}
async function importTheme(obj) {
  // 用酒馆自己的“导入主题文件”流程，主题会直接出现在下拉框里，不用刷新
  const input = document.getElementById('ui_preset_import_file');
  if (!input) throw new Error('找不到酒馆的“导入主题文件”按钮');
  const dt = new DataTransfer();
  dt.items.add(new File([JSON.stringify(obj)], `${obj.name}.json`, { type: 'application/json' }));
  input.files = dt.files;
  // 酒馆每导入一个主题都会弹一条英文的“Theme imported”。这几个是扩展自己放进去的，不用报
  const say = toastr.success, now = ctx().powerUserSettings, was = now?.theme;
  toastr.success = function (text, title, ...rest) { return title === 'Theme imported' ? undefined : say.call(this, text, title, ...rest); };
  try {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    for (let i = 0; i < 50 && !hasTheme(obj.name); i++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r, 60));
  } finally {
    toastr.success = say;
    // 酒馆导入主题时，会顺手把“当前主题”记成刚导入的那一个，可界面并没有换；下次打开，列表里选着的就对不上了。记回原来的
    if (now && was !== undefined) { now.theme = was; ctx().saveSettingsDebounced(); }
  }
  if (!hasTheme(obj.name)) throw new Error(`导入 ${obj.name} 没有成功`);
}
async function saveThemeFile(obj) {
  const r = await fetch('/api/themes/save', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify(obj) });
  if (!r.ok) throw new Error(`保存 ${obj.name} 失败（${r.status}）`);
}
async function ensureThemes() {
  let changed = false;
  if (!able) {
    for (const name of Object.values(TIDE)) if (!hasTheme(name)) { const obj = await fileJson(`themes/${name}.json`); await importTheme(obj); await saveThemeFile(obj); changed = true; }
    return changed;
  }
  for (const v of Object.keys(THEMES)) {
    const obj = await themeJson(v);
    // 酒馆导入时会把玩家当时的字号、聊天宽度也一起写进主题文件，以后换主题就会被改回去。再存一遍，只留我们自己的那几项
    if (!hasTheme(obj.name)) { await importTheme(obj); await saveThemeFile(obj); changed = true; }
    else if (settings.themeRev < THEME_REV) { await saveThemeFile(obj); changed = true; }  // 已有同名主题：换成扩展里的新版（刷新后生效）
  }
  settings.themeRev = THEME_REV;
  ctx().saveSettingsDebounced();
  return changed;
}

// ── 换上、换回 ───────────────────────────────────────────
// 换主题时，酒馆会用新主题的内容盖掉颜色、几个开关和「自定义 CSS」。现在这套界面要是没有存过（自己写了样式、或改过颜色），
// 先替玩家另存成一个主题，随时能换回去。返回存成的名字；本来就存着的不重复存，返回空
const LOOK = 'blur_strength main_text_color italics_text_color underline_text_color quote_text_color blur_tint_color chat_tint_color user_mes_blur_tint_color bot_mes_blur_tint_color shadow_color shadow_width border_color font_scale fast_ui_mode waifuMode avatar_style chat_display toastr_position noShadows chat_width timer_enabled timestamps_enabled timestamp_model_icon mesIDDisplay_enabled hideChatAvatars_enabled message_token_count_enabled expand_message_actions enableZenSliders enableLabMode hotswap_enabled custom_css bogus_folders zoomed_avatar_magnification reduced_motion compact_input_area show_swipe_num_all_messages click_to_edit media_display'.split(' ');
const KEEP_NAME = '启用浮城前的界面';
const plain = v => v === '' ? 'false' : /^rgba?\(/i.test(v) ? (v.match(/[\d.]+/g) ?? []).concat('1').slice(0, 4).map(Number).join() : String(v);      // “.5”和“0.5”、rgb 和 rgba 算同一个颜色；自带主题里没开的开关写的是空字
function lookNow() {
  const now = ctx().powerUserSettings;
  if (!now || MARK.test(now.custom_css ?? '')) return null;                       // 本来就是浮城，不用存
  const look = {}; for (const k of LOOK) if (now[k] !== undefined && now[k] !== null) look[k] = now[k];
  return { name: String(now.theme ?? ''), look };
}
async function keepLook(was) {
  if (!was) return '';
  const r = await fetch('/api/settings/get', { method: 'POST', headers: ctx().getRequestHeaders(), body: '{}' });
  if (!r.ok) throw new Error(`读不到已保存的主题（${r.status}）`);
  const list = (await r.json()).themes ?? [], ours = await themeJson('night'), same = (x, y) => plain(x) === plain(y);
  // 和某个主题文件对不上的有哪些：值不一样的；还有我们会改动、它却没记下来的
  const odd = x => LOOK.filter(k => was.look[k] !== undefined && ((x[k] ?? null) !== null ? !same(x[k], was.look[k]) : k in ours && !same(ours[k], was.look[k])));
  const mine = list.find(x => x?.name === was.name), hit = [mine, ...list].find(x => x?.name && !odd(x).length);
  if (hit) { settings.before = hit.name; return ''; }
  console.info(`[浮城主题] 当前界面和「${was.name}」的主题文件不一致，先另存一份：${mine ? odd(mine).join('、') : '没有这个主题文件'}`);
  let label = KEEP_NAME; for (let i = 2; hasTheme(label); i++) label = `${KEEP_NAME} ${i}`;
  const obj = { name: label, ...was.look };
  if (/@import/.test(obj.custom_css ?? '')) {       // 带 @import 的，酒馆导入时会弹窗盘问；直接存成文件，刷新后就在列表里
    await saveThemeFile(obj);
    document.getElementById('themes')?.append(new Option(label, label));
  } else await importTheme(obj);
  settings.before = label;
  return label;
}
// 玩家写在浮城记号下面的样式：酒馆换主题时会整份清掉，所以换走之前记下来，换到浮城的哪一套都给他接回去
const ownCss = css => MARK.test(css) ? css.replace(/^\s*\/\*[^]*?fort-theme:(?:night|paper)[^]*?\*\/[ \t]*\n?/, '') : null;
function noteOwn() { const own = ownCss(customCssText()); if (own !== null) settings.own = own.trim() ? own : ''; }
function bringOwn() {
  const css = customCssText(), box = document.getElementById('customCSS');
  if (!settings.own || !box || !MARK.test(css) || css.includes(settings.own.trim())) return;
  box.value = css.replace(/\n*$/, '\n') + settings.own;
  box.dispatchEvent(new Event('input', { bubbles: true }));       // 走酒馆自己的流程：立即生效，也存进设置
}
const toneNow = () => { const m = getComputedStyle(document.documentElement).getPropertyValue('--SmartThemeBodyColor').match(/[\d.]+/g); return m && (+m[0] * .299 + +m[1] * .587 + +m[2] * .114) < 128 ? 'paper' : 'night'; };   // 正文是深色字，就是浅色界面
let switching = false;
async function useTheme(v, { quiet = false } = {}) {
  if (!able) throw new Error(TOO_OLD);
  if (v === 'auto') v = tideOf(customCssText()) ?? toneNow();
  if (!THEMES[v]) throw new Error('没有这一套主题');
  if (customCssText().match(MARK)?.[1] === v) return true;
  if (!hasTheme(THEMES[v])) await ensureThemes();
  let kept = '';
  try { kept = await keepLook(lookNow()); }
  catch (e) {
    // 没能另存：自己写过样式的，先问一声再换，别把人家的东西盖掉
    console.warn('[浮城主题] 没能另存当前界面', e);
    if (customCssText().trim() && !MARK.test(customCssText()) && !TIDE_MARK.test(customCssText())) {
      const { Popup, POPUP_TYPE, POPUP_RESULT } = ctx();
      const ok = await new Popup('<h3>切换主题</h3><p>切换主题时，「用户设置」中的「自定义 CSS」将被新主题的内容替换。</p><p>检测到当前已有自定义样式，且未能自动保存。如需保留，请先复制备份。</p>',
        POPUP_TYPE.CONFIRM, '', { okButton: '继续切换', cancelButton: '取消' }).show();
      if (ok !== POPUP_RESULT.AFFIRMATIVE) return false;
    }
  }
  noteOwn();
  switching = true;
  try { $('#themes').val(THEMES[v]).trigger('change'); } finally { switching = false; }
  bringOwn();
  // 样式要下载一会儿：等界面真的换好了才算完，叫这个接口的人才好接着往下做
  for (let i = 0; i < 80 && active !== v; i++) await new Promise(r => setTimeout(r, 100));
  if (kept && !quiet) toastr.info(`原来的界面已保存为主题「${kept}」，可在「用户设置 → UI 主题」中换回。`, '浮城主题', { timeOut: 9000 });
  return true;
}
// 换回启用浮城之前的那一套。那个主题已经被删掉的话，换成列表里的第一个
async function leaveTheme() {
  const ours = Object.values(THEMES), list = [...document.querySelectorAll('#themes option')].map(o => o.value).filter(n => !ours.includes(n));
  const to = [settings.before, 'Dark Lite'].find(n => n && list.includes(n)) ?? list[0];
  if (!to) return false;
  noteOwn();
  $('#themes').val(to).trigger('change');
  return true;
}
// 玩家自己在「UI 主题」里换来换去，也照样先存一份。要赶在酒馆换主题之前把现在的样子记下来，所以在捕获阶段听
document.addEventListener('change', e => {
  if (switching || e.target?.id !== 'themes') return;
  noteOwn();
  if (!Object.values(THEMES).includes(e.target.value)) return;
  setTimeout(bringOwn, 0);
  const was = lookNow();
  if (was) setTimeout(() => keepLook(was).then(kept => { ctx().saveSettingsDebounced(); if (kept) toastr.info(`原来的界面已保存为主题「${kept}」，可在「用户设置 → UI 主题」中换回。`, '浮城主题', { timeOut: 9000 }); }).catch(e => console.warn('[浮城主题] 没能另存当前界面', e)), 0);
}, true);

// ── 3. 自动更新 ──────────────────────────────────────────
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
      if (manual) toastr.success('已经是最新版了', '浮城主题');
    } else {
      setUpdateStatus('发现新版本，正在下载…');
      await extApi('update', global);
      const m = await (await fetch(`${url('manifest.json')}?t=${Date.now()}`, { cache: 'no-store' })).json();
      // 样式和程序是配套的，这一页还跑着旧程序，不能先换样式；刷新页面时一起换
      settings.lastResult = `已更新到 ${m.version}`;
      settings.updatedTo = m.version;
      toastr.success(`已更新到 ${m.version}，刷新页面后生效。点击此处立即刷新。`, '浮城主题', {
        timeOut: 0, extendedTimeOut: 0, onclick: () => location.reload(),
      });
    }
  } catch (e) {
    settings.lastCheck = Date.now();
    settings.lastResult = e.status === 403 ? '这份扩展是给所有用户装的，只有管理员能更新' : '检查失败（可能是连不上 GitHub），下次再试';
    console.warn('[浮城主题] 检查更新失败', e);
    if (manual) toastr.warning(settings.lastResult, '浮城主题');
  } finally {
    checking = false;
    ctx().saveSettingsDebounced();
    setUpdateStatus();
  }
}

// ── 扩展设置面板 ────────────────────────────────────────
function panel() {
  return `
<div id="fort-theme-settings">
  <div class="inline-drawer">
    <div class="inline-drawer-toggle inline-drawer-header">
      <b>浮城主题</b>
      <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
    </div>
    <div class="inline-drawer-content"><div class="fort-panel">
      <p class="fort-panel-status" id="fort-theme-status"></p>
      <div class="fort-pick">
        <button type="button" class="fort-mini" data-fort-use="night"><i></i><b>浮城·夜</b><span>烟灰玻璃</span></button>
        <button type="button" class="fort-mini" data-fort-use="paper"><i></i><b>浮城·昼</b><span>白玻璃</span></button>
      </div>
      <label class="checkbox_label" for="fort-theme-tips">
        <input type="checkbox" id="fort-theme-tips"><span>按钮说明：鼠标悬停时显示按钮用途</span>
      </label>
      <label class="checkbox_label" for="fort-theme-hud">
        <input type="checkbox" id="fort-theme-hud"><span>两侧信息窗：聊天时显示剧情楼层与本轮用量</span>
      </label>
      <label class="checkbox_label" for="fort-theme-cursor">
        <input type="checkbox" id="fort-theme-cursor"><span>鼠标指针：使用与界面一致的样式</span>
      </label>
      <label class="fort-icon-pick" for="fort-theme-icon"><span>标签页图标</span>
        <select id="fort-theme-icon" class="text_pole"><option value="auto">跟随深浅色</option><option value="night">夜航</option><option value="day">晴空</option><option value="dusk">暮色</option><option value="neon">霓虹</option></select>
      </label>
      <label class="checkbox_label" for="fort-theme-sound">
        <input type="checkbox" id="fort-theme-sound"><span>界面音效：打开、关闭与切换窗口时播放</span>
      </label>
      <label class="checkbox_label" for="fort-theme-autoupdate">
        <input type="checkbox" id="fort-theme-autoupdate"><span>自动更新：启动时检查新版本，每 6 小时最多一次</span>
      </label>
      <div class="fort-panel-update">
        <div class="menu_button" id="fort-theme-check">现在检查更新</div>
        <small id="fort-theme-update"></small>
      </div>
      <small class="fort-panel-note" id="fort-theme-old" hidden>旧版界面「潮痕·夜」「潮痕·纸」仍可在「用户设置 → UI 主题」中选用。</small>
      <small class="fort-panel-note">版本 ${VERSION}。启动最初几秒的加载画面需要手动放置一个文件，方法见扩展主页。</small>
    </div></div>
  </div>
</div>`;
}
// 这一段在没换上浮城时也要好看，所以颜色都带备用值；两枚小海景各用各的颜色画死，换不换主题都看得出它长什么样
const PANEL_CSS = `
#fort-theme-settings .fort-panel{display:flex;flex-direction:column;gap:10px}
#fort-theme-settings .fort-icon-pick{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0}
#fort-theme-settings .fort-icon-pick select{width:auto;min-width:132px;margin:0}
#fort-theme-settings .fort-panel-status{margin:0 0 2px;line-height:1.7}
#fort-theme-settings .fort-pick{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:6px}
#fort-theme-settings .fort-mini.fort-mini{appearance:none;box-sizing:border-box;position:relative;overflow:hidden;width:auto;min-width:0;aspect-ratio:300/170;margin:0;padding:0 0 13px 18px;border:0;border-radius:0;box-shadow:0 0 0 1px rgba(150,170,178,.34);font:inherit;text-align:left;cursor:pointer;display:flex;flex-direction:column;justify-content:flex-end;gap:1px;transition:box-shadow .2s}
#fort-theme-settings .fort-mini[data-fort-use=night]{color:#f0ede4;background:linear-gradient(180deg,transparent 40%,rgba(7,9,12,.72)),url("${url('world/hall-s.webp')}") 50% 38%/cover no-repeat}
#fort-theme-settings .fort-mini[data-fort-use=paper]{color:#15232d;background:linear-gradient(180deg,transparent 40%,rgba(244,249,252,.86)),url("${url('world/hall-d-s.webp')}") 50% 38%/cover no-repeat}
#fort-theme-settings .fort-mini i{position:absolute;left:50%;top:15%;width:46%;height:44%;margin-left:-23%;background:linear-gradient(#f0b053,#f0b053) 0 36%/100% 17% no-repeat,rgba(17,20,24,.80);box-shadow:inset 0 0 0 1px rgba(255,255,255,.24)} #fort-theme-settings .fort-mini[data-fort-use=paper] i{background:linear-gradient(#f5a52e,#f5a52e) 0 36%/100% 17% no-repeat,rgba(248,251,253,.90);box-shadow:inset 0 0 0 1px rgba(44,96,136,.26)}
#fort-theme-settings .fort-mini b{position:relative;font-weight:640;font-size:17px;line-height:1.4;letter-spacing:.06em}
#fort-theme-settings .fort-mini span{position:relative;font-size:13px;line-height:1.5;opacity:.82}
#fort-theme-settings .fort-mini[aria-pressed=true]{box-shadow:0 0 0 2px #f0b053}
#fort-theme-settings .fort-mini[aria-pressed=true]::after{content:"使用中";position:absolute;right:0;top:0;padding:3px 11px 4px;font-size:12.5px;font-weight:600;line-height:1.4;color:#241502;background:#f0b053}
#fort-theme-settings .fort-mini:disabled{opacity:.45;cursor:not-allowed}
#fort-theme-settings .fort-mini:focus-visible{outline:2px solid currentColor;outline-offset:4px}
@media (hover:hover){#fort-theme-settings .fort-mini:hover:enabled{box-shadow:0 0 0 2px rgba(240,176,83,.7)}}
#fort-theme-settings .menu_button{width:auto;min-width:0;margin:0;justify-content:center;white-space:nowrap}
#fort-theme-settings .fort-panel-update{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:6px}
#fort-theme-settings .fort-panel-update small{flex:1 1 150px;opacity:.8;line-height:1.5}
#fort-theme-settings .fort-panel-note{line-height:1.6}`;
function renderStatus() {
  for (const b of document.querySelectorAll('#fort-theme-settings [data-fort-use]')) b.setAttribute('aria-pressed', String(b.dataset.fortUse === active));
  const el = document.getElementById('fort-theme-status'), old = document.getElementById('fort-theme-old');
  if (old) old.hidden = !Object.values(TIDE).some(hasTheme);
  if (!el) return;
  el.textContent = !able ? TOO_OLD : active
    ? `当前使用「${THEMES[active]}」。切换至其他主题后，界面将恢复原样。`
    : '当前未使用浮城主题。可在下方选择，或在「用户设置 → UI 主题」中切换。';
}
function setUpdateStatus(text) {
  const el = document.getElementById('fort-theme-update');
  if (!el) return;
  const when = settings.lastCheck ? `（${new Date(settings.lastCheck).toLocaleString()}）` : '';
  const pending = settings.updatedTo && settings.updatedTo !== VERSION && settings.lastResult.startsWith('已更新') ? '，刷新页面后生效' : '';
  el.textContent = text ?? (settings.lastResult ? settings.lastResult + pending + when : '');
}
function mountPanel() {
  const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
  if (!host || document.getElementById('fort-theme-settings')) return;
  if (!document.getElementById('fort-theme-panel-style')) {
    const st = document.createElement('style');
    st.id = 'fort-theme-panel-style';
    st.textContent = PANEL_CSS;
    document.head.append(st);
  }
  host.insertAdjacentHTML('beforeend', panel());
  const root = document.getElementById('fort-theme-settings');
  if (!able) for (const b of root.querySelectorAll('[data-fort-use]')) b.disabled = true;
  const tips = root.querySelector('#fort-theme-tips');
  const auto = root.querySelector('#fort-theme-autoupdate');
  tips.checked = settings.tooltips;
  auto.checked = settings.autoUpdate;
  const hud = root.querySelector('#fort-theme-hud'), snd = root.querySelector('#fort-theme-sound');
  hud.checked = settings.hud; snd.checked = sound.isOn();
  const cur = document.getElementById('fort-theme-cursor'), ico = document.getElementById('fort-theme-icon'); cur.checked = settings.cursor !== false; ico.value = settings.icon || 'auto';
  cur.addEventListener('change', () => { settings.cursor = cur.checked; ui.cursor?.set(cur.checked); ctx().saveSettingsDebounced(); }); ico.addEventListener('change', () => { settings.icon = ico.value; ui.badge?.show(); ctx().saveSettingsDebounced(); });
  hud.addEventListener('change', () => { settings.hud = hud.checked; document.documentElement.classList.toggle('fort-nohud', !hud.checked); ctx().saveSettingsDebounced(); });
  snd.addEventListener('change', () => sound.set(snd.checked));
  tips.addEventListener('change', () => { settings.tooltips = tips.checked; ctx().saveSettingsDebounced(); });
  auto.addEventListener('change', () => { settings.autoUpdate = auto.checked; ctx().saveSettingsDebounced(); });
  root.querySelector('#fort-theme-check').addEventListener('click', () => checkUpdate(true));
  for (const b of root.querySelectorAll('[data-fort-use]')) b.addEventListener('click', () => useTheme(b.dataset.fortUse).catch(fail));
  renderStatus();
  setUpdateStatus();
}
function fail(e) {
  console.error('[浮城主题]', e);
  toastr.error(String(e.message || e), '浮城主题');
}

// ── 第一次装好时问一句 ──────────────────────────────────
async function welcome() {
  if (wanted) return;
  const { Popup, POPUP_TYPE } = ctx();
  if (!able) { await new Popup(`<h3>当前酒馆版本过低</h3><p>${TOO_OLD}</p><p>旧版界面已添加至「用户设置 → UI 主题」列表。</p>`, POPUP_TYPE.TEXT, '', { okButton: '知道了' }).show(); return; }
  const popup = new Popup(
    `<h3>浮城主题已安装</h3><p>「浮城·夜」与「浮城·昼」已添加至「用户设置 → UI 主题」列表。是否立即启用？</p><p><small>启用前会自动保存当前界面，可随时换回。后续也可在「扩展 → 浮城主题」中切换。</small></p>`,
    POPUP_TYPE.TEXT, '', {
      okButton: false, cancelButton: '暂不启用',
      customButtons: [{ text: '启用浮城·夜（深色）', result: 2 }, { text: '启用浮城·昼（浅色）', result: 3 }],
    });
  const result = await popup.show();
  const v = result === 2 ? 'night' : result === 3 ? 'paper' : null;
  if (v) await useTheme(v);
}
// 从潮痕升级上来：按原来的深浅换成浮城，说一声，并留一个一键换回的按钮
async function moveIn(v) {
  await useTheme(v, { quiet: true });
  const back = hasTheme(settings.before) ? settings.before : TIDE[v];
  if (!hasTheme(back)) try { await importTheme(await fileJson(`themes/${TIDE[v]}.json`)); } catch (e) { console.warn('[浮城主题] 旧主题没能放回列表', e); }
  const { Popup, POPUP_TYPE, POPUP_RESULT } = ctx();
  const result = await new Popup(
    `<h3>潮痕主题已升级为浮城主题</h3><p>界面已全面更新，并按原来的深浅启用「${THEMES[v]}」。</p><p>旧版界面仍保留在「用户设置 → UI 主题」中，名称为「${back}」，可随时换回。</p>`,
    POPUP_TYPE.CONFIRM, '', { okButton: '继续使用', cancelButton: '换回旧版界面' }).show();
  if (result === POPUP_RESULT.NEGATIVE && hasTheme(back)) $('#themes').val(back).trigger('change');
}

// ── 启动 ────────────────────────────────────────────────
function whenReady(fn) {
  const { eventSource, eventTypes } = ctx();
  if (eventSource && eventTypes?.APP_READY) eventSource.once(eventTypes.APP_READY, fn);
  else setTimeout(fn, 3000);
}

function takeWant() {
  try { const v = sessionStorage.getItem(WANT); sessionStorage.removeItem(WANT); return v === 'auto' ? toneNow() : THEMES[v] ? v : null; } catch { return null; }
}
// 给别的扩展和脚本用的接口。换上、换下时，document 上会有 fort-theme-change 事件，detail.active 是现在用着的那一套
window.fortTheme = Object.freeze({
  version: VERSION,
  names: { ...THEMES },
  supported: able,                                                // 酒馆太老时是 false，use() 会直接报错
  get active() { return active; },                                // 'night' | 'paper' | null
  get settled() { return !asked && !moving; },                    // 刚装好时会先挂上样子、再正式换主题；这里是 true 才算全办妥
  use: (v = 'auto') => useTheme(v),                               // 换上；'auto' 按现在界面的深浅挑一套。原来的界面会自动另存
  off: () => leaveTheme(),                                        // 换回启用之前的那一套
});

(function start() {
  const all = ctx().extensionSettings, was = all.tide_theme;
  // 从潮痕升级上来的，原来关掉的开关照样关着
  all[NS] = Object.assign({}, DEFAULTS, !all[NS] && was ? { tooltips: was.tooltips !== false, autoUpdate: was.autoUpdate !== false, lastCheck: was.lastCheck || 0, welcomed: !!was.welcomed } : {}, all[NS]);
  settings = all[NS];
  document.documentElement.dataset.tideExt = VERSION;   // 早期压缩包里的「潮痕 · 悬停纸签」脚本看到这个就不再接管
  asked = takeWant();
  if (!settings.moved) moving = tideOf(customCssText());
  sync();                 // 尽早挂上样式，开机时少闪一下
  watchCustomCss();
  fortTooltips(window, () => !!active && settings.tooltips && !document.documentElement.classList.contains('fort-menu'));   // 系统菜单里，说明写在窗底那一行
  whenReady(async () => {
    mountPanel();
    try {
      const first = !settings.welcomed, from = moving, want = asked;
      await ensureThemes();
      if (!able) { Object.assign(settings, { welcomed: true }); moving = asked = null; sync(); renderStatus(); ctx().saveSettingsDebounced(); if (first && !from) await welcome(); return; }     // 不记“已经换过”：酒馆升级以后再换
      if (want) await useTheme(want);
      else if (from) { settings.moved = settings.welcomed = true; await moveIn(from); }
      Object.assign(settings, { moved: true, welcomed: true });
      moving = asked = null;
      sync();
      renderStatus();
      ctx().saveSettingsDebounced();
      if (first && !want && !from) await welcome();
    } catch (e) { moving = asked = null; sync(); fail(e); }
    finally { if (settings.autoUpdate && Date.now() - settings.lastCheck > CHECK_EVERY) setTimeout(() => checkUpdate(false), 8000); }
  });
})();
