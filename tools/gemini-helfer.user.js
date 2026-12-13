// ==UserScript==
// @name         Family Heroes – Gemini-Helfer
// @namespace    family-heroes
// @version      1.3
// @description  Übernimmt offene Karten aus der Family-Heroes-Oberfläche, setzt in Gemini den Prompt ein und hängt die Stilvorlage an. Absenden machst du selbst.
// @match        https://gemini.google.com/*
// @run-at       document-start
// @updateURL    https://dixi1989.github.io/family-hero/tools/gemini-helfer.user.js
// @downloadURL  https://dixi1989.github.io/family-hero/tools/gemini-helfer.user.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_download
// @connect      *
// ==/UserScript==

(function () {
  'use strict';
  const KEY = 'fhQueue';

  // ---------- Warteschlange aus dem Link übernehmen (#fhq=...) ----------
  const m = location.hash.match(/fhq=([^&]+)/);
  if (m) {
    try {
      const b = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
      const bytes = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i);
      const q = JSON.parse(new TextDecoder().decode(bytes));
      GM_setValue(KEY, { items: q.items, i: 0, fill: true });
    } catch (e) { console.error('Family Heroes: Link nicht lesbar', e); }
    history.replaceState(null, '', location.pathname + location.search);
  }

  const st = () => GM_getValue(KEY, null);
  const save = s => GM_setValue(KEY, s);

  // ---------- Helfer ----------
  const wait = (sel, ms = 20000) => new Promise((ok, no) => {
    const t0 = Date.now();
    (function look() {
      const el = document.querySelector(sel);
      if (el) return ok(el);
      if (Date.now() - t0 > ms) return no(new Error('nicht gefunden: ' + sel));
      setTimeout(look, 300);
    })();
  });
  const EDITOR = 'rich-textarea .ql-editor[contenteditable="true"], div.ql-editor[contenteditable="true"], [contenteditable="true"][role="textbox"]';

  const fetchFile = (url, name) => new Promise((ok, no) => GM_xmlhttpRequest({
    method: 'GET', url, responseType: 'blob',
    onload: r => r.status < 300 ? ok(new File([r.response], name, { type: r.response.type || (name.endsWith('.png') ? 'image/png' : 'image/jpeg') })) : no(new Error('Vorlage ' + r.status)),
    onerror: () => no(new Error('Vorlage nicht ladbar'))
  }));

  function setText(ed, text) {
    ed.focus();
    document.execCommand('selectAll', false, null);
    document.execCommand('delete', false, null);
    if (!document.execCommand('insertText', false, text)) {
      ed.textContent = text;
      ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
    }
  }

  async function attach(ed, file) {
    const dt = new DataTransfer();
    dt.items.add(file);
    const before = countAttachments();
    // 1. Versuch: Einfügen wie aus der Zwischenablage
    ed.focus();
    ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    if (await grew(before)) return true;
    // 2. Versuch: Datei-Eingabefeld, falls vorhanden
    const inp = [...document.querySelectorAll('input[type="file"]')].find(i => !i.accept || /image/.test(i.accept));
    if (inp) {
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      if (await grew(before)) return true;
    }
    // 3. Versuch: Ziehen und Ablegen
    for (const type of ['dragenter', 'dragover', 'drop']) {
      ed.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
    }
    return grew(before);
  }
  const countAttachments = () => document.querySelectorAll('uploader-file-preview, [data-test-id*="file-preview"], .file-preview, img[src^="blob:"]').length;
  const grew = async before => { for (let i = 0; i < 15; i++) { await new Promise(r => setTimeout(r, 200)); if (countAttachments() > before) return true; } return false; };

  // ---------- Panel ----------
  let panel;
  function draw(msg) {
    const s = st();
    if (!s || !s.items || !s.items.length) { panel && panel.remove(); panel = null; return; }
    if (!panel) {
      panel = document.createElement('div');
      panel.style = 'position:fixed;right:16px;bottom:96px;z-index:99999;background:#fff8e7;color:#281909;border:3px solid #281909;border-radius:12px;padding:10px 12px;font:14px system-ui,sans-serif;max-width:300px;box-shadow:0 4px 16px #0004';
      document.body.append(panel);
    }
    const c = s.items[s.i];
    // Gemini erlaubt kein innerHTML (Trusted Types), daher alles per DOM bauen
    const el = (tag, text, style) => { const e = document.createElement(tag); if (text) e.textContent = text; if (style) e.style = style; return e; };
    const btn = (id, t, pri) => { const b = el('button', t, 'margin:2px;padding:4px 8px;border:2px solid #281909;border-radius:6px;cursor:pointer;font:600 13px system-ui,sans-serif;background:' + (pri ? '#c0392b !important;color:#fff !important' : '#fff !important;color:#281909 !important')); b.onclick = () => act(id); return b; };
    const head = el('div'); head.append(el('b', 'Family Heroes'), ' · Karte ' + (s.i + 1) + '/' + s.items.length);
    const name = el('div'); name.append(el('b', c.name, 'font-size:16px'), ' ', el('small', '(' + (c.ref === 'person' ? 'mit Person' : c.ref === 'objekt' ? 'nur Objekt' : c.ref === 'karte' ? 'altes Bild als Vorlage' : 'ohne Vorlage') + ')'));
    const row = el('div', '', 'margin-top:6px');
    row.append(btn('fill', 'Einsetzen', true), btn('save', 'Bild speichern ↓'), btn('prev', '◀'), btn('next', 'Nächste ▶'), btn('ref', 'Vorlage ↓'), btn('end', '✕'));
    const info = el('small', msg || 'Danach selbst absenden. Ist das Bild fertig: „Bild speichern“. Es heißt dann ' + c.id + '.png und wird in der Oberfläche automatisch zugeordnet.');
    panel.replaceChildren(head, name);
    if (c.hero) panel.append(el('small', '⚠ Held: Foto der Person zusätzlich anhängen.'));
    panel.append(row, info);
  }

  async function fill() {
    const s = st(), c = s.items[s.i];
    draw('Setze ein …');
    try {
      const ed = await wait(EDITOR);
      setText(ed, c.prompt);
      if (c.refUrl) {
        const f = await fetchFile(c.refUrl, c.refUrl.split('/').pop().split('?')[0]);
        const ok = await attach(ed, f);
        draw(ok ? 'Prompt und Vorlage gesetzt. Prüfen, dann absenden.' : 'Prompt gesetzt. Vorlage ließ sich nicht automatisch anhängen: „Vorlage ↓“ und per Hand anhängen.');
      } else draw('Prompt gesetzt. Prüfen, dann absenden.');
    } catch (e) { draw('Fehler: ' + e.message); }
  }

  async function act(a) {
    const s = st();
    if (a === 'fill') return fill();
    if (a === 'end') { save(null); return draw(); }
    if (a === 'save') return saveImage(s.items[s.i]);
    if (a === 'ref') {
      const c = s.items[s.i]; if (!c.refUrl) return;
      const f = await fetchFile(c.refUrl, c.refUrl.split('/').pop().split('?')[0]);
      const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = f.name; l.click();
      return;
    }
    const n = s.i + (a === 'next' ? 1 : -1);
    if (n < 0 || n >= s.items.length) return draw(a === 'next' ? 'Das war die letzte Karte. 🎉' : '');
    save({ ...s, i: n, fill: true });
    location.href = 'https://gemini.google.com/app'; // neuer Chat pro Karte
  }

  // ---------- Erzeugtes Bild unter dem Kartennamen speichern ----------
  const getBlob = url => url.startsWith('blob:') || url.startsWith('data:')
    ? fetch(url).then(r => r.blob())
    : new Promise((ok, no) => GM_xmlhttpRequest({ method: 'GET', url, responseType: 'blob', onload: r => r.status < 300 ? ok(r.response) : no(new Error('HTTP ' + r.status)), onerror: () => no(new Error('nicht ladbar')) }));
  // Neuestes erzeugtes Bild suchen: größtes Bild in der letzten Antwort, nicht im Eingabefeld oder Panel
  function findImage() {
    const all = [...document.querySelectorAll('img')].filter(i => {
      if (panel && panel.contains(i)) return false;
      if (i.closest('input-area-v2, input-container, rich-textarea, uploader-file-preview, user-query, .user-query-container')) return false;
      const w = i.naturalWidth || i.width;
      return w >= 300 && /^(https:|blob:|data:)/.test(i.src);
    });
    return all[all.length - 1];
  }
  const dl = (url, name) => new Promise((ok, no) => {
    if (typeof GM_download !== 'function') return no(new Error('GM_download fehlt'));
    GM_download({ url, name, saveAs: false, onload: ok, onerror: e => no(new Error('Download: ' + (e && (e.error || e.details) || 'Fehler'))), ontimeout: () => no(new Error('Zeitüberschreitung')) });
  });
  async function saveImage(c) {
    const im = findImage();
    if (!im) return draw('Kein fertiges Bild gefunden. Warte, bis es da ist, oder lade es per Hand herunter (die Seite ordnet es trotzdem zu).');
    draw('Speichere …');
    const name = c.id + '.png', errs = [];
    const big = im.src.startsWith('https:') ? im.src.replace(/=[sw]\d+[^/]*$/, '=s0') : im.src;
    for (const u of [...new Set([big, im.src])]) {
      try { await dl(u, name); return draw('Gespeichert als ' + name + '. Weiter mit „Nächste ▶“.'); } catch (e) { errs.push(e.message); }
    }
    try { // Ausweg: Bild selbst laden und als Datei anbieten
      const blob = await getBlob(im.src);
      const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = name; document.body.append(l); l.click(); l.remove();
      return draw('Gespeichert als ' + name + ' (Ausweg). Weiter mit „Nächste ▶“.');
    } catch (e) { errs.push(e.message); }
    draw('Speichern ging nicht (' + errs.join(' / ') + '). Bitte per Hand herunterladen, die Seite ordnet es trotzdem zu.');
  }

  // ---------- Start ----------
  function start() {
    draw();
    const s = st();
    if (s && s.fill) { save({ ...s, fill: false }); fill(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
