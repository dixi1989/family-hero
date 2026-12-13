// Große Ansicht für Karten: Vollbild, Tippen = 1:1-Detail, Wischen/Pfeile = nächste Karte, „Nur Bild“ zeigt das Motiv ohne Rahmen
(function(){
const z={ids:[],i:0,full:false,raw:false,url:null};
const css=document.createElement('style');css.textContent=`
#zoom{position:fixed;inset:0;z-index:9999;background:#0B0A09;display:flex;flex-direction:column;color:#f1dfae;font-family:'EB Garamond',Georgia,serif}
#zoom .zbar{display:flex;align-items:center;gap:.4rem;padding:.4rem .6rem;flex:none}
#zoom .zbar b{flex:1;font:800 1.05rem 'Alegreya SC',serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#zoom button{background:#B89246;color:#0B0A09;border:2px solid #0B0A09;border-radius:10px;font:800 .95rem 'Alegreya SC',serif;padding:.35rem .7rem;cursor:pointer;min-width:42px}
#zoom .zbox{flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;touch-action:pan-x pan-y pinch-zoom}
#zoom .zbox img{max-width:100%;max-height:100%;object-fit:contain;cursor:zoom-in;border-radius:10px}
#zoom.full .zbox{display:block}#zoom.full .zbox img{max-width:none;max-height:none;cursor:zoom-out;border-radius:0}
#zoom .zhint{text-align:center;font-size:.85rem;opacity:.7;padding:.2rem 0 .5rem;flex:none}
.dlwrap .zm{position:absolute;left:6px;bottom:6px;width:40px;height:40px;padding:0;border-radius:50%;border:2px solid #0B0A09;background:#B89246;font-size:1.05rem;line-height:1;cursor:pointer}
#prev{cursor:zoom-in}`;
document.head.append(css);
const visible=()=>[...document.querySelectorAll('.tile[data-id]')].filter(t=>t.offsetParent).map(t=>t.dataset.id);
async function show(){
  const el=document.getElementById('zoom');if(!el)return;
  const c=D.cards.find(x=>x.id===z.ids[z.i]);if(!c)return close();
  el.querySelector('b').textContent=`${c.name}  ·  ${z.i+1}/${z.ids.length}`;
  el.querySelector('[data-a=raw]').textContent=z.raw?'Karte':'Nur Bild';
  el.querySelector('[data-a=raw]').hidden=!c.art;
  const img=el.querySelector('img');img.style.opacity=.4;
  let src;
  if(z.raw&&c.art)src=pending[c.art]||c.art;
  else if(c.art)src=await renderUrl(c,1);
  else src=imgSrc(c);
  if(z.ids[z.i]!==c.id)return;img.src=src;img.style.opacity=1;
}
function close(){const el=document.getElementById('zoom');if(el)el.remove();document.removeEventListener('keydown',key)}
function go(d){if(z.ids.length<2)return;z.i=(z.i+d+z.ids.length)%z.ids.length;z.full=false;document.getElementById('zoom').classList.remove('full');show()}
function key(e){if(e.key==='Escape')close();else if(e.key==='ArrowRight')go(1);else if(e.key==='ArrowLeft')go(-1)}
function open(html){
  close();const el=document.createElement('div');el.id='zoom';el.innerHTML=html;const dl=document.getElementById('dlg');(dl&&dl.open?dl:document.body).append(el);
  el.addEventListener('click',e=>{const a=e.target.dataset.a;
    if(a==='x')close();else if(a==='l')go(-1);else if(a==='r')go(1);
    else if(a==='raw'){z.raw=!z.raw;show()}
    else if(e.target.tagName==='IMG'){z.full=!z.full;el.classList.toggle('full',z.full)}});
  let sx=null;const box=el.querySelector('.zbox');
  box.addEventListener('touchstart',e=>{sx=e.touches.length===1&&!z.full?e.touches[0].clientX:null},{passive:true});
  box.addEventListener('touchend',e=>{if(sx==null)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>60)go(dx<0?1:-1);sx=null},{passive:true});
  document.addEventListener('keydown',key);return el}
window.zoomCard=(id,ids)=>{
  const list=ids||visible();z.ids=list.includes(id)?list:[id];z.i=z.ids.indexOf(id);z.full=false;z.raw=false;
  open(`<div class="zbar"><button data-a="x" aria-label="Schließen">✕</button><b></b><button data-a="raw">Nur Bild</button><button data-a="l" aria-label="Vorherige">◀</button><button data-a="r" aria-label="Nächste">▶</button></div>
  <div class="zbox"><img alt=""></div><div class="zhint">Tippen = Details in voller Größe · Wischen = nächste Karte</div>`);show()};
window.zoomImg=(src,title)=>{z.ids=[];const el=open(`<div class="zbar"><button data-a="x" aria-label="Schließen">✕</button><b></b></div><div class="zbox"><img alt=""></div><div class="zhint">Tippen = Details in voller Größe</div>`);
  el.querySelector('b').textContent=title||'';el.querySelector('img').src=src};
// Lupe auf jeder Kachel, Vorschau im Kartendialog anklickbar
const t0=tile;window.tile=tile=c=>t0(c).replace('<div class="dlwrap">',`<div class="dlwrap"><button type="button" class="zm" title="Groß ansehen" aria-label="${esc(c.name)} groß ansehen" onclick="event.stopPropagation();zoomCard('${c.id}')">🔍</button>`);
document.addEventListener('click',e=>{const p=e.target.closest&&e.target.closest('#prev');if(p&&typeof snap!=='undefined'&&snap&&snap.id){const ids=visible();zoomCard(snap.id,ids.length?ids:undefined)}
  const k=e.target.closest&&e.target.closest('#aiGrid img');if(k)zoomImg(k.src,'Vorschau')});
if(typeof D!=='undefined'&&D)render();
})();
