// Renders the PNG app icons from public/icons/icon.svg with Playwright's Chromium.
// Run it after changing the SVG: `npm run icons --workspace @larder/web`.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ICONS = new URL('../public/icons/', import.meta.url);

/** PNG files the manifest and `index.html` use, with their size in pixels. */
const SIZES = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 },
] as const;

const svg = await readFile(new URL('icon.svg', ICONS), 'utf8');
const browser = await chromium.launch();
try {
  for (const { file, size } of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<style>html,body{margin:0}svg{display:block;width:${String(size)}px;height:${String(size)}px}</style>${svg}`,
    );
    await page.screenshot({ path: fileURLToPath(new URL(file, ICONS)) });
    await page.close();
  }
} finally {
  await browser.close();
}
