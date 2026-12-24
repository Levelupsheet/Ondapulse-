"""Bake mineral seams and exposed rock for the caldera. blender -b -t 4 -P art/strata.py"""
from pathlib import Path
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=3
scene.cycles.use_denoising=False
scene.render.resolution_percentage=100
scene.render.resolution_x=scene.render.resolution_y=1024
bpy.ops.object.camera_add(location=(0,0,1))
scene.camera=bpy.context.active_object
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=2
bpy.ops.mesh.primitive_plane_add(size=2)
slate=bpy.data.materials.new('Exposed stratum')
bpy.context.object.data.materials.append(slate)
slate.use_nodes=True
g=slate.node_tree

def node(kind):
    return g.nodes.new('ShaderNode'+kind)

def wire(slot,value):
    if isinstance(value,bpy.types.NodeSocket):g.links.new(value,slot)
    else:slot.default_value=value

def op(kind,a,b):
    n=node('Math');n.operation=kind
    wire(n.inputs[0],a);wire(n.inputs[1],b)
    return n.outputs[0]

def grain(v,scale,rough,distort):
    n=node('TexNoise')
    for label,value in [('Vector',v),('Scale',scale),('Detail',9),('Roughness',rough),('Distortion',distort)]:
        wire(n.inputs[label],value)
    return n.outputs['Fac']

tex=node('TexCoord').outputs['UV']
folds=node('VectorMath');folds.operation='MULTIPLY'
wire(folds.inputs[0],tex);wire(folds.inputs[1],(1.4,4.2,1))
seams=node('TexVoronoi');seams.feature='DISTANCE_TO_EDGE';seams.voronoi_dimensions='2D'
wire(seams.inputs['Vector'],folds.outputs[0]);wire(seams.inputs['Scale'],4.8)
fault=op('MULTIPLY',op('MINIMUM',1,op('MULTIPLY',seams.outputs[0],13)),.21)
bedding=grain(folds.outputs[0],4.2,.59,.56)
crust=grain(tex,22,.71,.2)
value=op('ADD',op('ADD',op('MULTIPLY',bedding,.72),op('MULTIPLY',crust,.5)),fault)
ramp=node('ValToRGB');wire(ramp.inputs[0],value)
r=ramp.color_ramp;r.elements.remove(r.elements[1])
for i,(k,l) in enumerate([(.55,.055),(.694,.19),(.759,.46),(.804,.36),(.857,.82),(.96,1)]):
    e=r.elements[0] if i==0 else r.elements.new(k)
    e.position=k;e.color=(l,l,l,1)
emit=node('Emission')
wire(emit.inputs[0],ramp.outputs[0])
wire(g.nodes['Material Output'].inputs[0],emit.outputs[0])
scene.view_settings.view_transform='Standard'
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.quality=84
scene.render.filepath=str(Path(__file__).resolve().parents[1]/'assets'/'planet-strata.webp')
bpy.ops.render.render(write_still=True)
