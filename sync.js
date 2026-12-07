// ---------- Änderungen gegenüber dem Repo: vergleichen, zusammenführen, anzeigen ----------
const BASE='familyHeroesBase';
const clone=o=>o===undefined?o:JSON.parse(JSON.stringify(o));
const isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
function eq(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>eq(a[x],b[x]));
}
const byId=a=>Array.isArray(a)&&a.every(x=>isObj(x)&&x.id!==undefined);
// Drei-Wege-Abgleich: was hier unverändert ist, kommt aus dem Repo; eigene Änderungen gewinnen
function merge3(base,mine,theirs){
  if(eq(mine,base))return clone(theirs);
  if(eq(theirs,base))return mine;
  if(byId(base)&&byId(mine)&&byId(theirs)){
    const f=(a,id)=>a.find(x=>x.id===id),out=[];
    for(const m of mine){const b=f(base,m.id),t=f(theirs,m.id);
      if(!t){if(!b||!eq(m,b))out.push(m)}else out.push(merge3(b||{},m,t))}
    for(const t of theirs)if(!f(mine,t.id)&&!f(base,t.id))out.push(clone(t));
    return out;
  }
  if(isObj(base)&&isObj(mine)&&isObj(theirs)){
    const out={};
    for(const k of new Set([...Object.keys(mine),...Object.keys(theirs)])){const v=merge3(base[k],mine[k],theirs[k]);if(v!==undefined)out[k]=v}
    return out;
  }
  return mine;
}

// Hochgeladene Bilder im Browser merken, damit sie ein Neuladen überstehen
const keep=p=>p.startsWith('art/')||p.startsWith('extras/');
const idb=()=>new Promise((ok,no)=>{const r=indexedDB.open('familyHeroes',1);r.onupgradeneeded=()=>r.result.createObjectStore('img');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const stored={};let queue=Promise.resolve();
function syncImages(){
  queue=queue.then(async()=>{
    const db=await idb(),store=()=>db.transaction('img','readwrite').objectStore('img');
    for(const [p,url] of Object.entries(pending))if(keep(p)&&stored[p]!==url){const blob=await (await fetch(url)).blob();store().put(blob,p);stored[p]=url}
    for(const p of Object.keys(stored))if(!pending[p]){store().delete(p);delete stored[p]}
  }).catch(e=>{console.error(e);toast('Bild kann nicht gemerkt werden, bitte gleich speichern')});
}
async function restoreImages(){
  try{
    const db=await idb();
    await new Promise(ok=>{const r=db.transaction('img').objectStore('img').openCursor();r.onerror=ok;
      r.onsuccess=()=>{const c=r.result;if(!c)return ok();stored[c.key]=pending[c.key]=URL.createObjectURL(c.value);c.continue()}});
  }catch(e){console.error(e)}
}

// ---------- Liste der Änderungen ----------
const LABEL={name:'Name',subtitle:'Untertitel',ability:'Effekt',bad:'Schlimme Sache',motif:'Bild-Motiv',type:'Typ',status:'Status',power:'Stärke',bonus:'Bonus',run:'Flucht',loot:'Beute-Karten',levels:'Level',qty:'Anzahl im Deck',no:'Kartennummer',set:'Set',slot:'Ausrüstungsplatz',icon:'Icon',person:'Bild mit Person',image:'Kartendatei',art:'Bild',color:'Farbe',hands:'Hände',back:'Rückseite',text:'Text',from:'Von',kind:'Art',cardId:'Karte',prompt:'Prompt',targets:'Ziele',total:'Gesamtzahl',stylePrompt:'Stil-Prompt',objectPrompt:'Prompt „nur Objekt“',personPrompt:'Prompt „mit Person“',heroPrompt:'Prompt für Helden'};
function fields(a,b){return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>!eq(a[k],b[k])).map(k=>[LABEL[k]||k,a[k],b[k]])}
function listDiff(group,old,now,title,extra){
  const out=[];
  for(const n of now){const o=old.find(x=>x.id===n.id),img=extra(n);
    if(!o)out.push({group,id:n.id,title:title(n),state:'neu',rows:img?[img]:[]});
    else{let rows=fields(o,n);if(img)rows=[...rows.filter(r=>r[0]!=='Bild'&&r[0]!=='Kartendatei'),img];if(rows.length)out.push({group,id:n.id,title:title(n),state:'geändert',rows})}}
  for(const o of old)if(!now.find(x=>x.id===o.id))out.push({group,id:o.id,title:title(o),state:'gelöscht',rows:[]});
  return out;
}
function changes(){
  const img=p=>p&&pending[p]?['Bild',undefined,'neu hochgeladen']:null;
  const short=s=>String(s||'').slice(0,50);
  const out=[...listDiff('cards',saved.cards,D.cards,c=>c.name||c.id,c=>img(c.art)),
    ...listDiff('ideas',saved.ideas||[],D.ideas||[],i=>short(i.text),()=>null),
    ...listDiff('extras',saved.meta.extras||[],D.meta.extras||[],e=>e.name||e.id,e=>img(e.image))];
  for(const k of new Set([...Object.keys(saved.meta),...Object.keys(D.meta)])){
    if(k==='extras'||eq(saved.meta[k],D.meta[k]))continue;
    const a=saved.meta[k],b=D.meta[k];
    out.push({group:'meta',id:k,title:LABEL[k]||k,state:'geändert',rows:isObj(a)&&isObj(b)?fields(a,b).map(([l,x,y])=>[TYPES[l]||l,x,y]):[['Wert',a,b]]});
  }
  return out;
}
// Eine einzelne Änderung auf den Stand im Repo zurücksetzen
function revert(group,id){
  if(group==='meta'){if(saved.meta[id]===undefined)delete D.meta[id];else D.meta[id]=clone(saved.meta[id]);return}
  const pick=X=>group==='cards'?X.cards:group==='ideas'?(X.ideas||[]):(X.meta.extras||[]);
  const now=pick(D),old=pick(saved).find(x=>x.id===id),i=now.findIndex(x=>x.id===id),cur=now[i];
  for(const p of [cur&&cur.art,group==='extras'&&cur&&cur.image])if(p){delete pending[p];delete pending['cards/'+id+'.png']}
  if(!old){if(i>=0)now.splice(i,1)}else if(i>=0)now[i]=clone(old);else now.push(clone(old));
  // neue Karte verworfen: die Idee dazu ist wieder offen
  if(group==='cards'&&!old)for(const idea of D.ideas)if(idea.cardId===id)revert('ideas',idea.id);
}

const GROUPS={cards:'Karten',ideas:'Ideen',extras:'Logo & Rückseiten',meta:'Einstellungen'};
const val=v=>v===undefined||v===null||v===''?'<i>leer</i>':esc(typeof v==='object'?JSON.stringify(v):v);
window.showDiff=()=>{
  const L=changes();
  $('#dlg').innerHTML=`<div class="difflist"><h3>Änderungen gegenüber dem Repo (${L.length})</h3>${L.length?'':'<p>Alles ist gespeichert.</p>'}
  ${Object.entries(GROUPS).map(([g,name])=>{const l=L.filter(x=>x.group===g);return l.length?`<h4>${name}</h4>`+l.map(x=>`<div class="diff"><div class="diffhead"><span class="state ${x.state}">${x.state}</span><b>${esc(x.title)}</b>
    ${g==='cards'&&x.state!=='gelöscht'?`<button type="button" onclick="edit('${esc(x.id)}')">Öffnen</button>`:''}<button type="button" onclick="undoChange('${g}','${esc(x.id)}')">↶ Zurück</button></div>
    ${x.rows.map(([k,a,b])=>`<div class="diffrow"><small>${esc(k)}</small>${a===undefined?'':`<del>${val(a)}</del> → `}<ins>${val(b)}</ins></div>`).join('')}</div>`).join(''):''}).join('')}</div>
  <div class="dlgfoot">${L.length?`<button type="button" onclick="resetAll()">Alles verwerfen</button><button type="button" onclick="download('cards.json',JSON.stringify(D,null,1))">cards.json laden</button><button type="button" class="pri" onclick="saveAll()">💾 Alles speichern</button>`:`<button type="button" class="pri" onclick="$('#dlg').close()">Schließen</button>`}</div>`;
  $('#dlg').showModal();
};
window.undoChange=(g,id)=>{const y=$('#dlg').scrollTop;revert(g,id);dirty();render();showDiff();$('#dlg').scrollTop=y};
window.resetAll=()=>{if(!confirm('Alle ungespeicherten Änderungen verwerfen?'))return;for(const p in pending)delete pending[p];D=clone(saved);dirty();$('#dlg').close();render()};
window.saveAll=async()=>{const ok=await saveRepo();if(ok)$('#dlg').close();else if(ok===false)showDiff()};
