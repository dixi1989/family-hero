// Kartenlook "Ölgemälde": Leder, Holz, gealtertes Metall, Pergament, geprägte Serifenschrift
const PAL={rot:'#8B261D',gold:'#B89246',schwarz:'#0B0A09'};
Object.assign(COL,{held:'#1f3550',gegner:'#8B261D',waffe:'#4a3220',klamotte:'#432a45',fahrzeug:'#27432b',falle:'#6e3d10',klasse:'#1d4444',sonder:'#6b5220'});
const TNAME={held:'Held',gegner:'Gegner',waffe:'Waffe',klamotte:'Klamotten',fahrzeug:'Fahrzeug',falle:'Falle',klasse:'Klasse',sonder:'Sonderkarte'};
const seed=s=>{let h=2166136261;for(const ch of s)h=Math.imul(h^ch.charCodeAt(0),16777619);return()=>{h=Math.imul(h^(h>>>15),2246822507);h=Math.imul(h^(h>>>13),3266489909);return((h^=h>>>16)>>>0)/4294967296}};
// Pinselstriche: viele halbtransparente, leicht gebogene Borstenzüge
function brush(x,R,a,b,w,h,{n=600,len=60,wid=9,ang=-.5,spread=.9,alpha=.07,light='#fff0c8',dark='#000'}={}){
  x.save();x.lineCap='round';
  for(let i=0;i<n;i++){const px=a+R()*w,py=b+R()*h,t=ang+(R()-.5)*spread,l=len*(.4+R()),dx=Math.cos(t)*l,dy=Math.sin(t)*l;
    x.strokeStyle=R()<.5?light:dark;x.globalAlpha=alpha*(.4+R());
    for(let k=0;k<3;k++){const o=(k-1)*wid*.45;x.lineWidth=wid*(.25+R()*.4);x.beginPath();x.moveTo(px+o,py-o);x.quadraticCurveTo(px+dx/2+(R()-.5)*14+o,py+dy/2+(R()-.5)*14-o,px+dx+o,py+dy-o);x.stroke()}}
  x.restore()}
function vignette(x,a,b,w,h,str,inner=.35){const g=x.createRadialGradient(a+w*.45,b+h*.4,Math.min(w,h)*inner,a+w/2,b+h/2,Math.hypot(w,h)*.6);g.addColorStop(0,'rgba(11,10,9,0)');g.addColorStop(1,`rgba(11,10,9,${str})`);x.fillStyle=g;x.fillRect(a,b,w,h)}
function panel(x,R,a,b,c,d,r,col,opt){x.save();x.beginPath();x.roundRect(a,b,c-a,d-b,r);x.clip();x.fillStyle=col;x.fillRect(a,b,c-a,d-b);brush(x,R,a,b,c-a,d-b,opt);vignette(x,a,b,c-a,d-b,.6);x.restore()}
// gealtertes Messing mit Fase, Kratzern und Patina
function metal(x,R,a,b,c,d,r,lw){
  const g=x.createLinearGradient(a,b,c,d);['#e8cc85',PAL.gold,'#5d4720','#d3b169','#6f5526',PAL.gold,'#4a3818'].forEach((v,i)=>g.addColorStop(i/6,v));
  const P=(o)=>{x.beginPath();x.roundRect(a+o,b+o,c-a-2*o,d-b-2*o,Math.max(2,r-o))};
  x.lineWidth=lw+6;x.strokeStyle=PAL.schwarz;P(0);x.stroke();x.lineWidth=lw;x.strokeStyle=g;P(0);x.stroke();
  x.lineWidth=2;x.strokeStyle='rgba(255,236,180,.65)';P(-lw/2+2);x.stroke();x.strokeStyle='rgba(0,0,0,.65)';P(lw/2-1);x.stroke();
  const per=2*(c-a+d-b);for(let i=0;i<per/5;i++){const t=R()*per,w=c-a,h=d-b;let px,py;if(t<w){px=a+t;py=b}else if(t<w+h){px=c;py=b+t-w}else if(t<2*w+h){px=c-(t-w-h);py=d}else{px=a;py=d-(t-2*w-h)}
    x.fillStyle=R()<.6?'rgba(30,20,8,.55)':'rgba(120,150,110,.35)';x.beginPath();x.arc(px+(R()-.5)*lw*.8,py+(R()-.5)*lw*.8,R()*2.2,0,7);x.fill()}}
function rivet(x,px,py,r=11){const g=x.createRadialGradient(px-r*.4,py-r*.4,1,px,py,r);g.addColorStop(0,'#f3dca0');g.addColorStop(.5,PAL.gold);g.addColorStop(1,'#2e220e');x.fillStyle=g;x.beginPath();x.arc(px,py,r,0,7);x.fill();x.strokeStyle=PAL.schwarz;x.lineWidth=2;x.stroke()}
function wood(x,R,a,b,c,d,r,col){x.save();x.beginPath();x.roundRect(a,b,c-a,d-b,r);x.clip();x.fillStyle=col;x.fillRect(a,b,c-a,d-b);
  for(let i=0;i<90;i++){const y=b+R()*(d-b),ph=R()*6;x.strokeStyle=R()<.65?'rgba(0,0,0,.28)':'rgba(255,190,120,.13)';x.lineWidth=.6+R()*3;x.beginPath();for(let px=a;px<=c+40;px+=40)x.lineTo(px,y+Math.sin(px/90+ph)*4+(R()-.5)*3);x.stroke()}
  vignette(x,a,b,c-a,d-b,.7,.2);x.restore()}
function parchment(x,R,a,b,c,d){x.save();x.beginPath();x.roundRect(a,b,c-a,d-b,12);x.clip();x.fillStyle='#d9c295';x.fillRect(a,b,c-a,d-b);
  brush(x,R,a,b,c-a,d-b,{n:260,len:45,wid:14,alpha:.06,light:'#fff3d0',dark:'#6b4a1e'});
  for(let i=0;i<14;i++){const px=a+R()*(c-a),py=b+R()*(d-b),r=10+R()*40,g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,'rgba(120,80,30,.16)');g.addColorStop(1,'rgba(120,80,30,0)');x.fillStyle=g;x.fillRect(px-r,py-r,2*r,2*r)}
  x.shadowColor='rgba(70,40,10,.9)';x.shadowBlur=28;x.lineWidth=10;x.strokeStyle='#4a2f12';x.strokeRect(a-5,b-5,c-a+10,d-b+10);x.restore()}
// geprägte Goldschrift: Schlagschatten, Lichtkante, Metallverlauf
function emboss(x,t,px,py,size){
  const g=x.createLinearGradient(0,py-size/2,0,py+size/2);[['#fbe9b4',0],['#d9b661',.42],['#8a6a2c',.55],['#c9a453',.8],['#6d5122',1]].forEach(([v,p])=>g.addColorStop(p,v));
  x.lineJoin='round';x.fillStyle='rgba(0,0,0,.75)';x.fillText(t,px+3,py+5);x.strokeStyle=PAL.schwarz;x.lineWidth=Math.max(3,size*.11);x.strokeText(t,px,py);
  x.fillStyle='#fff3cc';x.fillText(t,px-1,py-1.5);x.fillStyle=g;x.fillText(t,px,py+.5)}
const fit=(x,t,max,w,f)=>{let s=max;do{x.font=f(s);s-=2}while(x.measureText(t).width>w&&s>18);return s+2};
const TF=s=>`${Math.round(s*1.05)}px "IM Fell English SC"`,BF=s=>`700 ${s}px "EB Garamond"`;
function draw(c,img,sc=1){
  const W=822,H=1122,gg=c.type==='gegner',col=COL[c.type]||'#3a2c22',R=seed(c.id||c.name||'x');
  const sm=document.createElement('canvas');const k0=200/img.width;sm.width=200;sm.height=Math.round(img.height*k0);const sx=sm.getContext('2d',{willReadFrequently:true});sx.drawImage(img,0,0,sm.width,sm.height);
  const px=sx.getImageData(0,0,sm.width,sm.height).data;const at=(x,y)=>{const i=(y*sm.width+x)*4;return[px[i],px[i+1],px[i+2]]};
  const bg=(()=>{const L=[];for(let i=0;i<sm.width;i++){L.push(at(i,0),at(i,sm.height-1))}for(let j=0;j<sm.height;j++){L.push(at(0,j),at(sm.width-1,j))}return[0,1,2].map(ch=>{const v=L.map(p=>p[ch]).sort((a,b)=>a-b);return v[v.length>>1]})})();let x0=1e9,y0=1e9,x1=0,y1=0;
  for(let y=0;y<sm.height;y++)for(let x=0;x<sm.width;x++){const p=at(x,y);if(Math.abs(p[0]-bg[0])+Math.abs(p[1]-bg[1])+Math.abs(p[2]-bg[2])>70&&x>4&&y>4&&x<sm.width-4&&y<sm.height-4){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}}
  const pad=10;x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);x1=Math.min(sm.width,x1+pad);y1=Math.min(sm.height,y1+pad);
  const cv=document.createElement('canvas');cv.width=Math.round(W*sc);cv.height=Math.round(H*sc);const x=cv.getContext('2d');x.scale(sc,sc);
  panel(x,R,0,0,W,H,0,col,{n:650,len:80,wid:15,alpha:.055});
  x.save();x.translate(W/2,H/2);x.scale(.93,.93);x.translate(-W/2,-H/2);
  panel(x,R,50,50,W-50,H-50,26,'#17120e',{n:350,len:70,wid:12,alpha:.07});
  metal(x,R,50,50,W-50,H-50,26,16);
  x.textAlign='center';x.textBaseline='middle';
  // Namensschild
  wood(x,R,76,74,W-76,196,10,PAL.rot);metal(x,R,76,74,W-76,196,10,8);
  const nm=(c.name||'').toUpperCase();let s=fit(x,nm,62,610,TF);emboss(x,nm,W/2,c.subtitle?120:136,s);
  if(c.subtitle){fit(x,c.subtitle,29,600,BF);x.fillStyle='#000';x.fillText(c.subtitle,W/2+2,174);x.fillStyle='#ead8ac';x.fillText(c.subtitle,W/2,172)}
  // Bildfeld: Motiv mit warmer Lasur, Pinselstruktur und Hell-Dunkel
  const wy1=gg?808:858;
  x.save();x.beginPath();x.rect(76,208,W-152,wy1-208);x.clip();
  x.fillStyle=`rgb(${bg})`;x.fillRect(76,208,W-152,wy1-208);
  const sw=(x1-x0)/k0,sh=(y1-y0)/k0,k=Math.min((W-176)/sw,(wy1-228)/sh),dw=sw*k,dh=sh*k;
  x.drawImage(img,x0/k0,y0/k0,sw,sh,(W-dw)/2,208+(wy1-208-dh)/2,dw,dh);
  x.globalCompositeOperation='multiply';x.fillStyle='#d8b98c';x.fillRect(76,208,W-152,wy1-208);x.globalCompositeOperation='soft-light';
  brush(x,R,76,208,W-152,wy1-208,{n:650,len:30,wid:9,alpha:.17,light:'#e8c890',dark:'#1a0c04'});x.globalCompositeOperation='source-over';
  vignette(x,76,208,W-152,wy1-208,.9,.3);x.restore();
  metal(x,R,76,208,W-76,wy1,6,9);
  const badge=(t,l,cx)=>{const g=x.createRadialGradient(cx-22,255,6,cx,279,68);g.addColorStop(0,'#b5402f');g.addColorStop(.6,PAL.rot);g.addColorStop(1,'#2c0a06');
    x.fillStyle=g;x.beginPath();x.arc(cx,279,64,0,7);x.fill();metal(x,R,cx-64,215,cx+64,343,64,9);x.font=TF(56);emboss(x,t,cx,268,56);x.font=TF(19);x.fillStyle='#f1dfae';x.fillText(l,cx,312)};
  if(gg){if(c.power!=null)badge(String(c.power),'STÄRKE',149)}
  else if(c.bonus)badge(fmt(c.bonus),'BONUS',149);
  else if(c.run>0&&c.run<50)badge(fmt(c.run),'FLUCHT',149);
  const ic=iconOf(c);
  if(ic){x.fillStyle='#d9c295';x.beginPath();x.arc(W-149,279,64,0,7);x.fill();metal(x,R,W-213,215,W-85,343,64,9);if(ICOIMG[ic])x.drawImage(ICOIMG[ic],W-149-37,279-37,74,74);else{x.font='60px serif';x.fillStyle=PAL.schwarz;x.fillText(ic,W-149,282)}}
  // Textfeld
  const by=gg?822:872;parchment(x,R,76,by,W-76,1032);metal(x,R,76,by,W-76,1032,12,7);
  // Typschild auf der Kante zwischen Bild und Text
  const tn=(TNAME[c.type]||'').toUpperCase();x.font=TF(22);const tw=x.measureText(tn).width+54;
  wood(x,R,W/2-tw/2,by-24,W/2+tw/2,by+14,8,col);metal(x,R,W/2-tw/2,by-24,W/2+tw/2,by+14,8,4);x.fillStyle='#f1dfae';x.fillText(tn,W/2,by-4);
  const head=(t,y)=>{x.font=TF(33);fit(x,t,33,600,TF);x.fillStyle='rgba(255,245,215,.8)';x.fillText(t,W/2+1,y+2);x.fillStyle=PAL.rot;x.strokeStyle=PAL.rot;x.lineJoin='round';x.lineWidth=1.9;x.strokeText(t,W/2,y);x.fillText(t,W/2,y)};
  const body=(t,y,lines,size,lh)=>{let ls;do{x.font=BF(size);ls=wrap(x,t,610);if(ls.length<=lines)break;size-=1}while(size>20);x.fillStyle='#1c1208';ls.slice(0,lines).forEach((l,j)=>x.fillText(l,W/2,y+j*lh))};
  if(gg){head('SCHLIMME SACHE',858);body(c.bad||'',903,2,31,34);
    x.strokeStyle=PAL.rot;x.lineWidth=3;x.beginPath();x.moveTo(140,974);x.lineTo(W-140,974);x.stroke();x.fillStyle=PAL.schwarz;x.font=TF(27);x.fillText(`BEUTE: ${c.loot} KARTE${c.loot>1?'N':''}  •  ${c.levels||1} LEVEL`,W/2,1003)}
  else{const t=c.ability||(c.type==='waffe'?`${c.hands===2?'ZWEIHÄNDIG':c.hands===1?'EINHÄNDIG':'ZUBEHÖR'}: ${fmt(c.bonus||0)} im Kampf.`:c.type==='klamotte'?`RÜSTUNG: ${fmt(c.bonus||0)} im Kampf.`:'');const i=t.indexOf(':'),h=i>0&&i<28;
    if(h){head(t.slice(0,i).toUpperCase(),914);body(t.slice(i+1).trim(),950,3,27,30)}else body(t,940,3,30,34)}
  x.textBaseline='middle';x.fillStyle=PAL.gold;x.font=TF(17);x.textAlign='left';x.fillText((c.set||'FH1')+' ★',92,1054);
  if(c.no){x.textAlign='right';x.fillText(c.no+'/'+cardTotal(),W-92,1054)}
  x.restore();return cv}
async function renderBlob(c,sc=1){await iconLoad(c);await Promise.all(['64px "IM Fell English SC"','700 28px "EB Garamond"'].map(f=>document.fonts.load(f)));const cv=draw(c,await artBmp(c),sc);return new Promise(r=>cv.toBlob(r,'image/png'))}
