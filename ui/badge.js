// 标签页图标：酒馆的标志换上限定配色，形状不动。换走主题时还回去。
export const ICONS = { night: '夜航', day: '晴空', dusk: '暮色', neon: '霓虹' };
export function mountBadge(bin, opts) {
  const old = document.querySelector('link[rel~=icon]'), was = old?.getAttribute('href'), type = old?.getAttribute('type'), link = old || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'icon' }));
  const show = () => { const k = ICONS[opts.settings?.icon] ? opts.settings.icon : opts.day ? 'day' : 'night'; link.type = 'image/svg+xml'; link.href = new URL(`../icons/${k}.svg`, import.meta.url).href; }; show();
  bin.add(() => { if (!old) return link.remove(); if (type) link.type = type; else link.removeAttribute('type'); link.setAttribute('href', was || 'favicon.ico'); });
  return { show };
}
