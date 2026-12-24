// “背景”页最上面多一排：主题自带的几处场景。“自动”时标题画面在观测厅、聊天在雾城；点某一处就一直用它。
// 下面酒馆原来的图片照常能选，点了哪张就换成哪张。
import { SCENES } from './world.js';
export function mountScenes(bin, opts, ui) {
  const tab = document.getElementById('bg_global_tab'), page = document.getElementById('Backgrounds'), W = ui.world; if (!tab || !page || !W) return null;
  const at = n => new URL(`../world/${n}${opts.day ? '-d' : ''}-s.webp`, import.meta.url).href, pic = (n, c = '') => `<i${c} style="background-image:url('${at(n)}')"></i>`, box = document.createElement('section'); box.id = 'fort-scenes'; box.setAttribute('aria-label', '浮城景色');
  box.innerHTML = `<h4>浮城景色</h4><div>${[['auto', '自动'], ...Object.entries(SCENES).map(([k, v]) => [k, v[0]])].map(([k, n]) => `<button type="button" data-s="${k}"${k === 'auto' ? ' title="标题画面使用观测厅，聊天界面使用雾城"' : ''}>${k === 'auto' ? pic('hall') + pic('city', ' class="half"') : pic(k)}<b>${n}</b></button>`).join('')}</div><h4>我的图片</h4>`; tab.prepend(bin.node(box));
  const draw = () => { for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.s === W.which)); page.classList.toggle('fort-own-off', W.which !== 'own'); }; W.changed = draw; draw(); bin.add(() => page.classList.remove('fort-own-off'));
  bin.on(box, 'click', e => { const b = e.target.closest('button'); if (b) { W.scene(b.dataset.s); draw(); } });
  // 点了自己的图片（包括本来就选中的那张）：换过去
  bin.on(page, 'click', e => { const t = e.target.closest('.bg_example'); if (!t || e.target.closest('.jg-button,.jg-menu,.mobile-only-menu-toggle,button') || page.classList.contains('bg-selection-mode')) return; setTimeout(() => { if (W.which !== 'own') { W.scene('own'); draw(); } }, 60); });
  return { draw };
}
