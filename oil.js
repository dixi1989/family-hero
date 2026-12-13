// Bilder auf den Ölgemälde-Look umstellen: Warteschlange für Gemini (altes Bild als Vorlage) und Sammel-Upload.
(function(){
const OIL_DEFAULT='Male das angehängte Bild neu als gemalte Fantasy-Illustration im Stil klassischer Brett- und Kartenspiel-Artworks: Ölfarben-Look mit sichtbaren Pinselstrichen, warmes Hell-Dunkel, gealtertes Metall, Leder und Holz. Warme Farben mit Dunkelrot, Messing-Gold und fast Schwarz.\n\nNormale Körperproportionen, kein großer Kopf, keine Karikatur. Trotzdem gemalt und leicht stilisiert, nicht fotorealistisch, mit lustiger Mimik und Pose. Motiv, Bildaufbau, Gesichter, Kleidung und Gegenstände bleiben erhalten, Personen bleiben wiedererkennbar.\n\nKeine dicken schwarzen Comic-Konturen, keine glatten Vektorflächen, kein Foto-Look. Quadratisches Format 1:1. Die Hauptfigur bzw. der Gegenstand steht groß im Vordergrund und füllt etwa drei Viertel der Bildhöhe, ganz sichtbar von Kopf bis Fuß. Dahinter ein stimmungsvoller, passender Hintergrund wie bei Sammelkartenspielen, etwas dunkler als die Figur, bis an alle Bildränder. Kein Rahmen, kein Text, keine Logos.';
const TEST=['papa','g_megalodon','w_kochloeffel'];
const QK='fhOilQueue';
LABEL.oil='Ölgemälde-Bild';
const oilPrompt=()=>D.meta.oilPrompt||OIL_DEFAULT;
const withArt=()=>D.cards.filter(c=>c.art);
const open_=()=>withArt().filter(c=>!c.oil).sort((a,b)=>(a.no||0)-(b.no||0));
const artUrl=c=>new URL(c.art+'?v='+Date.now(),location.href).href;
const item=c=>({id:c.id,name:c.name,prompt:oilPrompt()+'\n\nMotiv: '+(c.motif||c.name),ref:'karte',refUrl:artUrl(c),hero:false});

window.oilQueue=mode=>{
  let l=mode==='test'?TEST.map(id=>D.cards.find(c=>c.id===id)).filter(Boolean):open_();
  if(mode!=='test'&&!l.length)return toast('Alle Bilder sind schon umgestellt');
  if(mode==='batch')l=l.slice(0,20);
  if(pending[l[0].art])return toast('Erst speichern: Die Vorlage muss im Repo liegen');
  localStorage.setItem(QK,JSON.stringify(l.map(c=>c.id)));
  gemOpen(l.map(item));
};
window.oilPromptSet=v=>{if(v.trim()===OIL_DEFAULT||!v.trim())delete D.meta.oilPrompt;else D.meta.oilPrompt=v;dirty()};

// ---------- Sammel-Upload ----------
let up=[];
const base=n=>n.toLowerCase().replace(/\.[a-z0-9]+$/,'').replace(/\s*\(\d+\)$/,'').trim();
window.oilFiles=files=>{
  files=[...files].filter(f=>/^image\//.test(f.type)||/\.(png|jpe?g|webp)$/i.test(f.name));if(!files.length)return;
  const ids=new Set(D.cards.map(c=>c.id)),used=new Set();
  up=files.map(f=>{const b=base(f.name);const id=ids.has(b)&&!used.has(b)?b:'';if(id)used.add(id);return{f,id,url:URL.createObjectURL(f)}});
  // ohne passenden Dateinamen: in Download-Reihenfolge auf die zuletzt an Gemini geschickten Karten verteilen
  const q=(JSON.parse(localStorage.getItem(QK)||'[]')).filter(id=>!used.has(id)&&!(D.cards.find(c=>c.id===id)||{}).oil);
  up.filter(u=>!u.id).sort((a,b)=>a.f.lastModified-b.f.lastModified).forEach(u=>{u.id=q.shift()||''});
  oilDlg();
};
function oilDlg(){
  const opts=sel=>'<option value="">– nicht übernehmen –</option>'+withArt().sort((a,b)=>a.no-b.no).map(c=>`<option value="${c.id}" ${c.id===sel?'selected':''}>${esc(c.name)}${c.oil?' ✓':''}</option>`).join('');
  const d=$('#dlg');
  d.innerHTML=`<h3>Neue Bilder zuordnen</h3><p><small>Links das neue Bild, rechts das bisherige. Stimmt eine Zuordnung nicht, wähle die richtige Karte.</small></p>
  ${up.map((u,i)=>{const c=D.cards.find(x=>x.id===u.id);return `<div class="row" style="align-items:center;gap:.5rem;margin:.4rem 0"><img src="${u.url}" style="width:70px;border-radius:6px"><span style="font-size:1.4rem">→</span><img id="oilOld${i}" src="${c?esc(imgSrc(c)):''}" style="width:70px;border-radius:6px;${c?'':'visibility:hidden'}"><select style="flex:1;min-width:140px" onchange="oilPick(${i},this.value)">${opts(u.id)}</select></div>`}).join('')}
  <div class="row"><button class="pri" onclick="oilApply()">Übernehmen</button><button onclick="$('#dlg').close()">Abbrechen</button></div>`;
  d.open||d.showModal();
}
window.oilPick=(i,id)=>{up[i].id=id;const c=D.cards.find(x=>x.id===id),im=$('#oilOld'+i);if(im){im.src=c?imgSrc(c):'';im.style.visibility=c?'':'hidden'}};
window.oilApply=async()=>{
  const l=up.filter(u=>u.id);let n=0;
  for(const u of l){const c=D.cards.find(x=>x.id===u.id);if(!c)continue;
    try{await setOil(c,u.f);n++}
    catch(e){toast(c.name+': '+e.message)}}
  $('#dlg').close();dirty();render();toast(n+' Bilder gesetzt. Prüfen, dann 💾 Speichern.');
};

async function setOil(c,file){
  const bmp=await decodeImg(file);const bw=bmp.width||bmp.naturalWidth,bh=bmp.height||bmp.naturalHeight,k=Math.min(1,1000/bw);
  const cv=document.createElement('canvas');cv.width=Math.round(bw*k);cv.height=Math.round(bh*k);cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
  const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.92));const path='art/'+c.id+'.jpg';
  pending[path]=URL.createObjectURL(blob);c.art=path;c.image='cards/'+c.id+'.png';c.status='fertig';c.oil=true}

// ---------- Kasten in der Übersicht ----------
const prev=VIEWS.uebersicht;
VIEWS.uebersicht=()=>{const all=withArt().length,done=all-open_().length,pct=all?done/all*100:0;
  return `<h2>🎨 Bilder auf Ölgemälde umstellen</h2><div class="box">
  <div class="bar"><i style="width:${pct}%"></i></div><p style="margin:.3rem 0">${done} von ${all} Bildern umgestellt.</p>
  <ol style="margin:.3rem 0 .6rem"><li>Karten an Gemini schicken. Der <a href="tools/gemini-helfer.user.js">Gemini-Helfer</a> (ab Version 1.1) setzt Prompt und altes Bild ein. Du sendest ab und tippst dann im Helfer auf „Bild speichern“.</li>
  <li>Alle neuen Bilder auf einmal hochladen. Die Seite ordnet sie zu, du prüfst und speicherst.</li></ol>
  <div class="row"><button class="pri" onclick="oilQueue('test')">Test: 3 Karten</button><button onclick="oilQueue('batch')">Nächste 20</button><button onclick="oilQueue('all')">Alle offenen (${all-done})</button>
  <label style="margin:0"><input type="file" accept="image/*" multiple hidden onchange="oilFiles(this.files);this.value=''"><span style="display:inline-block;padding:.45rem .9rem;border:2px solid var(--ink,#281909);border-radius:10px;cursor:pointer">📥 Neue Bilder hochladen</span></label></div>
  <details style="margin-top:.6rem"><summary>Prompt anpassen</summary><textarea style="min-height:180px" onchange="oilPromptSet(this.value)">${esc(oilPrompt())}</textarea><small>Hinter dem Prompt hängt die Seite automatisch „Motiv: …“ der jeweiligen Karte an.</small></details>
  </div>`+prev()};

// ---------- KI-Bilder direkt über die Gemini-API ----------
const KEYK='fhGeminiKey',MODK='fhGeminiModel';
const MODELS={'gemini-3.1-flash-image':['Gemini 3.1 Flash Image (Nano Banana 2)',0.067],'gemini-3.1-flash-lite-image':['Gemini 3.1 Flash-Lite Image (günstiger)',0.034],'gemini-3-pro-image':['Gemini 3 Pro Image (teuer, beste Qualität)',0.134]};
const ai={res:{},running:false,stop:false,count:0,log:''};
const key=()=>localStorage.getItem(KEYK)||'',model=()=>localStorage.getItem(MODK)||'gemini-3.1-flash-image';
const toB64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(b)});
async function artB64(c){ // altes Bild verkleinert als JPEG (spart Tokens)
  const src=pending[c.art]||(c.art+'?v='+Date.now());const bmp=await decodeImg(await (await fetch(src)).blob());
  const bw=bmp.width||bmp.naturalWidth,bh=bmp.height||bmp.naturalHeight,k=Math.min(1,1024/Math.max(bw,bh));
  const cv=document.createElement('canvas');cv.width=Math.round(bw*k);cv.height=Math.round(bh*k);cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
  return toB64(await new Promise(r=>cv.toBlob(r,'image/jpeg',.9)))}
function findImg(o){ // Bild in beliebiger Antwortform finden
  if(!o||typeof o!=='object')return null;
  const d=o.inlineData||o.inline_data;if(d&&d.data)return{data:d.data,mime:d.mimeType||d.mime_type||'image/png'};
  if(o.type==='image'&&typeof o.data==='string')return{data:o.data,mime:o.mime_type||'image/png'};
  for(const v of Object.values(o)){const r=findImg(v);if(r)return r}return null}
async function callGemini(prompt,b64){
  const h={'Content-Type':'application/json','x-goog-api-key':key()},base='https://generativelanguage.googleapis.com/v1beta/';
  let r=await fetch(base+'models/'+model()+':generateContent',{method:'POST',headers:h,body:JSON.stringify({contents:[{parts:[{text:prompt},{inline_data:{mime_type:'image/jpeg',data:b64}}]}],generationConfig:{responseModalities:['TEXT','IMAGE'],imageConfig:{aspectRatio:'1:1',imageSize:'1K'}}})});
  if(r.status===404||r.status===400&&!(await r.clone().text()).includes('API key')){ // neuere Schnittstelle versuchen
    const r2=await fetch(base+'interactions',{method:'POST',headers:h,body:JSON.stringify({model:model(),input:[{type:'text',text:prompt},{type:'image',mime_type:'image/jpeg',data:b64}],response_format:{type:'image',aspect_ratio:'1:1',image_size:'1K'}})});
    if(r2.ok)r=r2}
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));
  const img=findImg(j);if(!img){const t=JSON.stringify(j).match(/"text":\s*"([^"]{0,160})/);throw new Error('Kein Bild in der Antwort'+(t?': '+t[1]:''))}
  return await (await fetch('data:'+img.mime+';base64,'+img.data)).blob()}
async function preview(c,blob){const t={...c,art:'ki/'+c.id+Date.now(),oil:true};pending[t.art]=URL.createObjectURL(blob);try{return URL.createObjectURL(await renderBlob(t,.45))}finally{delete pending[t.art]}}
window.aiRun=async(ids,extra)=>{
  if(!key())return toast('Erst den API-Schlüssel eintragen');if(ai.running)return toast('Läuft schon');
  const cards=ids.map(id=>D.cards.find(c=>c.id===id)).filter(c=>c&&c.art);ai.running=true;ai.stop=false;render();
  let i=0;const one=async()=>{while(i<cards.length&&!ai.stop){const c=cards[i++];ai.res[c.id]={state:'läuft'};aiDraw();
    try{const ex=extra!=null?extra:(ai.res[c.id]&&ai.res[c.id].extra)||'';const p=oilPrompt()+'\n\nMotiv: '+(c.motif||c.name)+(ex?'\n\nZusätzlich: '+ex:'');
      const blob=await callGemini(p,await artB64(c));ai.count++;ai.res[c.id]={state:'fertig',blob,url:await preview(c,blob),extra:ex}}
    catch(e){ai.res[c.id]={state:'Fehler',err:e.message};if(/API key|PERMISSION|billing|quota|429/i.test(e.message))ai.stop=true}
    aiDraw()}};
  await Promise.all([one(),one()]);ai.running=false;render()};
window.aiOne=id=>aiConfirm([id]);
// Vor jedem Start: Übersicht der Karten, Status und Kosten bestätigen
window.aiConfirm=(ids,extra)=>{
  if(!key())return toast('Erst den API-Schlüssel eintragen');if(ai.running)return toast('Läuft schon');
  const cards=ids.map(id=>D.cards.find(c=>c.id===id)).filter(c=>c&&c.art);if(!cards.length)return toast('Keine offenen Karten');
  const m=MODELS[model()],d=$('#dlg');
  const st=c=>c.oil?'<span style="color:#8B261D"><b>✓ schon neu erzeugt</b> – wird ersetzt</span>':ai.res[c.id]&&ai.res[c.id].blob?'<span style="color:#8B261D">Ergebnis liegt schon vor (nicht übernommen)</span>':'<span>altes Bild</span>';
  d.innerHTML=`<h3>Bilder erzeugen?</h3><p style="margin:.2rem 0"><small>${esc(m[0])} · ca. ${m[1]} $ pro Bild</small></p>
  <div style="max-height:50vh;overflow:auto">${cards.map(c=>`<label style="display:flex;gap:.6rem;align-items:center;margin:.35rem 0;font-weight:normal"><input type="checkbox" class="aiSel" value="${c.id}" checked style="width:auto" onchange="aiSum()"><img src="${esc(imgSrc(c))}" style="width:56px;border-radius:6px;cursor:zoom-in" onclick="event.preventDefault();zoomImg(this.src,'${esc(c.name).replace(/'/g,'&#39;')}')"><span style="line-height:1.25"><b>${esc(c.name)}</b><br><small>${st(c)}</small></span></label>`).join('')}</div>
  <label>Zusatz für diesen Durchgang (optional, z. B. „Figur näher heran“)</label><input id="aiExtra" value="${esc(extra||'')}">
  <p id="aiSum" style="margin:.5rem 0"></p>
  <div class="row"><button class="pri" onclick="aiGo()">Starten</button><button onclick="$('#dlg').close()">Abbrechen</button></div>`;
  d.open||d.showModal();aiSum()};
window.aiSum=()=>{const n=document.querySelectorAll('.aiSel:checked').length,o=[...document.querySelectorAll('.aiSel:checked')].filter(i=>(D.cards.find(c=>c.id===i.value)||{}).oil).length;
  $('#aiSum').innerHTML=`<b>${n} Bild${n===1?'':'er'}</b>, ca. ${(n*MODELS[model()][1]).toFixed(2)} $.`+(o?` Davon ${o} schon neu erzeugt.`:'')};
window.aiGo=()=>{const ids=[...document.querySelectorAll('.aiSel:checked')].map(i=>i.value),ex=$('#aiExtra').value.trim();$('#dlg').close();if(ids.length)aiRun(ids,ex||null)};
window.aiNext=n=>aiConfirm(open_().filter(c=>!ai.res[c.id]).slice(0,n).map(c=>c.id));
window.aiTake=async id=>{const r=ai.res[id],c=D.cards.find(x=>x.id===id);if(!r||!r.blob)return;await setOil(c,r.blob);delete ai.res[id];dirty();render();toast(c.name+' übernommen, noch speichern')};
window.aiTakeAll=async()=>{let n=0;for(const id of Object.keys(ai.res))if(ai.res[id].blob&&!(D.cards.find(x=>x.id===id)||{}).oil){await setOil(D.cards.find(x=>x.id===id),ai.res[id].blob);delete ai.res[id];n++}dirty();render();toast(n+' Bilder übernommen. Jetzt 💾 Speichern.')};
window.aiStop=()=>{ai.stop=true;toast('Stoppt nach den laufenden Bildern')};
window.aiDrop=id=>{delete ai.res[id];aiDraw()};
window.aiAgain=id=>aiConfirm([id],(ai.res[id]&&ai.res[id].extra)||'');
window.aiKey=v=>{localStorage.setItem(KEYK,v.trim());render()};
window.aiModel=v=>{localStorage.setItem(MODK,v);render()};
function aiDraw(){const g=$('#aiGrid');if(!g)return;
  const ids=Object.keys(ai.res);const ok=ids.filter(id=>ai.res[id].blob).length;
  $('#aiInfo')&&($('#aiInfo').textContent=`${ai.count} Bilder erzeugt in dieser Sitzung, ca. ${(ai.count*MODELS[model()][1]).toFixed(2)} $.`+(ai.running?' Läuft …':''));
  g.innerHTML=ids.map(id=>{const c=D.cards.find(x=>x.id===id),r=ai.res[id];
    return `<div class="box" style="margin:.4rem 0"><b>${esc(c.name)}</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:.4rem;margin:.3rem 0"><img src="${esc(imgSrc(c))}" style="width:100%;min-width:0;border-radius:8px">${r.url?`<img src="${r.url}" style="width:100%;min-width:0;border-radius:8px">`:`<div style="align-self:center;text-align:center">${r.state==='läuft'?'⏳ wird gemalt …':'⚠ '+esc(r.err||r.state)}</div>`}</div>
    <div class="row">${r.blob?`<button class="pri" onclick="aiTake('${id}')">Übernehmen</button>`:''}${r.state!=='läuft'?`<button onclick="aiAgain('${id}')">Nochmal</button><button onclick="aiDrop('${id}')">Verwerfen</button>`:''}</div></div>`}).join('')+(ok>1?`<button class="pri" onclick="aiTakeAll()">Alle ${ok} übernehmen</button>`:'')}
const ORDER=Object.entries(TABS);for(const k in TABS)delete TABS[k];
for(const [k,v] of ORDER){TABS[k]=v;if(k==='karten')TABS.ki='🤖 KI-Bilder'}
VIEWS.ki=()=>{const all=withArt().length,left=open_().length,m=MODELS[model()];
  return `<h2>🤖 KI-Bilder über die Gemini-API</h2>
  <p>Die Seite schickt jedes alte Kartenbild mit dem Ölgemälde-Prompt an Gemini und zeigt das Ergebnis gleich auf der Karte. Du entscheidest pro Bild, übernimmst und speicherst wie gewohnt. Der Schlüssel bleibt nur in diesem Browser.</p>
  <div class="box"><label>API-Schlüssel (Google AI Studio)</label><input type="password" placeholder="AIza…" value="${esc(key())}" onchange="aiKey(this.value)" autocomplete="off">
  <label>Modell</label><select style="max-width:100%" onchange="aiModel(this.value)">${Object.entries(MODELS).map(([k,v])=>`<option value="${k}" ${k===model()?'selected':''}>${v[0]} · ca. ${v[1]} $ pro Bild</option>`).join('')}</select>
  <p style="margin:.4rem 0"><small>${all-left} von ${all} Bildern umgestellt, ${left} offen. Schon überarbeitete Karten (✓, auch per Hand hochgeladene) werden übersprungen. Alle offenen kosten etwa ${(left*m[1]).toFixed(2)} $ (ohne Wiederholungen).</small></p>
  <div class="row"><button class="pri" ${ai.running?'disabled':''} onclick="aiNext(1)">1 Karte</button><button ${ai.running?'disabled':''} onclick="aiNext(5)">Nächste 5</button><button ${ai.running?'disabled':''} onclick="aiNext(20)">Nächste 20</button>${ai.running?`<button onclick="aiStop()">Stopp</button>`:''}
  <select style="width:auto;flex:1;min-width:150px;max-width:100%" onchange="if(this.value)aiOne(this.value);this.value=''"><option value="">Bestimmte Karte …</option>${withArt().sort((a,b)=>a.no-b.no).map(c=>`<option value="${c.id}">${esc(c.name)}${c.oil?' ✓':''}</option>`).join('')}</select></div>
  <p id="aiInfo" style="margin:.4rem 0 0"><small></small></p></div>
  <div id="aiGrid"></div>
  <details style="margin-top:1rem"><summary><b>So bekommst du den API-Schlüssel</b></summary><ol>
  <li><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> öffnen und mit deinem Google-Konto anmelden.</li>
  <li><b>„API-Schlüssel erstellen“</b> wählen und dabei ein neues Projekt anlegen lassen (z. B. „Family Heroes“).</li>
  <li><b>Abrechnung einrichten:</b> Bildmodelle laufen nur im kostenpflichtigen Tarif. In AI Studio beim Schlüssel bzw. unter „Billing“ ein Zahlungskonto oder Guthaben hinterlegen.</li>
  <li><b>Ausgaben begrenzen:</b> In der Google-Cloud-Konsole unter „Abrechnung → Budgets und Benachrichtigungen“ ein Budget setzen, z. B. 15 €.</li>
  <li><b>Schlüssel absichern:</b> In der Cloud-Konsole unter „APIs und Dienste → Anmeldedaten“ den Schlüssel öffnen, bei „Websites“ <code>https://dixi1989.github.io/*</code> eintragen und die API auf „Generative Language API“ beschränken.</li>
  <li>Schlüssel kopieren und oben einfügen. Erst mit <b>1 Karte</b> testen.</li></ol></details>
  <details><summary>Prompt anpassen</summary><textarea style="min-height:180px" onchange="oilPromptSet(this.value)">${esc(oilPrompt())}</textarea></details>`};
AFTER.ki=()=>aiDraw();
if(typeof D!=='undefined'&&D)render();
})();
