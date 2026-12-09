#!/usr/bin/env python3
"""Druck-PDF fuer Peterprint: Seiten 69x94 mm (63x88 + 3 mm Beschnitt), abwechselnd Vorder-/Rueckseite,
CMYK (FOGRA39), max. 250 % Farbdeckung, TrimBox/BleedBox, PDF/X-Metadaten.
Aufruf: python3 tools/druck_pdf.py [ausgabe.pdf] [--probe]   (--probe = nur 6 Karten)"""
import json,os,sys,io,hashlib
import numpy as np
from PIL import Image,ImageCms
from reportlab.pdfgen import canvas
import pikepdf
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICC=os.environ.get('CMYK_ICC','/usr/share/texlive/texmf-dist/tex/generic/colorprofiles/FOGRA39L_coated.icc')
MM=72/25.4;PW,PH=69*MM,94*MM;PXW,PXH=815,1110
TAC=2.5
srgb=ImageCms.createProfile('sRGB');cmyk=ImageCms.getOpenProfile(ICC)
tf=ImageCms.buildTransform(srgb,cmyk,'RGB','CMYK',renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC,flags=ImageCms.Flags.BLACKPOINTCOMPENSATION)
tmp=os.path.join(ROOT,'.druck_tmp');os.makedirs(tmp,exist_ok=True)
def prep(path,name,shrink=1.0):
    out=os.path.join(tmp,name+'.jpg')
    im=Image.open(path).convert('RGB');s=max(PXW/im.width,PXH/im.height)
    im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS)
    l=(im.width-PXW)//2;t=(im.height-PXH)//2;im=im.crop((l,t,l+PXW,t+PXH))
    if shrink<1:  # Rueckseite: Zierrahmen liegt an der Schnittkante -> verkleinern, Rand in Randfarbe auffuellen
        e=np.concatenate([np.asarray(im)[0],np.asarray(im)[-1],np.asarray(im)[:,0],np.asarray(im)[:,-1]]);bgc=tuple(int(v) for v in np.median(e,0))
        sm=im.resize((round(PXW*shrink),round(PXH*shrink)),Image.LANCZOS);im=Image.new('RGB',(PXW,PXH),bgc);im.paste(sm,((PXW-sm.width)//2,(PXH-sm.height)//2))
    c=np.asarray(ImageCms.applyTransform(im,tf)).astype(np.float32)/255
    k=c[...,3];cmy=c[...,:3];tot=cmy.sum(-1)+k;over=tot>TAC
    f=np.where(over,np.clip((TAC-k)/np.maximum(cmy.sum(-1),1e-6),0,1),1)
    cmy=cmy*f[...,None];c=np.concatenate([cmy,k[...,None]],-1)
    mx=float((c.sum(-1)).max())
    Image.fromarray((c*255+.5).astype('uint8'),'CMYK').save(out,quality=88,subsampling=0)
    return out,mx
BACK={'held':'rueck_held','gegner':'rueck_tuer','falle':'rueck_tuer','klasse':'rueck_tuer'}
D=json.load(open(os.path.join(ROOT,'cards.json')))
cards=[c for c in D['cards'] if c.get('art')]
if '--probe' in sys.argv:
    seen=set();sel=[]
    for c in cards:
        if c['type'] not in seen:seen.add(c['type']);sel.append(c)
    cards=sel
args=[a for a in sys.argv[1:] if not a.startswith('--')]
outp=args[0] if args else os.path.join(ROOT,'Family_Heroes_Druck.pdf')
cv=canvas.Canvas(outp+'.tmp',pagesize=(PW,PH),pageCompression=1)
cache={};maxtac=0;pages=0
def get(path,name,shrink=1.0):
    global maxtac
    if name not in cache:
        cache[name],m=prep(path,name,shrink);maxtac=max(maxtac,m)
    return cache[name]
for c in cards:
    f=get(os.path.join(ROOT,'cards',c['id']+'.png'),'f_'+c['id'])
    b=get(os.path.join(ROOT,'extras',BACK.get(c['type'],'rueck_schatz')+'.jpg'),BACK.get(c['type'],'rueck_schatz'),0.9)
    for _ in range(c.get('qty',1)):
        for p in (f,b):
            cv.drawImage(p,0,0,PW,PH);cv.showPage();pages+=1
cv.save()
pdf=pikepdf.open(outp+'.tmp')
tb=3*MM
icc=pdf.make_stream(open(ICC,'rb').read());icc['/N']=4
oi=pdf.make_indirect(pikepdf.Dictionary(Type=pikepdf.Name.OutputIntent,S=pikepdf.Name.GTS_PDFX,OutputConditionIdentifier=pikepdf.String('FOGRA39'),OutputCondition=pikepdf.String('Coated FOGRA39 (ISO 12647-2:2004)'),RegistryName=pikepdf.String('http://www.color.org'),Info=pikepdf.String('FOGRA39L coated'),DestOutputProfile=icc))
pdf.Root.OutputIntents=pikepdf.Array([oi])
for pg in pdf.pages:
    pg.TrimBox=pikepdf.Array([tb,tb,PW-tb,PH-tb]);pg.BleedBox=pikepdf.Array([0,0,PW,PH])
with pdf.open_metadata() as m:
    m['dc:title']='Family Heroes';m['pdfxid:GTS_PDFXVersion']='PDF/X-1a:2001'
pdf.docinfo['/GTS_PDFXVersion']='PDF/X-1:2001';pdf.docinfo['/Title']='Family Heroes';pdf.docinfo['/Trapped']=pikepdf.Name.False_
pdf.save(outp);pdf.close();os.remove(outp+'.tmp')
print(f'{pages} Seiten, {pages//2} Karten, max. Farbdeckung {maxtac*100:.0f} %, {os.path.getsize(outp)/1e6:.1f} MB -> {outp}')
