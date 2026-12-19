// Splice next-src JSX into a copy of root index.html, then build.
import fs from 'node:fs';
const [root, jsxFile, outHtml] = process.argv.slice(2);
const L = fs.readFileSync(root, 'utf8').split('\n');
const a = L.findIndex(l => l.trim() === '<script type="text/babel">');
const b = L.findIndex((l, i) => i > a && l.trim() === '</script>');
const jsx = fs.readFileSync(jsxFile, 'utf8').replace(/\n$/, '');
fs.writeFileSync(outHtml, [...L.slice(0, a + 1), jsx, ...L.slice(b)].join('\n'));
