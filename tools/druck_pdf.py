# Erzeugt die Druck-PDF für Peterprint (Kartensets, Poker 63 x 88 mm).
# Vorgaben (Peterprint "Kartensets drucken"): eine PDF, Einzelseiten, Reihenfolge Vorderseite 1, Rückseite 1, Vorderseite 2 ...,
# 3 mm Beschnitt rundum, 3 mm Sicherheitsabstand, nur CMYK, max. 250 % Farbauftrag, mind. 300 ppi, PDF/X-1a:2001.
# Umsetzung: Seite 69 x 94 mm (TrimBox 63 x 88), Karten-PNGs 822 x 1122 mittig auf 815 x 1110 px beschnitten,
# sRGB -> FOGRA39 (ISO Coated v2), Farbauftrag auf 250 % begrenzt, CMYK-JPEG Qualität 85, Mehrfachkarten wiederholt,
# Rückseite je Kartentyp, dazu 4 Merkkarten (merkkarte/vorderseite.png + rueckseite.png). Ecken: 5 mm (bei Bestellung wählen).
# Aufruf: python3 tools/druck_pdf.py <ordner-mit-karten-pngs> <arbeitsordner> <ziel.pdf>
# Benötigt: pip install img2pdf pikepdf pillow numpy; FOGRA39-Profil (FOGRA39 unten anpassen).
import json,io,os,img2pdf,pikepdf,numpy as np
from PIL import Image,ImageCms
import sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/';KART=sys.argv[1] if len(sys.argv)>1 else R+'druck_karten/';OUT=(sys.argv[2] if len(sys.argv)>2 else R+'druck_tmp')+'/';os.makedirs(OUT,exist_ok=True)
ZIEL=sys.argv[3] if len(sys.argv)>3 else R+'Family Heroes Kartenset Peterprint.pdf'
d=json.load(open(R+'cards.json'))
BACK={'gegner':'rueck_tuer','falle':'rueck_tuer','klasse':'rueck_tuer','held':'rueck_held','waffe':'rueck_schatz','klamotte':'rueck_schatz','fahrzeug':'rueck_schatz','sonder':'rueck_schatz','ereignis':'rueck_ereignis'}
srgb=ImageCms.createProfile('sRGB');FOGRA39=os.environ.get('FOGRA39','/usr/share/texlive/texmf-dist/tex/generic/colorprofiles/FOGRA39L_coated.icc');cmyk=ImageCms.getOpenProfile(FOGRA39)
tr=ImageCms.buildTransform(srgb,cmyk,'RGB','CMYK',renderingIntent=0)
W,H=822,1122;CW,CH=815,1110
def prep(src,name,cover=False):
    out=OUT+name+'.jpg'
    if os.path.exists(out):return out
    im=Image.open(src).convert('RGB')
    if cover or im.size!=(W,H):
        k=max(W/im.width,H/im.height);im=im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
        l,t=(im.width-W)//2,(im.height-H)//2;im=im.crop((l,t,l+W,t+H))
    l,t=(W-CW)//2,(H-CH)//2;im=im.crop((l,t,l+CW,t+CH))
    c=np.asarray(ImageCms.applyTransform(im,tr)).astype(np.float32)
    cmy=c[...,:3].sum(-1);k=c[...,3];lim=250/100*255
    over=cmy+k>lim
    f=np.where(over,np.clip((lim-k),0,None)/np.maximum(cmy,1),1.0)
    c[...,:3]*=f[...,None]
    Image.fromarray(np.clip(c,0,255).astype(np.uint8),'CMYK').save(out,'JPEG',quality=85,dpi=(300,300))
    return out
uniq=[];idx={}
def add(path,name,cover=False):
    if name not in idx:idx[name]=len(uniq);uniq.append(prep(path,name,cover))
    return idx[name]
seq=[];n=0
for c in sorted(d['cards'],key=lambda c:c.get('no',0)):
    f=add(os.path.join(KART,c['id']+'.png'),c['id']);b=add(R+'extras/'+BACK[c['type']]+'.jpg',BACK[c['type']],True)
    for _ in range(c.get('qty',1)):seq+= [f,b];n+=1
f=add(R+'merkkarte/vorderseite.png','merk_vorne');b=add(R+'merkkarte/rueckseite.png','merk_hinten')
for _ in range(4):seq+=[f,b];n+=1
print('Karten',n,'Seiten',len(seq),'Bilder',len(uniq))
mm=72/25.4;pw,ph=69*mm,94*mm
open(OUT+'uniq.pdf','wb').write(img2pdf.convert(uniq,layout_fun=img2pdf.get_layout_fun((pw,ph))))
src=pikepdf.open(OUT+'uniq.pdf');pdf=pikepdf.new()
for i in seq:pdf.pages.append(src.pages[i])
b=3*mm
for p in pdf.pages:
    p.MediaBox=[0,0,pw,ph];p.BleedBox=[0,0,pw,ph];p.TrimBox=[b,b,pw-b,ph-b]
icc=pdf.make_stream(open(FOGRA39,'rb').read());icc.N=4
pdf.Root.OutputIntents=pikepdf.Array([pikepdf.Dictionary(Type=pikepdf.Name.OutputIntent,S=pikepdf.Name.GTS_PDFX,OutputConditionIdentifier='FOGRA39',RegistryName='http://www.color.org',Info='Coated FOGRA39 (ISO 12647-2:2004)',DestOutputProfile=icc)])
with pdf.open_metadata(set_pikepdf_as_editor=False) as m:m['dc:title']='Family Heroes Kartenset'
pdf.docinfo['/Title']='Family Heroes Kartenset';pdf.docinfo['/GTS_PDFXVersion']='PDF/X-1:2001';pdf.docinfo['/Trapped']=pikepdf.Name.False_
pdf.save(ZIEL,min_version='1.3',compress_streams=True,object_stream_mode=pikepdf.ObjectStreamMode.disable)
os.remove(OUT+'uniq.pdf');print(ZIEL,os.path.getsize(ZIEL)//1048576,'MB')
