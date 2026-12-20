// Assembles the static GitHub Pages site into _site/ using pure Node built-ins.
// Run: npm run build:site
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const outDir = join(root, '_site');
const assetsOut = join(outDir, 'assets');
const spritesOut = join(assetsOut, 'sprites');

rmSync(outDir, { recursive: true, force: true });
mkdirSync(spritesOut, { recursive: true });
writeFileSync(join(outDir, '.nojekyll'), '', 'utf8');

const copyChecked = (src, dest) => {
  if (!existsSync(src)) throw new Error(`Missing required site asset: ${src}`);
  copyFileSync(src, dest);
};

for (const file of ['index.html', 'styles.css', 'app.js']) {
  copyChecked(join(here, file), join(outDir, file));
}

copyChecked(join(root, 'docs', 'atomic-orca-cat.jpg'), join(assetsOut, 'atomic-orca-cat.jpg'));
copyChecked(join(root, 'docs', 'cast.svg'), join(assetsOut, 'cast.svg'));
copyChecked(join(root, 'docs', 'crew-preview.png'), join(assetsOut, 'crew-preview.png'));
copyChecked(join(root, 'assets', 'logo.png'), join(assetsOut, 'logo.png'));

const spritesDir = join(root, 'assets', 'sprites');
const spriteFiles = readdirSync(spritesDir).filter(f => f.endsWith('.webp')).sort();
if (spriteFiles.length === 0) throw new Error(`No .webp sprites found in ${spritesDir}`);
for (const file of spriteFiles) {
  copyChecked(join(spritesDir, file), join(spritesOut, file));
}

console.log(`Built _site/ (${3} page files, ${4} brand assets, ${spriteFiles.length} crew sprites)`);
