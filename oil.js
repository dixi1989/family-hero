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
    try{const bmp=await decodeImg(u.f);const bw=bmp.width||bmp.naturalWidth,bh=bmp.height||bmp.naturalHeight,k=Math.min(1,1000/bw);
      const cv=document.createElement('canvas');cv.width=Math.round(bw*k);cv.height=Math.round(bh*k);cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
      const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.92));const path='art/'+c.id+'.jpg';
      pending[path]=URL.createObjectURL(blob);c.art=path;c.image='cards/'+c.id+'.png';c.status='fertig';c.oil=true;n++}
    catch(e){toast(c.name+': '+e.message)}}
  $('#dlg').close();dirty();render();toast(n+' Bilder gesetzt. Prüfen, dann 💾 Speichern.');
};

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
if(typeof D!=='undefined'&&D)render();
})();
