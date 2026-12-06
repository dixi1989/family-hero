const TYPES={held:'Helden',gegner:'Gegner',waffe:'Waffen',klamotte:'Klamotten',fahrzeug:'Fahrzeuge',falle:'Fallen',klasse:'Klassen',sonder:'Sonderkarten'};
const KEY='familyHeroesData';let D,saved,tab='uebersicht',filt={type:'',status:''};
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function load(){
  saved=await (await fetch('cards.json?'+Date.now())).json();
  const l=localStorage.getItem(KEY);D=l?JSON.parse(l):JSON.parse(JSON.stringify(saved));render();
}
function dirty(){localStorage.setItem(KEY,JSON.stringify(D));updDirty()}
function updDirty(){$('#dirty').hidden=JSON.stringify(D)===JSON.stringify(saved)}
function download(name,text,type='application/json'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()}
$('#btnExport').onclick=()=>download('cards.json',JSON.stringify(D,null,1));
$('#btnReset').onclick=()=>{if(confirm('Lokale Änderungen verwerfen?')){localStorage.removeItem(KEY);D=JSON.parse(JSON.stringify(saved));render()}};
const TABS={uebersicht:'Übersicht',karten:'Karten',neu:'+ Neue Idee',prompts:'Gemini-Prompts',balance:'Balance-Test',druck:'Druck & Export'};
function render(){
  $('#tabs').innerHTML=Object.entries(TABS).map(([k,v])=>`<button class="${k===tab?'on':''}" onclick="tab='${k}';render()">${v}</button>`).join('');
  $('#view').innerHTML=VIEWS[tab]();updDirty();(AFTER[tab]||(()=>{}))();
}
const byType=t=>D.cards.filter(c=>c.type===t);
const count=(t,s)=>byType(t).filter(c=>!s||c.status===s).reduce((n,c)=>n+(c.qty||1),0);
function tile(c){return `<div class="tile" onclick="edit('${c.id}')">${c.image?`<img src="${esc(c.image)}" alt="">`:`<div class="ph">${esc(c.name)}<br>${c.bonus!=null?'+'+c.bonus:''}</div>`}<span class="badge ${c.status}">${c.status}</span><b>${esc(c.name)}</b><span>${esc(c.subtitle||'')}</span></div>`}
function meta(c){const p=[];if(c.power!=null)p.push('Stärke '+c.power);if(c.bonus!=null&&c.type!=='gegner')p.push('Bonus +'+c.bonus);if(c.run)p.push('Weglaufen '+(c.run>0?'+':'')+c.run);return p.join(' · ')}
const VIEWS={
uebersicht(){
  const tg=D.meta.targets;
  const t=Object.keys(TYPES).map(k=>{const have=byType(k).length,done=byType(k).filter(c=>c.status==='fertig').length,goal=tg[k]||0,pct=goal?Math.min(100,done/goal*100):0;
   return `<div class="box"><b>${TYPES[k]}</b><div class="bar ${done<goal?'warn':''}"><i style="width:${pct}%"></i></div>${done} fertig · ${have-done} Idee${have-done===1?'':'n'} · Ziel <input type="number" style="width:4rem" value="${goal}" onchange="D.meta.targets['${k}']=+this.value;dirty();render()"><br><small>${done<goal?`Es fehlen noch ${goal-have>0?goal-have+' Ideen/Karten':'Bilder für '+(goal-done)}`:'Ziel erreicht'}</small></div>`}).join('');
  const gaps=Object.keys(TYPES).filter(k=>byType(k).length<(tg[k]||0)).map(k=>`${TYPES[k]}: ${(tg[k]||0)-byType(k).length}`).join(', ')||'keine';
  const todo=D.cards.filter(c=>c.status==='idee').length;
  return `<h2>Stand</h2><p>${D.cards.length} Karten angelegt, davon ${D.cards.length-todo} mit Bild fertig, <b>${todo} warten auf ein Bild</b>. Noch zu füllende Lücken (Ziel minus angelegt): <b>${gaps}</b>.</p><div class="stat">${t}</div>
  <h2>So geht's</h2><ol><li><b>+ Neue Idee</b>: Karte anlegen, Werte eintragen.</li><li><b>Gemini-Prompts</b>: Prompt kopieren, Bild erzeugen.</li><li>Bild bei Claude hochladen, ich setze die Karte und lege sie im Repo ab.</li><li><b>Balance-Test</b> prüft Werte, <b>Druck &amp; Export</b> liefert die Dateien für den Druckdienst.</li></ol><p><small>Änderungen hier liegen nur in deinem Browser. Mit „cards.json herunterladen“ sicherst du sie. Gib mir die Datei, dann übernehme ich sie ins Repo.</small></p>`},
karten(){
  const list=D.cards.filter(c=>(!filt.type||c.type===filt.type)&&(!filt.status||c.status===filt.status));
  return `<div class="row"><select style="width:auto" onchange="filt.type=this.value;render()"><option value="">Alle Typen</option>${Object.entries(TYPES).map(([k,v])=>`<option value="${k}" ${filt.type===k?'selected':''}>${v}</option>`).join('')}</select>
  <select style="width:auto" onchange="filt.status=this.value;render()"><option value="">Alle</option><option ${filt.status==='fertig'?'selected':''}>fertig</option><option ${filt.status==='idee'?'selected':''}>idee</option></select><span>${list.length} Karten</span></div><div class="grid">${list.map(tile).join('')}</div>`},
neu(){return `<h2>Neue Kartenidee</h2>`+form({type:filt.type||'waffe',status:'idee',qty:1},true)},
prompts(){
  const todo=D.cards.filter(c=>c.status==='idee');
  const grp=Object.keys(TYPES).map(k=>{const l=todo.filter(c=>c.type===k);if(!l.length)return'';
   const all=`${D.meta.stylePrompt}\n\nErzeuge nacheinander ein Bild pro Motiv, warte nach jedem auf "weiter":\n`+l.map((c,i)=>`${i+1}. ${c.motif||c.name}`).join('\n');
   return `<div class="box" style="margin:.7rem 0"><b>${TYPES[k]} (${l.length})</b> <button onclick="cp(${JSON.stringify(all).replace(/"/g,'&quot;')})">Sammel-Prompt kopieren</button>${l.map(c=>`<div class="row"><span style="flex:1"><b>${esc(c.name)}</b>: ${esc(c.motif)}</span><button onclick="cp(${JSON.stringify(D.meta.stylePrompt+'\n\nMotiv: '+(c.motif||c.name)+(c.type==='held'?'\n'+D.meta.heroPrompt:'')).replace(/"/g,'&quot;')})">Prompt</button></div>`).join('')}</div>`}).join('');
  return `<h2>Gemini-Prompts</h2><p>Ablauf: Neuer Gemini-Chat, ein fertiges Kartenbild als <b>Stilvorlage</b> anhängen, Prompt einfügen. Bei Helden zusätzlich das Foto anhängen.</p>
  <label>Stil-Prompt (gilt für alle)</label><textarea onchange="D.meta.stylePrompt=this.value;dirty()">${esc(D.meta.stylePrompt)}</textarea>
  <label>Zusatz für Helden</label><input value="${esc(D.meta.heroPrompt)}" onchange="D.meta.heroPrompt=this.value;dirty()">${grp||'<p>Alle Karten haben ein Bild. 🎉</p>'}`},
balance(){return `<h2>Balance-Test</h2><p>Simuliert Partien mit vereinfachten Regeln (alle Karten werden automatisch ausgespielt, Heldenfähigkeiten grob angenähert). Gut, um grobe Schieflagen zu sehen, kein Ersatz für echte Testrunden.</p>
 <div class="row"><label>Spieler <select id="sp" style="width:auto">${[2,3,4,5,6].map(n=>`<option ${n===4?'selected':''}>${n}</option>`).join('')}</select></label><label>Partien <select id="sg" style="width:auto"><option>1000</option><option selected>3000</option><option>10000</option></select></label><label><input type="checkbox" id="si" checked style="width:auto"> Karten mit Status „idee“ mitsimulieren</label><button class="pri" onclick="runSim()">Simulation starten</button></div><div id="simout"></div>`},
druck(){
  const done=D.cards.filter(c=>c.image);const tot=done.reduce((n,c)=>n+(c.qty||1),0);
  return `<h2>Druck &amp; Export</h2><p>${done.length} Karten mit Bild, zusammen ${tot} Exemplare. Format Poker 63 x 88 mm, Bilder 822 x 1122 px (300 dpi). Beim Druckdienst (z. B. makeplayingcards.com) Deckgröße ab 18 Karten, jede Karte einzeln hochladbar.</p>
  <div class="row"><button class="pri" onclick="zip()">ZIP mit Karten + Liste herunterladen</button><button onclick="window.print()">Druckvorschau (A4, 3 x 3)</button><button onclick="download('kartenliste.csv',csv(),'text/csv')">Kartenliste als CSV</button></div>
  <p><small>Kartenrückseite fehlt noch: eine gemeinsame Rückseite für Türkarten und eine für Schatzkarten ist geplant.</small></p>
  <table><tr><th>Karte</th><th>Typ</th><th>Anzahl</th></tr>${done.map(c=>`<tr><td>${esc(c.name)}</td><td>${TYPES[c.type]}</td><td>${c.qty||1}</td></tr>`).join('')}</table>
  <div class="print">${done.flatMap(c=>Array(c.qty||1).fill(`<img src="${esc(c.image)}">`)).join('')}</div>`}
};
const AFTER={};
window.cp=t=>{navigator.clipboard.writeText(t).then(()=>toast('Kopiert'))};
function toast(m){const d=document.createElement('div');d.textContent=m;d.style='position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#000;color:#fff;padding:.5rem 1rem;border-radius:8px;z-index:99';document.body.append(d);setTimeout(()=>d.remove(),1200)}
function csv(){return 'Name;Typ;Anzahl;Datei\n'+D.cards.filter(c=>c.image).map(c=>[c.name,TYPES[c.type],c.qty||1,c.image.split('/').pop()].join(';')).join('\n')}
async function zip(){
  if(!window.JSZip)return alert('ZIP-Bibliothek konnte nicht geladen werden.');
  const z=new JSZip();z.file('kartenliste.csv',csv());
  for(const c of D.cards.filter(c=>c.image)){const b=await (await fetch(c.image)).blob();z.file(c.type+'/'+c.id+'.png',b)}
  const b=await z.generateAsync({type:'blob'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='family_heroes_druck.zip';a.click()}
function f(label,name,v,type='text'){return `<label>${label}</label><input name="${name}" type="${type}" value="${esc(v??'')}">`}
function form(c,isNew){
  const t=c.type;
  return `<form id="frm" onsubmit="return saveCard(event,${isNew?'true':'false'},'${c.id||''}')">
  <div class="two"><div><label>Typ</label><select name="type" onchange="this.form.dataset.t=this.value">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}" ${k===t?'selected':''}>${v}</option>`).join('')}</select></div><div>${f('Name','name',c.name)}</div></div>
  ${f('Untertitel / Spruch','subtitle',c.subtitle)}
  <div class="two">${f('Stärke (Gegner)','power',c.power,'number')}${f('Bonus (Items)','bonus',c.bonus,'number')}${f('Weglaufen-Bonus (Fahrzeug)','run',c.run,'number')}${f('Anzahl im Deck','qty',c.qty??1,'number')}</div>
  <label>Fähigkeit / Effekt / Schlimme Sache</label><textarea name="ability">${esc(c.ability||c.bad||'')}</textarea>
  <label>Bild-Motiv (für Gemini)</label><textarea name="motif">${esc(c.motif)}</textarea>
  <div class="two"><div><label>Status</label><select name="status"><option ${c.status==='idee'?'selected':''}>idee</option><option ${c.status==='fertig'?'selected':''}>fertig</option></select></div>${f('Bilddatei (leer = noch keins)','image',c.image)}</div>
  <div class="row"><button class="pri">Speichern</button>${isNew?'':`<button type="button" onclick="delCard('${c.id}')">Löschen</button>`}<button type="button" onclick="${isNew?'tab=\'karten\';render()':'$(\'#dlg\').close()'}">Abbrechen</button></div></form>`}
window.edit=id=>{const c=D.cards.find(x=>x.id===id);$('#dlg').innerHTML=`<h3>${esc(c.name)} <small>${meta(c)}</small></h3>${c.image?`<img src="${esc(c.image)}" style="max-height:300px;float:right;margin:0 0 .5rem .5rem">`:''}`+form(c,false);$('#dlg').showModal()};
window.saveCard=(e,isNew,id)=>{
  e.preventDefault();const o=Object.fromEntries(new FormData(e.target));
  const num=k=>o[k]===''||o[k]==null?undefined:+o[k];
  const c=isNew?{id:(o.type[0]+'_'+o.name.toLowerCase().replace(/[^a-z0-9]+/g,'')+Date.now()%1000)}:D.cards.find(x=>x.id===id);
  Object.assign(c,{type:o.type,name:o.name,subtitle:o.subtitle,motif:o.motif,status:o.status,image:o.image||null,qty:num('qty')??1});
  ['power','bonus','run'].forEach(k=>{const v=num(k);if(v===undefined)delete c[k];else c[k]=v});
  if(c.type==='gegner'){c.bad=o.ability;delete c.ability}else c.ability=o.ability;
  if(isNew)D.cards.push(c);dirty();if($('#dlg').open)$('#dlg').close();if(isNew){filt.type=c.type;tab='karten'}render();return false};
window.delCard=id=>{if(confirm('Karte löschen?')){D.cards=D.cards.filter(c=>c.id!==id);dirty();$('#dlg').close();render()}};
window.runSim=()=>{
  const cards=D.cards.filter(c=>$('#si').checked||c.status==='fertig');
  const r=Sim.many(cards,{players:+$('#sp').value,games:+$('#sg').value});
  const n=r.o.players,g=r.o.games,fair=1/n,out=[];
  out.push(`<p>Durchschnittliche Spieldauer: <b>${r.avgTurns.toFixed(1)} Runden</b> · Partien ohne Sieger (Limit): <b>${(r.draws/g*100).toFixed(1)} %</b></p>`);
  const hr=Object.keys(r.app).map(id=>{const h=D.cards.find(c=>c.id===id);const rate=(r.hw[id]||0)/r.app[id];return{h,rate}}).sort((a,b)=>b.rate-a.rate);
  out.push(`<h3>Helden (fair wären ${(fair*100).toFixed(0)} %)</h3><table><tr><th>Held</th><th>Siegquote</th><th></th></tr>${hr.map(x=>{const w=x.rate>fair*1.4||x.rate<fair*.6;return `<tr><td>${esc(x.h.name)}</td><td class="${w?'bad':'ok'}">${(x.rate*100).toFixed(1)} %</td><td>${w?(x.rate>fair?'zu stark':'zu schwach'):''}</td></tr>`}).join('')}</table>`);
  out.push(`<h3>Sitzplatz</h3><p>${r.seat.map((s,i)=>`Platz ${i+1}: ${(s/g*100).toFixed(1)} %`).join(' · ')}</p>`);
  const mo=D.cards.filter(c=>c.type==='gegner'&&r.o.stats[c.id]);
  out.push(`<h3>Gegner</h3><table><tr><th>Gegner</th><th>Stärke</th><th>Begegnungen</th><th>Besiegt</th><th>Flucht gelungen</th></tr>${mo.map(c=>{const s=r.o.stats[c.id];const wr=s.win/s.enc;const fl=s.run?s.runok/s.run:0;return `<tr><td>${esc(c.name)}</td><td>${c.power}</td><td>${s.enc}</td><td class="${wr<.1||wr>.9?'bad':''}">${(wr*100).toFixed(0)} %</td><td>${s.run?(fl*100).toFixed(0)+' %':'–'}</td></tr>`}).join('')}</table><p><small>Rot: fast nie oder fast immer zu besiegen. Gegner mit &lt;10 % Siegquote sind Sperren, bei &gt;90 % zu leicht.</small></p>`);
  $('#simout').innerHTML=out.join('');
};
load();
