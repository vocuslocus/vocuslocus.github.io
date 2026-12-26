// Copies each project's web build into this site, with its scripts minified and no APKs.
// usage: npm i --no-save esbuild && node sync.mjs <folder holding the project clones> [project...]
import fs from 'node:fs'; import path from 'node:path'; import { transform } from 'esbuild';
const [src, ...only] = process.argv.slice(2);
const from = {
  'wadi-al-jamr': ['.', ['index.html', 'style.css', 'js']], 'autumn-trail': ['.', ['index.html', 'js', 'fonts']],
  'saqr-simulator': ['.', ['index.html', 'docs']], 'boto-game': ['dist'], 'alam-al-aliha': ['web'], 'voxsprite': ['web'],
  'haddha': ['app/src/main/assets'], 'warshat-alsama': ['app/src/main/assets'], 'hamamat-al-balad': ['app/src/main/assets/www'],
  'mersal': ['docs'], 'NetScope': ['docs'],
};
for (const [name, [dir, items]] of Object.entries(from)) {
  if (only.length && !only.includes(name)) continue;
  const root = path.join(src, name, dir);
  if (!fs.existsSync(path.join(root, 'index.html'))) throw Error(`${name}: no index.html in ${root}`);
  fs.rmSync(name, { recursive: true, force: true });
  for (const i of items ?? fs.readdirSync(root)) fs.cpSync(path.join(root, i), path.join(name, i), { recursive: true, filter: f => !f.endsWith('.apk') && !f.endsWith('.nojekyll') });
  for (const f of fs.readdirSync(name, { recursive: true })) {
    const p = path.join(name, f);
    if (!f.endsWith('.js') || f.endsWith('.min.js') || f.includes('vendor')) continue;
    // Top-level names stay as they are: the classic scripts share them between files.
    fs.writeFileSync(p, (await transform(fs.readFileSync(p, 'utf8'), { minify: true, charset: 'utf8', legalComments: 'none' })).code);
  }
  console.log(name);
}
