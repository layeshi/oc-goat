import { readFileSync, writeFileSync } from 'node:fs';
const file = (name) => new URL('../' + name, import.meta.url);
const read = (name) => readFileSync(file(name), 'utf8');
const src = read('3d.html'),
  a = '<!-- ORBIT-LAB -->',
  b = '<!-- END ORBIT-LAB -->';
const content = [
  a,
  read('planning/studio.html'),
  '<script>',
  ';(()=>{',
  read('planning/kernel.mjs').replace('export const OrbitLab', 'const OrbitLab'),
  ';',
  read('planning/studio.js'),
  '})();',
  '</script>',
  b,
].join('\n');
const out = src.includes(a)
  ? src.slice(0, src.indexOf(a)) + content + src.slice(src.indexOf(b) + b.length)
  : src.replace('</body>', () => content + '\n</body>');
if (process.argv.includes('--check')) {
  if (src !== out) throw Error('请同步离线综合任务模块');
} else writeFileSync(file('3d.html'), out);
