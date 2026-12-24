// 后台线程的入口：酒馆读文件、排版的时候主线程会卡住，世界画在这里就照样一帧不落。
import { runner } from './world-run.js';
const run = runner(m => postMessage(m)); onmessage = e => { run(e.data); if (e.data.t === 'end') close(); };
