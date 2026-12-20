// Makes the single-file app (like the old index.html): src/shell.html + src/app.jsx + src/extra.css.
// usage: node src/mk.mjs <out.html>
// The result runs as-is in a browser (slow start, compiles in the page) and is what the Android build uses.
import fs from 'node:fs';
import path from 'node:path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2];
const L = fs.readFileSync(path.join(dir, 'shell.html'), 'utf8').split('\n');
const a = L.findIndex(l => l.trim() === '<script type="text/babel">');
const b = L.findIndex((l, i) => i > a && l.trim() === '</script>');
const s = L.findIndex(l => l.trim() === '<style>');
const se = L.findIndex((l, i) => i > s && l.trim() === '</style>');
if (a < 0 || b < 0 || s < 0 || se < 0) throw new Error('shell.html markers not found');
const jsx = fs.readFileSync(path.join(dir, 'app.jsx'), 'utf8').replace(/\n$/, '');
const extra = fs.readFileSync(path.join(dir, 'extra.css'), 'utf8').replace(/\n$/, '');
fs.writeFileSync(out, [...L.slice(0, se), extra, ...L.slice(se, a + 1), jsx, ...L.slice(b)].join('\n'));
console.log('wrote', out);
