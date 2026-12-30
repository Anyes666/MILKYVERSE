"""Pack the game skin. Preserve the original hand, chest and performance rigs."""
from travellers import *
from faces import face
from gestures import idle, spell, travel
import heirlooms
import os
from finish import finish_material, nap, coordinates, shadows, dye


def palm_arcs(model,anim):
    """Retarget the positive strike arc to the coat. Keep the original
    anticipation and timing. The wider mitts otherwise overlap at frame 9."""
    if anim['name'] not in ('BellyDrum','BellyLeft','BellyRight'):return {}
    tracks={ch['target']['node']:anim['samplers'][ch['sampler']] for ch in anim['channels']
            if ch['target']['path']=='rotation'}
    # Interpolate solutions fitted to two glove clearances in spine space
    # (0.159 and 0.189 m, palm centre x = 0.08 m on the left).
    depth={'ember':.165,'brook':.180,'gale':.170,'moss':.187,
           'volt':.160,'frost':.171,'dune':.189,'luna':.159}[model.k]
    mix=(depth-.159)/.030
    target=(1-mix)*V([[5,-10.7,-12.8],[3.4,-8.2,-3.4],[.9,-1.7,-.15]])+mix*V([[-2.5,-16.4,-14.1],[7.7,-1.7,5.6],[3.1,-2.3,3]])
    out={}
    for suffix,sign in (('.L',1),('.R',-1)):
        def angles(name):
            i=SOURCE.names[name];axis=SOURCE.axes[name]
            q=Rotation.from_quat(SOURCE.read(tracks[i]['output']))
            return (axis*Rotation.from_quat(SOURCE.q[i]).inv()*q*axis.inv()).as_euler('xyz',degrees=True)
        amount=angles('UpperArm'+suffix)[:,0:1]/-12
        for bone,goal in zip(('UpperArm','Forearm','Hand'),target):
            name=bone+suffix
            i=SOURCE.names[name];axis=SOURCE.axes[name]
            xyz=np.where(amount>0,amount*goal*[1,sign,sign],angles(name))
            out[i]=(Rotation.from_quat(SOURCE.q[i])*axis.inv()*Rotation.from_euler('xyz',xyz,degrees=True)*axis).as_quat()
    return out

def secondary(m,clip,name,n):
    t=np.linspace(0,1,n)
    loop=clip in ('Walk','Idle','Glide','Climb','Drive','ReedDance','Taste')
    steps={'Walk':2,'Climb':2,'ReedDance':2,'Glide':3,'Idle':2,'Taste':2,'Wave':3}.get(clip,1)
    level={'Idle':.31,'Walk':.85,'Drive':.33,'Taste':.43,'Glide':1.3}.get(clip,1)
    a=2*pi*t
    sg=-1 if name.endswith('.R') else 1
    phase=.3*m.idx+.24*sg
    sweep=np.sin(pi*t)**2
    k=level*(1 if loop else sweep)
    w=k*np.sin(a*steps+phase)
    pulse=k*np.sin(a+phase)
    if name.startswith('Blink'):
        # Keep the gaze steady on a target. A blink belongs in anticipation or recovery, never on impact.
        at={'Greet':.7,'BellyChorus':.74,'Hurt':.33,'Idle':.21+m.idx*.036}.get(clip,.54+m.idx*.014)
        blinks=clip in ('Greet','Hurt','Idle','ReedDance','BellyChorus','Taste','Offer')
        shut=np.exp(-((t-at)*max(6,n*.52))**2) if blinks else 0*t
        if clip=='Idle' and m.k in ('ember','moss','volt'):shut+=np.exp(-((t-.82)*48)**2)
        shut[[0,-1]]=0
        return 'scale',np.column_stack((1+shut*.06,1-.93*shut,1-.16*shut))
    if name=='Tail':
        angle=[4.6,5,3,3,5,7,4,0][m.idx]
        euler=np.column_stack((angle*w,-(10 if m.k!='moss' else 7)*pulse,-3*w))
    elif name.startswith('Ear'):
        flex=1.5 if m.k=='frost' else 1
        euler=np.column_stack((flex*7*w,sg*pulse*4,sg*flex*6*np.cos(a*steps+phase)*k))
    else:
        euler=np.column_stack((2*pulse,sg*(8*w+(-18 if clip=='Glide' else 0)),sg*5*pulse))
    return 'rotation',Rotation.from_euler('xyz',euler,degrees=True).as_quat()

def assemble(m,dest):
    src=SOURCE
    # Copy only the skeleton. Discard all of the original textures, morph targets and geometry.
    a=object.__new__(Asset)
    a.binary=bytearray()
    a.cache={}
    joints=list(src.joints)
    nodes=deepcopy(src.nodes[:39])
    rigIndex=len(nodes)
    nodes.append(dict(name=m.k+'_Rig',children=[src.names['Root']]))
    nodes[rigIndex]['children'].append(len(nodes))
    nodes.append(dict(name=m.k+'_Coat',mesh=0,skin=0))
    world=src.world(src.t,src.q,src.s)
    ibm=list(src.inverse)
    for name,(parent,p) in m.extra.items():
        i=len(nodes);j=src.names[parent]
        nodes[j].setdefault('children',[]).append(i)
        joints.append(i)
        loc=np.linalg.inv(world[j])@np.r_[p,1]
        q=Rotation.from_matrix(world[j,:3,:3]).inv()
        nodes.append(dict(name=name,translation=loc[:3].tolist(),rotation=q.as_quat().tolist()))
        mat=np.eye(4);mat[:3,3]=-V(p);ibm.append(mat)
    assert all(m.names[nodes[n]['name']]==i for i,n in enumerate(joints))
    a.g=dict(asset={'generator':'Echo Valley | Milk Family','version':'2.0'},scene=0,scenes=[dict(nodes=[rigIndex])],nodes=nodes,
             animations=[],meshes=[dict(name=m.k+'_Tailoring',primitives=[])],materials=[],skins=[],accessors=[],bufferViews=[],buffers=[{}])
    def data(x,kind,code=5126,norm=False,bounds=False):
        dt={5121:'u1',5123:'<u2',5126:'<f4'}[code]
        arr=np.ascontiguousarray(x,dtype=dt)
        key=(kind,code,arr.tobytes(),norm,bounds)
        if key in a.cache:return a.cache[key]
        a.binary.extend(bytes((-len(a.binary))%4))
        view=len(a.g['bufferViews'])
        a.g['bufferViews'].append(dict(buffer=0,byteOffset=len(a.binary),byteLength=arr.nbytes))
        a.binary.extend(key[2])
        ac=dict(bufferView=view,componentType=code,count=len(arr),type=kind)
        if norm:ac['normalized']=True
        if bounds:ac.update(min=arr.reshape(len(arr),-1).min(0).tolist(),max=arr.reshape(len(arr),-1).max(0).tolist())
        index=len(a.g['accessors']);a.g['accessors'].append(ac);a.cache[key]=index
        return index
    a.g['skins'].append(dict(joints=joints,inverseBindMatrices=data(V(ibm).transpose(0,2,1),'MAT4'),skeleton=src.names['Root'],name=m.k+'_Rig'))
    nap(a)
    occlusion=shadows(m)
    for mi,group in enumerate(m.parts):
        shade=next(occlusion)
        if not group:continue
        xyz,normal,color,joint,weight,faces=zip(*group)
        offsets=np.cumsum([0]+list(map(len,xyz)))[:-1]
        tri=np.vstack([f+i for f,i in zip(faces,offsets)]).ravel()
        xyz,normal,color,joint,weight=map(np.vstack,(xyz,normal,color,joint,weight))
        assert np.isfinite(xyz).all() and np.isfinite(normal).all() and tri.max()<65535
        assert np.linalg.norm(normal,axis=1).min()>.998,(m.k,mi,np.where(np.linalg.norm(normal,axis=1)<.999))
        a.g['materials'].append(finish_material(mi))
        color=dye(xyz,normal,color,shade,mi)
        # Four normalized bytes per colour. Base colours are linear.
        colors=np.column_stack((np.rint(color*255),np.ones(len(color))*255))
        attr=dict(POSITION=data(xyz,'VEC3',bounds=True),NORMAL=data(normal,'VEC3'),
                  COLOR_0=data(colors,'VEC4',5121,True),JOINTS_0=data(joint,'VEC4',5121),WEIGHTS_0=data(weight,'VEC4'))
        if mi==0:attr['TEXCOORD_0']=data(coordinates(xyz,joint,m),'VEC2',5123,True)
        a.g['meshes'][0]['primitives'].append(dict(attributes=attr,material=len(a.g['materials'])-1,indices=data(tri,'SCALAR',5123)))
    for anim in src.g['animations']:
        clip=anim['name']
        palms=idle(m.k,anim) or travel(m.k,anim) or spell(m.k,anim) or palm_arcs(m,anim)
        out=dict(name=clip,samplers=[],channels=[])
        total=0;length=0.
        def track(i,path,time,value,interp='LINEAR'):
            ac=data(time,'SCALAR',bounds=True)
            val=data(value,'VEC4' if path=='rotation' else 'VEC3')
            out['channels'].append(dict(sampler=len(out['samplers']),target=dict(node=i,path=path)))
            out['samplers'].append(dict(input=ac,output=val,interpolation=interp))
        for ch in anim['channels']:
            i=ch['target']['node'];path=ch['target']['path']
            s=anim['samplers'][ch['sampler']];time=src.read(s['input']).ravel();value=src.read(s['output'])
            length=max(length,time[-1]);total=max(total,len(time))
            if i not in src.joints:continue
            if path in ('translation','scale') and nodes[i]['name'].startswith(('Eye.','LowerLid.','UpperLid.','Index.','Middle.','Little.','Thumb.','ElbowFlex.','ShoulderFlex.')):continue
            if path=='rotation' and nodes[i]['name'].startswith(('Eye.','LowerLid.','UpperLid.','Index.','Middle.','Little.','Thumb.','ElbowFlex.','ShoulderFlex.')):continue
            if path=='rotation' and i in palms:value=palms[i]
            track(i,path,time,value,s['interpolation'])
        for name in m.extra:
            i=joints[m.names[name]]
            if name==heirlooms.ORIGIN:
                p,tilt,size=heirlooms.bake(m,anim,palms,total)
                q=(Rotation.from_quat(nodes[i]['rotation'])*Rotation.from_euler('xyz',tilt,degrees=True)).as_quat()
                # Keep quaternion signs continuous through a complete revolution.
                for f in range(1,len(q)):
                    if np.dot(q[f],q[f-1])<0:q[f]*=-1
                for key,v in [('translation',p),('rotation',q),('scale',size)]:
                    track(i,key,np.linspace(0,length,len(v)),v)
                continue
            path,value=secondary(m,clip,name,total)
            if path=='rotation':
                value=(Rotation.from_quat(nodes[i]['rotation'])*Rotation.from_quat(value)).as_quat()
            track(i,path,np.linspace(0,length,total),value)
        a.g['animations'].append(out)
    a.save(dest)
    print(m.k, dest.stat().st_size, len(joints),'bones',sum(len(x[5]) for g in m.parts for x in g),'tris',flush=True)

if __name__=='__main__':
    from wardrobe import details
    dest=Path(os.environ.get('LANTERN_STAGE',OUT))
    dest.mkdir(exist_ok=True,parents=True)
    for k in sys.argv[1:] or ALL:
        m=Model(k)
        m.body()
        face(m)
        details(m)
        heirlooms.add(m)
        assemble(m,dest/('party-'+k+'.glb'))
