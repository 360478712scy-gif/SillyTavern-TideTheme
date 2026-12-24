// 剧情塔：一座倒挂的玻璃塔，聊了多少层，它就有多少层，越聊越长。写得越长的那层越宽；你说的镶琥珀色的边，对方说的是玻璃色。
// 正在读的那一层像抽屉一样滑出来，用一根细线连到旁边列表里的那一行。鼠标在塔上移动，经过哪层哪层就滑出来、列表跟着翻过去，点一下就到；几百层也能一眼看到头。
import { Spring, calm, clamp, sleep, wake } from './motion.js';
import { sound } from '../shared/fx.js';

const GAP = 13, OPEN = 13, X = 32, PAD = 24, SLIDE = 10;
export function mountTower(bin, host, { day, jump, probe: tell, aim }) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.className = 'shaft'; cv.setAttribute('aria-hidden', 'true'); host.append(cv); host.tabIndex = 0; host.setAttribute('role', 'slider'); host.setAttribute('aria-orientation', 'vertical'); host.setAttribute('aria-label', '剧情楼层'); host.setAttribute('aria-valuemin', '0');
  let floors = [], here = 0, probe = null, w = 0, h = 0, dpr = 1, wide = 1, talking = 0, born = -1, grow = 1, seen = -1; const c = new Spring(0, 210, 27);
  const C = day ? { glass: '70,130,165', rim: '52,104,136', me: '232,136,20', on: '243,154,31', axis: 'rgba(40,90,120,.34)', top: .15, side: .26, line: .50 } : { glass: '127,206,220', rim: '176,226,234', me: '240,176,83', on: '240,176,83', axis: 'rgba(150,200,210,.30)', top: .10, side: .20, line: .52 };
  function size() { const r = host.getBoundingClientRect(), W = host.clientWidth, H = host.clientHeight; if (!W || !H) return; dpr = Math.min(3, (devicePixelRatio || 1) * (r.width ? 1 : 1)); w = W; h = H; cv.width = Math.round((w + 30) * dpr); cv.height = Math.round(h * dpr); wake(frame); }
  // 第 i 层落在哪儿：从上往下等距叠着，亮着的那一层上下各让出一条缝
  function map() {
    const n = floors.length, k = c.v / 100, s = n > 1 ? Math.min(GAP, (h - PAD * 2 - OPEN * 2 - 14) / (n - 1)) : 0, ajar = d => { const x = clamp(d + 1, 0, 2) / 2; return x * x * (3 - 2 * x); };
    return { k, s, y: i => PAD + 8 + s * i + OPEN * 2 * ajar(i - k), at: y => clamp((y - PAD - 8 - OPEN) / Math.max(1, s), 0, n - 1) };
  }
  const size6 = f => (f.me ? 12 : 15) + 8 * Math.sqrt(Math.min(1, f.len / wide));
  // 一片：六角的薄玻璃，从斜上方看下去。先画朝我们这边的侧面，再画面
  function plate(x, y, r, turn, th, f, k, on) {
    const pts = []; for (let i = 0; i < 6; i++) { const a = turn + i * Math.PI / 3; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * .34]); } const col = on ? C.on : f.me ? C.me : C.glass, rim = on ? C.on : f.me ? C.me : C.rim; if (f.off) k *= .42;
    if (th > .8) for (let i = 0; i < 6; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 6]; if ((ay + by) / 2 <= y) continue; const lit = .55 + .45 * Math.abs(bx - ax) / r; g.fillStyle = `rgba(${col},${(on ? .62 : C.side) * k * lit})`; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(bx, by + th); g.lineTo(ax, ay + th); g.closePath(); g.fill(); }
    g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fillStyle = `rgba(${col},${(on ? .94 : C.top) * k})`; g.fill(); g.lineWidth = on ? 1.3 : th > .8 ? 1 : .7; g.strokeStyle = `rgba(${rim},${(on ? 1 : C.line * (th > .8 ? 1 : .55)) * k})`; g.stroke();
  }
  function frame(dt) {
    if (!host.clientHeight) return false; if (host.clientHeight !== h) size(); const more = c.step(dt); if (grow < 1) grow = Math.min(1, grow + dt / .7); const n = floors.length, M = map(), t = performance.now() / 1000; g.setTransform(dpr, 0, 0, dpr, 30 * dpr, 0); g.clearRect(-30, 0, w + 30, h); if (!n) return false;
    // 塔顶的挂环和正中的光轴
    const yEnd = M.y(n - 1), on = clamp(Math.round(M.k), 0, n - 1), th = clamp(M.s * .42, 0, 5); g.fillStyle = C.axis; g.fillRect(X - .5, 0, 1, yEnd + 20); g.globalAlpha = .4; g.fillRect(X - .5, yEnd + 20, 1, Math.max(0, h - yEnd - 34)); g.globalAlpha = 1; g.strokeStyle = C.axis; g.lineWidth = 1; for (const r of [10, 15]) { g.beginPath(); g.ellipse(X, PAD - 8, r, r * .34, 0, 0, Math.PI * 2); g.stroke(); }
    // 从最底下往上画：上面的压着下面的。太密的时候隔几层画一片
    const skip = Math.max(1, Math.round(1.9 / Math.max(.05, M.s)));
    for (let i = n - 1; i >= 0; i--) { const f = floors[i]; if (i % skip && Math.abs(i - on) > 1 && !f.mark) continue; const out = clamp(1 - Math.abs(i - M.k), 0, 1), e = out * out * (3 - 2 * out), z = i === born ? 1 - Math.pow(1 - grow, 3) : 1, y = M.y(i) + (1 - z) * 34, r = size6(f) * (1 + .12 * e), x = X + SLIDE * e, k = (.62 + .38 * clamp(1 - Math.abs(i - M.k) / 9, 0, 1)) * z; plate(x, y, r, i * .105 + .3 + (1 - z) * 2.6, th + 2.6 * e, f, k, i === on && out > .4); if (f.mark || f.way) { g.save(); g.translate(X - r - 7, y); g.rotate(Math.PI / 4); g.fillStyle = `rgba(${f.mark ? C.me : C.rim},.95)`; g.fillRect(-2.5, -2.5, 5, 5); g.restore(); } }
    // 正在写：下一层的轮廓在最底下一笔一笔描出来
    if (talking) { const y = yEnd + 20, a = (t * 1.3) % 1, R = 23; g.strokeStyle = `rgba(${C.on},${1 - a * .55})`; g.lineWidth = 1.5; g.beginPath(); for (let u = 0; u <= 6 * a + .001; u += .2) { const s = Math.min(u, 6 * a), q = Math.floor(s), v = s - q, A = t * .4 + q * Math.PI / 3, B = A + Math.PI / 3, x = X + (Math.cos(A) * (1 - v) + Math.cos(B) * v) * R, yy = y + (Math.sin(A) * (1 - v) + Math.sin(B) * v) * R * .34; u ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); const q = (t * .6) % 1; g.fillStyle = `rgba(${C.on},.95)`; g.fillRect(X - 1, PAD + (y - PAD) * q - 10, 2, 20); }
    // 细线：从滑出来的那片连到列表里的那一行
    const f = floors[on], y = M.y(on), ty = aim?.(f.id), x0 = X + SLIDE + size6(f) * 1.12 + 3; if (ty != null) { g.strokeStyle = `rgba(${C.on},.85)`; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y); g.lineTo(Math.max(x0 + 2, w - 7), y); g.lineTo(w, ty); g.stroke(); g.fillStyle = `rgba(${C.on},1)`; g.fillRect(w - 3, ty - 1.5, 3, 3); } if (on !== seen) { seen = on; host.setAttribute('aria-valuenow', f.id); host.setAttribute('aria-valuetext', `第 ${f.id} 楼，${f.name}`); if (probe != null) tell?.(f); }
    return more || grow < 1 || talking > 0;
  }
  const to = (i, quick) => { const v = clamp(i, 0, Math.max(0, floors.length - 1)) * 100; if (quick || calm()) c.jump(v); else c.to = v; wake(frame); };
  // 手底下那一层撑开。扫过一层轻轻响一粒
  let tick = 0; const scale = () => { const r = host.getBoundingClientRect(); return [r.top, r.height / host.clientHeight || 1]; };
  let still = null; bin.on(host, 'pointermove', e => { if (floors.length < 2) return; if (still) { if (Math.hypot(e.clientX - still[0], e.clientY - still[1]) < 14) return; still = null; } const [top, k] = scale(), v = map().at((e.clientY - top) / k), n = Math.round(v); if (probe != null && n !== tick) sound.play('step', n / floors.length); tick = n; probe = v; host.classList.add('probe'); to(v); }, { passive: true });
  bin.on(host, 'pointerleave', () => { still = null; probe = null; seen = -1; host.classList.remove('probe'); tell?.(null); to(here); }); const go = () => { const i = Math.round(probe ?? here); if (!floors[i]) return; probe = null; seen = -1; host.classList.remove('probe'); jump(floors[i], i); }; bin.on(host, 'click', go);
  bin.on(host, 'wheel', e => { e.preventDefault(); const i = clamp(Math.round(probe ?? here) + Math.sign(e.deltaY), 0, floors.length - 1); if (performance.now() - tick2 < 70) return; tick2 = performance.now(); still = [e.clientX, e.clientY]; probe = i; to(i); sound.play('step', i / floors.length); }, { passive: false }); let tick2 = 0;
  bin.on(host, 'keydown', e => { const v = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[e.key], all = floors.length - 1; if (v || e.key === 'Home' || e.key === 'End') { e.preventDefault(); e.stopPropagation(); probe = e.key === 'Home' ? 0 : e.key === 'End' ? all : clamp(Math.round(probe ?? here) + v, 0, all); to(probe); sound.play('step', probe / all); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(); } }); bin.on(host, 'blur', () => { if (!host.matches(':hover')) { probe = null; tell?.(null); to(here); } });
  bin.observe(new ResizeObserver(size), [host]); bin.add(() => sleep(frame)); size();
  return {
    // 楼层数据换了。多出来一层，就在最底下盖一片新的
    set(l, chat) { const more = floors.length && l.length === floors.length + 1 && chat; floors = l; const s = l.map(f => f.len).sort((a, b) => a - b); wide = Math.max(200, s[Math.floor(s.length * .92)] || 200); host.setAttribute('aria-valuemax', String(l.at(-1)?.id ?? 0)); if (more && !calm()) { born = l.length - 1; grow = 0; } else if (!chat) born = -1; wake(frame); },
    read(v, quick) { here = v; if (probe == null) to(v, quick); }, talk(v) { talking = v ? 1 : 0; wake(frame); }, draw() { wake(frame); }, get hot() { return probe != null; }
  };
}
