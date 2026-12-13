// Grobe Monte-Carlo-Simulation. Vereinfachte Regeln, nur zum Aufspüren grober Schieflagen.
const Sim=(()=>{
const d6=()=>1+Math.floor(Math.random()*6);
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function expand(list){const r=[];list.forEach(c=>{for(let i=0;i<(c.qty||1);i++)r.push(c)});return r}
function equip(p){
  const w=p.items.filter(i=>i.type==='waffe').sort((a,b)=>b.bonus-a.bonus);
  let hands=2,b=0;
  w.forEach(i=>{const h=i.hands||0;if(h===0)b+=i.bonus;else if(hands>=h){hands-=h;b+=i.bonus}});
  const cap={kopf:1,schuhe:1,koerper:2},cnt={};let crun=0;
  (p.noClothes?[]:p.items.filter(i=>i.type==='klamotte')).sort((a,c)=>c.bonus-a.bonus).forEach(i=>{const sl=i.slot||'koerper';if((cnt[sl]||0)<cap[sl]){cnt[sl]=(cnt[sl]||0)+1;b+=i.bonus;crun+=i.run||0}});
  const shoes=p.items.some(i=>i.type==='klamotte'&&i.slot==='schuhe'&&!i.noGuard);
  const v=p.items.filter(i=>i.type==='fahrzeug').sort((a,c)=>c.bonus-a.bonus)[0];
  let run=crun;if(v){b+=v.bonus+(p.hero.sim==='vehicle2'?(p.hero.vehBonus??2):0);run+=v.run||0}
  return{fight:b,run,veh:v,shoes};
}
function strength(p,m){
  let s=p.level+equip(p).fight+p.malus;
  const h=p.hero.sim;
  if(h==='hit3'&&Math.random()<(p.hero.simP||.5))s+=3;
  if(h==='fight1'||(h==='vehicle2'&&Math.random()<.5)||(h==='reroll'&&Math.random()<.5))s+=1;
  if(m&&m.tag)p.items.forEach(i=>{if(i.type==='waffe'&&i.vsTag===m.tag)s+=i.vsBonus||0});
  if(p.skipWeapons)s-=Math.max(0,equip(p).fight-0);
  return s;
}
function bad(p,m,deck){
  const e=m.sim;
  if(e==='skip')p.skip=1;
  else if(e==='malus3')p.malus=-3;
  else if(e==='shoes5'){if(!equip(p).shoes)p.malus=-5}
  else if(e==='skip2')p.skip=2;
  else if(e==='skipitem'){p.skip=1;p.items.splice(Math.floor(Math.random()*p.items.length),1)}
  else if(e==='norun')p.noRun=true;
  else if(e==='malus2n')p.malus=-2;
  else if(e==='level1')p.level=1;
  else if(e==='malus2')p.skipWeapons=true;
  else if(e==='loseitem'){if(p.hero.sim==='keepitem'&&Math.random()<.5)return;p.items.splice(Math.floor(Math.random()*p.items.length),1)}
  else if(e==='lose1lvl'){if(p.level>1)p.level--}
  else if(e==='losevehicle'){const i=p.items.findIndex(x=>x.type==='fahrzeug');if(i>=0)p.items.splice(i,1)}
  else if(e==='lose2lvl'){p.level=Math.max(1,p.level-2)}
  else if(e==='loseclothes'){const i=p.items.findIndex(x=>x.type==='klamotte');if(i>=0)p.items.splice(i,1)}
  else if(e==='lose1lvl4'){if(d6()<4&&p.level>1)p.level--}
  else if(e==='skipd5'){if(d6()<5)p.skip=1}
  else if(e==='losewpn'){const i=p.items.map((x,k)=>[x,k]).filter(([x])=>x.type==='waffe').sort((a,b)=>b[0].bonus-a[0].bonus)[0];if(i)p.items.splice(i[1],1)}
  else if(e==='loseshoe'||e==='losehead'||e==='losepants'){const sl={loseshoe:'schuhe',losehead:'kopf',losepants:'koerper'}[e];const i=p.items.findIndex(x=>x.type==='klamotte'&&(x.slot||'koerper')===sl);if(i>=0)p.items.splice(i,1)}
  else if(e==='noclothes')p.noClothes=true;
  else if(e==='lose2item'){for(let k=0;k<2;k++)if(p.items.length)p.items.splice(p.items.map((x,i)=>[x.bonus||0,i]).sort((a,b)=>a[0]-b[0])[0][1],1)}
  else if(e==='loseall'){if(p.hero.sim!=='keepitem'||Math.random()<.5)p.items=[]}
}
function run(cards,opts){
  const heroes=cards.filter(c=>c.type==='held'&&c.sim!=='none');
  const monsters=expand(cards.filter(c=>c.type==='gegner'));
  const traps=expand(cards.filter(c=>c.type==='falle'));
  const items=expand(cards.filter(c=>['waffe','klamotte','fahrzeug'].includes(c.type)));
  const n=opts.players;
  const hs=shuffle(heroes.slice()).slice(0,n);
  while(hs.length<n)hs.push(heroes[Math.floor(Math.random()*heroes.length)]);
  const P=hs.map((h,i)=>({hero:h,seat:i,level:1,items:[],skip:0,malus:0,skipWeapons:false,wins:0}));
  let door=shuffle(monsters.concat(traps)),tre=shuffle(items.slice());
  const drawD=()=>{if(!door.length)door=shuffle(monsters.concat(traps));return door.pop()};
  const drawT=()=>{if(!tre.length)tre=shuffle(items.slice());return tre.pop()};
  P.forEach(p=>opts.app[p.hero.id]=(opts.app[p.hero.id]||0)+1);
  if(items.length)P.forEach(p=>{for(let k=0;k<(opts.startItems||2)+(p.hero.sim==='reroll'&&Math.random()<.4?1:0);k++)p.items.push(drawT())});
  let turn=0;
  while(turn<opts.maxTurns){
    for(const p of P){
      turn++;
      if(p.skip>0){p.skip--;continue}
      const m=drawD();
      if(m.type==='falle'){bad(p,m);continue}
      const key=m.id;const st=opts.stats[key]||(opts.stats[key]={enc:0,fight:0,win:0,run:0,runok:0,talk:0});
      st.enc++;
      const ms=m.power+((m.vsKids&&p.hero.kid)?m.vsKids:0);
      const s=strength(p,m);
      if(s>ms){
        st.fight++;st.win++;win(p,m);
      }else if(p.hero.sim==='talk8'&&ms<=(p.hero.talkMax??7)){st.talk++;if(items.length&&Math.random()<.5)p.items.push(drawT())}
      else{
        st.fight++;
        const eq=equip(p);let need=p.hero.sim==='run3'?3:p.hero.sim==='run4'?4:5;
        const bonus=eq.run;
        if(eq.veh&&eq.veh.id==='quad'){}
        st.run++;
        let r=p.noRun?-99:d6()+bonus;
        if(p.hero.sim==='reroll'&&r<need)r=d6()+bonus;
        if(r>=need){st.runok++;if((p.hero.sim==='run3'||(p.hero.sim==='run4'&&Math.random()<.5))&&items.length)p.items.push(drawT())}else bad(p,m);
      }
      if(m.type==='gegner'){p.malus=0;p.skipWeapons=false;p.noRun=false;p.noClothes=false}
      if(p.hero.sim==='keepitem'&&items.length&&Math.random()<.25)p.items.push(drawT());
      if(p.level>=(opts.winLevel||10))return{winner:p,turns:Math.ceil(turn/n)};
    }
  }
  return{winner:null,turns:Math.ceil(turn/n)};
  function win(p,m){
    p.level+=m.levels||1;p.wins++;
    for(let i=0;i<(m.loot||0);i++)if(items.length)p.items.push(drawT());
    if(p.level>(opts.winLevel||10))p.level=(opts.winLevel||10);
  }
}
function many(cards,opts){
  const o=Object.assign({players:4,games:3000,maxTurns:600},opts);
  o.stats={};o.app={};const hw={},hn={},seat=Array(o.players).fill(0);let draws=0,turns=0;
  for(let g=0;g<o.games;g++){
    const heroes=cards.filter(c=>c.type==='held'&&c.sim!=='none');
    const r=run(cards,o);turns+=r.turns;
    if(!r.winner){draws++;continue}
    hw[r.winner.hero.id]=(hw[r.winner.hero.id]||0)+1;seat[r.winner.seat]++;
  }
  return{o,hw,app:o.app,seat,draws,avgTurns:turns/o.games};
}
return{many};
})();
