"""Bake the Abyss hard-surface parts with Blender -b -t 1 -P art/flight_foundry.py.
Coordinates are in the game's Y-up frame. Export indexed corners with split
normals and palette slots so the runtime can tint hardware to the equipped hull.
"""
import bmesh
from mathutils import Euler, Vector
from math import sin,cos,pi,tau
from pathlib import Path
from struct import pack

out=Path(__file__).resolve().parents[1]/'src'/'foundry'
out.mkdir(exist_ok=True)
verts,indices={},[]
# gunmetal, titanium, paint, light, brass, ceramic, inset
D,M,P,L,G,W,B=range(7)

def finish(name):
    data=pack('<H',len(verts))+b''.join(verts)+pack('<%dH'%len(indices),*indices)
    (out/(name+'.bin')).write_bytes(data)
    print(name,len(verts),len(indices)//3,len(data))
    verts.clear()
    indices.clear()

def part(mat,rings,cap=True,rot=(0,0,0),origin=(0,0,0)):
    bm=bmesh.new()
    transform=Euler(rot).to_matrix()
    loops=[[bm.verts.new(transform@Vector(p)+Vector(origin)) for p in ring] for ring in rings]
    if cap:
        bm.faces.new(loops[0][::-1])
        bm.faces.new(loops[-1])
    for a,b in zip(loops,loops[1:]+([] if cap else loops[:1])):
        for j in range(len(a)):
            bm.faces.new((a[j-1],a[j],b[j],b[j-1]))
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.normal_update()
    for f in bm.faces:
        for v in f.verts:
            n=(v.normal*.16+f.normal*.84).normalized()
            key=pack('<hhhbbbB',*(round(c*4096) for c in v.co),*(round(c*127) for c in n),mat)
            indices.append(verts.setdefault(key,len(verts)))
    bm.free()

def panel(mat,points,z,depth,bevel=.012,rot=(0,0,0),at=(0,0,0)):
    x,y=map(lambda a:sum(a)/len(a),zip(*points))
    layers=[(z-depth/2,1),(z+depth/2-bevel,1),(z+depth/2,.88)] if bevel else [(z-depth/2,1),(z+depth/2,1)]
    part(mat,[[(x+(u-x)*k,y+(v-y)*k,h) for u,v in points] for h,k in layers],True,rot,at)

def band(mat,x,y,z,inner,outer,depth,n=20,rot=(0,0,0)):
    radii=[(inner,-.5),(outer,-.5),(outer,.22),(.65*outer+.35*inner,.5),(inner,.5)]
    part(mat,[[(r*cos(i*tau/n),r*sin(i*tau/n),d*depth) for i in range(n)] for r,d in radii],False,rot,(x,y,z))

# Dorsal power cell, recessed turbine and split shoulder vanes. Facing -Z.
for side in [-1,1]:
    def plate(m,points,z,d,b=.01):
        panel(m,[(side*x,y) for x,y in points],-z,d,b,rot=(0,pi,0))
    plate(B,[(.016,1.66),(.23,1.77),(.296,1.52),(.21,1.1),(.07,1.08)],.475,.09)
    plate(W,[(.106,1.7),(.28,1.78),(.34,1.63),(.25,1.46),(.17,1.41)],.49,.15)
    plate(P,[(.24,1.44),(.31,1.59),(.29,1.29),(.165,1.14)],.497,.084)
    plate(G,[(.24,1.46),(.26,1.49),(.198,1.26),(.17,1.21)],.54,.04)
    plate(M,[(.055,1.42),(.17,1.43),(.115,1.08),(.03,1.04)],.525,.061)
    plate(L,[(.02,1.38),(.045,1.38),(.027,1.105),(.012,1.105)],.535,.023,0)
    plate(D,[(.328,1.77),(.412,1.89),(.686,1.69),(.735,1.45),(.485,1.493)],.217,.34,.05)
    plate(W,[(.336,1.79),(.443,1.86),(.685,1.705),(.714,1.55),(.495,1.62)],.273,.293,.036)
    plate(P,[(.364,1.77),(.445,1.83),(.65,1.7),(.669,1.64),(.489,1.685)],.421,.024)
    for i in range(3):
        a=.496+i*.064
        plate(L if i==0 else G,[(a,1.596),(a+.043,1.582),(a+.067,1.48),(a+.022,1.493)],.39,.025,0)
    plate(M,[(.304,1.78),(.34,1.979),(.4,1.81),(.37,1.652)],.31,.088)
    plate(D,[(.04,2.02),(.164,2.12),(.216,1.931),(.141,1.825),(.032,1.839)],.216,.091)
    plate(L,[(.02,1.988),(.162,2.026),(.157,1.994),(.026,1.948)],.269,.016,0)
for mat,r,R,z in [(D,.13,.2,.553),(G,.137,.16,.593),(L,.107,.126,.61),(B,.046,.106,.59),(M,.014,.056,.603)]:
    band(mat,0,1.534,-z,r,R,.05,16)
finish('reactor')

# Armoured nacelle facing the chase camera. The nozzle aperture remains clear.
for mat,r,R,z,d in [(D,.356,.599,-.32,.66),(M,.34,.57,-.059,.18),(B,.28,.512,.019,.15),
                    (G,.369,.399,.106,.065),(L,.293,.322,.108,.065)]:
    band(mat,0,0,z,r,R,d,20)
for i in range(12):
    a=tau*i/12
    panel(M if i%3 else P,[(-.093,.415),(.076,.415),(.137,.566),(-.111,.568)],.042,.154,.027,rot=(0,0,a))
    if i%3==0:panel(L,[(-.02,.456),(.023,.456),(.036,.551),(-.026,.551)],.13,.025,0,rot=(0,0,a))
for s in [-1,1]:
    panel(P,[(s*x,y) for x,y in [(.1,.48),(.276,.38),(.508,.41),(.329,.62),(.12,.654)]],-.661,.942,.066)
    panel(W,[(s*x,y) for x,y in [(.28,.576),(.4,.46),(.56,.45),(.741,1.195),(.664,1.136)]],-.705,.55,.072)
    panel(D,[(s*x,y) for x,y in [(.438,.574),(.516,.558),(.691,1.079),(.627,1.02)]],-.417,.06)
    panel(L,[(s*x,y) for x,y in [(.5,.591),(.526,.601),(.66,.994),(.638,.97)]],-.38,.023,0)
finish('turbine')

# Radial shutters sit just inside a collision cylinder, viewed down Y.
top=(-pi/2,0,0)
for mat,r,R,h,d in [(D,.25,1,.0,.33),(M,.815,.96,.156,.121),(G,.76,.792,.172,.108),(L,.69,.74,.19,.086),(B,.23,.684,.155,.058),(M,.14,.251,.221,.11),(L,.018,.129,.23,.086)]:
    band(mat,0,h,0,r,R,d,20,top)
for i in range(12):
    a=i*tau/12
    def blade(mat,path,h,d,b):
        panel(mat,[(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)) for x,y in path],h,d,b,top)
    blade(M,[(0,.248),(.107,.24),(.335,.55),(.104,.635)],.236,.083,.019)
    blade(P if i%3 else W,[(-.165,.823),(.165,.823),(.208,.972),(-.202,.972)],.203,.139,.033)
    if i%3==0:blade(L,[(-.062,.866),(.062,.866),(.086,.93),(-.086,.93)],.277,.024,0)
finish('iris')

# Swept racing viaduct pier. Instanced on the corridor perimeter.
for mat,path,z,d,b in [
    (D,[(-.49,-1),(.44,-1),(.52,1.7),(-.34,3.51),(-.5,3.4),(-.042,1.53)],0,.78,.067),
    (M,[(-.23,-.59),(.49,-.47),(.49,1.62),(.14,2.35),(-.113,1.5)],.38,.2,.044),
    (P,[(-.09,1.54),(.482,1.76),(-.32,3.47),(-.46,3.32)],.415,.186,.053),
    (B,[(-.031,1.77),(.296,1.906),(-.277,3.05)],.517,.027,0),
    (L,[(-.069,1.66),(-.012,1.791),(-.363,3.051)],.545,.014,0),
    (G,[(-.39,3.184),(-.218,3.256),(-.32,3.485),(-.478,3.4)],.513,.051,0),
    (L,[(-.404,3.268),(-.28,3.321),(-.326,3.446),(-.44,3.381)],.546,.018,0)]:
    panel(mat,path,z,d,b)
for i in range(5):
    h=.32+i*.187
    panel(D,[(-.026,h),(.36,h+.14),(.37,h+.226),(-.026,h+.08)],.49,.06,0)
panel(L,[(-.133,.028),(-.091,.072),(.023,1.491),(-.017,1.48)],.53,.026,0)
finish('pier')

# Vented tail fairing, authored in half-span coordinates. Runtime scales
# it across the gap between the two engine sockets on the selected hull.
for side in [-1,1]:
    def shroud(m,points,z,d,b=.014):
        panel(m,[(side*x,y) for x,y in points],z,d,b)
    shroud(D,[(0,.03),(.18,-.198),(.71,-.17),(.96,.26),(.67,.46),(.18,.57),(0,.42)],-.62,1.19,.118)
    shroud(P,[(.16,.347),(.32,.516),(.85,.453),(.72,.294),(.38,.136)],-.195,.485,.085)
    shroud(W,[(.228,.55),(.463,.672),(.859,.497),(.684,.425),(.401,.44)],-.68,1.07,.077)
    shroud(G,[(.28,.486),(.43,.54),(.718,.449),(.625,.4)],-.03,.181,.023)
    shroud(M,[(.136,-.148),(.255,.226),(.623,.123),(.76,-.113),(.395,-.207)],.021,.158,.029)
    shroud(B,[(.225,-.125),(.295,.15),(.574,.095),(.605,-.068)],.119,.069,.009)
    for i in range(4):
        x=.275+i*.076
        shroud(M,[(x,-.09),(x+.036,.093),(x+.073,.081),(x+.04,-.078)],.155,.062)
    shroud(L,[(.224,.294),(.304,.351),(.589,.28),(.516,.236)],.082,.067)
    shroud(P,[(0,.69),(.192,.474),(.128,-.162),(0,-.264)],-.085,.65,.083)
    shroud(B,[(.006,.467),(.149,.381),(.102,-.082),(.006,-.152)],.228,.101,.022)
    for i in range(4):
        h=.01+i*.089
        shroud(L if i==2 else M,[(0,h),(.094,h+.035),(.09,h+.072),(0,h+.038)],.295,.042,.005)
finish('tail')
