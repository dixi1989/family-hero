# A4-Bögen für den Copyshop: 9 Karten (3 x 3) pro Seite, beidseitig.
# Ungerade Seiten = Vorderseiten, gerade Seiten = passende Rückseiten, spaltenweise gespiegelt,
# damit sie beim Duplexdruck „an der langen Kante wenden“ genau hinter der Vorderseite liegen.
# Karten 63 x 88 mm, 2 mm Abstand (je 1 mm Beschnitt), Schnittmarken im Rand, 300 dpi.
# Aufruf: python3 tools/druck_a4.py <ordner-mit-karten-pngs> <ziel.pdf>
import json,os,sys,io
from PIL import Image
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
KART=sys.argv[1] if len(sys.argv)>1 else R+'druck_karten'
ZIEL=sys.argv[2] if len(sys.argv)>2 else R+'druck/copyshop-a4.pdf'
d=json.load(open(R+'cards.json'))
BACK={'gegner':'rueck_tuer','falle':'rueck_tuer','klasse':'rueck_tuer','held':'rueck_held','waffe':'rueck_schatz','klamotte':'rueck_schatz','fahrzeug':'rueck_schatz','sonder':'rueck_schatz','ereignis':'rueck_ereignis'}
W,H=822,1122;CW,CH=63,88;BL=1;GAP=2*BL
PX=lambda v:v/25.4*300
cw,ch=round(PX(CW+2*BL)),round(PX(CH+2*BL))   # 768 x 1063 px
cache={}
def img(src,cover=False):
    if src in cache:return cache[src]
    im=Image.open(src).convert('RGB')
    if cover or im.size!=(W,H):
        k=max(W/im.width,H/im.height);im=im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
        l,t=(im.width-W)//2,(im.height-H)//2;im=im.crop((l,t,l+W,t+H))
    l,t=(W-cw)//2,(H-ch)//2;im=im.crop((l,t,l+cw,t+ch))
    b=io.BytesIO();im.save(b,'JPEG',quality=88,dpi=(300,300));b.seek(0)
    cache[src]=ImageReader(b);return cache[src]
items=[]
for c in sorted(d['cards'],key=lambda c:c.get('no',0)):
    for _ in range(c.get('qty',1)):items.append((os.path.join(KART,c['id']+'.png'),R+'extras/'+BACK[c['type']]+'.jpg',c['name']))
for _ in range(4):items.append((R+'merkkarte/vorderseite.png',R+'merkkarte/rueckseite.png','Merkkarte'))
PW,PH=210*mm,297*mm;COLS,ROWS=3,3
gw=COLS*CW+(COLS-1)*GAP;gh=ROWS*CH+(ROWS-1)*GAP
x0=(210-gw)/2;y0=(297-gh)/2
def pos(col,row):return (x0+col*(CW+GAP))*mm,(297-y0-(row+1)*CH-row*GAP)*mm
def marks(cv):
    cv.setStrokeColorRGB(0,0,0);cv.setLineWidth(.25)
    xs=sorted({x0+c*(CW+GAP) for c in range(COLS)}|{x0+c*(CW+GAP)+CW for c in range(COLS)})
    ys=sorted({y0+r*(CH+GAP) for r in range(ROWS)}|{y0+r*(CH+GAP)+CH for r in range(ROWS)})
    for x in xs:
        for ya,yb in ((0,y0-2),(297-y0+2,297)):cv.line(x*mm,(297-ya)*mm,x*mm,(297-yb)*mm)
    for y in ys:
        for xa,xb in ((0,x0-2),(210-x0+2,210)):cv.line(xa*mm,(297-y)*mm,xb*mm,(297-y)*mm)
cv=canvas.Canvas(ZIEL,pagesize=(PW,PH));cv.setTitle('Family Heroes – A4-Bögen für den Copyshop')
sheets=[items[i:i+9] for i in range(0,len(items),9)]
for s,chunk in enumerate(sheets):
    for side in (0,1):
        for i,it in enumerate(chunk):
            col,row=i%COLS,i//COLS
            if side:col=COLS-1-col
            x,y=pos(col,row)
            cv.drawImage(img(it[side],cover=side==1 and 'extras' in it[1]),x-BL*mm,y-BL*mm,(CW+2*BL)*mm,(CH+2*BL)*mm)
        marks(cv);cv.setFont('Helvetica',7);cv.setFillGray(.35)
        cv.drawCentredString(PW/2,6*mm,f"Family Heroes · Bogen {s+1}/{len(sheets)} · {'Vorderseite' if side==0 else 'Rückseite'} · beidseitig drucken, an der langen Kante wenden, Größe 100 % (nicht anpassen)")
        cv.showPage()
cv.save();print(ZIEL,len(items),'Karten',len(sheets),'Bögen',os.path.getsize(ZIEL)//1048576,'MB')
