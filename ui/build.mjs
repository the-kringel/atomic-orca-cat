// Bundles ui/src/app.mjs + ui/src/styles.css into a self-contained ui/stage.html.
import esbuild from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const res = await esbuild.build({
  entryPoints: [join(here, 'src', 'app.mjs')],
  bundle: true,
  minify: true,
  format: 'esm',
  write: false,
});

const js = res.outputFiles[0].text;
const css = readFileSync(join(here, 'src', 'styles.css'), 'utf8');
const tpl = readFileSync(join(here, 'src', 'template.html'), 'utf8');
const out = tpl
  .replace('/*__INLINE_CSS__*/', () => css)
  .replace('/*__INLINE_JS__*/', () => js);

const dest = join(here, 'stage.html');
writeFileSync(dest, out, 'utf8');
console.log(`Built ${dest} (${Buffer.byteLength(out, 'utf8')} bytes)`);
