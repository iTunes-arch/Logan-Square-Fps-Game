# Render reference views of the decoded viewmodels: side and top, colored by finish id.
import bpy, json, sys, math
args = sys.argv[sys.argv.index('--')+1:]
src, out = args[0], args[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
data = json.load(open(src))
for extra in args[2:]:
    data.update({k: v for k, v in json.load(open(extra)).items() if k == 'sleeve'})
PAL = [(0.45,0.2,0.08),(0.2,0.22,0.25),(0.8,0.6,0.45),(0.3,0.35,0.3),(0.75,0.55,0.15),(0.04,0.04,0.045),(0.8,0.82,0.85),(0.9,0.85,0.5),(0.55,0.45,0.3),(0.25,0.28,0.17)]
mats=[]
for i,c in enumerate(PAL):
    m=bpy.data.materials.new('f%d'%i); m.use_nodes=True
    nt=m.node_tree; b=nt.nodes['Principled BSDF']
    at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='ao'
    mul=nt.nodes.new('ShaderNodeMix'); mul.data_type='RGBA'; mul.blend_type='MULTIPLY'; mul.inputs[0].default_value=1
    mul.inputs[6].default_value=(*c,1); nt.links.new(at.outputs['Color'], mul.inputs[7]); nt.links.new(mul.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=0.45 if i in (1,4,5,6) else 0.7; b.inputs['Metallic'].default_value=0.6 if i in (1,4,6) else 0
    mats.append(m)
off=0
for name,d in data.items():
    p=d['position']; idx=d['index']; col=d['color']
    # glTF (x,y,z) -> Blender (x,-z,y)
    verts=[(p[i]+off,-p[i+2],p[i+1]) for i in range(0,len(p),3)]
    faces=[idx[i:i+3] for i in range(0,len(idx),3)]
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces)
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    for m in mats: me.materials.append(m)
    for f in me.polygons:
        f.material_index=min(9,round(col[f.vertices[0]*4]*10))
    if name!='sleeve':
        ao=me.color_attributes.new('ao','FLOAT_COLOR','POINT')
        for k,c in enumerate(ao.data): g=col[k*4+1]; c.color=(g,g,g,1)
sc=bpy.context.scene
sc.render.engine='CYCLES'; sc.cycles.samples=12; sc.cycles.use_denoising=False
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0.9,0.9,0.95,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.2
sc.render.resolution_x=800; sc.render.resolution_y=450
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=1.25
names=[n for n in data if n!='sleeve']
for n in data: bpy.data.objects[n].hide_render=True
for n in names:
    for o in data: bpy.data.objects[o].hide_render = o not in (n,'sleeve')
    for view,(loc,rot) in {'side':((1.5,0.3,0),(math.pi/2,0,math.pi/2)),'top':((0,0.3,1.5),(0,0,0))}.items():
        cam.location=loc; cam.rotation_euler=rot
        sc.render.filepath=f'{out}/{n}-{view}.png'; bpy.ops.render.render(write_still=True)
