// 进入一局：碎片聚成聊天窗，名字先在空窗里单独亮相，散去之后正文才铺开。
// 按任意键、点一下、滚一下都会直接跳到正文，不让人等。
import { calm } from './motion.js';
import { form, sound } from '../shared/fx.js';

export function mountArrive(bin, opts, ui) {
  const root = document.documentElement, chat = document.getElementById('chat'), sheld = document.getElementById('sheld'); if (!chat || !sheld) return null;
  let finish = null, held = 0, due = 0;
  // 存档还在读的那一小会儿，聊天窗先不露面，免得闪出一扇空窗。一直没打开（文件坏了、被删了）就回到标题画面
  function hold(flight) { if (calm()) return; due = flight && !ui.world?.flat ? performance.now() + 1020 : 0; root.classList.add('fort-hold'); clearTimeout(held); held = setTimeout(() => { free(); if (chat.querySelector(':scope>.welcomePanel')) ui.home?.build(); }, 2600); }
  function free() { clearTimeout(held); root.classList.remove('fort-hold'); }
  // 镜头还在穿门的时候，窗先不出来：等冲过去了再从碎片里聚起来
  function play(g) {
    const wait = due - performance.now(); due = 0; if (g && !calm() && wait > 30) { finish?.(true); clearTimeout(held); held = setTimeout(() => play(g), wait); return; }
    finish?.(true); free(); if (!g || calm()) return;
    const from = { x: innerWidth / 2, y: innerHeight * .5 }, glass = [document.getElementById('fort-title'), chat, document.getElementById('send_form'), ...document.querySelectorAll('.fort-hud .fort-win')].filter(e => e && e.getBoundingClientRect().width > 9), at = glass.map(e => e.getBoundingClientRect());
    glass.forEach((e, i) => { e.style.setProperty('--wx', from.x - at[i].left + 'px'); e.style.setProperty('--wy', from.y - at[i].top + 'px'); });
    const s = sheld.getBoundingClientRect(), f = document.getElementById('send_form')?.getBoundingClientRect(), huds = [...document.querySelectorAll('.fort-hud .fort-win')].map(e => e.getBoundingClientRect()).filter(r => r.width > 9), box = r => [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]], c = chat.getBoundingClientRect(), t = document.getElementById('fort-title')?.getBoundingClientRect();
    root.classList.add('fort-arrive'); sound.play('gather');
    form.play({ panes: [box({ left: s.left, right: s.right, top: t?.height ? t.top : c.top, bottom: c.bottom }), ...(f ? [box(f)] : []), ...huds.map(box)], from, cell: 78, pace: 1.12, light: opts.day, hoop: opts.day ? [222, 138, 14] : [240, 176, 83] });
    // 名字
    const e = document.createElement('div'); e.id = 'fort-enter'; e.innerHTML = '<i></i><b></b><span></span><i></i>'; e.children[1].textContent = g.name; e.children[2].textContent = g.floors > 1 ? '第 ' + (g.floors - 1) + ' 楼' : '新的故事'; e.style.left = c.left + 'px'; e.style.width = c.width + 'px'; e.style.top = c.top + c.height / 2 + 'px'; document.body.append(bin.node(e));
    const [a, name, sub, z] = e.children, E = 'cubic-bezier(.22,1,.36,1)', o = { fill: 'both', easing: E };
    for (const l of [a, z]) l.animate([{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'none', opacity: 1 }], { ...o, duration: 520, delay: 200 }); name.animate([{ opacity: 0, letterSpacing: '.6em', textIndent: '.6em', filter: 'blur(10px)' }, { opacity: 1, letterSpacing: '.2em', textIndent: '.2em', filter: 'blur(0)' }], { ...o, duration: 620, delay: 220 }); sub.animate([{ opacity: 0 }, { opacity: 1 }], { ...o, duration: 320, delay: 420 });
    // 收场：名字往上散去，正文从上到下一层一层落进来
    let over = false; const timer = setTimeout(() => finish?.(), 1080); finish = now => {
      if (over) return; over = true; finish = null; clearTimeout(timer); for (const [t, fn] of skip) removeEventListener(t, fn, true); if (now) form.stop(); root.classList.remove('fort-arrive'); for (const x of glass) { x.style.removeProperty('--wx'); x.style.removeProperty('--wy'); }
      e.animate([{ opacity: 1, transform: 'translateY(-50%)', filter: 'blur(0)' }, { opacity: 0, transform: 'translateY(calc(-50% - 26px))', filter: 'blur(7px)' }], { duration: now ? 120 : 300, easing: 'ease-in', fill: 'both' }).finished.then(() => e.remove(), () => {}); if (now) return;
      const top = c.top, end = c.bottom; let n = 0; for (const m of chat.querySelectorAll(':scope>.mes')) { const r = m.getBoundingClientRect(); if (r.bottom < top || r.top > end) continue; m.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 90 + 70 * n++, easing: E, fill: 'backwards' }); }
    };
    const skip = ['pointerdown', 'keydown', 'wheel'].map(t => [t, () => finish?.(true)]); setTimeout(() => { if (!over) for (const [t, fn] of skip) addEventListener(t, fn, { capture: true, passive: true }); }, 120);
  }
  bin.add(() => { finish?.(true); free(); root.classList.remove('fort-arrive'); });
  return { play, hold, free };
}
