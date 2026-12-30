"""Make the lantern keepsake from the local four-view reconstruction. Blender 5.2 CPU only."""
from pathlib import Path
from math import sin, cos, pi, sqrt
import json, math, struct
import bpy,bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
here=Path(__file__).resolve().parent
root=here.parents[2]
source=root/'verification/valley/lantern/shape/refined/reconstructed.glb'
target=root/'game/assets/lantern-keepsake.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(source),merge_vertices=True)
fox=next(m for m in scene.objects if m.type=='MESH')
fox.name='绯灯 · 归家青瓷'
fox.data.transform(fox.matrix_world);fox.matrix_world=Matrix.Identity(4)
mesh=fox.data
original=len(mesh.polygons)
def clean(weld):
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=weld)
    bmesh.ops.dissolve_degenerate(bm,dist=1e-6,edges=bm.edges[:])
    # Fill only tiny seams in the reconstructed surface. Keep the ear-loop and lantern open.
    boundary=[e for e in bm.edges if e.is_boundary]
    if boundary:bmesh.ops.holes_fill(bm,edges=boundary,sides=32)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    bmesh.ops.triangulate(bm,faces=bm.faces[:])
    print('Open edges',sum(not e.is_manifold for e in bm.edges),flush=True)
    bm.to_mesh(mesh);bm.free();mesh.update()
clean(0.00008)
bpy.context.view_layer.objects.active=fox
dec=fox.modifiers.new('小像减面','DECIMATE')
dec.ratio=min(1,15000/len(mesh.polygons));dec.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier=dec.name)
clean(.00012)
# Remove tiny floating fragments, so physical highlights stay on the intended silhouette.
bm=bmesh.new();bm.from_mesh(mesh)
unused=set(bm.verts)
while unused:
    q=[unused.pop()];part=set(q)
    while q:
        v=q.pop()
        for e in v.link_edges:
            w=e.other_vert(v)
            if w in unused:unused.remove(w);part.add(w);q.append(w)
    if len(part)<14:bmesh.ops.delete(bm,geom=list(part),context='VERTS')
bm.to_mesh(mesh);bm.free();mesh.update()
for f in mesh.polygons:f.use_smooth=True
lowest=min(v.co.z for v in mesh.vertices)
tree=BVHTree.FromPolygons([v.co for v in mesh.vertices],[f.vertices[:] for f in mesh.polygons],all_triangles=True)
def glaze(name,rgb,metal=.04,rough=.33,emissive=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*rgb,1)
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*rgb,1)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    if emissive:
        bs.inputs['Emission Color'].default_value=(*rgb,1)
        bs.inputs['Emission Strength'].default_value=emissive
    return m
def paint(obj):
    mat=glaze('青白釉',(.46,.8,.72),.04,.29)
    node=mat.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='青釉'
    mat.node_tree.links.new(node.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    mesh.materials.clear();mesh.materials.append(mat)
    colors=mesh.color_attributes.new(name='青釉',type='BYTE_COLOR',domain='POINT')
    mesh.color_attributes.active_color=colors
    pts=[]
    for i in range(28):
        c=(i+.5)/28;d=sqrt(1-c*c);a=i*2.39996323
        pts.append(Vector((cos(a)*d,sin(a)*d,c)))
    for v in mesh.vertices:
        p=v.co;x,y,z=p;n=v.normal.normalized();rot=n.to_track_quat('Z','Y')
        point=p+n*.001;occ=0.
        for d in pts:
            hit=tree.ray_cast(point,rot@d,.21)[3]
            if hit is not None:occ+=1-hit/.21
        shade=(1-.8*occ/len(pts))**1.8
        t=max(0,min(1,(z+.83)/1.48+.13*n.z))
        t=t*t*(3-2*t)
        col=Vector((.045,.285,.34)).lerp(Vector((.82,.99,.87)),t)
        if x<-.516 and -.04<z<.571 and y<-.18:
            col=Vector((1.,.57,.15)).lerp(Vector((1,.91,.43)),.55*max(0,n.z))
        colors.data[v.index].color=(*(col*shade),1)
paint(fox)
gold=glaze('描金',(.92,.493,.107),.52,.29,.16)
deep=glaze('靛青',(.02,.084,.125),.08,.36)
light=glaze('灯芯',(1,.65,.23),.2,.32,.46)
ceramic=glaze('翠玉灯座',(.013,.228,.214),.14,.28)
def make(name,vertices,faces,materials,indices):
    data=bpy.data.meshes.new(name)
    data.from_pydata(vertices,[],faces);data.update()
    for m in materials:data.materials.append(m)
    for f,i in zip(data.polygons,indices):
        f.material_index=i;f.use_smooth=True
    obj=bpy.data.objects.new(name,data);scene.collection.objects.link(obj)
    return obj
def turn():
    p=[(.001,-.135,0),(.595,-.135,0),(.63,-.135,0),(.676,-.128,1),(.688,-.119,1),(.69,-.104,1),
       (.673,-.090,2),(.651,-.078,2),(.648,-.051,2),(.675,-.042,1),(.684,-.032,1),(.685,-.019,1),
       (.667,-.01,2),(.627,.002,2),(.583,.004,1),(.575,.004,1),(.566,.004,2),(.001,.004,2)]
    v=[];f=[];indices=[];n=80
    for i,(r,h,c) in enumerate(p):
        for k in range(n):
            a=2*pi*k/n;v.append((r*cos(a)-.078,r*sin(a)+.034,lowest+h))
            if not i:continue
            a=(i-1)*n+k;b=(i-1)*n+(k+1)%n
            f.append((a,b,b+n,a+n));indices.append(c)
    return make('如意回纹座',v,f,[deep,gold,ceramic],indices)
stand=turn()
def surface(x,z,lift=.005):
    pos=tree.ray_cast(Vector((x,-1.6,z)),Vector((0,1,0)),3)[0]
    assert pos is not None
    pos.y-=lift;return pos
def smile_eyes():
    v=[];f=[];indices=[]
    def ribbon(x,z,span,rise,w,tilt,color):
        for i in range(29):
            u=i/14-1;h=z+rise*(1-u*u)+tilt*u
            r=w*(.14+.86*sqrt(max(0,1-u*u)))
            for dz in (-r,r):v.append(tuple(surface(x+span*u,h+dz)))
            n=len(v)
            if i:f.append((n-4,n-2,n-1,n-3));indices.append(color)
    for s,cx in [(-1,-.306),(1,.067)]:
        ribbon(cx,.378+s*.012,.073,.027,.0095,.007*s,0)
        ribbon(cx,.486+s*.01,.050,.011,.0076,.007*s,1)
        ribbon(cx+s*.036,.329+s*.01,.042,.002,.007,.002*s,1)
    ribbon(-.119,.317,.022,.009,.012,0,0)
    ribbon(-.116,.535,.016,-.01,.022,0,1)
    return make('手描笑眼',v,f,[deep,gold],indices)
eyes=smile_eyes()
def sparks():
    vs=[];fs=[];ids=[]
    for i in range(24):
        a=2*pi*i/24
        norm=Vector((sin(a),-cos(a),0));along=Vector((cos(a),sin(a),0))
        p=norm*.659+Vector((-.078,.034,lowest-.065));offset=len(vs)
        vs.extend([p-Vector((0,0,.018)),p+along*.024,p+Vector((0,0,.018)),p-along*.024,p+norm*.011])
        for j in range(4):fs.append((offset+j,offset+(j+1)%4,offset+4));ids.append(i%3==0)
    return make('二十四节灯花',vs,fs,[gold,light],ids)
spark=sparks()
bpy.ops.object.select_all(action='DESELECT')
for obj in (fox,stand,eyes,spark):obj.select_set(True)
bpy.context.view_layer.objects.active=fox
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',use_selection=True,export_yup=True,
                         export_materials='EXPORT',export_normals=True,export_animations=False)
bpy.ops.wm.save_as_mainfile(filepath=str(here/'porcelain.blend'),compress=True)
raw=target.read_bytes()
g=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
count=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes'] for p in m['primitives'])
assert any('COLOR_0' in p['attributes'] for m in g['meshes'] for p in m['primitives'])
assert count<22000 and len(raw)<800000 and not g.get('animations')
print('From',original,'to',count,'triangles',target.stat().st_size,'bytes',flush=True)

