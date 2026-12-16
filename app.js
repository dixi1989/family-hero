const TYPES={held:'Helden',gegner:'Gegner',waffe:'Waffen',klamotte:'Klamotten',fahrzeug:'Fahrzeuge',falle:'Fallen',klasse:'Klassen',sonder:'Sonderkarten',ereignis:'Ereignisse'};
const KEY='familyHeroesData';let D,saved,tab='uebersicht',filt={type:'',status:'',set:'',q:''},lastTab=null;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function load(){
  saved=await (await fetch('cards.json?'+Date.now())).json();saved.ideas=saved.ideas||[];norm(saved);
  if(TABS[location.hash.slice(1)])tab=location.hash.slice(1);
  const l=localStorage.getItem(KEY),b=localStorage.getItem(BASE);
  D=l?JSON.parse(l):clone(saved);D.ideas=D.ideas||clone(saved.ideas);
  if(l&&b)D=merge3(JSON.parse(b),D,saved);
  else if(l){ // alter lokaler Stand ohne Vergleichsbasis: neue Felder, Karten und Ideen ergänzen
    for(const k in saved.meta)if(D.meta[k]===undefined)D.meta[k]=clone(saved.meta[k]);
    if((saved.meta.promptVersion||0)>(D.meta.promptVersion||0)){['objectPrompt','personPrompt','promptVersion'].forEach(k=>D.meta[k]=saved.meta[k])}
    if((saved.meta.targetsVersion||0)>(D.meta.targetsVersion||0)){['targets','targetsVersion'].forEach(k=>D.meta[k]=saved.meta[k])}
    for(const sc of saved.cards){const lc=D.cards.find(x=>x.id===sc.id);if(!lc)D.cards.push(clone(sc));else for(const k in sc)if(lc[k]===undefined&&!(k==='image'&&lc.image===null))lc[k]=clone(sc[k])}
    for(const se of (saved.meta.extras||[]))if(!(D.meta.extras||[]).find(x=>x.id===se.id))(D.meta.extras=D.meta.extras||[]).push(clone(se));
    for(const si of saved.ideas)if(!D.ideas.find(x=>x.id===si.id))D.ideas.push(clone(si));
  }
  norm();await restoreImages();if(l)dirty();
  render();
}
function dirty(){
  if(changes().length){localStorage.setItem(KEY,JSON.stringify(D));localStorage.setItem(BASE,JSON.stringify(saved))}
  else{localStorage.removeItem(KEY);localStorage.removeItem(BASE)}
  syncImages();updDirty();
}
function updDirty(){
  const n=changes().length;$('#dirty').hidden=!n;$('#ndiff').textContent=n===1?'1 Änderung':n+' Änderungen';
  const u=$('#undoCard');if(u&&snap)u.hidden=!changes().some(x=>x.group==='cards'&&x.id===snap.id);
}
function download(name,text,type='application/json'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()}
const TABS={uebersicht:'Übersicht',karten:'Karten',balance:'Balance-Test',extras:'Logo & Rückseiten','3d':'🧊 3D-Ansicht',druck:'Druck & Export'};
function norm(D_=D){const D=D_;const E=D.meta&&D.meta.extras;if(E)D.meta.extras=E.filter((e,i)=>i===E.indexOf(E.find(o=>o.id===e.id&&o.image)||E.find(o=>o.id===e.id)));let mx=Math.max(0,...(D.cards||[]).map(c=>c.no||0));(D.cards||[]).forEach(c=>{if(c.icon&&window.ICONS&&!ICONS[c.icon]&&EMOJI2ICON[c.icon])c.icon=EMOJI2ICON[c.icon];if(!c.no)c.no=++mx;if(!c.set)c.set='FH1'});const m={};(D.cards||[]).forEach(c=>{m[c.id]=c;if((c.art||c.image)&&c.status!=='fertig')c.status='fertig'});(D.ideas||[]).forEach(i=>{if(i.cardId&&m[i.cardId]&&m[i.cardId].status==='fertig'&&i.status!=='karte')i.status='karte'})}
function render(){norm();
  const same=lastTab===tab,y=scrollY,draft=same&&$('#itext')?[$('#itext').value,$('#ikind').value]:null;
  if(location.hash.slice(1)!==tab)history[lastTab===null?'replaceState':'pushState'](null,'','#'+tab);
  lastTab=tab;
  $('#tabs').innerHTML=Object.entries(TABS).map(([k,v])=>`<button class="${k===tab?'on':''}" onclick="tab='${k}';render()">${v}</button>`).join('');
  $('#view').innerHTML=VIEWS[tab]();updDirty();(AFTER[tab]||(()=>{}))();hydrate();
  document.body.classList.toggle('kids',kidsMode&&tab==='ideen');
  if(draft&&draft[0]){$('#itext').value=draft[0];$('#ikind').value=draft[1]}
  uxAfter(same,y);
}
const byType=t=>D.cards.filter(c=>c.type===t);
const count=(t,s)=>byType(t).filter(c=>!s||c.status===s).reduce((n,c)=>n+(c.qty||1),0);
const pending={};const imgSrc=c=>c.image?(pending[c.image]||c.image):'';
function tile(c){return `<div class="tile" data-id="${c.id}" data-q="${esc([c.name,c.subtitle,c.ability,c.bad,c.motif].filter(Boolean).join(' ').toLowerCase())}" style="--c:${COL[c.type]||'#281909'}" onclick="edit('${c.id}')">${c.art?`<img data-card="${c.id}" data-sc=".4" alt="">`:c.image?`<img src="${esc(imgSrc(c))}" alt="">`:`<div class="ph">${esc(c.name)}<br>${c.bonus!=null?'+'+c.bonus:''}</div>`}${c.art||c.image?`<div class="dlwrap"><button type="button" class="dl" title="Karte herunterladen" aria-label="${esc(c.name)} herunterladen" onclick="event.stopPropagation();dlCard('${c.id}')">⬇</button></div>`:''}<span class="badge ${c.status}">${c.status}</span><b>${esc(c.name)}</b><span>${esc(c.subtitle||'')}</span></div>`}
function meta(c){const p=[];if(c.power!=null)p.push('Stärke '+c.power);if(c.bonus!=null&&c.type!=='gegner')p.push('Bonus +'+c.bonus);if(c.run)p.push('Weglaufen '+(c.run>0?'+':'')+c.run);return p.join(' · ')}
const PERSON={held:1,gegner:1,falle:1};
const hasPerson=c=>c.person!==undefined?c.person:!!PERSON[c.type];
function promptFor(c){return D.meta.stylePrompt+'\n\n'+(hasPerson(c)?(D.meta.personPrompt||''):(D.meta.objectPrompt||''))+'\n\nMotiv: '+(c.motif||c.name)+(c.type==='held'?'\n'+D.meta.heroPrompt:'')}

const DEFS={gegner:{power:5,loot:1,levels:1,bad:'Er ärgert dich: Im nächsten Kampf -2.',sim:'malus2n'},waffe:{bonus:1,hands:1},klamotte:{bonus:1,slot:'koerper'},fahrzeug:{bonus:2,run:2},falle:{ability:'Du hast Pech: Eine Runde aussetzen.',sim:'skip'},sonder:{ability:'Einmalig: +2 im Kampf.'},ereignis:{ability:'Gilt für alle bis zur nächsten Runde.',sim:'none'},klasse:{ability:'Klassen-Fähigkeit: noch festlegen.'},held:{ability:'Heldenkraft: noch festlegen.',sim:'fight1'}};
const MOTIF={
ereignis:'Die Alltags-Szene "{n}"{s} als Stimmungsbild, gut erkennbar und lustig{e}',
gegner:'Ganzkörper-Monster "{n}"{s}: übertriebene Comic-Figur, die aus dem Namen entsteht (typische Merkmale und Requisiten von "{n}" als Körper, riesige freche Augen, großes Maul mit Zähnen, Bewegungslinien), bedrohlich und trotzdem albern. Im Hintergrund eine passende Alltagsumgebung (Wohnzimmer, Schule, Garten oder Straße) mit kleinen Details{e}',
waffe:'Der Gegenstand "{n}"{s} groß und mittig, schräg von vorn, wie eine legendäre Waffe in Szene gesetzt: Glanzlichter, Funken oder Wirkungs-Linien, kleine lustige Details am Gegenstand, ein paar Alltags-Requisiten im Hintergrund{e}',
klamotte:'Das Kleidungsstück "{n}"{s} einzeln und groß mittig, leicht schräg dargestellt, mit auffälligen Mustern, Falten, kleinen lustigen Details (Flecken, Sticker, Nähte), um es herum ein paar Glitzer-Akzente oder Duftlinien{e}',
fahrzeug:'Das Fahrzeug "{n}"{s} in Fahrt, von der Seite, leicht übertrieben (zu voll beladen, wackelig oder zu schnell), Staubwolken und Tempo-Linien, ein lachender Fahrer, einfacher Hintergrund mit Weg oder Straße{e}',
falle:'Szene zum Pech "{n}"{s}: ein genervter oder entsetzter Held in der Mitte, der gerade vom Pech erwischt wird, mit deutlich sichtbarer Ursache (Gegenstand, Wolke, Pfütze, Chaos) und übertriebener Mimik, Alltags-Hintergrund{e}',
sonder:'Der Gegenstand oder die Szene "{n}"{s} groß und mittig, klar erkennbar, mit lustigen Details und kleinen Wirkungs-Effekten (Funken, Sterne, Wellen), dazu eine passende kleine Alltags-Umgebung{e}',
klasse:'Heldenklasse "{n}"{s}: Held in typischer Pose mit Klassen-Ausrüstung und Symbol, selbstbewusstes Grinsen, Schweif aus Funken oder Staub, bunter Hintergrund{e}',
held:'Familien-Held "{n}"{s} in heroischer, freundlicher Pose mit seinen Alltags-Requisiten, lachendes Gesicht, Umhang oder Accessoire, lustige Details, einfacher bunter Hintergrund{e}'};
window.fillDefaults=(quiet)=>{let n=0;const SLOTICO={kopf:'helm',schuhe:'schuh',koerper:'hose'};
  D.cards.forEach(c=>{if(c.status==='fertig'||c.art)return;let ch=false;const d=DEFS[c.type]||{};
    Object.entries(d).forEach(([k,v])=>{if(c[k]===undefined||c[k]===null||c[k]===''){c[k]=v;ch=true}});
    if(c.type==='sonder'&&c.bonus===undefined&&d.ability&&c.ability===d.ability){c.bonus=2;ch=true}
    if(c.type==='klamotte'&&!c.icon){c.icon=SLOTICO[c.slot]||'shirt';ch=true}
    if(!c.motif){c.motif=(MOTIF[c.type]||'Lustiges Motiv "{n}"{s}').replace(/\{n\}/g,c.name||'').replace('{s}',c.subtitle?' (Spruch: "'+c.subtitle+'")':'').replace('{e}',(c.bad||c.ability)?'. Die Szene zeigt den Effekt: '+(c.bad||c.ability):'.');ch=true}
    if(c.qty==null){c.qty=1;ch=true}if(!c.set){c.set=D.meta.defaultSet||'FH1';ch=true}
    if(ch)n++});
  if(n){dirty();render()}if(!quiet)alert(n?n+' Karten mit Standardwerten und Gemini-Motiv ergänzt (nur Ideen ohne Bild). Prompts sind jetzt in jeder Karte aktuell.':'Alle Ideen-Karten sind bereits vollständig.');return n};
const VIEWS={
uebersicht(){
  const tg=D.meta.targets;
  const t=Object.keys(TYPES).map(k=>{const have=count(k),done=count(k,'fertig'),goal=tg[k]||0,pct=goal?Math.min(100,done/goal*100):0;
   return `<div class="box"><b>${TYPES[k]}</b><div class="bar ${done<goal?'warn':''}"><i style="width:${pct}%"></i></div>${done} fertig · ${have-done} ohne Bild · Ziel <input type="number" style="width:4rem" value="${goal}" onchange="D.meta.targets['${k}']=+this.value;dirty();render()"><br><small>${done<goal?`Es fehlen noch ${goal-have>0?goal-have+' Karten':'Bilder für '+(goal-done)}`:'Ziel erreicht'}</small></div>`}).join('');
  const gaps=Object.keys(TYPES).filter(k=>count(k)<(tg[k]||0)).map(k=>`${TYPES[k]}: ${(tg[k]||0)-count(k)}`).join(', ')||'keine';
  const todo=D.cards.filter(c=>c.status==='idee').length;
  const GR=[['Gegner',['gegner'],24],['Fallen',['falle'],11],['Helden + Klassen',['held','klasse'],14],['Ausrüstung',['waffe','klamotte','fahrzeug'],30],['Sonder / Einmal-Karten',['sonder'],21]];
  const tot=D.cards.reduce((n,c)=>n+(c.qty||1),0),ttot=Object.values(tg).reduce((a,b)=>a+b,0)||1;
  const cmp=`<h2>Vergleich mit Munchkin 1</h2><p><small>Munchkin-Anteile sind grobe Richtwerte (ca. 168 Karten). Wir: ${tot} Karten angelegt (Mehrfach-Karten über „Anzahl“ mitgezählt), Ziel ${ttot} (Munchkin 1: ca. 171).</small></p><table class="cmp"><tr><th>Gruppe</th><th>Jetzt</th><th>Ziel</th><th>Munchkin</th><th>Nachlegen</th></tr>${GR.map(([n,ks,ref])=>{const h=ks.reduce((a,k)=>a+count(k),0),g=ks.reduce((a,k)=>a+(tg[k]||0),0),miss=Math.max(0,g-h);return `<tr><td>${n}</td><td>${h} (${Math.round(h/tot*100)} %)</td><td>${g} (${Math.round(g/ttot*100)} %)</td><td>${ref} %</td><td><b style="color:${miss?'#c82328':'#2a8a3a'}">${miss?'+'+miss:'ok'}</b></td></tr>`}).join('')}</table>`;
  return `<h2>Stand</h2><p>${D.cards.reduce((n,c)=>n+(c.qty||1),0)} Karten angelegt, davon ${D.cards.filter(c=>c.status!=='idee').length} Motive mit Bild fertig, <b>${todo} warten auf ein Bild</b>.${todo?' <button class="pri" onclick="gemQueue()">Offene Karten → Gemini</button>':''} Noch zu füllende Lücken (Ziel minus angelegt): <b>${gaps}</b>.</p><div class="stat">${t}</div>${cmp}
  <h2>So geht's</h2><ol><li><b>Karte öffnen</b>: Der Gemini-Prompt steht direkt in der Karte. Kopieren, Bild erzeugen.</li><li>Bild bei Claude hochladen, ich setze die Karte und lege sie im Repo ab.</li><li><b>Balance-Test</b> prüft Werte, <b>Druck &amp; Export</b> liefert die Dateien für den Druckdienst.</li></ol><p><small>Änderungen werden zuerst nur in diesem Browser gesammelt. Oben unter „Ansehen“ siehst du, was vom Repo abweicht, und speicherst alles auf einmal.</small></p>`},
karten(){
  const list=D.cards.filter(c=>(!filt.type||c.type===filt.type)&&(!filt.status||c.status===filt.status)&&(!filt.set||(c.set||'FH1')===filt.set));
  const sets=[...new Set(D.cards.map(c=>c.set||'FH1'))];
  return `<div class="row filters"><input type="search" id="q" placeholder="🔍 Karte suchen" aria-label="Karte suchen" value="${esc(filt.q)}" oninput="filt.q=this.value;search()"><select style="width:auto" onchange="filt.type=this.value;render()"><option value="">Alle Typen</option>${Object.entries(TYPES).map(([k,v])=>`<option value="${k}" ${filt.type===k?'selected':''}>${v}</option>`).join('')}</select>
  <select style="width:auto" onchange="filt.status=this.value;render()"><option value="">Alle</option><option ${filt.status==='fertig'?'selected':''}>fertig</option><option ${filt.status==='idee'?'selected':''}>idee</option></select>${sets.length>1?`<select style="width:auto" onchange="filt.set=this.value;render()"><option value="">Alle Sets</option>${sets.map(k=>`<option ${filt.set===k?'selected':''}>${k}</option>`).join('')}</select>`:''}<button onclick="fillDefaults()">Lücken mit Defaults füllen</button><span id="qcount">${list.length} Karten</span></div>
  <div id="cardgrid">${Object.entries(TYPES).filter(([k])=>list.some(c=>c.type===k)).map(([k,v])=>{const l=list.filter(c=>c.type===k).sort((x,y)=>(x.no||0)-(y.no||0));return `<section class="grp"><h3 class="grph" style="border-color:${COL[k]||'#281909'}">${v} <small>${l.length} Karten${l.some(c=>c.status==='idee')?`, ${l.filter(c=>c.status==='idee').length} warten auf Bild`:''}</small></h3><div class="grid">${l.map(tile).join('')}</div></section>`}).join('')}</div><p id="qnone" hidden>Keine Karte gefunden.</p>
  <h3>Logo &amp; Rückseiten</h3><div class="grid">${(D.meta.extras||[]).map(e=>`<div class="tile" style="--c:#281909" onclick="tab='extras';render()">${e.image?`<img src="${esc(pending[e.image]||e.image)}" alt="">`:`<div class="ph">noch kein Bild</div>`}${e.image?`<div class="dlwrap"><button type="button" class="dl" title="Herunterladen" aria-label="${esc(e.name)} herunterladen" onclick="event.stopPropagation();dlExtra('${e.id}')">⬇</button></div>`:''}<span class="badge ${e.image?'fertig':'idee'}">${e.image?'fertig':'idee'}</span><b>${esc(e.name)}</b><span>${esc(e.hint||'')}</span></div>`).join('')}</div>
  <details style="margin-top:1rem"><summary><b>Kartennummern</b></summary>
  <div class="row"><b>Kartennummer</b> <label style="margin:0">Gesamtzahl <input type="number" style="width:5rem" placeholder="${D.cards.length}" value="${D.meta.total||''}" onchange="D.meta.total=this.value?+this.value:undefined;if(!this.value)delete D.meta.total;dirty();render()"></label> <button onclick="renum()">Neu durchnummerieren</button> <small>(leer = Anzahl aller Karten)</small></div></details>
  <details style="margin-top:1rem"><summary><b>Sammel-Prompts &amp; Stil-Prompts</b></summary>${VIEWS.prompts()}</details>`},
neu(){return `<h2>Neue Kartenidee</h2>`+form({type:filt.type||'waffe',status:'idee',qty:1},true)},
prompts(){
  const todo=D.cards.filter(c=>c.status==='idee');
  const grp=Object.keys(TYPES).map(k=>{const l=todo.filter(c=>c.type===k);if(!l.length)return'';
   const all=`${D.meta.stylePrompt}\n\n${D.meta.objectPrompt||''}\nBei Motiven mit [MIT PERSON] darf eine Person gezeichnet werden, bei [NUR OBJEKT, KEINE PERSON] niemals.\n\nErzeuge nacheinander ein Bild pro Motiv, warte nach jedem auf "weiter":\n`+l.map((c,i)=>`${i+1}. ${hasPerson(c)?'[MIT PERSON] ':'[NUR OBJEKT, KEINE PERSON] '}${c.motif||c.name}`).join('\n');
   return `<div class="box" style="margin:.7rem 0"><b>${TYPES[k]} (${l.length})</b> <button onclick="cp(${JSON.stringify(all).replace(/"/g,'&quot;')})">Sammel-Prompt kopieren</button>${l.map(c=>`<div class="row"><span style="flex:1"><b>${esc(c.name)}</b> <small>${hasPerson(c)?'👤 mit Person · <a href="#" onclick="styleRef(\'person\');return false">Vorlage Person</a>':'📦 nur Objekt · <a href="#" onclick="styleRef(\'objekt\');return false">Vorlage Objekt</a>'}</small>: ${esc(c.motif)}</span><label style="margin:0"><input type="checkbox" style="width:auto" ${hasPerson(c)?'checked':''} onchange="D.cards.find(x=>x.id==='${c.id}').person=this.checked;dirty();render()"> Person</label><button onclick="cp(${JSON.stringify(promptFor(c)).replace(/"/g,'&quot;')})">Prompt</button></div>`).join('')}</div>`}).join('');
  return `${todo.length?`<div class="box" style="margin:.7rem 0"><b>🤖 Alle ${todo.length} offenen Karten nacheinander in Gemini</b><p style="margin:.3rem 0">Öffnet Gemini mit einer Warteschlange. Der <a href="tools/gemini-helfer.user.js">Gemini-Helfer</a> (einmalig in Tampermonkey/Violentmonkey installieren) setzt pro Karte Prompt und Stilvorlage ein, du sendest selbst ab.</p><button class="pri" onclick="gemQueue()">Offene Karten → Gemini</button></div>`:''}<p>Hinweis: Gemini versteht Sammel-Prompts nicht zuverlässig, einzelne Prompts stehen direkt in jeder Karte (Karte öffnen). Hier kannst du die Stil-Prompts ändern und Sammel-Prompts kopieren. Die passende Stilvorlage als Bild: <a href="#" onclick="styleRef('objekt');return false">Vorlage Objekte</a> · <a href="#" onclick="styleRef('person');return false">Vorlage Personen</a>.</p>
  <label>Stil-Prompt (gilt für alle)</label><textarea onchange="D.meta.stylePrompt=this.value;dirty()">${esc(D.meta.stylePrompt)}</textarea>
  <label>Zusatz: nur Objekt (Waffen, Klamotten, Fahrzeuge …)</label><textarea onchange="D.meta.objectPrompt=this.value;dirty()">${esc(D.meta.objectPrompt)}</textarea>
  <label>Zusatz: mit Person (Helden, Gegner, Fallen)</label><textarea onchange="D.meta.personPrompt=this.value;dirty()">${esc(D.meta.personPrompt)}</textarea>
  <label>Zusatz für Helden</label><input value="${esc(D.meta.heroPrompt)}" onchange="D.meta.heroPrompt=this.value;dirty()">${grp||'<p>Alle Karten haben ein Bild. 🎉</p>'}`},
balance(){return `<h2>Balance-Test</h2><p>Simuliert Partien mit vereinfachten Regeln (alle Karten werden automatisch ausgespielt, Heldenfähigkeiten grob angenähert). Gut, um grobe Schieflagen zu sehen, kein Ersatz für echte Testrunden.</p>
 <div class="row"><label>Spieler <select id="sp" style="width:auto">${[2,3,4,5,6].map(n=>`<option ${n===4?'selected':''}>${n}</option>`).join('')}</select></label><label>Partien <select id="sg" style="width:auto"><option>1000</option><option selected>3000</option><option>10000</option></select></label><label><input type="checkbox" id="si" checked style="width:auto"> Karten mit Status „idee“ mitsimulieren</label><button class="pri" onclick="runSim()">Simulation starten</button></div><div id="simout"></div>`},
druck(){
  const done=D.cards.filter(c=>c.image);const tot=done.reduce((n,c)=>n+(c.qty||1),0);
  return `<h2>Druck &amp; Export</h2><p>${done.length} Karten mit Bild, zusammen ${tot} Exemplare, dazu ${MERK.n} Merkkarten. Format Poker 63 x 88 mm, Bilder 822 x 1122 px (300 dpi).</p>
  <div class="row"><button class="pri" onclick="zip()">ZIP mit Karten, Merkkarten, Rückseiten und Anleitung</button><button onclick="window.print()">Druckvorschau Karten (A4, 3 x 3)</button><button onclick="download('kartenliste.csv',csv(),'text/csv')">Kartenliste als CSV</button></div>
  <h3>🖨 Selbst drucken im Copyshop (A4)</h3><div class="box"><p style="margin:.2rem 0">Alle Karten und 4 Merkkarten, 9 pro A4-Bogen, Vorder- und Rückseite liegen beim beidseitigen Druck genau übereinander. Im Copyshop: <b>beidseitig, an der langen Kante wenden, Größe 100 %</b> (nicht „an Seite anpassen“), dickes Papier ab 300 g. Danach an den Schnittmarken ausschneiden.</p><div class="row"><a href="druck/copyshop-a4.pdf" download="Family Heroes Copyshop A4.pdf"><button type="button" class="pri">⬇ A4-Bögen als PDF</button></a></div><p style="margin:.3rem 0 0"><small>Stand: fester Export. Nach Kartenänderungen neu erzeugen lassen. Tipp: erst einen Bogen als Probe drucken und gegen das Licht halten.</small></p></div>
  <h3>📖 Anleitung (A4)</h3><div class="box"><p style="margin:.2rem 0">3 Seiten A4, farbig. Im Druckdialog „Hintergrundgrafiken“ einschalten.</p><div class="row"><button class="pri" onclick="window.open('anleitung.html?druck=1','_blank')">Anleitung drucken</button><a href="anleitung.pdf" download="Family Heroes Anleitung.pdf"><button type="button">⬇ Anleitung als PDF</button></a></div></div>
  <h3>🃏 Merkkarte (${MERK.n}×, Vorder- und Rückseite)</h3><div class="box"><div class="row" style="gap:.6rem">${MERK.files.map(([f,n])=>`<figure style="margin:0;text-align:center;width:110px"><img src="${f}" style="width:110px;border-radius:6px;cursor:zoom-in" onclick="zoomImg(this.src,'${n}')"><figcaption><small>${n}</small></figcaption></figure>`).join('')}</div><p style="margin:.4rem 0 0"><small>Beim Druckdienst als doppelseitige Karte mit Anzahl ${MERK.n} anlegen.</small></p></div>
  <p><small>Die Rückseiten liegen in der ZIP unter „rueckseiten“, die Merkkarte unter „merkkarte“.</small></p>
  <table><tr><th>Karte</th><th>Typ</th><th>Anzahl</th></tr>${done.map(c=>`<tr><td>${esc(c.name)}</td><td>${TYPES[c.type]}</td><td>${c.qty||1}</td></tr>`).join('')}<tr><td>Merkkarte</td><td>Merkkarte (doppelseitig)</td><td>${MERK.n}</td></tr></table>
  <div class="print">${done.flatMap(c=>Array(c.qty||1).fill(c.art?`<img data-card="${c.id}" data-sc=".8">`:`<img src="${esc(imgSrc(c))}">`)).join('')}${MERK.files.flatMap(([f])=>Array(MERK.n).fill(`<img src="${f}">`)).join('')}</div>`}
};
VIEWS.extras=()=>`<h2>Logo &amp; Kartenrückseiten</h2><p>Prompt kopieren oder direkt zu Gemini springen, Bild erzeugen, hier hochladen. Prompts lassen sich ändern. Die Rückseiten kommen in die ZIP unter „rueckseiten“.</p>`+(D.meta.extras||[]).map((e,i)=>`<div class="box" style="margin:.7rem 0"><div class="row"><div style="flex:0 0 150px">${e.image?`<img src="${esc(pending[e.image]||e.image)}" style="width:150px;border:3px solid var(--ink);border-radius:8px">`:`<div class="ph" style="width:150px;display:flex;align-items:center;justify-content:center;text-align:center">noch kein Bild</div>`}</div>
 <div style="flex:1;min-width:240px"><b>${esc(e.name)}</b><br><small>${esc(e.hint||'')}</small><textarea style="min-height:150px" onchange="D.meta.extras[${i}].prompt=this.value;dirty()">${esc(e.prompt)}</textarea>
 <div class="row"><button onclick="cp(D.meta.extras[${i}].prompt)">Prompt kopieren</button><button class="pri" onclick="gem(D.meta.extras[${i}].prompt)">→ Gemini</button>${e.image?`<button type="button" onclick="dlExtra('${e.id}')">⬇ Herunterladen</button>`:''}</div>
 <label>Bild hochladen</label><input type="file" accept="image/*" onchange="upExtra(${i},this.files[0])"></div></div></div>`).join('');
window.upExtra=async(i,file)=>{if(!file)return;const e=D.meta.extras[i];const bmp=await createImageBitmap(file);const k=Math.min(1,1400/bmp.width);const cv=document.createElement('canvas');cv.width=Math.round(bmp.width*k);cv.height=Math.round(bmp.height*k);cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
  const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.92));const path='extras/'+e.id+'.jpg';pending[path]=URL.createObjectURL(blob);e.image=path;dirty();render();toast('Bild gesetzt, noch ins Repo speichern')};
const MERK={n:4,files:[['merkkarte/vorderseite.png','Vorderseite'],['merkkarte/rueckseite.png','Rückseite']]};
const BACK={gegner:'rueck_tuer',falle:'rueck_tuer',klasse:'rueck_tuer',held:'rueck_held',waffe:'rueck_schatz',klamotte:'rueck_schatz',fahrzeug:'rueck_schatz',sonder:'rueck_schatz',ereignis:'rueck_ereignis'};
let v3={id:null,rx:-8,ry:-25,auto:false};
const list3=()=>D.cards.filter(c=>c.art||c.image);
VIEWS['3d']=()=>{const L=list3();if(!v3.id||!L.find(c=>c.id===v3.id))v3.id=L[0]&&L[0].id;
  return `<h2>3D-Ansicht</h2><p>Karte mit Finger oder Maus ziehen zum Drehen. Doppeltippen dreht um. Pfeiltasten wechseln die Karte. So sieht sie gedruckt aus, inklusive Rückseite und Kartendicke.</p>
  <div class="row"><button onclick="go3(-1)">◀</button><select id="sel3" style="width:auto;max-width:60vw" onchange="v3.id=this.value;show3()">${L.map(c=>`<option value="${c.id}" ${c.id===v3.id?'selected':''}>${esc(c.name)} (${TYPES[c.type]})</option>`).join('')}</select><button onclick="go3(1)">▶</button><button onclick="flip3()">🔄 Umdrehen</button><label><input type="checkbox" style="width:auto" ${v3.auto?'checked':''} onchange="v3.auto=this.checked;spin3()"> Dreht sich</label></div>
  <div class="scene" id="scene"><div class="card3d" id="c3d"><div class="face front"><img id="f3" alt=""></div><div class="face back" id="b3"></div><div class="edge el"></div><div class="edge er"></div><div class="edge et"></div><div class="edge eb"></div></div></div><div class="shadow3"></div>`};
function app3(){const e=$('#c3d');if(e){e.style.transform=`rotateX(${v3.rx}deg) rotateY(${v3.ry}deg)`;e.style.setProperty('--g',(((v3.ry%360)+360)%360)/360*160-30+'%')}}
window.show3=async()=>{const c=D.cards.find(x=>x.id===v3.id);if(!c||!$('#c3d'))return;const f=$('#f3');f.src=c.art?await renderUrl(c,.8):imgSrc(c);
  const bk=c.back||BACK[c.type];const be=(D.meta.extras||[]).find(e=>e.id===bk);$('#b3').innerHTML=bk==='none'?`<div class="noback" style="background:#3a2a2e">Helden haben keine eigene Rückseite<br><small>Sie liegen offen auf dem Tisch</small></div>`:be&&be.image?`<img src="${esc(pending[be.image]||be.image)}" alt="">`:`<div class="noback">Rückseite fehlt noch<br><small>Tab „Logo &amp; Rückseiten“</small></div>`;app3()};
window.go3=d=>{const L=list3();let i=L.findIndex(c=>c.id===v3.id);i=(i+d+L.length)%L.length;v3.id=L[i].id;const s=$('#sel3');if(s)s.value=v3.id;show3()};
window.flip3=()=>{const e=$('#c3d');e.style.transition='transform .6s';v3.ry=Math.round(v3.ry/180)*180+180;app3();setTimeout(()=>{if(e)e.style.transition=''},650)};
window.spin3=()=>{if(!v3.auto)return;const step=()=>{if(!v3.auto||!$('#c3d'))return;v3.ry+=.6;app3();requestAnimationFrame(step)};requestAnimationFrame(step)};
const AFTERS3=()=>{show3();const sc=$('#scene');let dr=null;
  sc.onpointerdown=e=>{dr={x:e.clientX,y:e.clientY};sc.setPointerCapture(e.pointerId);sc.style.cursor='grabbing';v3.auto=false;const cb=document.querySelector('#view input[type=checkbox]');if(cb)cb.checked=false};
  sc.onpointermove=e=>{if(!dr)return;v3.ry+=(e.clientX-dr.x)*.6;v3.rx=Math.max(-70,Math.min(70,v3.rx-(e.clientY-dr.y)*.6));dr={x:e.clientX,y:e.clientY};app3()};
  sc.onpointerup=sc.onpointercancel=()=>{dr=null;sc.style.cursor='grab'};sc.ondblclick=flip3;spin3()};
document.addEventListener('keydown',e=>{if(e.key==='Backspace'){const t=e.target,ed=t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable);if(!ed)e.preventDefault()}if(tab==='3d'&&e.key==='ArrowRight')go3(1);if(tab==='3d'&&e.key==='ArrowLeft')go3(-1)});
VIEWS.extras_old=VIEWS.extras;
VIEWS.extras=()=>VIEWS.extras_old()+`<h2>Marke &amp; Downloads</h2><p>Logo und Icons zum Wiederverwenden (Karten, Anleitung, Druck, Webseite). Rechtsklick oder Tippen auf „Herunterladen“.</p><div class="grid">${[['logo.png','Logo mit Schriftzug, transparent'],['logo-wappen.png','Nur Wappen, transparent'],['apple-touch-icon.png','Handy-Icon 180 px'],['icon-192.png','Icon 192 px'],['favicon-32.png','Favicon 32 px']].map(([f,t])=>`<div class="tile" style="--c:#281909;background:#e8d3a4"><img src="${f}" style="object-fit:contain;background:repeating-conic-gradient(#fff 0 25%,#ddd 0 50%) 50%/16px 16px;aspect-ratio:1" alt=""><b>${f}</b><span>${t}</span><span><a href="${f}" download>Herunterladen</a></span></div>`).join('')}</div><p><a href="anleitung.html" target="_blank">📖 Spielanleitung öffnen</a> · Logo steckt auch in der Anleitung.</p>`;
const AFTER={};AFTER['3d']=()=>AFTERS3();
let ideaFilter='offen',who=localStorage.getItem('fhWho')||'Papa',kidsMode=false;
const WHO=['Papa','Mama','Josha','Marlon','Leonie','Omi','Opa','Tante','Onkel'];
const KINDS={karte:'Kartenidee',regel:'Regel',quatsch:'Quatsch',notiz:'Notiz',aufgabe:'Aufgabe'};
VIEWS.ideen=()=>{
  const L=D.ideas||[];const show=L.filter(i=>ideaFilter==='alle'||(ideaFilter==='offen'?i.status==='neu':i.status===ideaFilter));
  return `<h2>Ideenwerkstatt</h2><div class="box"><label>Neue Idee (darf auch Quatsch sein)</label><textarea id="itext" placeholder="Was fällt dir ein?"></textarea>
   <div>Von: ${WHO.map(w=>`<span class="chip ${w===who?'on':''}" onclick="who='${w}';localStorage.setItem('fhWho',who);render()">${w}</span>`).join('')}</div>
   <div class="row"><select id="ikind" style="width:auto">${Object.entries(KINDS).map(([k,v])=>`<option value="${k}" ${k==='karte'?'selected':''}>${v}</option>`).join('')}</select><button class="pri" onclick="addIdea()">Idee festhalten</button>
   <label style="margin:0 0 0 auto"><input type="checkbox" style="width:auto" ${kidsMode?'checked':''} onchange="kidsMode=this.checked;render()"> Kindermodus (große Schrift)</label></div></div>
   <div class="row">${['offen','karte','notiz','verworfen','alle'].map(s=>`<span class="chip ${s===ideaFilter?'on':''}" onclick="ideaFilter='${s}';render()">${s==='offen'?'Offen':s==='karte'?'Zur Karte geworden':s==='notiz'?'Nur Notiz':s==='verworfen'?'Verworfen':'Alle'}</span>`).join('')}<span>${show.length} Ideen</span></div>
   <div class="notes">${show.map(i=>`<div class="note ${i.kind} ${i.status!=='neu'?'done':''}"><span class="kindtag">${KINDS[i.kind]||i.kind}</span><small>von ${esc(i.from)}${i.date?' · '+i.date:''}</small><p style="margin:.4rem 0">${esc(i.text)}</p>
    <div class="row">${i.status==='neu'?`<button onclick="ideaToCard('${i.id}')">→ Karte</button><button class="pri" onclick="gem(${JSON.stringify(D.meta.stylePrompt+'\n\nMotiv: '+i.text).replace(/"/g,'&quot;')})">→ Gemini</button><button onclick="ideaSet('${i.id}','notiz')">Notiz</button><button onclick="ideaSet('${i.id}','verworfen')">Weg damit</button>`:`<span>${i.status==='karte'&&i.cardId?'Karte: '+esc((D.cards.find(c=>c.id===i.cardId)||{}).name||i.cardId):i.status}</span><button onclick="ideaSet('${i.id}','neu')">wieder öffnen</button>`}</div></div>`).join('')||'<p>Keine Ideen in dieser Ansicht.</p>'}</div>`};
window.addIdea=()=>{const t=$('#itext').value.trim();if(!t)return;D.ideas.unshift({id:'i'+Date.now(),text:t,from:who,kind:$('#ikind').value,status:'neu',date:new Date().toISOString().slice(0,10)});dirty();render();toast('Idee festgehalten')};
window.ideaSet=(id,s)=>{D.ideas.find(i=>i.id===id).status=s;dirty();render()};
window.ideaToCard=id=>{const i=D.ideas.find(x=>x.id===id);
  $('#dlg').innerHTML=`<h3>Idee wird Karte</h3><p>${esc(i.text)}</p><label>Kartentyp</label><select id="itype">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><label>Name der Karte</label><input id="iname" value="${esc(i.text.split(/[:.,!]/)[0].slice(0,40))}">
  <div class="row"><button class="pri" onclick="mkCard('${id}')">Karte anlegen</button><button onclick="$('#dlg').close()">Abbrechen</button></div>`;$('#dlg').showModal()};
window.mkCard=id=>{const i=D.ideas.find(x=>x.id===id);const t=$('#itype').value,n=$('#iname').value.trim()||'Neue Karte';
  const c={id:t[0]+'_'+Date.now()%100000,type:t,name:n,subtitle:'',ability:'',motif:i.text,status:'idee',image:null,qty:1,idea:id};D.cards.push(c);i.status='karte';i.cardId=c.id;dirty();$('#dlg').close();render();edit(c.id)};

window.renum=()=>{if(!confirm('Alle Karten neu durchnummerieren (Reihenfolge: Typ, dann Liste)? Die Nummern auf den Karten ändern sich dabei.'))return;const o=Object.keys(TYPES);[...D.cards].sort((a,b)=>o.indexOf(a.type)-o.indexOf(b.type)).forEach((c,i)=>c.no=i+1);dirty();render()};
window.cp=t=>{navigator.clipboard.writeText(t).then(()=>toast('Kopiert'))};
function toast(m){const d=document.createElement('div');d.textContent=m;d.style='position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#000;color:#fff;padding:.5rem 1rem;border-radius:8px;z-index:99';d.setAttribute('role','status');($('#dlg').open?$('#dlg'):document.body).append(d);setTimeout(()=>d.remove(),1200)}
function csv(){return 'Name;Typ;Anzahl;Datei\n'+D.cards.filter(c=>c.image).map(c=>[c.name,TYPES[c.type],c.qty||1,c.image.split('/').pop()].join(';')).join('\n')+'\nMerkkarte Vorderseite;Merkkarte;'+MERK.n+';merkkarte/vorderseite.png\nMerkkarte Rückseite;Merkkarte (Rückseite);'+MERK.n+';merkkarte/rueckseite.png'}
async function extraBlob(e){
  const src=await (await fetch(pending[e.image]||e.image)).blob();const bm=await createImageBitmap(src);
  const logo=e.id==='logo',cv=document.createElement('canvas');cv.width=logo?bm.width:822;cv.height=logo?bm.height:1122;
  const k=Math.max(cv.width/bm.width,cv.height/bm.height);cv.getContext('2d').drawImage(bm,(cv.width-bm.width*k)/2,(cv.height-bm.height*k)/2,bm.width*k,bm.height*k);
  return new Promise(r=>cv.toBlob(r,'image/png'))}
window.dlExtra=async id=>{const e=(D.meta.extras||[]).find(x=>x.id===id);if(!e)return;
  try{download((e.name||e.id).replace(/[\\/:*?"<>|]+/g,'').trim()+'.png',await extraBlob(e),'image/png')}
  catch(err){alert('Download fehlgeschlagen: '+err.message)}};
async function zip(){
  if(!window.JSZip)return alert('ZIP-Bibliothek konnte nicht geladen werden.');
  const z=new JSZip();z.file('kartenliste.csv',csv());
  for(const c of D.cards.filter(c=>c.image)){const b=c.art?await renderBlob(c,1):await (await fetch(imgSrc(c))).blob();z.file(c.type+'/'+c.id+'.png',b)}
  for(const e of (D.meta.extras||[]).filter(e=>e.image))z.file('rueckseiten/'+e.id+'.png',await extraBlob(e));
  for(const [f] of MERK.files)z.file(f,await (await fetch(f+'?'+Date.now())).blob());
  try{const r=await fetch('anleitung.pdf?'+Date.now());if(r.ok)z.file('Family Heroes Anleitung.pdf',await r.blob())}catch(e){}
  const b=await z.generateAsync({type:'blob'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='family_heroes_druck.zip';a.click()}
function f(label,name,v,type='text'){return `<label>${label}</label><input name="${name}" type="${type}" value="${esc(v??'')}">`}
function form(c,isNew){
  const t=c.type;
  return `<form id="frm" onsubmit="return saveCard(event,${isNew?'true':'false'},'${c.id||''}')">
  <div class="two"><div><label>Typ</label><select name="type" onchange="this.form.dataset.t=this.value">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}" ${k===t?'selected':''}>${v}</option>`).join('')}</select></div><div>${f('Name','name',c.name)}</div></div>
  ${f('Untertitel / Spruch','subtitle',c.subtitle)}
  ${isNew?'':`<label>Gemini-Bild hochladen (wird automatisch zur fertigen Karte gesetzt)</label><input type="file" accept="image/*" onchange="upImg('${c.id}',this.files[0])">`}<div class="two">${f('Stärke (Gegner)','power',c.power,'number')}${f('Bonus (Items)','bonus',c.bonus,'number')}${f('Weglaufen-Bonus (Fahrzeug)','run',c.run,'number')}${f('Anzahl im Deck','qty',c.qty??1,'number')}</div>
  <label>Fähigkeit / Effekt / Schlimme Sache</label><textarea name="ability">${esc(c.ability||c.bad||'')}</textarea>
  <label>Bild-Motiv (für Gemini)</label><textarea name="motif">${esc(c.motif)}</textarea>
  <div class="two"><div><label>Status</label><select name="status"><option ${c.status==='idee'?'selected':''}>idee</option><option ${c.status==='fertig'?'selected':''}>fertig</option></select></div>${f('Bilddatei (leer = noch keins)','image',c.image)}</div>
  <div class="row"><button class="pri">Speichern</button>${isNew?'':`<button type="button" onclick="delCard('${c.id}')">Löschen</button>`}<button type="button" onclick="${isNew?'tab=\'karten\';render()':'$(\'#dlg\').close()'}">Abbrechen</button></div></form>`}
window.saveCard=(e,isNew,id)=>{
  e.preventDefault();const o=Object.fromEntries(new FormData(e.target));
  const num=k=>o[k]===''||o[k]==null?undefined:+o[k];
  const c=isNew?{id:(o.type[0]+'_'+o.name.toLowerCase().replace(/[^a-z0-9]+/g,'')+Date.now()%1000)}:D.cards.find(x=>x.id===id);
  if(isNew)c.set=D.meta.defaultSet||'FH1';Object.assign(c,{type:o.type,name:o.name,subtitle:o.subtitle,motif:o.motif,status:o.status,image:o.image||null,qty:num('qty')??1});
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

// ---------- Gemini ----------
window.gem=t=>{navigator.clipboard.writeText(t).then(()=>toast('Prompt kopiert, Gemini öffnet sich'));window.open('https://gemini.google.com/app','_blank')};
// Warteschlange für den Gemini-Helfer (tools/gemini-helfer.user.js): Karten per Link übergeben
const gemItem=c=>{const r=hasPerson(c)?'person':'objekt';return{id:c.id,name:c.name,prompt:promptFor(c),ref:r,refUrl:new URL(r==='person'?'stilvorlage-person.png':'stilvorlage-objekt.jpg',location.href).href,hero:c.type==='held'}};
function gemOpen(items){const b=new TextEncoder().encode(JSON.stringify({items}));let s='';for(const x of b)s+=String.fromCharCode(x);
  window.open('https://gemini.google.com/app#fhq='+btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),'_blank')}
window.gemQueue=()=>{const l=D.cards.filter(c=>c.status==='idee').sort((a,b)=>Object.keys(TYPES).indexOf(a.type)-Object.keys(TYPES).indexOf(b.type));if(!l.length)return toast('Keine offenen Karten');gemOpen(l.map(gemItem))};
window.gemCard=id=>{const it=gemItem(D.cards.find(x=>x.id===id));it.prompt=$('#pfull').value;navigator.clipboard.writeText(it.prompt).catch(()=>{});gemOpen([it])};
window.styleRef=(k)=>{const a=document.createElement('a');a.href=k==='objekt'?'stilvorlage-objekt.jpg':'stilvorlage-person.png';a.download=a.href.split('/').pop();a.click()};

// ---------- GitHub-Anbindung ----------
const CFG='fhConn';
const conn=()=>Object.assign({owner:'dixi1989',repo:'family-hero',branch:'main',token:''},JSON.parse(localStorage.getItem(CFG)||'{}'));
$('#btnConn').onclick=()=>{const c=conn();$('#dlg').innerHTML=`<h3>Verbindung zum Repo</h3><p>Zum Speichern ins Repo braucht diese Seite einen GitHub-Zugangsschlüssel (Fine-grained Token, nur für dieses Repo, Berechtigung „Contents: Read and write“). Er bleibt nur in diesem Browser gespeichert. Ohne Schlüssel kann niemand etwas ins Repo schreiben.</p>
 <p><a target="_blank" href="https://github.com/settings/personal-access-tokens/new">Schlüssel auf GitHub erstellen</a></p>
 <div class="two">${f('Besitzer','owner',c.owner)}${f('Repo','repo',c.repo)}</div>${f('Branch','branch',c.branch)}${f('Token','token',c.token,'password')}
 <div class="row"><button class="pri" onclick="saveConn()">Speichern &amp; testen</button><button onclick="$('#dlg').close()">Schließen</button></div><div id="connmsg"></div>`;$('#dlg').showModal()};
window.saveConn=async()=>{const g=n=>$('#dlg [name='+n+']').value.trim();const c={owner:g('owner'),repo:g('repo'),branch:g('branch'),token:g('token')};localStorage.setItem(CFG,JSON.stringify(c));
  const r=await fetch(`https://api.github.com/repos/${c.owner}/${c.repo}`,{headers:hdr(c)});const j=await r.json().catch(()=>({}));
  $('#connmsg').innerHTML=r.ok?(j.permissions&&j.permissions.push?'<p class="ok">Verbunden, Schreibzugriff vorhanden.</p>':'<p class="bad">Verbunden, aber kein Schreibzugriff.</p>'):`<p class="bad">Fehler ${r.status}: ${esc(j.message||'')}</p>`};
const hdr=c=>({Authorization:'Bearer '+c.token,Accept:'application/vnd.github+json'});
const b64txt=s=>btoa(unescape(encodeURIComponent(s)));
const b64blob=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(b)});
async function getSha(c,path){
  const base=`https://api.github.com/repos/${c.owner}/${c.repo}/contents/`;const o={headers:hdr(c),cache:'no-store'};
  let g=await fetch(base+path+'?ref='+c.branch+'&_='+Date.now(),o);if(g.ok){const j=await g.json();if(j.sha)return j.sha}
  const dir=path.includes('/')?path.slice(0,path.lastIndexOf('/')):'';
  g=await fetch(base+dir+'?ref='+c.branch+'&_='+Date.now(),o);if(g.ok){const l=await g.json();const f=Array.isArray(l)&&l.find(x=>x.path===path);if(f)return f.sha}
  return undefined}
async function put(c,path,content,msg){
  const url=`https://api.github.com/repos/${c.owner}/${c.repo}/contents/${path}`;let r,err;
  for(let t=0;t<3;t++){
    const sha=await getSha(c,path);
    r=await fetch(url,{method:'PUT',headers:hdr(c),body:JSON.stringify({message:msg,content,branch:c.branch,sha})});
    if(r.ok)return;err=await r.json().catch(()=>({}));if(r.status!==409&&r.status!==422)break;
    await new Promise(z=>setTimeout(z,600*(t+1)))}
  throw new Error(path+': '+r.status+' '+(err.message||''))
}
// Alle Dateien in einem einzigen Commit (Git-Data-API), Bilder parallel hochladen
async function gh(c,path,opt={}){
  const r=await fetch(`https://api.github.com/repos/${c.owner}/${c.repo}/${path}`,{...opt,headers:{...hdr(c),'Content-Type':'application/json'},cache:'no-store'});
  if(!r.ok){const e=await r.json().catch(()=>({}));const er=new Error(path.split('/').slice(0,2).join('/')+': '+r.status+' '+(e.message||''));er.status=r.status;throw er}
  return r.json()}
async function commitFiles(c,files,dels,msg,prog){
  const shas=[];let i=0,done=0;
  const worker=async()=>{while(i<files.length){const k=i++;shas[k]=(await gh(c,'git/blobs',{method:'POST',body:JSON.stringify({content:files[k].content,encoding:'base64'})})).sha;prog(++done,files.length)}};
  await Promise.all([worker(),worker(),worker(),worker()]);
  const entries=files.map((f,k)=>({path:f.path,mode:'100644',type:'blob',sha:shas[k]}));
  for(let t=0;t<3;t++){
    const head=(await gh(c,'git/ref/heads/'+c.branch)).object.sha;
    const base=(await gh(c,'git/commits/'+head)).tree.sha;
    let tr;try{tr=await gh(c,'git/trees',{method:'POST',body:JSON.stringify({base_tree:base,tree:entries.concat(dels.map(p=>({path:p,mode:'100644',type:'blob',sha:null})))})})}
    catch(e){if(!dels.length)throw e;dels=[];tr=await gh(c,'git/trees',{method:'POST',body:JSON.stringify({base_tree:base,tree:entries})})}
    const nc=await gh(c,'git/commits',{method:'POST',body:JSON.stringify({message:msg,tree:tr.sha,parents:[head]})});
    try{await gh(c,'git/refs/heads/'+c.branch,{method:'PATCH',body:JSON.stringify({sha:nc.sha})});return}
    catch(e){if(e.status!==422||t===2)throw e;await new Promise(z=>setTimeout(z,800))}
  }
}
async function saveRepo(){
  const c=conn();if(!c.token){toast('Erst Verbindung einrichten');$('#dlg').open&&$('#dlg').close();$('#btnConn').click();return null}
  let ok=false;const b=$('#btnRepo');b.disabled=true;b.textContent='Speichere…';
  try{
    const q=await fetch(`https://api.github.com/repos/${c.owner}/${c.repo}/contents/cards.json?ref=${c.branch}&_=${Date.now()}`,{headers:{...hdr(c),Accept:'application/vnd.github.raw+json'},cache:'no-store'});
    if(q.ok){const theirs=await q.json();theirs.ideas=theirs.ideas||[];norm(theirs);D=merge3(saved,D,theirs);saved=theirs;dirty()}
    else if(q.status!==404)throw new Error('Repo-Stand nicht lesbar ('+q.status+')');
    const sg=Object.fromEntries(saved.cards.map(x=>[x.id,JSON.stringify(x)])),sc=Object.fromEntries(saved.cards.map(x=>[x.id,x]));
    const names=[],dels=[];
    const todo=D.cards.filter(x=>x.art&&(sg[x.id]!==JSON.stringify(x)||pending[x.art]||cardTotal()!==(saved.meta.total||saved.cards.length)));
    let n=0;for(const x of todo){b.textContent=`Karten ${++n}/${todo.length}`;const path='cards/'+x.id+'.png';x.image=path;pending[path]=URL.createObjectURL(await renderBlob(x,1));names.push(x.name)}
    for(const x of D.cards){const o=sc[x.id];if(o&&o.art&&o.art!==x.art&&!pending[o.art])dels.push(o.art)}
    const files=[];
    for(const [path,url] of Object.entries(pending))files.push({path,content:await b64blob(await (await fetch(url)).blob())});
    files.push({path:'cards.json',content:b64txt(JSON.stringify(D,null,1)+'\n')});
    try{const a=await (await fetch('anleitung.html?'+Date.now())).text();files.push({path:'ki.txt',content:b64txt(kiText(D,a))})}catch(e){console.error('ki.txt',e)}
    const msg=names.length?'Karten gespeichert: '+names.slice(0,6).join(', ')+(names.length>6?` und ${names.length-6} weitere`:''):'Kartendaten aktualisiert';
    await commitFiles(c,files,[...new Set(dels)],msg,(d,t)=>{b.textContent=`Hochladen ${d}/${t}`});
    saved=JSON.parse(JSON.stringify(D));for(const p in pending)delete pending[p];dirty();toast('Im Repo gespeichert');ok=true;render();
  }catch(e){dirty();alert('Speichern fehlgeschlagen: '+e.message)}
  b.disabled=false;b.textContent='💾 Speichern';return ok;
}
$('#btnRepo').onclick=saveRepo;

// ---------- Kartenbild automatisch setzen ----------
const COL={held:'#26568c',gegner:'#8c1e1e',waffe:'#7a4a1f',klamotte:'#6a3c6e',fahrzeug:'#2f7a45',falle:'#a85d00',klasse:'#1f7d7d',sonder:'#a57823',ereignis:'#3d4a52'};
function wrap(x,text,w){const out=[];let l='';for(const wd of text.split(' ')){const t=l?l+' '+wd:wd;if(x.measureText(t).width>w&&l){out.push(l);l=wd}else l=t}if(l)out.push(l);return out}
function rr(x,a,b,c,d,r,fill,stroke,lw){x.beginPath();x.roundRect(a,b,c-a,d-b,r);if(fill){x.fillStyle=fill;x.fill()}if(stroke){x.strokeStyle=stroke;x.lineWidth=lw;x.stroke()}}
const DEFI={waffe:'schwert',klamotte:'shirt',fahrzeug:'auto',falle:'warnung',klasse:'stern',sonder:'funke'};
const ICOIMG={};
const iconOf=c=>c.type==='waffe'&&c.slot==='kopf'?'helm':c.type==='waffe'?(c.hands===2?'hand2':'hand1'):c.type==='klamotte'?(c.icon===undefined?({kopf:'helm',schuhe:'schuh',koerper:'hose'}[c.slot]||'shirt'):c.icon):'';
const iconLoad=async c=>{const n=iconOf(c);if(!n||!window.ICONS||!ICONS[n]||ICOIMG[n])return;await new Promise(r=>{const im=new Image();im.onload=()=>{ICOIMG[n]=im;r()};im.onerror=r;im.src=iconUrl(n)})};
const cardTotal=()=>(D.meta&&D.meta.total)||D.cards.length;
const EMO=['⚔️','🗡️','🛡️','🔫','🏹','👕','👖','🧢','👟','🧦','🚗','🚜','🏍️','🚲','🛹','🍕','🥦','🍆','🐟','💊','🥤','🍬','🧺','⚠️','💥','💤','⭐','✨','🔥','⚽','🎮','🔧','🧱','💩','🏊','🎧'];
const fmt=n=>(n>0?'+':'')+n;
const decodeImg=async b=>{try{return await createImageBitmap(b)}catch(e1){
  const u=URL.createObjectURL(b);try{const im=new Image();im.src=u;await im.decode();return await createImageBitmap(im)}catch(e2){
   try{const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=u});return im}catch(e3){throw new Error('Format nicht lesbar (z.B. HEIC/Live-Foto). Bitte in Gemini als PNG oder JPG herunterladen oder per Screenshot speichern.')}}}};
const artCache={};
function artBmp(c){const src=pending[c.art]||c.art;if(!artCache[src])artCache[src]=fetch(pending[c.art]?src:src+'?v='+(window.__v||(window.__v=Date.now()))).then(r=>r.blob()).then(decodeImg);return artCache[src]}
// draw() und renderBlob() stehen in look.js
const ucache={};
async function renderUrl(c,sc){const key=JSON.stringify([c,sc,pending[c.art],cardTotal()]);if(!ucache[key])ucache[key]=URL.createObjectURL(await renderBlob(c,sc));return ucache[key]}
function hydrate(){document.querySelectorAll('img[data-card]').forEach(async im=>{const c=D.cards.find(x=>x.id===im.dataset.card);if(!c||!c.art)return;try{im.src=await renderUrl(c,+im.dataset.sc||.5)}catch(e){console.error(e)}})}
window.dlCard=async id=>{
  const c=D.cards.find(x=>x.id===id);if(!c)return;
  try{const b=c.art?await renderBlob(c,1):await (await fetch(imgSrc(c))).blob();
    download((c.name||c.id).replace(/[\\/:*?"<>|]+/g,'').trim()+'.png',b,'image/png')}
  catch(e){alert('Download fehlgeschlagen: '+e.message)}
};
window.upImg=async(id,file)=>{
  if(!file)return;const c=D.cards.find(x=>x.id===id);
  try{const bmp=await decodeImg(file);const bw=bmp.width||bmp.naturalWidth,bh=bmp.height||bmp.naturalHeight;const k=Math.min(1,1000/bw);const cv=document.createElement('canvas');cv.width=Math.round(bw*k);cv.height=Math.round(bh*k);cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
    const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.92));const path='art/'+id+'.jpg';pending[path]=URL.createObjectURL(blob);c.art=path;c.image='cards/'+id+'.png';c.status='fertig';c.oil=true;dirty();render();edit(id);toast('Bild gesetzt, noch ins Repo speichern')}
  catch(e){alert('Bild konnte nicht verarbeitet werden: '+e.message)}
};
let qt;
window.qe=(id,k,v,num)=>{const c=D.cards.find(x=>x.id===id);if(num){if(v==='')delete c[k];else c[k]=+v}else if(v==null)delete c[k];else c[k]=v;dirty();clearTimeout(qt);qt=setTimeout(async()=>{const p=$('#prev');if(p&&c.art)p.src=await renderUrl(c,.6)},150)};
const icoName=c=>iconOf(c);
const icoSum=c=>{const n=icoName(c);return n&&ICONS[n]?`<img src="${iconUrl(n)}" width="34" height="34"> ${ICONS[n][0]}${c.icon===undefined?' (Standard)':''}`:(n?esc(n):'kein Icon')};
window.setIcon=(id,v)=>{qe(id,'icon',v);const c=D.cards.find(x=>x.id===id);$('#icosum').innerHTML=icoSum(c);$('#icodd').open=false};
window.pUp=id=>{const c=D.cards.find(x=>x.id===id),t=$('#pfull');if(t)t.value=promptFor(c)};
let snap=null; // gerade geöffnete Karte
window.finish=()=>$('#dlg').close();
window.undoCard=id=>{revert('cards',id);dirty();render();if(D.cards.some(c=>c.id===id))edit(id);else $('#dlg').close()};
window.edit=id=>{const c=D.cards.find(x=>x.id===id),gg=c.type==='gegner';snap={id};
  const inp=(k,l,t='number')=>`<label>${l}<input type="${t}" value="${esc(c[k]??'')}" oninput="qe('${id}','${k}',this.value,${t==='number'})"></label>`;
  $('#dlg').innerHTML=`<div class="qedit"><div class="qprev"><img id="prev" ${c.art?`data-card="${id}" data-sc=".6"`:`src="${esc(imgSrc(c))}"`} alt=""><small>${c.art?'Vorschau aktualisiert sich beim Tippen':'Fertiges Bild, Text nicht änderbar. Neues Bild hochladen, dann geht es live.'}</small>${c.art||c.image?`<button type="button" onclick="dlCard('${id}')">⬇ Karte herunterladen</button>`:''}</div>
  <div class="qform"><h3>${esc(c.name)}</h3>${inp('name','Name','text')}${inp('subtitle','Untertitel','text')}
  <div class="two">${gg?inp('power','Stärke')+inp('loot','Beute-Karten')+inp('levels','Level'):inp('bonus','Bonus')+inp('run','Flucht')}${inp('qty','Anzahl im Deck')}${inp('no','Kartennr. (x/'+cardTotal()+')')}</div>
  <label>${gg?'Schlimme Sache':'Effekt (Titel vor dem Doppelpunkt wird fett)'}<textarea oninput="qe('${id}','${gg?'bad':'ability'}',this.value)">${esc((gg?c.bad:c.ability)||'')}</textarea></label>
  ${c.type!=='klamotte'?'':`<label>Icon (rechts oben, zeigt die Kleidungsart)</label><details class="icodd" id="icodd"><summary id="icosum">${icoSum(c)}</summary><div class="icogrid">${Object.entries(ICONS).map(([k,v])=>`<button type="button" title="${v[0]}" onclick="setIcon('${id}','${k}')"><img src="${iconUrl(k)}" alt="${v[0]}"></button>`).join('')}<button type="button" onclick="setIcon('${id}','')">kein Icon</button><button type="button" onclick="setIcon('${id}',null)">Standard</button></div></details>`}
  <label>Neues Bild (Gemini) hochladen</label><input type="file" accept="image/*" onchange="upImg('${id}',this.files[0])">
  <div class="box" style="margin:.7rem 0"><b>🎨 Gemini-Prompt</b> <small id="pmode">${hasPerson(c)?'👤 mit Person':'📦 nur Objekt'}</small>
  <label>Bild-Motiv<textarea oninput="qe('${id}','motif',this.value);pUp('${id}')">${esc(c.motif||'')}</textarea></label>
  <label>Wichtige Vorgabe fürs Ölbild (KI-Zusatz, optional)<input value="${esc(c.oilHint||'')}" placeholder="z. B. Der Hund muss ein Dackel sein" oninput="qe('${id}','oilHint',this.value.trim()||null)"></label>
  <label><input type="checkbox" style="width:auto" ${hasPerson(c)?'checked':''} onchange="qe('${id}','person',this.checked);edit('${id}')"> Bild mit Person (sonst nur das Objekt)</label>
  <textarea id="pfull" rows="6" style="font-size:.78rem">${esc(promptFor(c))}</textarea>
  <div class="row"><button onclick="cp($('#pfull').value)">Prompt kopieren</button><button class="pri" onclick="gemCard('${id}')">→ Gemini</button><button onclick="styleRef('${hasPerson(c)?'person':'objekt'}')">Vorlage laden</button></div>
  <small>Vorlagenbild in Gemini mit anhängen${c.type==='held'?', bei Helden zusätzlich das Foto':''}.</small></div>
  <details><summary>Mehr</summary><label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" style="width:auto" ${c.oil?'checked':''} onchange="qe('${id}','oil',this.checked||null)"> Bild ist schon im Ölgemälde-Stil (wird beim Umstellen übersprungen)</label><label>Set (Edition, steht unten links auf der Karte)<input value="${esc(c.set||'FH1')}" maxlength="8" onchange="qe('${id}','set',this.value.trim()||'FH1')"></label>${c.type==='klamotte'?`<label>Ausrüstungsplatz<select onchange="qe('${id}','slot',this.value)">${[['kopf','Kopf'],['schuhe','Füße (Schuhwerk)'],['koerper','Körper (Pulli, Hose)']].map(([k,v])=>`<option value="${k}" ${(c.slot||'koerper')===k?'selected':''}>${v}</option>`).join('')}</select></label>`:''}<label>Typ<select onchange="qe('${id}','type',this.value);edit('${id}')">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}" ${k===c.type?'selected':''}>${v}</option>`).join('')}</select></label>
  <label>Status<select onchange="qe('${id}','status',this.value)"><option ${c.status==='idee'?'selected':''}>idee</option><option ${c.status==='fertig'?'selected':''}>fertig</option></select></label>
  <button type="button" onclick="delCard('${id}')">Karte löschen</button></details>
  </div></div><div class="dlgfoot"><button type="button" id="undoCard" onclick="undoCard('${id}')" hidden>↶ Karte zurücksetzen</button><button class="pri" onclick="finish()">Fertig</button></div>`;
  $('#dlg').showModal();hydrate();updDirty()};
$('#dlg').addEventListener('close',()=>{if(tab==='karten'||tab==='druck'||tab==='uebersicht')render()});
