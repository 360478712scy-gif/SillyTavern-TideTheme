// 从一条消息的原文里，取出给人看的那几句：标题画面的存档预览、还没载入页面的老楼层都用它。
// 思维链、变量更新、选项、时间栏这些是给程序或界面看的，整块去掉；去完什么都不剩的，退一步，只去思维链和代码
const block = names => new RegExp(`<(${names})\\b[^>]*>[\\s\\S]*?(?:<\\/\\1\\s*>|$)`, 'gi');
const MIND = block('think|thinking|thought|cot|reasoning|style|script'), DATA = block('draft|init_?data|initvar|updatevariable|jsonpatch|analysis|options?|choices|clock|scene_time|status\\w*|head|title|select|button|textarea');
const bare = t => t.replace(/```[\s\S]*?(?:```|$)|<!--[\s\S]*?(?:-->|$)|<[^>]*>|[*_#>`~|]/g, ' ').replace(/\s+/g, ' ').trim();
export function prose(text) {
  let t = String(text || '').slice(0, 40000).replace(MIND, ' ');
  t = t.replace(/^[\s\S]*<\/(?:think|thinking|thought|cot|reasoning)\s*>/i, ' ');      // 开头那个 <think> 有时写在提示词里，回复里只剩收尾的一半：它前面的都是思维链
  return bare(t.replace(DATA, ' ')) || bare(t);
}
