// icons/icon.svg → PNG 192·512 (Playwright로 그린다)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = new URL('..', import.meta.url).pathname;
const svg = readFileSync(root + 'icons/icon.svg', 'utf8');
const b = await chromium.launch();
for (const size of [192, 512]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await p.screenshot({ path: `${root}icons/icon-${size}.png` });
  await p.close();
}
await b.close();
console.log('icons done');
