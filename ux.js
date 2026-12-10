// ---------- Bedienung: Fenster, Zurück-Taste, Wischen, Suche ----------
(()=>{
const dlg=$('#dlg'),header=document.querySelector('header');
const isEditor=()=>!!dlg.querySelector('.qedit');

const requestClose=()=>{if(dlg.open)dlg.close()};

// Zurück-Taste / Zurück-Geste schließt das Fenster statt die Seite zu verlassen
let skipPop=false;
const show=dlg.showModal.bind(dlg);
dlg.showModal=()=>{
  const was=dlg.open;show();
  if(!history.state?.dlg)history.pushState({dlg:1},'');
  if(!was){dlg.scrollTop=0;dlg.focus({preventScroll:true})} // keine Tastatur beim Öffnen
};
dlg.addEventListener('close',()=>{if(!dlg.open&&history.state?.dlg){skipPop=true;history.back()}});
addEventListener('popstate',()=>{
  if(skipPop){skipPop=false;if(dlg.open)history.pushState({dlg:1},'');return}
  if(dlg.open){requestClose();if(dlg.open)history.pushState({dlg:1},'');return}
  const h=location.hash.slice(1);if(TABS[h]&&h!==tab){tab=h;render()}
});

// Tipp auf den Hintergrund schließt (nur wenn Drücken UND Loslassen außerhalb lagen)
const outside=e=>{const r=dlg.getBoundingClientRect();return e.target===dlg&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};
let downOut=false;
dlg.addEventListener('pointerdown',e=>downOut=outside(e));
dlg.addEventListener('click',e=>{if(downOut&&outside(e))requestClose();downOut=false});

// Blättern zwischen den Karten, in der Reihenfolge der sichtbaren Übersicht
const ids=()=>[...document.querySelectorAll('#view .tile[data-id]:not([hidden])')].map(t=>t.dataset.id);
function step(d){
  if(!isEditor()||!snap)return;
  const L=ids(),i=L.indexOf(snap.id),next=L[i+d];if(i<0||!next)return;
  clearTimeout(qt);edit(next);dlg.scrollTop=0;
}
document.addEventListener('keydown',e=>{
  if(!dlg.open||e.target.matches('input,textarea,select'))return;
  if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1);
});

// Kopfleiste in jedem Fenster: Blättern und Schließen, immer sichtbar
function bar(){
  if(dlg.querySelector(':scope>.dlgbar')||!dlg.firstChild)return;
  const b=document.createElement('div');b.className='dlgbar';
  const L=ids(),i=snap?L.indexOf(snap.id):-1,nav=isEditor()&&i>=0&&L.length>1;
  b.innerHTML=(nav?`<button type="button" data-s="-1" aria-label="Vorherige Karte" ${i?'':'disabled'}>‹</button><span>${i+1} / ${L.length}</span><button type="button" data-s="1" aria-label="Nächste Karte" ${i<L.length-1?'':'disabled'}>›</button>`:'')+'<button type="button" class="x" aria-label="Schließen">✕</button>';
  b.onclick=e=>{const t=e.target.closest('button');if(!t)return;t.classList.contains('x')?requestClose():step(+t.dataset.s)};
  dlg.prepend(b);
}
new MutationObserver(bar).observe(dlg,{childList:true});

// Wischen: Leiste nach unten = schließen, Kartenbild seitlich = blättern
let t0=null;
dlg.addEventListener('touchstart',e=>{const t=e.touches[0];t0=e.touches.length===1?{x:t.clientX,y:t.clientY,bar:!!e.target.closest('.dlgbar'),img:!!e.target.closest('.qprev')}:null},{passive:true});
dlg.addEventListener('touchend',e=>{
  if(!t0)return;const t=e.changedTouches[0],dx=t.clientX-t0.x,dy=t.clientY-t0.y;
  if(t0.bar&&dy>60&&dy>Math.abs(dx))requestClose();
  else if(t0.img&&Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)step(dx<0?1:-1);
  t0=null;
},{passive:true});

// Suche in der Kartenübersicht (ohne Neuaufbau, Tastatur bleibt offen)
window.search=()=>{
  const q=filt.q.trim().toLowerCase();let n=0;
  document.querySelectorAll('#cardgrid .tile').forEach(t=>{t.hidden=!!q&&!t.dataset.q.includes(q);if(!t.hidden)n++});
  document.querySelectorAll('#cardgrid .grp').forEach(g=>{g.hidden=!g.querySelector('.tile:not([hidden])')});
  if($('#qcount'))$('#qcount').textContent=n+' Karten';if($('#qnone'))$('#qnone').hidden=n>0;
};

// Handy: Titel scrollt weg, Reiter und Speichern-Leiste bleiben oben
function stick(){header.style.top=matchMedia('(max-width:700px)').matches?-($('#tabs').offsetTop-6)+'px':''}
new ResizeObserver(stick).observe(header);addEventListener('resize',stick);

// Nach jedem Neuaufbau
window.uxAfter=(same,y)=>{
  document.querySelectorAll('#view .tile[onclick],#view .chip').forEach(el=>{el.tabIndex=0;el.setAttribute('role','button')});
  if(tab==='karten'){search();
    const ch=new Set(changes().filter(x=>x.group==='cards').map(x=>x.id));
    document.querySelectorAll('#cardgrid .tile').forEach(t=>t.classList.toggle('changed',ch.has(t.dataset.id)));
  }
  const on=$('#tabs .on'),n=$('#tabs');
  if(on){on.setAttribute('aria-current','page');n.scrollLeft=on.offsetLeft-n.offsetLeft-(n.clientWidth-on.offsetWidth)/2}
  if(same)scrollTo(0,y);else scrollTo(0,Math.min(y,Math.max(0,-parseFloat(header.style.top)||0)));
};
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.tile[role=button],.chip')){e.preventDefault();e.target.click()}});
})();

load(); // erst starten, wenn alle Skripte da sind
