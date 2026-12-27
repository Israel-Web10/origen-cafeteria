// Convierte un video en la secuencia de cuadros que la portada reproduce al desplazar (themes/ochenta/LatteSequence.tsx).
// Usa Chrome sin ventana (protocolo DevTools): no necesita ffmpeg ni dependencias.
//
//   node scripts/video-frames.mjs <url-del-video> <carpeta-salida> [cuadros-compu=64] [cuadros-celular=48] [centro-x=0.55]
//   node scripts/video-frames.mjs http://localhost:4100/media/video/cafeteria.mp4 frontend/public/media/secuencia/latte
//
// Genera <salida>/d/01.webp… (computadora, 960×540) y <salida>/m/01.webp… (celular, recorte vertical 540×720
// alrededor de centro-x). Con un video propio del local: cópialo a frontend/public/media/video/, sirve la web
// (npm run preview o npm run dev) y ejecuta este script con su dirección. En Git Bash usa MSYS_NO_PATHCONV=1.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [, , VIDEO, OUT, ND = '64', NM = '48', CX = '0.55'] = process.argv;
if (!VIDEO || !OUT || !/^https?:\/\//.test(VIDEO)) { console.error('Uso: node scripts/video-frames.mjs <url-del-video> <carpeta-salida>'); process.exit(1); }
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find((c) => fs.existsSync(c));
if (!CHROME) { console.error('No encontré Chrome ni Edge (variable CHROME).'); process.exit(1); }

const PORT = 9336;
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(os.tmpdir(), 'origen-frames')}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch { await sleep(200); } }
if (!target) { console.error('Chrome no respondió'); chrome.kill(); process.exit(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); if (m.error) rej(new Error(m.error.message)); else res(m.result); }
});
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

await send('Page.enable');
await send('Page.navigate', { url: VIDEO });
await sleep(2500);
const info = await evaluate(`(async () => { const v = document.querySelector('video'); v.pause(); v.muted = true;
  if (v.readyState < 2) await new Promise((ok) => { v.onloadeddata = ok; });
  return { duration: v.duration, w: v.videoWidth, h: v.videoHeight }; })()`);
console.log(`Video: ${info.duration.toFixed(1)} s, ${info.w}×${info.h}`);

async function extract(kind, count, crop) {
  const dir = path.join(OUT, kind);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  let bytes = 0;
  for (let i = 0; i < count; i++) {
    const t = (i / (count - 1)) * (info.duration - 0.05);
    const data = await evaluate(`(async () => {
      const v = document.querySelector('video'); v.currentTime = ${t};
      await new Promise((ok) => { v.onseeked = ok; });
      const [sx, sy, sw, sh, dw, dh] = ${JSON.stringify(crop)};
      const c = document.createElement('canvas'); c.width = dw; c.height = dh;
      c.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, dw, dh);
      return c.toDataURL('image/webp', 0.72);
    })()`);
    const buf = Buffer.from(data.split(',')[1], 'base64');
    bytes += buf.length;
    fs.writeFileSync(path.join(dir, `${String(i + 1).padStart(2, '0')}.webp`), buf);
  }
  console.log(`${kind}: ${count} cuadros, ${(bytes / 1024 / 1024).toFixed(2)} MB`);
}

// Computadora: el cuadro completo a 960×540
await extract('d', Number(ND), [0, 0, info.w, info.h, 960, Math.round(960 * info.h / info.w)]);
// Celular: recorte vertical 3:4 alrededor de la taza
const sw = Math.round(info.h * 3 / 4);
const sx = Math.max(0, Math.min(info.w - sw, Math.round(info.w * Number(CX) - sw / 2)));
await extract('m', Number(NM), [sx, 0, sw, info.h, 540, 720]);
ws.close();
chrome.kill();
