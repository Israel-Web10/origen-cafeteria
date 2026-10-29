#!/usr/bin/env node
// Genera los íconos de la PWA (public/icons) a partir del LogoMark de
// src/components/Brand.tsx, con la paleta "espresso". Solo hace falta volver a
// ejecutarlo si cambia el logotipo:  node scripts/generate-icons.mjs
// Rasteriza con Chrome/Edge en modo headless (sin dependencias nuevas). Si no lo
// encuentra, indica la ruta con CHROME_PATH.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const out = fileURLToPath(new URL('../public/icons/', import.meta.url));
const C = { espresso: '#2A1A12', gold: '#B98A3E', cream: '#F6EFE4' };

// Mismos trazos que LogoMark (viewBox 64×64).
const mark = `
  <circle cx="32" cy="32" r="30" fill="${C.espresso}"/>
  <circle cx="32" cy="32" r="26.5" fill="none" stroke="${C.gold}" stroke-width="1.2" opacity="0.7"/>
  <path d="M27 14c-2 3 2 5 0 8M33 12c-2 3 2 5 0 8M39 14c-2 3 2 5 0 8" stroke="${C.cream}" stroke-width="1.8" fill="none" stroke-linecap="round" opacity="0.85"/>
  <path d="M18 27h26v6c0 8-5.5 13-13 13s-13-5-13-13z" fill="${C.gold}"/>
  <path d="M44 29.5h2.5a4.5 4.5 0 0 1 0 9H43" fill="none" stroke="${C.gold}" stroke-width="2.6"/>
  <path d="M15 48h32" stroke="${C.cream}" stroke-width="2" stroke-linecap="round"/>
  <path d="M24 35c4-5 10-5 14 0-4 5-10 5-14 0z" fill="${C.espresso}" opacity="0.55"/>`;

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>\n`;
// "any": el círculo del logo sobre fondo transparente.
const anySvg = svg(mark);
// "maskable" (y Apple): fondo espresso a sangre y el logo dentro de la zona segura
// (círculo central del 80 %), para que ningún recorte del sistema lo corte.
const fullSvg = svg(`<rect width="64" height="64" fill="${C.espresso}"/><g transform="translate(32 32) scale(0.78) translate(-32 -32)">${mark}</g>`);

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error('No se encontró Chrome/Edge. Define CHROME_PATH con la ruta del ejecutable.');
  return found;
}

const chrome = findChrome();
const tmp = mkdtempSync(join(tmpdir(), 'origen-icons-'));
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'icon.svg'), anySvg);

const targets = [
  ['icon-192.png', anySvg, 192],
  ['icon-512.png', anySvg, 512],
  ['icon-maskable-192.png', fullSvg, 192],
  ['icon-maskable-512.png', fullSvg, 512],
  ['apple-touch-icon.png', fullSvg, 180],
];
try {
  for (const [name, source, size] of targets) {
    const page = join(tmp, `${name}.html`);
    writeFileSync(page, `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${source}`);
    execFileSync(chrome, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      '--default-background-color=00000000', `--window-size=${size},${size}`,
      `--user-data-dir=${join(tmp, 'profile')}`, `--screenshot=${join(out, name)}`, pathToFileURL(page).href,
    ], { stdio: 'ignore' });
    console.log(`✔ ${name} (${size}×${size})`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
