"""Genera una maqueta aproximada a partir de parámetros; eje Y vertical, metros."""
import json
from pathlib import Path
from geometry import cube, cylinder
from transformations import model
from lsystem import branches
ROOT=Path(__file__).resolve().parents[1]

def generate(cfg):
    objects=[]; labels=[]
    def box(x,y,z,w,h,d,mat,solid=False,walk=False):
        objects.append(dict(position=[x,y,z],size=[w,h,d],material=mat,solid=solid,walk=walk,matrix=model([x,y,z],[w,h,d]).T.flatten().tolist()))
    def slab(x,y,z,w,d,mat='floor'):
        box(x,y-.12,z,w,.24,d,mat,walk=True)
    def wall(x,y,z,w,h,d,mat='brick'):
        box(x,y+h/2,z,w,h,d,mat,solid=True)
    def label(text,x,y,z): labels.append(dict(text=text,position=[x,y,z]))
    H=cfg['floorHeight']
    slab(-15,0,0,8,5,'concrete')
    for x in [-17,-14,-12]:
        box(x,-.17,4,2.5,.3,3,'grass')
    for f in cfg['floors']:
        k=f['level']-1; y=k*H
        slab(4,y,.75,30,3.5)
        slab(-.5,y,-4,21,6)
        for x in [9,19]: slab(x,y,5.5,2,6)
        # fachada: bandas blancas, ladrillo y huecos abiertos hacia terraza
        box(-.5,y+.15,2.58,21,.3,.23,'concrete',solid=True)
        wall(-.5,y+.3,2.58,21,.65,.23,'concrete')
        box(-.5,y+H-.18,2.58,21,.36,.42,'concrete')
        for x in [-10.8,-7.5,-4,0,3.5,7,10]:
            wall(x,y,2.58,.34,H,.45,'concrete')
        if k: wall(-11,y,.75,.25,1,3.5,'concrete')
        wall(19,y,.75,.25,1,3.5,'concrete')
        # salas de 7 m, hueco de 1.3 m por puerta
        for j,name in enumerate(f['rooms']):
            left=-11+j*7; right=left+7; door=left+1.8
            for a,b in [(left,door-.65),(door+.65,right)]:
                wall((a+b)/2,y,-1,b-a,2.65,.18)
                box((a+b)/2,y+2.9,-1,b-a,.5,.18,'concrete',solid=True)
            box(door,y+2.9,-1,1.3,.5,.18,'concrete',solid=True)
            for x in [door-.69,door+.69]: box(x,y+1.25,-1,.08,2.5,.25,'wood')
            label(name,door,y+2.67,-.85)
            wall(left,y,-4,.18,3.2,6)
            wall(right,y,-4,.18,3.2,6)
            wall(left+3.5,y,-7,7,.95,.2)
            box(left+3.5,y+1.85,-7,6.7,1.8,.13,'glass')
            wall(left+3.5,y+2.75,-7,7,.65,.2,'concrete')
            if (k==3 and j==0) or (k==2 and j==0):
                for row in range(3):
                    for col in range(3):
                        xx=left+1.2+col*1.7; zz=-2.5-row*1.25
                        box(xx,y+.75,zz,1.1,.12,.65,'wood',True)
                        for dx in [-.45,.45]:
                            box(xx+dx,y+.36,zz,.08,.72,.08,'metal',True)
                        if k==2: box(xx,y+1.03,zz-.12,.55,.42,.1,'metal')
                        box(xx,y+.43,zz+.65,.42,.12,.42,'wood',True)
                box(left+3.5,y+1.7,-6.85,4,.95,.08,'board')
        # zona de escaleras: barrera entre tramo y corredor, extremos abiertos
        wall(14,y,2.55,8,1,.18,'concrete')
        for x in [9,19]: wall(x,y,8.55,2,1,.16,'concrete')
        if k<cfg['floorCount']-1:
            N=20; step=8/N; rise=H/N; lane=4 if k%2==0 else 7
            for i in range(N):
                x=10+(i+.5)*step if k%2==0 else 18-(i+.5)*step
                top=y+(i+1)*rise
                box(x,top-.10,lane,step,.2,2.5,'stairs',walk=True)
                box(x,top+.45,lane+1.32,step,.9,.13,'concrete',True)
                box(x,top+.45,lane-1.32,step,.9,.13,'concrete',True)
        # bancas rojas y luces
        for x in [-8,2]:
            box(x,y+.48,1.9,1.5,.13,.42,'red',True)
            for dx in [-.55,.55]: box(x+dx,y+.22,1.9,.13,.44,.33,'metal')
        for x in [-8,-2,4,11]: box(x,y+H-.25,.6,1.5,.06,.17,'light')
        label(f'PISO {k+1}',-10.6,y+2.3,1.7)
    # cubierta sobre aulas y corredor (sin cubrir el hueco de escalera)
    box(-.5,4*H-.12,-4,21,.24,6,'concrete')
    box(4,4*H-.12,.75,30,.24,3.5,'concrete')
    label('FACULTAD DE CIENCIAS · R',-11,2.85,0)
    box(-16,.25,2, .7,.5,.7,'red'); objects[-1]['primitive']='cylinder'
    return dict(cylinder=cylinder(), vegetation=branches(),name=cfg['name'],approximate=True,floorHeight=H,mesh=cube(),objects=objects,labels=labels,spawn=[-15,0,0])

if __name__=='__main__':
    cfg=json.loads((ROOT/'data/building.json').read_text())
    result=generate(cfg)
    out=ROOT/'web/public/generated/building.json';out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))
    print(f'{len(result["objects"])} objetos -> {out}')
