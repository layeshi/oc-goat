// Bundle the common client into the offline file without adding external assets.
import { readFileSync, writeFileSync } from 'node:fs';
const file = new URL('../3d.html', import.meta.url);
const original = readFileSync(file, 'utf8');
let html = original;
for (const [tag, files, anchor] of [
  ['style', ['home.css', 'coach.css'], '</head>'],
  ['script', ['store.js', 'runtime.js', 'home.js', 'coach.js'], '</body>'],
]) {
  const a = '<!-- TRAINING ' + tag + ' -->',
    b = '<!-- END TRAINING ' + tag + ' -->';
  const section = [
    a,
    ...files.map((name) => {
      let src = readFileSync(new URL('../training/' + name, import.meta.url), 'utf8');
      if (name === 'home.css') {
        const orbit = readFileSync(new URL('../training/login-orbit-hd.webp', import.meta.url), 'base64');
        src = src.replace('url("login-orbit-hd.webp")', () => 'url("data:image/webp;base64,' + orbit + '")');
      }
      if (src.toLowerCase().includes('</' + tag)) throw Error('内嵌内容包含结束标签 ' + name);
      return '<' + tag + ' data-training="' + name + '">\n' + src + '\n</' + tag + '>';
    }),
    b,
  ].join('\n');
  if (html.includes(a)) {
    if (!html.includes(b)) throw Error('缺少训练模块结束标记');
    html = html.slice(0, html.indexOf(a)) + section + html.slice(html.indexOf(b) + b.length);
  } else html = html.replace(anchor, () => section + '\n' + anchor);
}
if (process.argv.includes('--check')) {
  if (original !== html) throw Error('请先运行 node scripts/sync-training.mjs');
} else writeFileSync(file, html);
