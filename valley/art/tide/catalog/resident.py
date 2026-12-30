"""Retain the nine authored skins and motions. Add on-duty and encounter animations."""
import sys
from copy import deepcopy
from io import BytesIO
import subprocess
import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation
from sources import FILES,CACHE,HERE
from compact import load,norm,jpg
from poses import pose,apply
from binary import Model
from rig import pulse

HEIGHTS=[1.62,1.29,.52,1.09,1.13,.55,1.11,1.87,1.19]

def acting(m,key,doc,array):
    # Use the first frame of the supplied idle, including the hand pose. Rotate
    # relative to each actual joint's parent so rigs in different axes agree.
    _,world,initial=pose(doc,array,'idle')
    tracks=[]
    lookup={}
    default={'rotation':[0,0,0,1],'translation':[0,0,0],'scale':[1,1,1]}
    parent={child:i for i,n in enumerate(doc['nodes']) for child in n.get('children',[])}
    for index in doc['skins'][0]['joints']:
        name=initial[index]['name'].split(':')[-1]
        lookup[name]=index
        for path,rest in default.items():
            val=initial[index].get(path,rest)
            if not np.allclose(val,doc['nodes'][index].get(path,rest),atol=1.e-6):
                tracks.append((index,path,val))
    for name,sec in [('work',3.1+.12*(key%4)),('respond',1.9+.11*(key%3)),('yield',1.8+.1*(key%3))]:
        clip=m.clip(name)
        t=np.linspace(0,1,37)
        a=t*2*np.pi
        wave=np.sin(a/2)**2
        knock=pulse(t,.34,.25)+.63*pulse(t,.72,.2)
        yaw=wave*(1 if key%2 else -1)
        motion={}
        def turn(joint,rx=0,ry=0,rz=0):
            j=lookup[joint] if isinstance(joint,str) else joint
            delta=Rotation.from_euler('xyz',np.stack([np.broadcast_to(x,t.shape) for x in (rx,ry,rz)],1),degrees=True)
            mat=world[parent[j]][:3,:3]
            basis=Rotation.from_matrix(mat/np.linalg.norm(mat,axis=0))
            rot=Rotation.from_quat(initial[j].get('rotation',[0,0,0,1]))
            motion[j]=(basis.inv()*delta*basis*rot).as_quat()
        if key==2003:
            turn(34,(15 if name=='work' else 8)*knock,(27 if name=='yield' else 14)*yaw,(6 if name=='respond' else 1)*wave)
            turn(32,(12 if name=='respond' else 6)*knock)
            turn(61,5*np.sin(a),17*yaw)
            for j,s in [(47,1),(55,-1)]:
                turn(j,rx=3*knock,rz=s*(20 if name=='yield' else 9)*np.sin(2*a)*wave)
        elif key==2006:
            turn(14,(13 if name=='work' else 5)*knock,(30 if name=='yield' else 12)*yaw,5*wave)
            turn(34,9*wave,(21 if name=='respond' else 14)*np.sin(a))
            turn(32,10*np.sin(a),22*np.sin(a-.7)*wave)
            turn(5,-12*knock,6*wave)
            turn(9,7*knock,4*yaw)
        else:
            bend,reach,stroke,tilt={
                2001:(13,-27,13,4),2002:(8,-20,19,-5),2004:(6,-12,7,6),
                2005:(3,-17,8,3),2007:(5,-26,17,-8),2008:(10,-17,19,3),2009:(14,-23,10,6)
            }[key]
            if name=='work':
                turn('Spine1',bend*wave,tilt*wave)
                turn('Head',6*knock,4*yaw,tilt*wave)
                turn('RightArm',reach*wave,stroke*np.sin(a*2)*wave,-3*wave)
                turn('RightForeArm',-16*knock,-5*yaw)
                turn('LeftArm',(-13 if key in (2002,2005,2008) else 6)*wave,5*wave,5*knock)
                turn('LeftForeArm',(-19 if key==2005 else -8)*knock)
            elif name=='respond':
                turn('Spine2',3*wave,-5*yaw)
                turn('Head',9*knock,7*yaw,tilt*wave)
                turn('LeftArm',-22*wave,-8*wave,16*wave)
                turn('LeftForeArm',-38*wave,7*np.sin(a*2)*wave,10*knock)
            else:
                turn('Spine1',-4*wave,18*yaw)
                turn('Head',4*wave,13*yaw)
                turn('LeftArm',-6*wave,3*yaw,12*wave)
                turn('RightArm',-9*wave,-4*yaw,-11*wave)
        for j,path,val in tracks:
            if path=='rotation' and j in motion:
                continue
            m.track(clip,j,path,[0,sec],np.stack([val,val]))
        for j,values in motion.items():
            m.track(clip,j,'rotation',t*sec,values)

def resident(key):
    doc,view,array=load(FILES[key])
    m=Model(key)
    nodes=deepcopy(doc['nodes'])
    streams=[]
    faces=[]
    offset=0
    for mesh in doc['meshes']:
        for index,prim in enumerate(mesh['primitives']):
            att=prim['attributes']
            p,n,j,w=[array(att[k]) for k in ('POSITION','NORMAL','JOINTS_0','WEIGHTS_0')]
            rgb=None
            uv=None
            ix=array(prim['indices']).reshape(-1,3)
            if key==2005:
                p.astype('<f4').tofile(CACHE/'goose.p')
                n.astype('<f4').tofile(CACHE/'goose.n')
                ix.astype('<u4').tofile(CACHE/'goose.i')
                subprocess.run(['node',str(HERE/'goose.mjs')],check=True)
                ids=np.fromfile(CACHE/'goose.o',dtype='<u4')
                take,ix=np.unique(ids,return_inverse=True)
                ix=ix.reshape(-1,3)
                p,n,j,w=[value[take] for value in [p,n,j,w]]
                color=doc['materials'][prim['material']]['pbrMetallicRoughness'].get('baseColorFactor',[1.,1.,1.,1.])
                rgb=np.tile(color,(len(p),1))
            else:
                uv=array(att['TEXCOORD_0'])
            faces.append(ix.astype(np.int64)+offset)
            streams.append((p,n,j,w,uv,rgb))
            offset+=len(p)
    p,n,j,w,uv,rgb=(np.concatenate(s) if s[0] is not None else None for s in zip(*streams))
    ix=np.concatenate(faces)
    mat,_,_=pose(doc,array,'idle')
    idle=apply(mat,p,j,w)
    origin=(idle.min(0)+idle.max(0))*.5
    origin[1]=idle[:,1].min()
    scale=float(HEIGHTS[key-2001]/np.ptp(idle[:,1]))
    tex=None
    size=0
    if key!=2005:
        texid=doc['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
        texture=doc['images'][doc['textures'][texid]['source']]['bufferView']
        with Image.open(BytesIO(view(texture))) as source:
            atlas=source.convert('RGB')
            atlas.thumbnail((1024,1024),Image.Resampling.LANCZOS)
            tex=jpg(atlas,90)
            size=max(atlas.size)
    m.material(tex,True,metal=.16 if key in (2008,2009) else .01)
    m.primitive((p-origin)*scale,norm(n),uv,ix,j,w,rgb)
    for node in nodes:
        if 'mesh' in node:
            node.pop('mesh')
            node.pop('skin')
            node['name']='SourcePart'
    m.doc['nodes']=nodes
    m.doc['scenes'][0]['nodes']=[len(nodes),len(nodes)+1]
    nodes.append(dict(name='Stage',children=doc['scenes'][0]['nodes'],
                      scale=[scale]*3,translation=(-origin*scale).tolist()))
    nodes.append(dict(name='Catalog_'+str(key),mesh=0,skin=0))
    skin=deepcopy(doc['skins'][0])
    inverse=array(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    restore=np.eye(4)
    restore[:3,:3]/=scale
    restore[:3,3]=origin
    skin['inverseBindMatrices']=m.array((inverse@restore).transpose(0,2,1).reshape(-1,16))
    m.doc['skins']=[skin]
    for anim in doc['animations']:
        clip=m.clip(anim['name'])
        for channel in anim['channels']:
            sample=anim['samplers'][channel['sampler']]
            times=array(sample['input'])
            values=array(sample['output'])
            if len(values)>2 and np.max(np.abs(values-values[:1]))<1e-6:
                times=times[[0,-1]]
                values=values[[0,-1]]
            m.track(clip,channel['target']['node'],channel['target']['path'],times,values,sample.get('interpolation','LINEAR'))
    acting(m,key,doc,array)
    size_bytes=m.save()
    dims=np.round(np.ptp(idle,axis=0)*scale,4).tolist()
    print(key,dims,len(ix),size_bytes,flush=True)
    return dict(key=key,dimensions=dims,bones=len(skin['joints']),texture=size,seamFaces=0,
                triangles=len(ix),vertices=len(p),bytes=size_bytes)

if __name__=='__main__':
    for key in (list(map(int,sys.argv[1:])) or range(2001,2010)):
        resident(key)


