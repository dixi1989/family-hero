#!/usr/bin/env python3
"""Family Heroes Kartenbox: Unterteil + Stülpdeckel mit 4-farbigem Logo (Bambu Lab AMS).
Erzeugt 3MF (mit Filament-Zuordnung pro Teil), einzelne STLs und eine Vorschau.
Alle Maße in mm, oben als Parameter änderbar."""
import numpy as np, cv2, trimesh, zipfile, os, sys, math
from shapely.geometry import Polygon, box as sbox, MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
OUT=HERE
# ---------- Parameter ----------
CARD_W,CARD_H=67.0,92.0      # Innenmaß Fach (Hüllen 66x91 passen)
DEPTH=46.0                   # Fachtiefe (ca. 90 Karten mit Hülle, ~130 ohne)
FLOOR=2.0; WALL=3.0          # Boden, Wand unten
NECK_H=12.0; NECK_INSET=1.4  # Hals: Höhe, Einzug je Seite
CLEAR=0.2                    # Spiel je Seite zwischen Hals und Deckel
LID_WALL=None                # ergibt sich aus den Maßen
PLATE=2.0                    # Deckelplatte
LOGO_T=0.8                   # Tiefe des Logo-Einsatzes (4 Schichten bei 0,2)
LOGO_H=80.0                  # Logo-Höhe auf dem Deckel
R_OUT=4.0
NOTCH_R=15.0                 # Fingermulde in der Stirnwand
PAL=[(30,22,15),(250,244,225),(200,35,40),(40,110,190)]  # Schwarz, Weiß, Rot, Blau
PAL_NAMES=['Schwarz','Weiß','Rot','Blau']
# ---------- Maße ----------
OW,OH=CARD_W+2*WALL,CARD_H+2*WALL           # Außen 73 x 98
BH=FLOOR+DEPTH                               # Höhe Unterteil
def rrect(w,h,r):
    return sbox(-w/2+r,-h/2+r,w/2-r,h/2-r).buffer(r,resolution=24)
outer=rrect(OW,OH,R_OUT);cavity=rrect(CARD_W,CARD_H,1.5)
neck_out=rrect(OW-2*NECK_INSET,OH-2*NECK_INSET,R_OUT-NECK_INSET)
lid_in=rrect(OW-2*NECK_INSET+2*CLEAR,OH-2*NECK_INSET+2*CLEAR,R_OUT-NECK_INSET+CLEAR)
import manifold3d as m3d
def ext(poly,z0,z1):
    """Shapely-Fläche -> Manifold-Körper (robust, wasserdicht)."""
    ms=[]
    polys=poly.geoms if isinstance(poly,MultiPolygon) else [poly]
    for p in polys:
        if p.is_empty or p.area<1e-3:continue
        rings=[np.array(p.exterior.coords[:-1],dtype=np.float64)]+[np.array(h.coords[:-1],dtype=np.float64) for h in p.interiors]
        cs=m3d.CrossSection(rings,m3d.FillRule.EvenOdd)
        if cs.is_empty():continue
        m=m3d.Manifold.extrude(cs,z1-z0).translate((0,0,z0));ms.append(m)
    return ms
def cat(ms):
    if not ms:return None
    u=m3d.Manifold.batch_boolean(ms,m3d.OpType.Add) if len(ms)>1 else ms[0]
    mm=u.to_mesh()
    return trimesh.Trimesh(np.array(mm.vert_properties)[:,:3],np.array(mm.tri_verts),process=False)

# ---------- Unterteil ----------
base=[]
base+=ext(outer,0,FLOOR)
shoulder=BH-NECK_H
ring_low=outer.difference(cavity)
ring_neck=neck_out.difference(cavity)
# Stirnwand (+Y) bekommt Fingermulde: Schlitz mit Halbkreisprofil, in 0,5-mm-Stufen
def notch_rect(z):
    d=BH-z
    if d>=NOTCH_R:return None
    hw=math.sqrt(max(NOTCH_R**2-(NOTCH_R-d)**2,0))   # Halbbreite
    hw=max(hw,0.0)
    return sbox(-hw,OH/2-WALL-2,hw,OH/2+2) if hw>0.3 else None
STEP=0.5
z=FLOOR
while z<BH-1e-6:
    z1=min(z+STEP,BH) if z>=shoulder-NOTCH_R else None
    if z<shoulder-NOTCH_R: z1=min(shoulder-NOTCH_R,shoulder)
    zc=z
    ring=ring_low if z1<=shoulder+1e-6 else ring_neck
    if z<shoulder and z1>shoulder:z1=shoulder;ring=ring_low
    zm=(z+z1)/2
    n=notch_rect(zm)
    r=ring.difference(n) if n is not None else ring
    base+=ext(r,z,z1);z=z1
base_mesh=cat(base)
# ---------- Deckel (Druckausrichtung: Oberseite unten, z=0) ----------
# Logo vorbereiten
# Logo aus logo.png laden, Hintergrund (Pergament) entfernen, auf 400 px Breite verkleinern
_im=cv2.cvtColor(cv2.imread(ROOT+'/logo.png',cv2.IMREAD_UNCHANGED)[:,:,:3],cv2.COLOR_BGR2RGB)
_h,_w=_im.shape[:2];sm=cv2.resize(_im,(400,int(_h*400/_w)),interpolation=cv2.INTER_AREA)
_lab=cv2.cvtColor(sm,cv2.COLOR_RGB2LAB).astype(float)
_bg=np.median(np.concatenate([_lab[0],_lab[-1],_lab[:,0],_lab[:,-1]]),axis=0)
_n,_l=cv2.connectedComponents((np.linalg.norm(_lab-_bg,axis=2)<22).astype(np.uint8),connectivity=4)
_b=set(np.unique(np.concatenate([_l[0],_l[-1],_l[:,0],_l[:,-1]])))-{0}
fg=cv2.morphologyEx((~np.isin(_l,list(_b))).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
_cs,_=cv2.findContours(fg,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);_m=np.zeros_like(fg);cv2.drawContours(_m,_cs,-1,1,-1);fg=_m
lab=cv2.cvtColor(sm,cv2.COLOR_RGB2LAB).astype(float)
pl=cv2.cvtColor(np.array(PAL,np.uint8).reshape(1,-1,3),cv2.COLOR_RGB2LAB).astype(float)[0]
d=np.linalg.norm(lab[:,:,None,:]-pl[None,None],axis=3)
# weichgezeichnete Zuordnung entfernt Pixelrauschen
sc=np.stack([cv2.GaussianBlur((-d[:,:,i]).astype(np.float32),(0,0),1.3) for i in range(4)],axis=2)
lb=sc.argmax(2)
fgm=cv2.GaussianBlur(fg.astype(np.float32),(0,0),1.0)>0.5
_core=cv2.morphologyEx(fgm.astype(np.uint8),cv2.MORPH_OPEN,np.ones((9,9),np.uint8))   # dünne Brücken zu Fremdkörpern trennen
_n,_cc,_st,_=cv2.connectedComponentsWithStats(_core,connectivity=8)
_big=1+np.argmax(_st[1:,4]);fgm=cv2.dilate((_cc==_big).astype(np.uint8),np.ones((5,5),np.uint8)).astype(bool)&fgm   # Fremdkörper (Wasserzeichen-Reste) entfernen
fgm[534:558,0:16]=False   # kleiner Rest des KI-Funkelzeichens links unten am Buchstaben H entfernen
# kleine Flächen (<0.6 mm²) entfernen
H0,W0=lb.shape;pxmm=LOGO_H/H0;minpx=int(0.6/(pxmm*pxmm))
for i in range(1,4):
    m=((lb==i)&fgm).astype(np.uint8)
    n,cc,st,_=cv2.connectedComponentsWithStats(m,connectivity=8)
    for k in range(1,n):
        if st[k,4]<minpx:lb[cc==k]=0
# schwarze Fläche im Logo: auch kleine Löcher in Farbregionen (Splitter) bleiben schwarz, ok
polys={}
UP=3
for i in range(1,4):
    m=((lb==i)&fgm).astype(np.float32)
    m=cv2.GaussianBlur(m,(0,0),0.8)
    m=cv2.resize(m,(W0*UP,H0*UP),interpolation=cv2.INTER_LINEAR)
    b=(m>0.5).astype(np.uint8)
    cs,hi=cv2.findContours(b,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
    out=[]
    if hi is None:polys[i]=None;continue
    hi=hi[0]
    for k,c in enumerate(cs):
        if hi[k][3]!=-1 or len(c)<4:continue
        c=cv2.approxPolyDP(c,1.2,True)[:,0,:]
        if len(c)<3:continue
        holes=[]
        ch=hi[k][2]
        while ch!=-1:
            hc=cv2.approxPolyDP(cs[ch],1.2,True)[:,0,:]
            if len(hc)>=3:holes.append(hc)
            ch=hi[ch][0]
        s=pxmm/UP
        # Bild: u nach rechts, v nach unten -> Druckmodell x=u, y=v (Deckel liegt kopfüber, siehe Kopfkommentar)
        tr=lambda a:[((x-W0*UP/2)*s,(y-H0*UP/2)*s) for x,y in a]
        p=Polygon(tr(c),[tr(h) for h in holes])
        if not p.is_valid:p=p.buffer(0)
        if p.area>0.3:out.append(p)
    polys[i]=unary_union(out) if out else None
colored=unary_union([p for p in polys.values() if p is not None])
lid=[]
plate_low=outer.difference(colored)
lid+=ext(plate_low,0,LOGO_T)
lid+=ext(outer,LOGO_T,PLATE)
lid_ring=outer.difference(lid_in)
LID_DEPTH=NECK_H+0.2
lid+=ext(lid_ring,PLATE,PLATE+LID_DEPTH)
lid_black=cat(lid)
col_meshes={}
for i,name in zip((1,2,3),(1,2,3)):
    if polys.get(i) is not None:col_meshes[i]=cat(ext(polys[i],0,LOGO_T))
# ---------- Prüfung ----------
parts=[('Box_Unterteil',base_mesh,1),('Deckel_Schwarz',lid_black,1)]
for i,nm in zip((1,2,3),('Deckel_Logo_Weiss','Deckel_Logo_Rot','Deckel_Logo_Blau')):
    if i in col_meshes:parts.append((nm,col_meshes[i],i+1))
for n,m,e in parts:
    print(n,'Dreiecke',len(m.faces),'Volumen %.1f cm3'%(abs(m.volume)/1000),'BBox',np.round(m.bounds[1]-m.bounds[0],1))
# ---------- Platzierung auf dem Druckbett (256x256, Mitte 128/128) ----------
OFF_BASE=(128-OW/2-6,128);OFF_LID=(128+OW/2+6,128)
# Deckel-Y: v nach unten = +y im Modell; Mittelpunkt ist 0
# ---------- STL ----------
os.makedirs(OUT+'/stl',exist_ok=True)
for n,m,e in parts:
    mm=m.copy();mm.export(f'{OUT}/stl/{n}.stl')
# ---------- 3MF ----------
def xml_mesh(oid,m,name):
    v=''.join('<vertex x="%.4f" y="%.4f" z="%.4f"/>'%tuple(p) for p in m.vertices)
    t=''.join('<triangle v1="%d" v2="%d" v3="%d"/>'%tuple(f) for f in m.faces)
    return f'<object id="{oid}" name="{name}" type="model"><mesh><vertices>{v}</vertices><triangles>{t}</triangles></mesh></object>'
objs=[];ids={}
nid=1
for n,m,e in parts:
    objs.append(xml_mesh(nid,m,n));ids[n]=nid;nid+=1
BASE_OBJ=nid;LID_OBJ=nid+1
lid_ids=[ids[n] for n,m,e in parts if n!='Box_Unterteil']
objs.append(f'<object id="{BASE_OBJ}" name="Box_Unterteil" type="model"><components><component objectid="{ids["Box_Unterteil"]}"/></components></object>')
objs.append(f'<object id="{LID_OBJ}" name="Box_Deckel" type="model"><components>'+''.join(f'<component objectid="{i}"/>' for i in lid_ids)+'</components></object>')
zb=0.0
model=('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
 '<metadata name="Title">Family Heroes Kartenbox</metadata><metadata name="Designer">Claude</metadata><resources>'+''.join(objs)+'</resources><build>'
 f'<item objectid="{BASE_OBJ}" transform="1 0 0 0 1 0 0 0 1 {OFF_BASE[0]} {OFF_BASE[1]} 0"/>'
 f'<item objectid="{LID_OBJ}" transform="1 0 0 0 1 0 0 0 1 {OFF_LID[0]} {OFF_LID[1]} 0"/></build></model>')
cfg=['<?xml version="1.0" encoding="UTF-8"?><config>']
cfg.append(f'<object id="{BASE_OBJ}"><metadata key="name" value="Box_Unterteil"/><metadata key="extruder" value="1"/>'
 f'<part id="{ids["Box_Unterteil"]}" subtype="normal_part"><metadata key="name" value="Box_Unterteil"/><metadata key="extruder" value="1"/></part></object>')
cfg.append(f'<object id="{LID_OBJ}"><metadata key="name" value="Box_Deckel"/><metadata key="extruder" value="1"/>')
for n,m,e in parts:
    if n=='Box_Unterteil':continue
    cfg.append(f'<part id="{ids[n]}" subtype="normal_part"><metadata key="name" value="{n}"/><metadata key="extruder" value="{e}"/></part>')
cfg.append('</object></config>')
ct='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>'
rels='<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'
with zipfile.ZipFile(f'{OUT}/Family_Heroes_Kartenbox.3mf','w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml',ct);z.writestr('_rels/.rels',rels);z.writestr('3D/3dmodel.model',model);z.writestr('Metadata/model_settings.config',''.join(cfg))
# ---------- Vorschau (Deckel von oben, wie im Betrieb) ----------
import matplotlib;matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon as MP
fig,ax=plt.subplots(1,2,figsize=(10,6.2),gridspec_kw={'width_ratios':[1,1.15]})
a=ax[0];a.set_aspect('equal');a.set_title('Deckel von oben (so liegt er auf der Box)')
def draw(p,color):
    if p is None:return
    for g in (p.geoms if isinstance(p,MultiPolygon) else [p]):
        a.fill([x for x,y in g.exterior.coords],[-y for x,y in g.exterior.coords],color=color,lw=0)
        for h in g.interiors:a.fill([x for x,y in h.coords],[-y for x,y in h.coords],color='#'+'%02x%02x%02x'%PAL[0],lw=0)
draw(outer,'#'+'%02x%02x%02x'%PAL[0])
for i in (1,2,3):draw(polys.get(i),'#'+'%02x%02x%02x'%PAL[i])
a.set_xlim(-OW/2-2,OW/2+2);a.set_ylim(-OH/2-2,OH/2+2);a.axis('off')
b=ax[1];b.set_title('Querschnitt (Maße in mm)');b.set_aspect('equal');b.axis('off')
h=BH+PLATE+LID_DEPTH-NECK_H
def r(x0,y0,w,hh,c):b.add_patch(plt.Rectangle((x0,y0),w,hh,fc=c,ec='k',lw=.8))
b.add_patch(plt.Rectangle((0,0),OW,FLOOR,fc='#444',ec='k'))
r(0,FLOOR,WALL,shoulder-FLOOR,'#444');r(OW-WALL,FLOOR,WALL,shoulder-FLOOR,'#444')
r(NECK_INSET,shoulder,WALL-NECK_INSET,NECK_H,'#444');r(OW-WALL,shoulder,WALL-NECK_INSET,NECK_H,'#444')
lt=BH+PLATE+0.2-0
r(0,BH+0.2-0,OW,PLATE,'#222')
r(0,shoulder,NECK_INSET-CLEAR,NECK_H+0.2+PLATE,'#222');r(OW-(NECK_INSET-CLEAR),shoulder,NECK_INSET-CLEAR,NECK_H+0.2+PLATE,'#222')
b.add_patch(plt.Rectangle((WALL,FLOOR),CARD_W,DEPTH,fc='#f4d6a0',ec='none',alpha=.35))
b.text(OW/2,FLOOR+DEPTH/2,'Fach %.0f x %.0f x %.0f'%(CARD_W,CARD_H,DEPTH),ha='center',fontsize=9)
b.text(OW/2,-6,'Außen %.0f x %.0f mm, Höhe geschlossen ca. %.1f mm'%(OW,OH,BH-NECK_H+NECK_H+0.2+PLATE),ha='center',fontsize=9)
b.set_xlim(-4,OW+4);b.set_ylim(-9,BH+PLATE+6)
plt.tight_layout();plt.savefig(f'{OUT}/vorschau.png',dpi=130)
print('fertig, geschlossene Höhe ca. %.1f mm'%(BH+0.2+PLATE))
