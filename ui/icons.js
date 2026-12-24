// 顶栏九枚、输入栏六枚图标。形状沿用酒馆原来的意思（滑杆、插头、字母 A、书、齿轮、画框、方块、衣架、人像），
// 分两种颜色：主体是墨线，会动的那一小块是铜（class="k"）。
const w = (n, s) => `<svg class="fort-ico i-${n}" viewBox="0 0 32 32" aria-hidden="true">${s}</svg>`;
const p = (d, c = '') => `<path d="${d}"${c ? ` class="${c}"` : ''}/>`;
const box = (x, y, c, s = 5.4) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" class="${c}"/>`;
export const NAV = {
  sliders: w('sliders', p('M4 8.5H28M4 16H28M4 23.5H28') + box(9, 5.8, 'k f a') + box(18.6, 13.3, 'k f b') + box(6.6, 20.8, 'k f c')),
  plug: w('plug', `<g class="g">${p('M8 10.5H24V15Q24 22.5 16 22.5Q8 22.5 8 15Z')}${p('M16 22.5V29')}${p('M12 4V10.5M20 4V10.5', 'k')}</g>`),
  format: w('format', p('M7.4 23 16 4.6 24.6 23') + p('M10.7 16.4H21.3', 'bar') + p('M4 27.8H28', 'k base')),
  book: w('book', p('M16 27.5Q9.4 22.8 3 24.6V6.4Q10 4.6 16 10Q22 4.6 29 6.4V24.6Q22.6 22.8 16 27.5V10') + p('M7 11.6 12 13.4M7 16.6 12 18.4', 'k l') + p('M20 13.4 25 11.6M20 18.4 25 16.6', 'k r') + p('M16 10Q22 4.6 29 6.4V24.6Q22.6 22.8 16 27.5Z', 'leaf')),
  gear: w('gear', `<g class="g">${p('M16 6.8A9.2 9.2 0 1 0 16.01 6.8M16 2.8V6.8M16 25.2V29.2M2.8 16H6.8M25.2 16H29.2M6.66 6.66 9.5 9.5M22.5 22.5 25.34 25.34M6.66 25.34 9.5 22.5M22.5 9.5 25.34 6.66')}</g>` + p('M16 12.2A3.8 3.8 0 1 0 16.01 12.2', 'k')),
  scene: w('scene', `<clipPath id="fort-sky"><path d="M3 6H29V19H3Z"/></clipPath>` + p('M3 6H29V26H3ZM3 19H29M8 22.6H24') + `<g clip-path="url(#fort-sky)">${p('M10.4 19A5.6 5.6 0 0 1 21.6 19A5.6 5.6 0 0 1 10.4 19', 'k sun')}</g>`),
  modules: w('modules', p('M5 5H14V14H5Z', 'a') + p('M18 5H27V14H18Z', 'b') + p('M5 18H14V27H5Z', 'c') + p('M22.5 17.6V27.4M17.6 22.5H27.4', 'k plus')),
  persona: w('persona', `<g class="g">${p('M16 10.4C16 7.6 20 8.4 20 5.4 20 1.6 12 1.6 12 5.4', 'k')}${p('M16 10.4 2.6 21Q.8 24 4 24H28Q31.2 24 29.4 21Z')}${p('M10.4 15.6Q16 19.4 21.6 15.6')}</g>`),
  people: w('people', `<g class="g">${p('M12 20V18C5.4 10.4 10 4 16 4S26.6 10.4 20 18V20')}</g>` + p('M4 28Q4.4 22.6 12 20L16 24.6 20 20Q27.6 22.6 28 28Z') + p('M9.4 28H22.6', 'k')),
};
export const BAR = {
  menu: w('menu', p('M5 9H27', 'a') + p('M5 16H20', 'k b') + p('M5 23H27', 'c')),
  wand: w('wand', p('M5 27 18.6 13.4') + `<path class="k f star" d="M23 3Q23.7 8.3 29 9 23.7 9.7 23 15 22.3 9.7 17 9 22.3 8.3 23 3Z"/>`),
  send: w('send', `<g class="g">${p('M2.6 14 29 3 20 29 14 18ZM14 18 29 3')}</g>`),
  cont: w('cont', p('M3 16H22M15.4 9.4 22 16 15.4 22.6', 'g') + p('M28 7V25', 'k')),
  quill: w('quill', p('M6 26 8 19 22 5 27 10 13 24ZM18 9 23 14', 'g') + p('M4 29H28', 'k')),
  stop: w('stop', `<rect x="8.5" y="8.5" width="15" height="15" class="f"/>`),
};
