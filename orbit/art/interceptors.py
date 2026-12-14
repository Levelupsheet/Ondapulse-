"""blender -b --python art/interceptors.py. Original hulls, metres, +Y forward."""
import bpy,math,pathlib
from math import cos,sin,pi
from mathutils import Vector
out=pathlib.Path(__file__).resolve().parents[1]/'assets'
def material(name,c,metal=.65,rough=.32):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1)
 shader=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*c,1)),('Metallic',metal),('Roughness',rough)]:shader.inputs[k].default_value=v
 if name=='Ion':
  shader.inputs['Emission Color'].default_value=(*c,1);shader.inputs['Emission Strength'].default_value=3
 return m
paint=material('Livery',(.025,.18,.72),.42,.27)
steel=material('Brushed',(.44,.53,.64))
ice=material('Ion',(.03,.84,1),.2)
brass=material('Pearl gold',(.96,.45,.06),.56)
graphite=material('Carbon',(.025,.035,.065),.32,.39)
visor=material('Canopy',(.015,.095,.21),.83,.11)
def hull(rows,m,side=1,round=False):
 # Stations run from forward to aft. Each station has an offset, half beam, height and depth.
 n=(10 if lod else 20) if round else 8
 shape=[(cos(i*2*pi/n),sin(i*2*pi/n)) for i in range(n)] if round else [(1,0),(.8,.61),(.37,1),(-.37,1),(-.8,.61),(-1,0),(-.54,-.62),(.54,-.62)]
 verts=[((x+u*w)*side,-z,y+v*h) for z,x,w,y,h in rows for u,v in shape]
 faces=[tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))]
 for j in range(0,len(verts)-n,n):
  for i in range(n):
   a=j+i;b=j+(i+1)%n;faces.append((a,b,b+n,a+n))
 if side<0:faces=[tuple(reversed(f)) for f in faces]
 mesh=bpy.data.meshes.new(m.name);mesh.from_pydata(verts,[],faces);mesh.materials.append(m)
 o=bpy.data.objects.new('Panel',mesh);bpy.context.collection.objects.link(o);o.select_set(True);bpy.context.view_layer.objects.active=o
for variant,engine in enumerate([1.14,1.95,2.48],1):
 for lod in [0,1]:
  bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
  nose=[-4.8,-3.5,-2.35][variant-1]
  hull([(nose,0,.07,-.12,.08),(-1.2,0,.78,.06,.4),(.5,0,1.04,0,.67),(2.45,0,.67,.02,.47),(3.4,0,.21,.08,.21)],graphite)
  hull([(nose-.04,0,.03,0,.05),(-1.45,0,.68,.25,.37),(.72,0,.83,.27,.46),(2.6,0,.55,.22,.32),(3.45,0,.19,.17,.12)],paint)
  hull([(-2.17,0,.04,.48,.04),(-.62,0,.49,.72,.29),(.09,0,.51,.79,.37),(.84,0,.42,.76,.25),(1.88,0,.1,.59,.06)],visor)
  for side in [-1,1]:
   def wing(rows,m):hull(rows,m,side)
   tip=3.65 if variant!=2 else 4.1
   wing([(-1.84,.52,.13,.1,.11),(-.15,engine*.62,.85,.07,.3),(1.7,engine,1.25,.04,.31),(2.91,engine,.6,.13,.17)],steel)
   wing([(-1.43,.7,.15,.3,.04),(.45,engine,.84,.18,.31),(2.63,tip-.95,.97,.06,.19),(3.3,tip,.08,.64 if variant==2 else .24,.04)],paint)
   wing([(-1.2,.73,.08,.32,.04),(.55,engine+.34,.15,.48,.06),(2.5,tip-.16,.16,.22,.052),(3.24,tip,.03,.4 if variant==2 else .27,.04)],brass)
   if variant!=1:
    x=1.04 if variant==2 else 1.62
    wing([(-4.66,x*.67,.035,.05,.04),(-2.46,x,.4,.15,.28),(.63,engine,.58,.16,.53),(1.95,engine,.37,.2,.35)],paint)
    wing([(-4.22,x*.74,.04,.12,.05),(-2.46,x,.14,.425,.03),(.63,engine,.27,.67,.08)],steel)
   x=engine
   def tube(a,b,r,t,m):hull([(a,x,r,.08,r),(b,x,t,.08,t)],m,side,True)
   tube(-.9,2.98,.28,.53,graphite)
   tube(2.7,3.27,.56,.49,steel);tube(3.26,3.42,.5,.43,graphite);tube(3.425,3.45,.35,.34,ice)
   wing([(-1.23,x*.79,.1,.35,.16),(.18,x,.59,.3,.41),(1.8,x,.63,.3,.46),(2.81,x,.44,.29,.31)],paint)
   wing([(.22,x+.22,.06,.66,.05),(1.63,x+.39,.14,.75,.27),(2.83,x+.57,.08,1.16,.62),(3.28,x+.55,.05,.88,.28)],graphite)
   wing([(.58,x+.24,.02,.74,.04),(2.8,x+.57,.09,1.57,.2),(3.27,x+.55,.052,1.13,.06)],paint)
   wing([(.52,x+.24,.02,.8,.02),(2.8,x+.57,.07,1.78,.03),(3.27,x+.55,.035,1.2,.02)],ice)
   if lod:continue
   for i in range(6):
    z=.53+i*.205
    wing([(z,x,.32,.695+i*.008,.035),(z+.11,x,.26,.76+i*.008,.04)],graphite)
    wing([(z+.05,x,.29,.77+i*.008,.012),(z+.085,x,.26,.79+i*.008,.012)],steel)
   for i in range(4):tube(2.74+i*.14,2.81+i*.14,.58-i*.021,.555-i*.021,ice if i==2 else graphite)
   for i in range(10):
    z=1.83+i*.133
    wing([(z,.33,.119,.61-i*.025,.02),(z+.066,.3,.106,.64-i*.025,.02)],steel if i%3 else graphite)
   wing([(-1.77,.21,.042,.68,.035),(-.55,.47,.053,.879,.035),(.17,.51,.039,.934,.038),(.98,.39,.03,.86,.012)],brass)
  bpy.ops.object.join()
  obj=bpy.context.object;obj.name='Interceptor_'+str(variant)
  bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
  if not lod:
   mod=obj.modifiers.new('Machined edge','BEVEL');mod.width=.016;mod.segments=1;mod.limit_method='ANGLE'
   bpy.ops.object.modifier_apply(modifier=mod.name)
  bpy.ops.export_scene.gltf(filepath=str(out/f'hull-{variant}-{lod}.glb'),export_format='GLB',use_selection=True,export_texcoords=False,export_normals=True,export_yup=True)
