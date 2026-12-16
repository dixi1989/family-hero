// Rendert alle Karten in voller Qualität (822 x 1122 px, 300 dpi) für die Druck-PDF.
// Aufruf: im Repo-Ordner "python3 -m http.server 8765" starten, dann
//   node tools/druck_render.cjs <pfad-zu-playwright> <ausgabeordner>
const {chromium}=require(process.argv[2]);const fs=require('fs');const out=process.argv[3]||'druck_karten';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8765/index.html#karten');await p.waitForSelector('.tile');
const long=await p.evaluate(async()=>{await document.fonts.load('700 28px "EB Garamond"');const x=document.createElement('canvas').getContext('2d');const o=[];
 for(const c of D.cards){const gg=c.type==='gegner';let t=gg?c.bad||'':c.ability||'';const i=t.indexOf(':');const h=!gg&&i>0&&i<28;if(h)t=t.slice(i+1).trim();const max=gg?2:3;let s=gg?31:h?27:30,n;do{x.font=`700 ${s}px "EB Garamond"`;n=wrap(x,t,610).length;if(n<=max)break;s--}while(s>20);if(n>max)o.push(c.name)}return o});
console.log('Texte zu lang:',long);
const ids=await p.evaluate(()=>D.cards.filter(c=>c.art).map(c=>c.id));
for(const id of ids){const d=await p.evaluate(async id=>{const bl=await renderBlob(D.cards.find(c=>c.id===id),1);return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(bl)})},id);fs.writeFileSync(`${out}/${id}.png`,Buffer.from(d.split(',')[1],'base64'))}
console.log('gerendert',ids.length,'Fehler',errs);await b.close()})();
