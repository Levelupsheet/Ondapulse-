"""Bake an equirectangular gas cloud in Blender Cycles. Blender -b -t 4 -P art/drift.py"""
from pathlib import Path
import bpy
from math import pi

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=2
scene.cycles.use_denoising=False
scene.render.resolution_percentage=100
scene.render.resolution_x=2560
scene.render.resolution_y=1280
bpy.ops.object.camera_add(rotation=(pi/2,0,0))
scene.camera=bpy.context.active_object
scene.camera.data.type='PANO'
scene.camera.data.panorama_type='EQUIRECTANGULAR'
env=bpy.data.worlds.new('Ionised hydrogen')
scene.world=env
env.use_nodes=True
g=env.node_tree

def node(kind):
    return g.nodes.new('ShaderNode'+kind)
def wire(slot,value):
    if isinstance(value,bpy.types.NodeSocket):g.links.new(value,slot)
    else:slot.default_value=value
def op(kind,a,b):
    n=node('Math');n.operation=kind
    wire(n.inputs[0],a);wire(n.inputs[1],b)
    return n.outputs[0]
def mix(a,b,t):
    n=node('MixRGB')
    for i,v in enumerate((t,a,b)):wire(n.inputs[i],v)
    return n.outputs[0]
def cloud(scale,rough,warp,detail):
    n=node('TexNoise')
    for slot,v in [('Vector',xyz),('Scale',scale),('Detail',detail),('Roughness',rough),('Distortion',warp)]:
        wire(n.inputs[slot],v)
    return n.outputs['Fac']
def ramp(t,keys):
    n=node('ValToRGB');wire(n.inputs[0],t)
    r=n.color_ramp;r.elements.remove(r.elements[1])
    for i,(k,c) in enumerate(keys):
        e=r.elements[0] if i==0 else r.elements.new(k)
        e.position=k;e.color=(*c,1)
    return n.outputs[0]

xyz=node('TexCoord').outputs['Normal']
# The camera ray is continuous across the panorama seam.
axes=node('SeparateXYZ');wire(axes.inputs[0],xyz)
ridge=op('ADD',axes.outputs[2],op('ADD',op('MULTIPLY',axes.outputs[0],.29),.18))
mass=cloud(3,.61,1.3,10)
fine=cloud(13,.67,.34,7)
dust=cloud(5.3,.54,1.68,8)
h=op('ABSOLUTE',op('ADD',ridge,op('MULTIPLY',op('SUBTRACT',dust,.5),1.5)),0)
thickness=op('SUBTRACT',op('ADD',mass,op('MULTIPLY',fine,.46)),op('MULTIPLY',h,.43))
cold=ramp(thickness,[(.38,(.0008,.001,.008)),(.54,(.003,.011,.049)),(.68,(.024,.087,.23)),(.77,(.074,.37,.64)),(.95,(.99,1.3,1.6))])
warm=ramp(thickness,[(.38,(.001,.001,.008)),(.54,(.027,.009,.065)),(.68,(.127,.033,.135)),(.8,(.9,.24,.089)),(.92,(2,1.35,.7))])
temp=op('MULTIPLY',op('SUBTRACT',cloud(1.4,.38,1.2,4),.39),5.4)
wire(g.nodes['Background'].inputs[0],mix(cold,warm,temp))
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.quality=94
scene.render.filepath=str(Path(__file__).resolve().parents[1]/'assets'/'veil.webp')
bpy.ops.render.render(write_still=True)
