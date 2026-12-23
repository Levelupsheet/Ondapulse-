"""Blender -b -t 1 -P art/exosuits.py. Bake armour into the existing joint batches."""
from pathlib import Path
from math import sin, cos, pi
import bpy, bmesh, struct, base64
from mathutils import Euler, Vector

# Elliptical cross sections with a swept trailing edge and turned-down rims.
def shell(mat, pos, radius, tilt=(0,0,0), sweep=0, blade=False, sides=10):
    obj=bmesh.new()
    shape=[(-1,.39),(-.76,.78),(-.2,1),(.48,.94),(.81,.71),(1,.22)]
    if blade: shape=[(-1,.82),(-.87,1),(.26,.66),(.87,.22),(1,.035)]
    rings=[]
    rot=Euler(tilt).to_matrix()
    for y,r in shape:
        ring=[]
        for j in range(sides):
            a=2*pi*j/sides
            x,z=cos(a)*r,sin(a)*r
            # Raised medial ridge catches specular light
            if j==sides//4: z*=1.13
            pt=Vector((x*radius[0],y*radius[1],z*radius[2]+sweep*(y+1)**2/4))
            ring.append(obj.verts.new(rot@pt+Vector(pos)))
        if rings:
            for j in range(sides):
                obj.faces.new([rings[-1][j-1],ring[j-1],ring[j],rings[-1][j]])
        rings.append(ring)
    obj.faces.new(rings[0])
    obj.faces.new(rings[-1][::-1])
    bmesh.ops.triangulate(obj,faces=list(obj.faces))
    bmesh.ops.recalc_face_normals(obj,faces=list(obj.faces))
    obj.normal_update()
    obj.verts.index_update()
    offset=len(vertices)
    for v in obj.verts:
        vertices.append(struct.pack('<hhhbbbB',*(round(c*4096) for c in v.co),*(round(c*127) for c in v.normal),mat))
    for face in obj.faces:
        indices.append(struct.pack('<3H',*(v.index+offset for v in face.verts)))
    obj.free()

def suit(boss):
    shell(0,(0,1.97,0),(.244,.265,.255),sides=16)
    shell(1,(0,1.966,.084),(.237,.147,.284),sides=16)
    # Swept mask with a bifurcated brow, recessed luminous slit and cheek guards
    for s in [-1,1]:
        shell(3,(s*.096,1.974,.348),(.103,.017,.019),(0,s*.27,s*.17),sides=8)
        shell(2,(s*.135,2.05,.286),(.145,.047,.054),(0,s*.48,s*.17))
        shell(0,(s*.172,1.873,.214),(.082,.139,.094),(.22,0,-s*.25))
        shell(2,(s*.115,2.097,-.078),(.062,.12,.165),(-.28,0,s*.23))
        shell(0,(s*.423,1.59,-.015),(.254,.19,.322),(.17,0,-s*.39),-.09)
        for i in range(3):
            shell(2 if i==1 else 0,(s*(.494+.035*i),1.53-i*.07,-.04),(.182,.074,.273),(.14,0,-s*.43),-.045,sides=8)
            shell(0,(s*(.2+i*.025),1.23+i*.109,-.277),(.098,.124,.123),(-.09,0,s*.45))
            shell(0,(s*.163,1.297+i*.124,.217),(.178,.088,.104),(.18,0,s*.27))
        shell(1,(s*.243,1.52,-.397),(.083,.257,.077),(-.1,0,-s*.24))
        shell(3,(s*.25,1.54,-.468),(.019,.134,.018),(-.1,0,-s*.24),sides=6)
        if not boss:
            # Pilot silhouette from the chase camera. A ventral rail trails
            # each shoulder, with a recessed running light and a brass tip.
            shell(1,(s*.444,1.644,-.253),(.165,.096,.174),(.27,0,-s*.33),-.07,sides=8)
            shell(2,(s*.498,1.619,-.384),(.123,.043,.052),(.22,0,-s*.33),-.02,sides=8)
            shell(3,(s*.451,1.659,-.399),(.077,.016,.021),(.2,0,-s*.33),sides=6)
            # Split collar overlaps the backpack rather than the helmet.
            shell(0,(s*.176,1.698,-.212),(.119,.142,.147),(.17,0,-s*.45),-.08,True,8)
            shell(2,(s*.09,1.943,-.224),(.025,.14,.025),(-.18,0,-s*.28),-.015,True,6)
        if boss:
            for i in range(4):
                ang=s*(.18+i*.23)
                shell(0,(s*(.415+i*.165),2.02-i*.082,-.27),(.128,.86-i*.064,.166),(-.29,0,-ang),-.39,True,8)
                shell(3,(s*(.415+i*.165),2.02-i*.082,-.107),(.019,.67-i*.065,.024),(-.29,0,-ang),-.45,True,6)
            shell(2,(s*.193,2.256,.035),(.079,.36,.115),(-.25,0,-s*.135),-.14,True)
    shell(1,(0,1.55,.301),(.131,.179,.072))
    shell(3,(0,1.554,.373),(.063,.107,.014),sides=6)

def keeper():
    for s in [-1,1]:
        # Interleaved mandibular plates frame the central lens. Cut the
        # inside seam in the hot palette so the opening reads in shadow.
        for i in range(3):
            x=.47+.18*i
            y=2.24-.105*i
            angle=-s*(.82-.14*i)
            shell(2,(s*x,y,1.39),(.126,.43,.126),(-.44,0,angle),-.25,True,8)
            shell(3,(s*x,y-.043,1.516),(.032,.297,.043),(-.44,0,angle),-.19,True,6)
        shell(0,(s*.505,1.27,1.563),(.157,.474,.141),(.31,0,-s*.53),.24,True,8)
        shell(2,(s*.499,1.24,1.669),(.058,.372,.069),(.31,0,-s*.53),.17,True,6)
        for i in range(5):
            shell(0,(s*(.82+i*.073),1.85-i*.061,.58-i*.46),(.47,.89,.55),(-.25,0,-s*.63),-.53)
            shell(2,(s*(.98+i*.073),2.05-i*.061,.64-i*.46),(.288,.87,.38),(-.25,0,-s*.63),-.6,True)
        for j in range(5):
            a=(j-2)*.59
            shell(1,(s*.81*cos(a),1.74+.77*sin(a),1.1),(.176,.246,.318),(.15,0,s*a),.19)
            shell(3,(s*.81*cos(a),1.74+.77*sin(a),1.41),(.068,.113,.044),(0,0,s*a),sides=6)
        shell(0,(s*.79,1.115,1.41),(.235,.82,.241),(.54,0,-s*.44),.28,True)
        shell(2,(s*.84,2.37,-.27),(.28,1.35,.28),(-.23,0,-s*.27),-.87,True)

result=[]
for name in ['pilot','marshal','keeper']:
    vertices=[];indices=[]
    if name=='keeper': keeper()
    else: suit(name=='marshal')
    raw=struct.pack('<H',len(vertices))+b''.join(vertices+indices)
    result.append("  "+name+":'"+base64.b64encode(raw).decode()+"'")
    print(name,len(vertices),len(indices))
out=Path(__file__).resolve().parents[1]/'src'/'plating.ts'
out.write_text('// Generated in Blender by art/exosuits.py. Joint-space XYZ, normals, palette index, faces.\nexport const plating:Record<string,string>={\n'+',\n'.join(result)+'\n}\n')
