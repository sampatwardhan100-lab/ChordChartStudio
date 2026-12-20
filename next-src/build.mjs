// Builds the fast /next copy of Chord Chart Studio from a single-file source (index.html style).
// usage: node build.mjs <source.html> <outDir> <swVersion>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as babel from '@babel/core';
import * as esbuild from 'esbuild';

const [src, out, ver] = process.argv.slice(2);
const html = fs.readFileSync(src, 'utf8');
const lines = html.split('\n');

const styleStart = lines.findIndex(l => l.trim() === '<style>');
const styleEnd = lines.findIndex((l, i) => i > styleStart && l.trim() === '</style>');
const css = lines.slice(styleStart + 1, styleEnd).join('\n');
const extraCssPath = path.join(path.dirname(new URL(import.meta.url).pathname), 'extra.css');
const cssAll = css + (fs.existsSync(extraCssPath) ? '\n' + fs.readFileSync(extraCssPath, 'utf8') : '');

const modStart = lines.findIndex(l => l.trim() === '<script type="module">');
const modEnd = lines.findIndex((l, i) => i > modStart && l.trim() === '</script>');
const fbSrc = lines.slice(modStart + 1, modEnd).join('\n');

const jsxStart = lines.findIndex(l => l.trim() === '<script type="text/babel">');
const jsxEnd = lines.findIndex((l, i) => i > jsxStart && l.trim() === '</script>');
const jsx = lines.slice(jsxStart + 1, jsxEnd).join('\n');

const t0 = Date.now();
const compiled = babel.transformSync(jsx, { presets: [['@babel/preset-react', { runtime: 'classic' }]], babelrc: false, configFile: false, compact: false }).code;
const appJs = (await esbuild.transform(compiled, { minify: true, target: 'es2020' })).code;
const fbJs = (await esbuild.transform(fbSrc, { minify: true, format: 'esm', target: 'es2020' })).code;

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'app.js'), appJs);
fs.writeFileSync(path.join(out, 'firebase.js'), fbJs);

// Tailwind: scan the compiled app for class names, add the app's own CSS.
const tmp = fs.mkdtempSync('/tmp/ccsb-');
fs.writeFileSync(path.join(tmp, 'scan.js'), compiled);
fs.writeFileSync(path.join(tmp, 'in.css'), '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n' + cssAll + '\n.shadow-xs{box-shadow:0 1px 2px 0 rgb(0 0 0/.05)}.shadow-2xs{box-shadow:0 1px rgb(0 0 0/.05)}.backdrop-blur-xs{-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}.ease-in-out{transition-timing-function:cubic-bezier(.4,0,.2,1)}\n');
fs.writeFileSync(path.join(tmp, 'tailwind.config.cjs'), `module.exports={content:[${JSON.stringify(path.join(tmp, 'scan.js'))}],theme:{extend:{}},plugins:[]};`);
execFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'node_modules/.bin/tailwindcss'), ['-c', path.join(tmp, 'tailwind.config.cjs'), '-i', path.join(tmp, 'in.css'), '-o', path.join(out, 'app.css'), '--minify'], { stdio: 'inherit' });

const sw = path.join(out, 'sw.js');
if (fs.existsSync(sw)) fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const V = '[^']*';/, `const V = '${ver}';`));
console.log('built', out, 'app.js', (appJs.length / 1024).toFixed(0) + 'KB', 'in', Date.now() - t0, 'ms');
