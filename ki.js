// Baut ki.txt: Regeln und alle Karten als reiner Text, damit eine KI das Spiel prüfen kann.
// Läuft im Browser (beim Speichern) und in Node (node ki.js).
(function(root){
const BASE='https://dixi1989.github.io/family-hero/';
const TYP={held:'Helden',gegner:'Gegner (Türkarten)',falle:'Fallen (Türkarten)',klasse:'Klassen (Türkarten)',waffe:'Waffen (Schatzkarten)',klamotte:'Klamotten (Schatzkarten)',fahrzeug:'Fahrzeuge (Schatzkarten)',sonder:'Sonderkarten (Schatzkarten)',ereignis:'Ereignisse (optionaler Stapel)'};
function regeln(html){
  let s=html.slice(html.indexOf('<h2>'),html.indexOf('<!-- ANHANG Kartenliste: Anfang -->'));
  s=s.replace(/<div class="backs">[\s\S]*?<\/div>/,'').replace(/<\/b><br>/g,'</b>: ').replace(/<\/b><span>/g,'</b>: <span>').replace(/<(script|style)[\s\S]*?<\/\1>/g,'').replace(/<h2[^>]*>/g,'\n\n## ').replace(/<h3[^>]*>/g,'\n\n### ')
   .replace(/<li[^>]*>/g,'\n- ').replace(/<tr[^>]*>/g,'\n').replace(/<\/t[dh]>/g,' | ').replace(/<div class="(kat|ico|box)[^>]*>/g,'\n')
   .replace(/<\/(h2|h3|p|ul|ol|table|section)>|<br\s*\/?>/g,'\n').replace(/<\/(b|span|i)>/g,'$& ').replace(/<[^>]+>/g,'')
   .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ');
  return s.split('\n').map(l=>l.replace(/[ \t]+/g,' ').replace(/ ([.,:;!?)])/g,'$1').trim()).join('\n').replace(/\n{3,}/g,'\n\n').trim();
}
function karte(c){
  const w=[];
  if(c.subtitle)w.push('Untertitel: '+c.subtitle);
  if(c.power!=null)w.push('Stärke '+c.power+(c.vsKids?` (gegen Kinder +${c.vsKids})`:''));
  if(c.loot!=null)w.push(`Beute ${c.loot} Karte(n), ${c.levels||1} Level`);
  if(c.bonus!=null&&c.type!=='gegner')w.push('Bonus '+(c.bonus>0?'+':'')+c.bonus);
  if(c.type==='waffe')w.push(c.hands===2?'zweihändig':c.hands===0?(c.slot==='kopf'?'Kopfsache und Waffe, ohne Hand':'Zubehör, ohne Hand'):'einhändig');
  if(c.type==='klamotte')w.push('Platz: '+({kopf:'Kopf',schuhe:'Füße'}[c.slot]||'Körper'));
  if(c.run)w.push('Weglaufen '+(c.run<=-50?'nicht möglich':(c.run>0?'+':'')+c.run));
  if((c.qty||1)>1)w.push(c.qty+'x im Deck');
  const text=c.type==='gegner'?(c.bad?'Schlimme Sache: '+c.bad:''):(c.ability||c.bad||'');
  return `- [${c.no}] ${c.name}${w.length?' | '+w.join(' | '):''}${text?' | '+text:''}${c.image?` | Bild: ${BASE}${c.image}`:' | Bild fehlt'}`;
}
function build(data,html){
  const C=data.cards,n=l=>l.reduce((a,c)=>a+(c.qty||1),0);
  const teile=Object.entries(TYP).map(([t,name])=>{const l=C.filter(c=>c.type===t).sort((a,b)=>a.no-b.no);return l.length?`## ${name}: ${l.length} verschiedene, ${n(l)} im Deck\n${l.map(karte).join('\n')}`:''}).filter(Boolean);
  return `# Family Heroes: Prüffassung für KI

Deutsches Familien-Kartenspiel im Stil von Munchkin, 2 bis 6 Spieler, ab 8 Jahren. Noch ungetestet.
Diese Datei enthält die komplette Anleitung und alle Karten. Sie wird aus den Daten der Seite erzeugt.

## Prüfauftrag (Vorschlag)
1. Widersprüche zwischen Regeln und Karten finden.
2. Karten nennen, die unklar sind oder auf etwas verweisen, das es nicht gibt.
3. Balance einschätzen, besonders für 3 Spieler, und zu starke oder nutzlose Karten nennen.
4. Rechtschreibung prüfen.
5. Zu viel Aussetzen vermeiden; das Spiel soll auch für Leute funktionieren, die die Familie nicht kennen.
Bitte je Befund die Kartennummer in eckigen Klammern nennen und einen konkreten Vorschlag machen.

Weitere Quellen: ${BASE}anleitung.html, ${BASE}cards.json

# Anleitung

${regeln(html)}

# Karten

${teile.join('\n\n')}
`;
}
if(typeof module!=='undefined'&&module.exports){module.exports={build};
  if(require.main===module){const fs=require('fs'),p=f=>__dirname+'/'+f;fs.writeFileSync(p('ki.txt'),build(JSON.parse(fs.readFileSync(p('cards.json'))),fs.readFileSync(p('anleitung.html'),'utf8')))}}
else root.kiText=build;
})(this);
