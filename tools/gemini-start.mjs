// Startet einen eigenen Firefox mit dauerhaftem Profil: links die Family-Heroes-Oberfläche (lokal aus dem Repo),
// Gemini mit eingebautem Gemini-Helfer. Einmal bei Google einloggen, das Profil merkt sich den Login.
// Start: cd tools && npm run gemini
import { firefox } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const profile = process.env.FH_PROFILE || path.join(os.homedir(), '.local/share/family-heroes/gemini-profile');
fs.mkdirSync(profile, { recursive: true });

// ---------- Repo lokal ausliefern ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root + path.sep) || f.includes(`${path.sep}node_modules${path.sep}`)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('nicht gefunden'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});
const PORT = Number(process.env.FH_PORT || 8765);
await new Promise(ok => server.listen(PORT, '127.0.0.1', ok));
const appUrl = `http://127.0.0.1:${PORT}/`;

// ---------- Helfer-Script mit Ersatz für die Tampermonkey-Funktionen ----------
const user = fs.readFileSync(path.join(here, 'gemini-helfer.user.js'), 'utf8');
const shim = `
if (location.hostname === 'gemini.google.com') {
  const GM_getValue = (k, d) => { const v = localStorage.getItem('fh_' + k); return v == null ? d : JSON.parse(v); };
  const GM_setValue = (k, v) => localStorage.setItem('fh_' + k, JSON.stringify(v));
  const GM_xmlhttpRequest = o => window.fhFetch(o.url).then(r => {
    const b = atob(r.b64), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    o.onload({ status: r.status, response: new Blob([u], { type: r.type }) });
  }, e => o.onerror && o.onerror(e));
  ${user}
}`;

const ctx = await firefox.launchPersistentContext(profile, { headless: !!process.env.FH_HEADLESS, viewport: null, acceptDownloads: true });
// Vorlagen aus Node laden, damit Geminis Sicherheitsregeln (CSP) den Abruf nicht blockieren
await ctx.exposeBinding('fhFetch', async (_src, url) => {
  const r = await fetch(url);
  return { status: r.status, type: r.headers.get('content-type') || '', b64: Buffer.from(await r.arrayBuffer()).toString('base64') };
});
await ctx.addInitScript(shim);

const app = ctx.pages()[0] || await ctx.newPage();
await app.goto(appUrl);
console.log('Oberfläche:', appUrl);
console.log('Profil:', profile);
console.log('Beim ersten Mal in Gemini bei Google einloggen. Fenster schließen beendet alles.');

ctx.on('close', () => { server.close(); process.exit(0); });
process.on('SIGINT', async () => { await ctx.close().catch(() => {}); process.exit(0); });
