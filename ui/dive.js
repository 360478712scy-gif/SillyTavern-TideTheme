// 潜入：打开酒馆时的加载画面。身后是飞行的光柱（world-dive.js 画），这里管正中的标志和五样感官的校准。
// 五样都对应真事：视觉＝场景就绪，听觉＝音效就绪，触觉＝界面装好，记忆＝角色和存档读完，语言＝模型连上。全亮了就冲过去。
import { calm } from './motion.js';
import { sound } from '../shared/fx.js';

const I = s => `<svg viewBox="0 0 32 32" aria-hidden="true">${s}</svg>`, P = d => `<path d="${d}"/>`;
const SENSE = [
  ['eye', '视觉', I(P('M3.5 16Q16 5 28.5 16Q16 27 3.5 16Z') + '<circle cx="16" cy="16" r="4"/>')],
  ['ear', '听觉', I(P('M5.5 13.5V18.5M10.7 9.5V22.5M16 5V27M21.3 9.5V22.5M26.5 13.5V18.5'))],
  ['hand', '触觉', I('<circle cx="16" cy="17" r="2.6" class="f"/>' + P('M10.7 22.3A7.5 7.5 0 1 1 21.3 22.3M6.8 26.2A13 13 0 1 1 25.2 26.2'))],
  ['mind', '记忆', I(P('M11 4H21L27 10V22L21 28H11L5 22V10ZM11 4 12.6 9H19.4L21 4M27 10 22.4 12.4V19.6L27 22M21 28 19.4 23H12.6L11 28M5 22 9.6 19.6V12.4L5 10'))],
  ['voice', '语言', I(P('M4.5 6H27.5V21.5H15.5L9 27V21.5H4.5ZM10 11.5H22M10 16H18'))]
];
export function mountDive(bin, opts, ui) {
  const root = document.documentElement, sea = document.getElementById('preloader'), card = document.querySelector('#loader.splash-screen'); let lift; const open = new Promise(r => { lift = r; });
  // 不是开机（比如中途换成这套主题）：不播，也不等
  if (!sea || !card || !ui.world) { lift(); return { open, playing: false }; }
  const me = { open, playing: true }, ctx = () => SillyTavern.getContext(), { eventSource: es, eventTypes: ev } = ctx(), box = document.createElement('div'); box.id = 'fort-dive'; if (opts.day) box.className = 'day';
  box.innerHTML = `<div class="core"><i></i><b class="logo"></b></div><ol>${SENSE.map(([k, n, s]) => `<li data-s="${k}">${s}<b>${n}</b><em></em></li>`).join('')}</ol><p role="status"><span>正在同步感官</span></p>`;
  document.body.append(bin.node(box)); root.classList.add('fort-diving'); const say = box.querySelector('p span'), li = k => box.querySelector(`[data-s="${k}"]`);
  let over = false, up = 0, ready = false, wait = 0; const got = new Set(), line = []; ui.world.ready.then(ok => { if (!ok || over || calm()) return; ui.world.go('dive', { do: 'start' }); box.classList.add('live'); });
  // 一样一样亮：就算同时就绪，也隔一小拍，看得清、听得清
  function ok(k, word = '正常') { if (got.has(k) || over) return; got.add(k); line.push([k, word]); pump(); }
  function pump() { if (wait || !line.length || over) return; const [k, word] = line.shift(), e = li(k); e.classList.add('on'); if (word !== '正常') e.classList.add('off'); e.querySelector('em').textContent = word; up++; sound.play('sense', up / SENSE.length); ui.world.go('dive', { do: 'progress', p: up / SENSE.length }); wait = setTimeout(() => { wait = 0; if (line.length) pump(); else done(); }, 170); }
  function done() { if (over || up < SENSE.length || !ready) return; say.textContent = '同步完成'; setTimeout(launch, 260); }
  function launch() {
    if (over) return; over = true; sea.remove(); if (ui.world.flat || calm()) return land(); box.classList.add('go'); sound.play('dive'); const t = setTimeout(land, 3200);
    const a = ui.world.on('open', () => { a(); lift(); }), b = ui.world.on('landed', () => { b(); clearTimeout(t); land(); }); ui.world.go('dive', { do: 'go' });
  }
  let landed = false; function land() { if (landed) return; landed = true; over = true; lift(); sea.remove(); ui.world.go('dive', { do: 'skip' }); root.classList.remove('fort-diving'); me.playing = false; box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm() || ui.world.flat ? 420 : 160, fill: 'both' }).finished.then(() => box.remove(), () => box.remove()); for (const [k, fn] of skip) removeEventListener(k, fn, true); }
  // 酒馆的 once 会在里面包一层，摘不掉，所以自己包
  const once = (n, fn) => { if (!n) return; const f = () => { es.removeListener(n, f); fn(); }; es.on(n, f); bin.add(() => es.removeListener(n, f)); };
  ui.world.once('plate').then(() => ok('eye')); setTimeout(() => ok('ear'), 60); once(ev.APP_INITIALIZED, () => ok('hand')); let poll = setInterval(() => { if (ctx().characters?.length) { clearInterval(poll); ok('mind'); } }, 80);
  const linked = () => { const s = ctx().onlineStatus; return s && s !== 'no_connection'; }, tongue = () => { if (linked()) ok('voice'); }; for (const n of ['ONLINE_STATUS_CHANGED']) if (ev[n]) { es.on(ev[n], tongue); bin.add(() => es.removeListener(ev[n], tongue)); }
  once(ev.APP_READY, () => { ready = true; ok('eye'); ok('hand'); clearInterval(poll); ok('mind'); tongue(); if (!wait && !line.length) done(); setTimeout(() => ok('voice', '未连接'), 900); setTimeout(() => { if (!over) launch(); }, 5000); setTimeout(() => { if (!landed) for (const [k, fn] of skip) addEventListener(k, fn, true); }, 200); });
  // 都读完了还在飞的时候，点一下或按任意键直接到
  const skip = ['pointerdown', 'keydown'].map(k => [k, e => { if (e.key === 'F5' || e.metaKey || e.ctrlKey) return; e.preventDefault(); e.stopPropagation(); land(); }]);
  bin.add(() => { over = true; clearInterval(poll); clearTimeout(wait); land(); }); setTimeout(() => { if (!landed) land(); }, 45000);
  return me;
}
