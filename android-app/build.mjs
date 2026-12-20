// Turns ccs.html (the single-file app made by src/mk.mjs) into a self-contained, offline www/ folder.
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { build, transform } from 'esbuild';

const OUT = 'www';
const nm = 'node_modules';
let html = await readFile('ccs.html', 'utf8');

const fb = html.match(/<script type="module">([\s\S]*?)<\/script>/);
const app = html.match(/<script type="text\/babel">([\s\S]*?)<\/script>/);
if (!fb || !app) throw new Error('Could not find the Firebase module script or the text/babel script in ccs.html');

await rm(OUT, { recursive: true, force: true });
await rm('build', { recursive: true, force: true });
await mkdir(`${OUT}/vendor/fa`, { recursive: true });
await mkdir('build', { recursive: true });

// 1. Firebase: swap CDN URLs for the npm package and bundle as a classic script
const fbCode = fb[1].replace(/"https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-(app|auth|firestore)\.js"/g, '"firebase/$1"');
await writeFile('build/firebase-init.js', fbCode);
await build({ entryPoints: ['build/firebase-init.js'], bundle: true, format: 'iife', minify: true, outfile: `${OUT}/firebase.js` });

// 2. Native bridge (Capacitor save/share)
await build({ entryPoints: ['native-bridge.js'], bundle: true, format: 'iife', minify: true, outfile: `${OUT}/native-bridge.js` });

// 3. App: compile JSX ahead of time instead of in the browser
const compiled = await transform(app[1], { loader: 'jsx', target: 'es2019', minify: true });
await writeFile(`${OUT}/app.js`, compiled.code);

// 4. Tailwind: real CSS file instead of the CDN script
await writeFile('build/tailwind-in.css', '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
execFileSync('npx', ['tailwindcss', '-c', 'tailwind.config.cjs', '-i', 'build/tailwind-in.css', '-o', `${OUT}/vendor/tailwind.css`, '--minify'],
  { stdio: 'inherit', shell: process.platform === 'win32' });

// 5. Vendor files
await cp(`${nm}/react/umd/react.production.min.js`, `${OUT}/vendor/react.js`);
await cp(`${nm}/react-dom/umd/react-dom.production.min.js`, `${OUT}/vendor/react-dom.js`);
await cp(`${nm}/html2canvas/dist/html2canvas.min.js`, `${OUT}/vendor/html2canvas.js`);
await cp(`${nm}/jspdf/dist/jspdf.umd.min.js`, `${OUT}/vendor/jspdf.js`);
await cp(`${nm}/@fortawesome/fontawesome-free/css`, `${OUT}/vendor/fa/css`, { recursive: true });
await cp(`${nm}/@fortawesome/fontawesome-free/webfonts`, `${OUT}/vendor/fa/webfonts`, { recursive: true });
await cp('assets/chordchartstudio_logo_concept_1790526518580.jpg', `${OUT}/chordchartstudio_logo_concept_1790526518580.jpg`);
await cp('../fonts', `${OUT}/fonts`, { recursive: true }); // Real Book / jazz chord fonts used by src/extra.css
for (const f of ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) await cp(`../${f}`, `${OUT}/${f}`);

// 6. Rewrite the HTML
html = html
  .replace(/\s*<script src="https:\/\/[^"]+"><\/script>/g, '')
  .replace(/\s*<link rel="stylesheet" href="https:\/\/[^"]+">/g, '')
  .replace(fb[0], '')
  .replace('</head>', '  <link rel="stylesheet" href="vendor/tailwind.css">\n  <link rel="stylesheet" href="vendor/fa/css/all.min.css">\n</head>')
  .replace(app[0], ['vendor/react.js', 'vendor/react-dom.js', 'vendor/html2canvas.js', 'vendor/jspdf.js', 'firebase.js', 'native-bridge.js', 'app.js']
    .map(f => `<script src="${f}"></script>`).join('\n  '));
await writeFile(`${OUT}/index.html`, html);

const leftovers = html.match(/https:\/\/(unpkg|cdn|cdnjs)[^"' ]*/g) || [];
if (leftovers.length) console.warn('WARNING: still loading from the internet:', leftovers);
console.log('Done: www/ is ready. Next: npx cap sync android');
