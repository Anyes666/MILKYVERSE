"""Check local moving envelopes and read the existing rotor for the studio view."""
import json, struct
from math import sin, cos, hypot
from carving import bpy, scene, kit, S, V

def rotor(path):
    data=path.read_bytes()
    n=struct.unpack_from('<I',data,12)[0]
    doc=json.loads(data[20:20+n])
    o=next(o for o in doc['nodes'] if o['name']=='WindRotor')
    p,=doc['meshes'][o['mesh']]['primitives']
    def read(index,fmt):
        a=doc['accessors'][index]
        b=doc['bufferViews'][a['bufferView']]
        start=28+n+b['byteOffset']+a.get('byteOffset',0)
        return list(struct.iter_unpack(fmt,data[start:start+a['count']*struct.calcsize(fmt)]))
    pts=[(x,-z,y) for x,y,z in read(p['attributes']['POSITION'],'<fff')]
    cols=read(p['attributes']['COLOR_0'],'<fff')
    indices=[t[0] for t in read(p['indices'],'<H')]
    me=bpy.data.meshes.new('WindRotor · read only')
    me.from_pydata(pts,[],[indices[i:i+3] for i in range(0,len(indices),3)])
    c=me.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
    c.data.foreach_set('color',[v for rgb in cols for v in (*rgb,1)])
    me.materials.append(S.paint)
    me.update()
    obj=bpy.data.objects.new('WindRotor',me)
    scene.collection.objects.link(obj)
    obj.location=kit['WindMast'].location+V((0,-1.35,7.15))
    kit['WindRotor']=obj

def validate(out):
    def pts(name):
        return [v.co[:] for v in kit[name].data.vertices]
    points=pts('Bell')
    bounds=[]
    for i in range(-50,51):
        a=.247*i/50
        bounds.append(max(abs(x*cos(a)+z*sin(a)) for x,y,z in points))
    # At maximum swing the rim rises. Only test the band swept by the bell body.
    post=min(abs(x) for x,y,z in pts('BellFrame') if 2.32<=z<=3.48 and abs(y)<.5)
    # Include the continuous shaft across the sampled height interval.
    post=min(post,2.47-.486)
    clear=post-max(bounds)
    assert clear>0, clear
    sizes={}
    for key in ('RiftArch','MemoryArch','FloralGate','BellFrame'):
        sizes[key]=round(2*min(abs(x) for x,y,z in pts(key) if 0<=z<=1.85),3)
    rail=min(abs(y) for x,y,z in pts('BridgeFrame') if z>.04)
    assert rail>1.19 and min(sizes.values())>1.84
    # The whole moving disk outside the hub is in front of the mast.
    back=max(y for x,y,z in pts('WindRotor') if hypot(x,z)>.38)-1.35
    front=min(y for x,y,z in pts('WindMast') if z>5.1 and .38<hypot(x,z-7.15)<2.04)
    assert front-back>.01, (front,back)
    result={'units':'metres, local vertex bounds before world transforms',
            'bell_swing_radians':[-.247,.247],'bell_samples':len(bounds),
            'max_swing_half_width':round(max(bounds),4),'post_inner_x_at_bell':round(post,4),
            'door_width_at_z_0_to_1.85':sizes,'rail_min_abs_y':round(rail,4),
            'rotor_to_mast_outside_hub':round(front-back,4)}
    print('Local clearance checks:',result,flush=True)
    (out/'clearance.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
