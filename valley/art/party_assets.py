"""Add valley actions to the original game skins, leaving mesh, material and native clips intact."""
import json
import struct
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from PIL import Image
from party_motion import EXTRA, POSES

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'game'/'assets'
SOURCE={'frog':('奶蛙','MilkFrog','奶蛙-挥手.jpg',(.18,.02,.82,.66)),
        'mouse':('milk_mouse','MilkMouse','MilkMouse.png',(.14,.00,.83,.69)),
        'egg':('奶蛋','MilkEgg','奶蛋-角色预览.png',(.16,.00,.84,.76))}
CATALOG=json.loads((Path(__file__).parent/'party-moves.json').read_text('utf8'))
DIM={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
DT={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}


class Asset:
    def __init__(self,path):
        raw=path.read_bytes()
        size=struct.unpack_from('<I',raw,12)[0]
        self.g=json.loads(raw[20:20+size])
        self.binary=bytearray(raw[28+size:28+size+self.g['buffers'][0]['byteLength']])
        self.nodes=self.g['nodes']
        self.joints=self.g['skins'][0]['joints']
        self.names={self.nodes[i]['name']:i for i in self.joints}
        self.parents={child:i for i,n in enumerate(self.nodes) for child in n.get('children',[])}
        self.order=[]
        def visit(i):
            self.order.append(i)
            for child in self.nodes[i].get('children',[]):visit(child)
        for i in self.g['scenes'][0]['nodes']:visit(i)
        self.t=np.array([n.get('translation',[0.,0.,0.]) for n in self.nodes],dtype=float)
        self.q=np.array([n.get('rotation',[0.,0.,0.,1.]) for n in self.nodes],dtype=float)
        self.s=np.array([n.get('scale',[1.,1.,1.]) for n in self.nodes],dtype=float)
        rest=self.world(self.t,self.q,self.s)
        self.axes={n:Rotation.from_matrix(rest[i,:3,:3]) for n,i in self.names.items()}
        self.inverse=self.read(self.g['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        self.skin_samples=[]
        for n in self.nodes:
            if 'skin' not in n:continue
            for prim in self.g['meshes'][n['mesh']]['primitives']:
                a=prim['attributes']
                verts=self.read(a['POSITION'])
                sample=np.ones(len(verts),bool) if path.stem=='MilkEgg' else verts[:,1]<.36
                if not sample.any():continue
                p=np.column_stack([verts[sample],np.ones(sample.sum())])
                influences=[]
                for k in ('0','1'):
                    if 'JOINTS_'+k not in a:continue
                    ids=self.read(a['JOINTS_'+k])[sample];ws=self.read(a['WEIGHTS_'+k])[sample]
                    for j in np.unique(ids):
                        weight=(ws*(ids==j)).sum(axis=1);take=np.flatnonzero(weight>0)
                        if len(take):influences.append((j,take,p[take]*weight[take,None]))
                self.skin_samples.append((len(p),influences))
        self.cache={}

    def read(self,i):
        a=self.g['accessors'][i];v=self.g['bufferViews'][a['bufferView']];dtype=np.dtype(DT[a['componentType']]);dims=DIM[a['type']]
        x=np.ndarray((a['count'],dims),dtype,buffer=self.binary,offset=v.get('byteOffset',0)+a.get('byteOffset',0),
                     strides=(v.get('byteStride',dims*dtype.itemsize),dtype.itemsize)).copy()
        if a.get('normalized') and np.issubdtype(dtype,np.integer):x=x.astype(float)/np.iinfo(dtype).max
        return x

    def world(self,t,q,s):
        m=np.repeat(np.eye(4)[None,:,:],len(t),axis=0)
        m[:,:3,:3]=Rotation.from_quat(q).as_matrix()*s[:,None,:]
        m[:,:3,3]=t
        for i in self.order:
            if i in self.parents:m[i]=m[self.parents[i]]@m[i]
        return m

    def sole(self,t,q,s):
        rows=(self.world(t,q,s)[self.joints]@self.inverse)[:,1,:]
        lowest=float('inf')
        for count,blocks in self.skin_samples:
            height=np.zeros(count)
            for j,idx,weighted in blocks:height[idx]+=weighted@rows[j]
            lowest=min(lowest,float(height.min()))
        return lowest

    def append(self,array,kind):
        data=np.ascontiguousarray(array,dtype='<f4').reshape(-1,DIM[kind])
        key=(kind,data.tobytes())
        if key in self.cache:return self.cache[key]
        self.binary.extend(bytes((-len(self.binary))%4));offset=len(self.binary);self.binary.extend(key[1])
        v=len(self.g['bufferViews']);self.g['bufferViews'].append(dict(buffer=0,byteOffset=offset,byteLength=data.nbytes))
        i=len(self.g['accessors']);self.g['accessors'].append(dict(bufferView=v,componentType=5126,count=len(data),type=kind,min=data.min(axis=0).tolist(),max=data.max(axis=0).tolist()))
        self.cache[key]=i
        return i

    def animate(self,species,slot,name,frames,hit):
        translations=[];rotations=[];scales=[];face=[];root=self.names['Root'];axes=self.axes['Root'].as_matrix()
        for f in range(frames+1):
            pose=POSES[species](slot,f,frames,hit);t=self.t.copy();q=self.q.copy();s=self.s.copy()
            for bone,angles in pose.rot.items():
                i=self.names[bone];basis=self.axes[bone];delta=Rotation.from_euler('xyz',angles,degrees=True)
                q[i]=(Rotation.from_quat(q[i])*basis.inv()*delta*basis).as_quat()
            # Feet stay on the original skinned surface. The shell rotates about its belly in a roll.
            breadth=pose.height**-.42
            s[root]*=np.diag(axes.T@np.diag([breadth,pose.height,breadth])@axes)
            if species=='egg' and 'Root' in pose.rot:
                center=np.array([0.,.46,0.]);pivot=center-Rotation.from_euler('xyz',pose.rot['Root'],degrees=True).apply(center)
                t[root,[0,2]]+=pivot[[0,2]]
            t[root,2]+=pose.depth
            t[root,1]+=pose.lift-self.sole(t,q,s)
            translations.append(t);rotations.append(q);scales.append(s);face.append(pose.morph)
        a={'name':name,'samplers':[],'channels':[]}
        def track(i,path,values,kind):
            values=np.asarray(values,dtype=float)
            if path=='rotation':
                for k in range(1,len(values)):
                    if values[k-1]@values[k]<0:values[k]*=-1
            constant=np.max(abs(values-values[0]))<1e-7
            times=[0,frames/24] if constant else np.arange(frames+1)/24
            values=values[[0,-1]] if constant else values
            sam=len(a['samplers']);a['samplers'].append(dict(input=self.append(times,'SCALAR'),output=self.append(values,kind),interpolation='LINEAR'))
            a['channels'].append(dict(sampler=sam,target=dict(node=i,path=path)))
        for i in self.joints:
            for path,arr,kind in [('translation',translations,'VEC3'),('rotation',rotations,'VEC4'),('scale',scales,'VEC3')]:
                track(i,path,[x[i] for x in arr],kind)
        for i,n in enumerate(self.nodes):
            if 'mesh' not in n:continue
            mesh=self.g['meshes'][n['mesh']];names=mesh.get('extras',{}).get('targetNames',[])
            if not names:continue
            weights=[]
            for expression in face:
                row=[]
                for key in names:
                    if 'Arc.' in key:
                        blink=expression.get('Blink.'+key.split('.')[-1],0.);value=4*blink*(1-blink)
                    else:value=expression.get(key,0.)
                    row.append(value)
                weights.append(row)
            track(i,'weights',weights,'SCALAR')
        self.g['animations'].append(a)

    def save(self,path):
        self.g['buffers'][0]['byteLength']=len(self.binary)
        header=json.dumps(self.g,ensure_ascii=False,separators=(',',':')).encode()
        header+=b' '*((-len(header))%4);self.binary.extend(bytes((-len(self.binary))%4))
        size=28+len(header)+len(self.binary)
        path.write_bytes(struct.pack('<4sII',b'glTF',2,size)+struct.pack('<I4s',len(header),b'JSON')+header+struct.pack('<I4s',len(self.binary),b'BIN\0')+self.binary)


if __name__=='__main__':
    for species,(folder,stem,preview,crop) in SOURCE.items():
        location=ROOT/'model'/folder;asset=Asset(location/(stem+'.glb'));profile=CATALOG[species]
        for slot in ('light','follow','finish','cast'):
            move=profile[slot];asset.animate(species,slot,move['clip'],move['frames'],move['hit'])
        burst=profile['ultimate'];asset.animate(species,'burst',burst['clip'],burst['frames'],burst['hit'])
        for slot,length in EXTRA.items():
            asset.animate(species,slot,profile['dance'] if slot=='Groove' else slot,length,0)
        dest=OUT/('party-'+species+'.glb');asset.save(dest)
        im=Image.open(location/preview).convert('RGB')
        box=[int(v*size) for v,size in zip(crop,[im.width,im.height,im.width,im.height])]
        im.crop(box).resize((224,224),Image.Resampling.LANCZOS).save(OUT/('portrait-'+species+'.webp'),quality=90)
        print(species,len(asset.joints),len(asset.g['animations']),dest.stat().st_size,flush=True)
