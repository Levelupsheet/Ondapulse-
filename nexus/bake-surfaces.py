"""Bake the four original Outpost materials in tangent space. No input art or network needed.
Requires Python, NumPy, SciPy, Pillow. Run from nexus before node build.mjs.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image

out=Path('hd')
out.mkdir(exist_ok=True)
N=2048
Y,X=(np.indices((N,N),dtype='f')+.5)/N
def sat(a):return np.clip(a,0,1)
def ramp(a,b,v):
    t=sat((v-a)/(b-a))
    return t*t*(3-2*t)
def band(s,w,blur=.001):return ramp(w+blur,w-blur,np.abs(s))
def offset(q):return abs((q+.5)%1-.5)
def edge(x,y,rx,ry,bevel):
    x,y=abs(x)-rx,abs(y)-ry
    return np.maximum(np.maximum(x,y),(x+y+bevel)*.7071)
def recess(d,width=.004):
    return ramp(width,0,abs(d))
def hole(x,y,r):return ramp(r+.001,r-.001,np.hypot(x,y))
def noise(x,y):
    return map_coordinates(rng.standard_normal((y,x),dtype='f'),(Y*y,X*x),order=1,mode='grid-wrap')
def save(name,*arrays):
    pixels=np.stack([sat(a) for a in arrays],axis=2)
    f=out/(name+'.png')
    Image.fromarray(np.rint(pixels*255).astype('uint8')).save(f,compress_level=6)
    print(f,round(f.stat().st_size/1e6,3),flush=True)

def bake(name,h,base,light,metal,rough,relief):
    # Correlated finish detail. Coarse wear follows the machined edges and cuts into the normals.
    stain=.55*noise(7,7)+.34*noise(26,26)+.19*noise(88,88)
    scuff=noise(56,890)*.56+noise(200,1700)*.22+noise(744,744)*.28
    chips=noise(420,420)*.65+.35*noise(960,960)
    shoulder=sat((h-gaussian_filter(h,5,mode='wrap'))*4)
    wear=sat(shoulder*(.6+chips)+sat((stain+chips-1.24)*2)*.31)
    h=h-.024*wear+.006*scuff+.003*stain
    dx=(np.roll(h,1,1)-np.roll(h,-1,1))*relief
    dy=(np.roll(h,-1,0)-np.roll(h,1,0))*relief
    length=np.sqrt(dx*dx+dy*dy+1)
    occ=sat(1+np.minimum(0,h-gaussian_filter(h,11,mode='wrap'))*1.16)
    save(name+'-normal',.5+.5*dx/length,.5+.5*dy/length,.5+.5/length)
    save(name+'-surface',occ,rough+stain*.095+scuff*.078-wear*.23,metal+wear*.12-stain*.031)
    value=occ*(1+.088*stain+.069*scuff)+wear*.31
    save(name+'-color',*(a*value+b for a,b in zip(base,light)))

def hull():
    # Staggered flight deck, double chamfers, inset lifting eyes, brass edge stencils.
    row=np.floor(Y*4)
    x=((X*2+.5*(row%2))%1-.5)*.5
    y=Y%.25-.125
    d=edge(x,y,.245,.12,.034)
    d2=edge(x,y,.226,.102,.024)
    lip=ramp(.004,-.004,d)
    notch=edge(abs(x)-.165,abs(y)-.102,.027,.007,.004)
    lug=hole(abs(x)-.211,abs(y)-.082,.0055)
    bolt=hole(abs(x)-.211,abs(y)-.082,.0028)
    groove=band(d2,.0012,.0005)
    steps=band(abs(x)-.015,.003)*band(abs(y)-.105,.013)
    trim=band(y,.004)*band(abs(x)-.238,.011)
    hatch=edge(x,y,.103,.056,.023)
    central=(row%2)*recess(hatch,.002)
    code=(ramp(.002,0,notch)*band(offset((x-y)*94),.28,.06))
    h=.42*lip-.074*groove-.16*lug+.13*bolt-.12*steps-.13*ramp(.002,-.002,notch)-.13*central
    l=.09+.265*lip+.035*(row%2)-groove*.14+.055*band(d+.006,.003)-central*.12
    lights=(code*.46+trim*.24,code*.254+trim*.46,code*.061+trim*.58)
    bake('deck',h,(l*.86,l*.98,l*1.14),lights,.36+lip*.19,.66-.13*lip,3.9)

def reactor():
    x,y=X*2-1,Y*2-1
    r=np.hypot(x,y)
    a=np.arctan2(y,x)/(2*np.pi)
    def rim(m,w=.004):return band(r-m,w)
    def sector(n,width):return band(offset(a*n),width,.008)
    def radial(lo,hi):return ramp(lo-.002,lo+.002,r)*ramp(hi+.002,hi-.002,r)
    flange=radial(.56,.974)
    hub=ramp(.46,.456,r)
    d=radial(.474,.534)*sector(48,.442)
    vents=radial(.611,.723)*sector(180,.265)
    teeth=radial(.765,.932)*sector(48,.458)
    spoke=radial(.544,.952)*sector(12,.242-r*.119)
    latch=radial(.636,.836)*sector(12,.095)
    bolts=hole(r-.895,offset(12*a)*.48,.019)+hole(r-.601,offset(12*a)*.31,.016)
    sun=radial(.42,.97)*sector(12,.003)*(1-spoke)
    seam=(rim(.505,.002)+rim(.862,.003)+rim(.952,.003)+rim(.36,.002))
    etched=sector(60,.12)*radial(.367,.398)
    plasma=rim(.458,.009)+rim(.742,.011)*(1-spoke)*sector(12,.41)+rim(.978,.005)
    brass=spoke*(1-latch)+rim(.547,.006)+rim(.406,.004)+rim(.956,.008)
    pilot=radial(.697,.797)*sector(12,.022)
    # Captured energy mark cut into the center plate.
    dx=np.maximum(abs(x),abs(x)*.5+abs(y)*.866)
    sigil=band(dx-.235,.008)+band(dx-.194,.003)
    h=.25*flange+.32*hub+.17*d+.12*vents+.161*teeth+.38*spoke-.12*latch-.154*bolts-.09*seam-.07*sigil+.078*etched+.048*plasma
    l=.112+.11*hub+.115*flange+.18*d+.20*vents+.176*teeth-.112*seam-.06*sigil+.15*etched-.19*bolts
    violet=rim(.427,.005)+.4*sigil
    base=(l*.82+.36*brass,l*.99+.13*brass,l*1.28-.105*brass)
    light=(plasma*.19+pilot*.93+violet*.53,plasma*.76+pilot*.57+violet*.25,plasma*.92+pilot*.08+violet)
    bake('reactor',h,base,light,.43+.23*brass,.56-.17*brass-.075*teeth,3.6)

def shell():
    x=X-.5
    y=(Y*2%1-.5)*.5
    d=edge(x,y,.49,.24,.065)
    cover=ramp(.006,-.003,d)
    bay=edge(x,y,.301,.173,.04)
    recesses=ramp(.006,-.004,bay)
    fins=band(offset((x+y*.23)*22),.34,.06)*ramp(-.015,-.025,bay)
    rail=band(abs(x)-.38,.04)*band(y,.20)
    pin=hole(abs(x)-.38,abs(y)-.145,.022)
    banding=band(abs(y)-.214,.011)*band(x,.31)*band(offset((x+y)*28),.3,.03)
    conduit=band(y,.011)*rail
    h=cover*.34-recesses*.36+fins*.23+.15*rail-.26*pin
    l=.112+.38*cover-.31*recesses+.17*fins+.16*rail-.32*pin
    bake('dock',h,(l*.95,l,l*1.06),(banding*.29,banding*.08+conduit*.1,-banding*.26+conduit*.28),.35+rail*.4,.66-rail*.31,2.95)

def suit():
    # Satin ceramic laminated over joint weave, etched seams, heat-treated titanium.
    x,y=X-.5,Y-.5
    shoulder=edge(x,y,.462,.454,.213)
    gusset=ramp(-.003,.002,shoulder)
    grain=band(offset((x+y)*48),.30,.06)*band(offset((x-y)*48),.30,.06)*gusset
    ribs=recess(shoulder+.034)+recess(shoulder+.053,.002)
    hinge=band(abs(x)-.32,.013)*band(y,.16)
    studs=hole(abs(x)-.30,abs(y)-.319,.013)
    pin=hole(abs(x)-.30,abs(y)-.319,.007)
    piping=band(abs(y)-.291,.0025)*band(x,.294)
    h=.35-.23*gusset+.034*grain-.12*ribs-.18*studs+.09*pin-.09*piping+.06*hinge
    l=.87-.41*gusset+.15*grain-.19*ribs-.4*studs+.3*pin-.23*piping
    bake('suit',h,(l,l,l),(.12*hinge,.042*hinge,-.17*hinge),.52+.24*hinge-.15*gusset,.42+.27*gusset,4.0)

for i,build in enumerate([hull,reactor,shell,suit]):
    rng=np.random.default_rng(2186+i)
    build()

def hangar():
    # Directional blast shutters around the two launch lifts.
    x,y=X*2-1,Y*2-1
    r=np.hypot(x,y)
    a=np.arctan2(y,x)/(2*np.pi)
    pad=ramp(.877,.869,r)
    rail=band(abs(y)-.935,.044)
    piece=band(r-.755,.094)*band(offset(a*24),.476,.011)
    vents=band(r-.759,.065)*band(offset(a*144),.33,.02)
    hinge=band(r-.71,.128)*band(offset(a*8),.066,.004)
    divider=band(x,.013)*pad+band(abs(y)-.28,.01)*ramp(.62,.61,r)
    panel=recess(edge(x,y,.487,.485,.157),.007)
    strips=band(r-.566,.027)*band(offset(a*4),.33,.01)*band(offset(a*96),.29,.018)
    studs=hole(r-.662,offset(a*8)*.54,.018)
    diode=band(r-.635,.011)+band(r-.858,.007)*band(offset(a*8),.415,.01)
    arrows=band(abs(x)+abs(y)*.65-.236,.035)*band(y,.19)
    l=.16+.139*pad+.18*piece-.088*vents+.14*hinge-.11*panel+.18*rail-.13*divider
    h=.14*pad+.17*piece-.146*vents+.19*hinge-.05*divider-.12*panel+.17*rail-.24*studs
    bake('lift',h,(l*.83,l,l*1.31),(strips*.61+arrows*.38,diode*.52+strips*.32+arrows*.42,diode*.69+arrows*.46),.4+.18*hinge,.6-.19*rail,3.5)
rng=np.random.default_rng(2190)
hangar()

# Equirectangular nebula with periodic longitude. Used as a backdrop and for
# image-based lighting. Keep direct light sources unclipped in the runtime PMREM bake.
def sky():
    rng=np.random.default_rng(2174)
    y,x=np.indices((1536,3072),dtype='f')
    u=x/3072
    v=y/1536
    def cloud(f,warped):
        return map_coordinates(rng.standard_normal((f,2*f),dtype='f'),(warped*f,u*f*2),order=1,mode='grid-wrap')
    j=v+.12*np.cos(2*np.pi*u)+.045*np.sin(6*np.pi*u)+.016*cloud(8,v)
    w=j+.009*cloud(24,j)
    cloudbank=sum(cloud(f,w)*((7/f)**.36) for f in (6,12,24,48,96,192,384,768,1536))
    dust=np.exp(-np.abs((w-.46)*6.8))
    edge=np.exp(-np.abs((w-.48)*21))
    fog=sat(.41+cloudbank*.15)*dust
    glow=1.1*sat(.22+cloudbank*.22)*edge
    colour=.5+.5*np.sin(4*np.pi*u+.23*cloudbank)
    stars=np.zeros_like(x)
    sy,sx=(rng.random((2,46000))*[[1536],[3072]]).astype(int)
    stars[sy,sx]=(rng.random(46000)**7)*2.8
    shine=.63*gaussian_filter(stars,.65)+.8*gaussian_filter(stars,2.1)
    for px,py,size in [(.08,.37,.012),(.55,.67,.022),(.77,.32,.009),(.4,.46,.005)]:
        dx=offset(u-px)*2
        dy=abs(v-py)
        shine+=np.exp(-np.hypot(dx,dy)/size)*1.45+.5*np.exp(-dy*550-dx*16)
    save('sky',.011+fog*(.15+.61*colour)+glow*.92+shine,.022+fog*(.43-.24*colour)+glow*.73+shine,.06+fog*.78+glow*.81+shine)
sky()
