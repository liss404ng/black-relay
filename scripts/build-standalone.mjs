/**
 * Build a single-file, double-click-to-play HTML bundle.
 *
 * Usage:
 *   npm install --no-save esbuild
 *   npm run build:standalone
 *
 * Output: dist/black-relay-v<major.minor>.html
 * Everything (CSS, JS, portraits) is inlined; no network or local server is needed.
 */
import { build } from 'esbuild';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readText = (relative) => readFile(join(root, relative), 'utf8');

const pkg = JSON.parse(await readText('package.json'));
const version = pkg.version.split('.').slice(0, 2).join('.'); // 0.5.0 -> 0.5
let html = await readText('index.html');
const css = await readText('src/styles/main.css');

// Bundle every module from src/main.js into one classic script (works from file://).
const bundled = await build({
  entryPoints: [join(root, 'src/main.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome90', 'firefox90', 'safari15'],
  minify: true,
  charset: 'utf8',
  legalComments: 'none',
  write: false,
  logLevel: 'warning',
});
let js = bundled.outputFiles[0].text;

// Inline every portrait referenced as a runtime string (Image src / innerHTML <img>).
const portraitDir = join(root, 'assets', 'portraits');
const mimeByExt = {
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};
const portraitNames = await readdir(portraitDir);
for (const name of portraitNames) {
  const ext = extname(name).toLowerCase();
  const mime = mimeByExt[ext];
  if (!mime) continue;
  const bytes = await readFile(join(portraitDir, name));
  const dataUri = `data:${mime};base64,${bytes.toString('base64')}`;
  const reference = `./assets/portraits/${name}`;
  js = js.split(reference).join(dataUri);
}
if (js.includes('./assets/portraits/')) {
  throw new Error('Some portrait references were not inlined');
}

// A literal "</script" inside the JS bundle would close the inline script early.
js = js.replace(/<\/script/gi, '<\\/script');

const styleTag =
  /<link\s+rel="stylesheet"\s+href="\.\/src\/styles\/main\.css"\s*\/?>/;
if (!styleTag.test(html)) throw new Error('Could not find the main stylesheet link');
html = html.replace(styleTag, () => `<style>\n${css}\n</style>`);

const scriptTag =
  /<script\s+type="module"\s+src="\.\/src\/main\.js"><\/script>/;
if (!scriptTag.test(html)) throw new Error('Could not find the main module script');
html = html.replace(scriptTag, () => `<script>\n${js}\n</script>`);

// The extra catalog pages are not part of the single file; keep their labels as
// quiet non-interactive markers so the standalone build has no dead links.
html = html.replace(
  /<a class="help-link" href="\.\/(?:icons|roles|weapons)\.html"[^>]*>([\s\S]*?)<\/a>/g,
  '<span class="help-link help-link--offline" title="完整仓库中可查看">$1</span>',
);
html = html.replace(
  '</head>',
  '<style>.help-link--offline{opacity:.5;cursor:default;pointer-events:none}</style>\n</head>',
);
html = html.replace(
  '<html lang="zh-CN">',
  '<html lang="zh-CN" data-build="standalone">',
);

const outDir = join(root, 'dist');
await mkdir(outDir, { recursive: true });
const outFile = join(outDir, `black-relay-v${version}.html`);
await writeFile(outFile, html, 'utf8');
console.log(
  `[standalone] ${outFile} — ${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(0)} KB (v${version})`,
);
