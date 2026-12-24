// 浮城界面的总开关：选了浮城主题就 start()，换成别的主题就 stop()，来去都干干净净。
import { Bin } from './motion.js';
import { mountWorld } from './world.js';
import { mountDive } from './dive.js';
import { mountMenu } from './menu.js';
import { mountChat } from './chat.js';
import { mountComposer } from './composer.js';
import { mountHud } from './hud.js';
import { mountLibrary } from './library.js';
import { mountHome } from './home.js';
import { mountPopups } from './popups.js';
import { mountArrive } from './arrive.js';
import { mountFind } from './find.js';
import { mountPlain } from './plain.js';
import { mountQuick } from './quick.js';
import { mountScenes } from './scenes.js';
import { mountCursor } from './cursor.js';
import { mountBadge } from './badge.js';
import { form, sound } from '../shared/fx.js';

let bin = null;
export const ui = {};
export function start(opts = {}) {
  if (bin) return;
  bin = new Bin();
  document.documentElement.classList.toggle('light-ink', !!opts.day); if ('currentCSSZoom' in Element.prototype && /Chrome\//.test(navigator.userAgent) && devicePixelRatio < 2.1) { document.documentElement.classList.add('fort-crisp'); bin.add(() => document.documentElement.classList.remove('fort-crisp')); } bin.add(() => document.documentElement.classList.remove('light-ink'));
  bin.add(() => sound.end()); bin.add(form.start({ near: '#top-settings-holder .drawer-toggle' })); document.documentElement.classList.toggle('fort-nohud', opts.settings?.hud === false); bin.add(() => document.documentElement.classList.remove('fort-nohud'));
  const parts = { world: mountWorld, dive: mountDive, menu: mountMenu, composer: mountComposer, chat: mountChat, hud: mountHud, arrive: mountArrive, library: mountLibrary, home: mountHome, popups: mountPopups, find: mountFind, quick: mountQuick, scenes: mountScenes, plain: mountPlain, cursor: mountCursor, badge: mountBadge };
  for (const [k, fn] of Object.entries(parts)) {
    try { ui[k] = fn(bin, opts, ui); } catch (e) { console.error(`[浮城主题] ${k} 没装上，其余部分照常`, e); }
  }
}
export function stop() { bin?.empty(); bin = null; for (const k of Object.keys(ui)) delete ui[k]; }
export const running = () => !!bin;
