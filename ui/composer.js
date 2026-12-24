// 输入栏：把酒馆那几枚很重的实心图标换成和圆钮同一套笔法的线描
import { BAR } from './icons.js';
const MAP = { options_button: 'menu', extensionsMenuButton: 'wand', send_but: 'send', mes_continue: 'cont', mes_impersonate: 'quill', mes_stop: 'stop' };
export function mountComposer(bin) {
  for (const [id, k] of Object.entries(MAP)) { const e = document.getElementById(id); if (!e || e.querySelector('.fort-ico')) continue; const host = id === 'mes_stop' ? e : e; host.insertAdjacentHTML('afterbegin', BAR[k]); const svg = host.firstElementChild; host.classList.add('fort-drawn'); bin.add(() => { svg.remove(); host.classList.remove('fort-drawn'); }); }
  return {};
}
