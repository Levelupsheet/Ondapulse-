"""Relay Keeper • refinery actuator rig. Run with Blender 5.3 in background.
blender -b --factory-startup -P art/keeper.py -- <private output directory>
Original mesh dimensions and pivots are in gameplay metres, Y up, face +Z.
The runtime drives the armature from the simulation clock. No gameplay in the bake.
"""
from math import cos, sin, tau
from pathlib import Path
import sys

import bpy
from mathutils import Vector as V

OUT = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
OUT.mkdir(exist_ok=True, parents=True)
INK, STEEL, CERAMIC = 0x131A29, 0x415064, 0x93B2BC
OXIDE, COPPER, GOLD = 0x611F24, 0xC55329, 0xE5A05A
LAMP, HOT = 0xFF5516, 0xFFF9BE
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))


def blender(v):
    return v.x, -v.z, v.y


def linear(rgb):
    return tuple(((rgb >> k & 255) / 255) ** 2.2 for k in (16, 8, 0)) + (1,)


class Carapace:
    def __init__(self, light):
        self.light = light
        self.vertices, self.faces, self.tints, self.bones, self.groups = [], [], [], {}, {}
        self.uv, self.emission = [], []

    def joint(self, name, pivot, parent=None):
        self.bones[name] = (V(pivot), parent)
        self.groups[name] = []
        return name

    def section(self, bone, rings, colors, closed=False):
        # Cross sections proceed along the limb. The cut at the underside
        # gives each shell a continuous UV strip around the machined edge.
        start, n = len(self.vertices), len(rings[0])
        for row in rings:
            for point in row:
                self.groups[bone].append(len(self.vertices))
                self.vertices.append(blender(point))
        def facet(indices, tint, uv):
            self.faces.append(tuple(start+i for i in indices))
            self.tints.append(linear(tint))
            self.emission.append(int(tint in (HOT, LAMP)))
            self.uv.extend(uv)
        m = len(rings)
        for i in range(m if closed else m-1):
            a, b = i*n, (i+1) % m*n
            for j in range(n):
                k = (j+1) % n
                u, v = j/n, i/m
                facet([a+j, a+k, b+k, b+j], colors[i % len(colors)],
                      [(u, v), (u+1/n, v), (u+1/n, v+1/m), (u, v+1/m)])
        if not closed:
            for a, order in [(0, list(reversed(range(n)))), ((m-1)*n, range(n))]:
                facet([a+j for j in order], colors[0],
                      [(.5+.45*cos(tau*j/n), .5+.45*sin(tau*j/n)) for j in order])

    def plate(self, bone, start, end, width, depth, paint, edge=STEEL, tip=.18,
              bow=0, guide=Z):
        axis = (end-start).normalized()
        side = axis.cross(guide if abs(axis.dot(guide)) < .95 else Y).normalized()
        front = axis.cross(side)
        cross = [(-1, -.46), (-.62, -1), (.62, -1), (1, -.46),
                 (.93, .38), (.46, .88), (0, 1.06), (-.46, .88), (-.93, .38)]
        if self.light:
            cross = [cross[i] for i in (0, 1, 2, 3, 6)]
        stations = [(0, .61), (.12, 1), (.24, 1), (.68, .74), (.94, tip+.11), (1, tip)]
        if self.light:
            stations = [stations[i] for i in (0, 1, 3, 5)]
        rings = []
        for t, r in stations:
            p = start.lerp(end, t) + guide*(bow*4*t*(1-t))
            rings.append([p + side*x*width*r + front*z*depth*r for x, z in cross])
        self.section(bone, rings, [edge, paint, edge] if self.light else [INK, edge, paint, paint, edge])

    def bezel(self, bone, centre, radius, width, thick, tint, start=0, arc=tau):
        n = max(5, round((24 if self.light else 48)*arc/tau))
        def ring(a):
            radial = X*cos(a) + Y*sin(a)
            return [centre+radial*(radius+width*u)+Z*thick*v
                    for u, v in [(-1,-1),(1,-1),(1,.35),(.6,1),(-.6,1),(-1,.35)]]
        # The angular direction follows the bevel around the optical axis.
        self.section(bone, [ring(start+arc*i/n) for i in range(n+int(arc<tau))],
                     [tint], arc == tau)

    def design(self):
        core = self.joint("Keel", (0, 1.56, 0))
        eye = self.joint("Iris", (0, 1.83, .95), core)
        origin = V((0, 1.83, 1.22))
        # Interlocked spine plates behind the optical chamber.
        self.plate(core, V((0,1.72,.93)), V((0,1.57,-2.09)), 1.17, 1, INK, STEEL, .32)
        for i in range(4):
            p = V((0, 2.33-.085*i, .61-.55*i))
            self.plate(core, p, p+V((0,.57,-1.14)), 1.08-.115*i, .39,
                       OXIDE, GOLD if i == 0 else COPPER, .29, .12, Y)
        self.plate(eye, origin+Z*.06, origin-Z*.48, .72, .72, INK, INK, .98)
        for r, w, z, tint in [(.72,.11,.01,STEEL),(.61,.044,.09,GOLD),
                              (.48,.086,.14,INK),(.375,.043,.16,LAMP)]:
            self.bezel(eye, origin+Z*z, r, w, .06, tint)
        for j in range(8):
            a = tau*j/8
            self.bezel(eye, origin+Z*.13, .81, .06, .049, COPPER, a+.04, .55)
            if not self.light:
                self.bezel(eye, origin+Z*.2, .71, .018, .012, HOT, a+.16, .32)
        self.plate(eye, origin-Y*.32+Z*.19, origin+Y*.34+Z*.19, .146, .12, HOT, LAMP, .08)
        for s in (-1, 1):
            wing = self.joint(f"Fan{s}", (s*.91,2.16,.06), core)
            jaw = self.joint(f"Fang{s}", (s*.83,1.58,.86), core)
            # Split horn tips surround a clear opening over the eye.
            for k in range(3):
                p = V((s*(.69+k*.17), 2.04-k*.09, .49-.26*k))
                q = V((s*(1.03+.69*k), 4.42-.49*k, -.36-.34*k))
                self.plate(wing, p, q, .335, .27, OXIDE, GOLD, .018, .12)
                self.plate(wing, p+Z*.155, q+Z*.03, .255, .154, STEEL if k else CERAMIC, COPPER, .014, .13)
                # Four floating scutes leave a dark reveal over the spine.
                if not self.light or k == 0:
                    for band in range(4):
                        u = .18+.136*band
                        a = p.lerp(q,u)+Z*(.46-.26*u)
                        b = p.lerp(q,u+.18)+Z*(.46-.26*(u+.18))
                        self.plate(wing, a, b, .242-.037*band, .078,
                                   STEEL if band%2 else INK, GOLD, .64)
                self.plate(wing, p.lerp(q,.16)+Z*.515, p.lerp(q,.79)+Z*.32, .046, .025, LAMP, HOT, .05, .046)
            hinge = V((s*.88,1.55,.95))
            cusp = V((s*1.07,.86,1.73))
            self.plate(jaw, hinge, cusp, .285,.28, COPPER,GOLD,.59)
            self.plate(jaw, cusp, V((s*.42,.52,2.12)), .16,.125, CERAMIC,GOLD,.04)
            self.plate(jaw, hinge+Z*.23, cusp+Z*.12, .15,.065, INK,STEEL,.32)
            # Recessed cheek heat sinks, with a matching chamfer on the jaw.
            for slot in range(4):
                a=V((s*.76,1.51+.135*slot,1.29))
                b=a+V((s*.55,.08+.06*slot,-.55))
                self.plate(core,a,b,.09,.12,STEEL if slot%2 else INK,COPPER,.7)
            for j in range(3):
                k = j-1
                hip = V((s*.81, 1.54, k*.67))
                elbow = V((s*(2.05+.28*(1-abs(k))),2.08-.14*k,1.41*k))
                ankle = V((s*(2.68-.34*abs(k)),.39,1.99*k))
                toe = V((s*(2.79-.34*abs(k)),.025,2.28*k+.21))
                arm = self.joint(f"Strut{s}_{j}", hip)
                leg = self.joint(f"Shin{s}_{j}", elbow, arm)
                self.plate(arm, hip, elbow,.304,.29,STEEL,INK,.59)
                self.plate(arm, hip+Y*.19, elbow+Y*.14,.21,.17,OXIDE,COPPER,.34)
                self.plate(leg, elbow, ankle,.245,.22,INK,STEEL,.25)
                self.plate(leg, elbow+Z*.095, ankle+Z*.12,.279,.21,COPPER,GOLD,.16)
                self.plate(leg, elbow-Y*.13+Z*.28, ankle+Z*.22,.133,.115,STEEL,INK,.12)
                self.plate(leg, ankle+Y*.22, toe,.185,.24,STEEL,GOLD,.25)
                self.plate(leg, elbow-Y*.06, elbow+V((s*.45,.73,-.37)),.29,.22,CERAMIC,STEEL,.056)
                if not self.light or j == 2:
                    # Offset piston and a segmented knee bearing.
                    outer = X*s*.21+Z*.16
                    self.plate(leg, elbow+outer, ankle+outer*.6,.061,.062,STEEL,GOLD,.62)
                    self.bezel(leg,elbow+Z*.315,.23,.062,.052,INK)
                    for h in range(3):
                        self.bezel(leg,elbow+Z*.376,.227,.016,.012,COPPER,tau*h/3,1.41)
                self.bezel(leg,elbow+Z*.363,.157,.06,.048,GOLD)
                self.bezel(leg,elbow+Z*.4,.082,.038,.025,LAMP)
                if not self.light:
                    for y in (.42,.59,.76):
                        p = elbow.lerp(ankle,y)+Z*(.361-y*.135)
                        self.plate(leg,p-X*.126,p+X*.126,.058,.035,GOLD,INK,.44)

    def bake(self, name):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.design()
        rig = bpy.data.objects.new("Relay", bpy.data.armatures.new("Relay"))
        bpy.context.collection.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode="EDIT")
        bones = rig.data.edit_bones
        for key, (pivot, parent) in self.bones.items():
            b = bones.new(key)
            b.head, b.tail = blender(pivot), blender(pivot+Y*.27)
            if parent:
                b.parent = bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")
        mesh = bpy.data.meshes.new("Heliostat")
        mesh.from_pydata(self.vertices, [], self.faces)
        skin = bpy.data.objects.new("Heliostat", mesh)
        bpy.context.collection.objects.link(skin)
        skin.parent = rig
        skin.modifiers.new("Articulation", 'ARMATURE').object = rig
        for key, entries in self.groups.items():
            skin.vertex_groups.new(name=key).add(entries, 1, 'REPLACE')
        for label in ("Enamel", "Filament"):
            m = bpy.data.materials.new(label)
            m.metallic, m.roughness = (.54, .36) if label == "Enamel" else (0, .25)
            mesh.materials.append(m)
        uv = mesh.uv_layers.new(name="Seam")
        colors = mesh.color_attributes.new(name="Enamel", type="BYTE_COLOR", domain="CORNER")
        for face, color, hot in zip(mesh.polygons,self.tints,self.emission):
            face.material_index = hot
            for i in face.loop_indices:
                uv.data[i].uv = self.uv[i]
                colors.data[i].color = color
        mesh.update()
        bpy.context.view_layer.objects.active = skin
        skin.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        # Smooth only adjacent ridges. Protect flat cut ends and sharpened tips.
        for face in mesh.polygons:
            face.use_smooth=True
        mesh.set_sharp_from_angle(angle=1.25)
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT / (name+".blend")))
        bpy.ops.export_scene.gltf(filepath=str(OUT / (name+".glb")), export_format="GLB",
            export_yup=True, export_animations=False, export_vertex_color="ACTIVE",
            export_all_vertex_colors=True, export_apply=False, export_skins=True,
            export_extras=False, export_def_bones=True, export_influence_nb=4)


for compact in (False, True):
    Carapace(compact).bake("relay-lite" if compact else "relay")
