"""Produce two rigged mobile glTF assets from the source surfaces and clips.
No image from references/ participates in material or geometry generation.
"""
from comparison import META,sha
from actor_rig import *
from party_assets import Asset
import argparse,cv2,json
import tint,expression

CLOTH={
    # Axial filaments need horizontal sampling. Cable and plaid run both ways.
    'hair':(512,128,1.086),'cloth':(384,384,1.070),'cable':(1024,1024,1.162),
    'plaid':(512,512,1.),'lace':(512,512,1.)}
SHADES={'hair':(.48,.53),'cloth':(.91,.22),'skin':(.79,.28),'satin':(.38,.48),
        'cable':(.89,.22),'plaid':(.87,.25),'lace':(.81,.2),'face':(.52,.17)}
def texture(name):
    w,h,gain=CLOTH[name]
    # Analytic UV sampling, stored in top-left glTF texture coordinates.
    out=np.empty((h,w,3),np.uint8)
    for k in range(0,h,64):
        x,y=np.meshgrid((np.arange(w)+.5)/w,(np.arange(k,k+64)+.5)/h)
        q=tint.tex(name,x.ravel(),y.ravel())/gain
        out[k:k+64]=np.clip(srgb(q).reshape(64,w,3)+.5,0,255)
    ok,encoded=cv2.imencode('.png',out[:,:,::-1],[cv2.IMWRITE_PNG_COMPRESSION,9])
    assert ok
    return encoded.tobytes()

def prepared(key,ambient=True):
    rose=key=='rose'
    model=Model().include(META[key]['subjects'].split())
    assert len(model.issues)==0,model.issues
    expression.add(model,rose)
    if ambient:tint.ambient(model)
    return Rig(model,rose)

def layer(part):
    if part.surface in ('eye','ink'):
        if part.name.startswith('Hoodie'):return 'satin'
        if part.name=='nose-reflex':return 'skin'
        return 'face'
    return part.surface

class Cast(Asset):
    def __init__(self,rig):
        self.binary=bytearray()
        self.cache={}
        self.r=rig
        key=rig.key
        nodes=[]
        for i,name in enumerate(rig.bones):
            nodes.append(dict(name=name,translation=rig.local[i].tolist(),rotation=[0,0,0,1]))
            parent=int(rig.parent[i])
            if parent>=0:nodes[parent].setdefault('children',[]).append(i)
        meshes=[dict(name=key+'_Costume',primitives=[]),
                dict(name=key+'_Features',primitives=[],weights=[0.]*len(expression.KEYS),
                     extras=dict(targetNames=expression.KEYS))]
        for mi,z in enumerate(meshes):
            nodes.append(dict(name=z['name'],mesh=mi,skin=0))
        self.face=len(nodes)-1
        # glTF requires top-level, untransformed nodes for the skinned meshes.
        self.g=dict(asset={'generator':'Echo Valley / Milk Family / '+key,'version':'2.0'},scene=0,
            scenes=[dict(nodes=[0,rig.n,rig.n+1])],nodes=nodes,meshes=meshes,
            animations=[],materials=[],skins=[],accessors=[],bufferViews=[],buffers=[{}],
            images=[],textures=[],samplers=[dict(wrapS=10497,wrapT=10497,magFilter=9729,minFilter=9987)],
            extensionsUsed=['KHR_materials_specular'])
        self.g['skins'].append(dict(joints=list(range(rig.n)),inverseBindMatrices=self.data(rig.inverse.transpose(0,2,1),'MAT4'),
                                    skeleton=0,name=key+'_Rig'))
        for shade in SHADES:
            inds=[i for i,p in enumerate(rig.model.parts) if layer(p)==shade]
            if inds:self.surface(shade,inds)
    def blob(self,payload,target=0):
        self.binary.extend(bytes((-len(self.binary))%4))
        view=dict(buffer=0,byteOffset=len(self.binary),byteLength=len(payload))
        if target:view['target']=target
        self.binary.extend(payload)
        ix=len(self.g['bufferViews'])
        self.g['bufferViews'].append(view)
        return ix
    def data(self,a,kind,code=5126,norm=False,bounds=False,target=0):
        arr=np.ascontiguousarray(a,dtype={5121:'u1',5123:'<u2',5126:'<f4'}[code])
        assert np.isfinite(arr).all() and len(arr)>0
        key=(kind,code,arr.tobytes(),norm,bounds,target)
        if key in self.cache:return self.cache[key]
        info=dict(bufferView=self.blob(key[2],target),componentType=code,count=len(arr),type=kind)
        if norm:info['normalized']=True
        if bounds:
            m=arr.reshape(len(arr),-1)
            info.update(min=m.min(0).tolist(),max=m.max(0).tolist())
        i=len(self.g['accessors'])
        self.g['accessors'].append(info);self.cache[key]=i
        return i
    def material(self,name):
        rough,spec=SHADES[name]
        pbr=dict(roughnessFactor=rough,metallicFactor=0)
        if name in CLOTH:
            k=len(self.g['images'])
            self.g['images'].append(dict(name=name,mimeType='image/png',bufferView=self.blob(texture(name))))
            self.g['textures'].append(dict(sampler=0,source=k))
            pbr['baseColorTexture']=dict(index=k)
        index=len(self.g['materials'])
        # Skin, eyelashes, fabric hems and swept wisps need their reverse sides.
        self.g['materials'].append(dict(name='Milk_'+name,doubleSided=True,pbrMetallicRoughness=pbr,
            extensions={'KHR_materials_specular':dict(specularFactor=spec)}))
        return index
    def surface(self,name,inds):
        r=self.r
        face=name=='face'
        parts=[r.model.parts[i] for i in inds]
        offsets=np.cumsum([0]+[len(p.xyz) for p in parts])
        idx=np.vstack([n+p.f for n,p in zip(offsets,parts)]).ravel()
        assert idx.max()<65535
        x=np.vstack([r.geom[i] for i in inds])
        n=glnormal(np.vstack([p.normals for p in parts]))
        c=linear(np.vstack([p.color for p in parts]))
        if name in CLOTH:c*=CLOTH[name][2]
        # 16 bit colour on the eyes and hair preserves the very dark iris
        # gradients. Opaque details consume four bytes on the other surfaces.
        fine=name in ('face','hair')
        value=65535. if fine else 255.
        c=np.c_[sat(c),np.ones(len(c))]
        j,w=zip(*(r.weight[i] for i in inds))
        def buf(q,*args,**kwargs):return self.data(q,*args,target=34962,**kwargs)
        attrs=dict(POSITION=buf(x,'VEC3',bounds=True),NORMAL=buf(n,'VEC3'),
                   COLOR_0=buf(np.rint(c*value),'VEC4',5123 if fine else 5121,True),
                   JOINTS_0=buf(np.vstack(j),'VEC4',5121),WEIGHTS_0=buf(np.vstack(w),'VEC4',5123,True))
        if name in CLOTH:attrs['TEXCOORD_0']=buf(np.vstack([tint.uv_of(p) for p in parts]),'VEC2')
        prim=dict(attributes=attrs,material=self.material(name),indices=self.data(idx,'SCALAR',5123,target=34963))
        if face:
            deltas=np.concatenate([expression.expression(p,r.rose) for p in parts],axis=1)
            prim['targets']=[dict(POSITION=buf(glnormal(delta)*SCALE,'VEC3',bounds=True)) for delta in deltas]
        self.g['meshes'][int(face)]['primitives'].append(prim)
    def clips(self,clips):
        active=set()
        for c in clips:
            for path,values,first in [('translation',c.t,self.r.local),('rotation',c.q,np.array([0,0,0,1])),('scale',c.s,np.ones(3))]:
                for bone in np.nonzero(np.any(np.abs(values-first)>1e-6,axis=(0,2)))[0]:
                    active.add((int(bone),path))
        for c in clips:
            ani=dict(name=c.name,samplers=[],channels=[])
            def track(node,path,values):
                threshold={'translation':.000024,'scale':.00045,'rotation':.00037,'weights':.00033}[path]
                keep=reduce(c.time,values,threshold)
                kind={'rotation':'VEC4','translation':'VEC3','scale':'VEC3','weights':'SCALAR'}[path]
                times=self.data(c.time[keep],'SCALAR',bounds=True)
                arr=values[keep]
                if kind=='SCALAR':arr=arr.ravel()
                ac=self.data(arr,kind)
                ani['channels'].append(dict(sampler=len(ani['samplers']),target=dict(node=node,path=path)))
                ani['samplers'].append(dict(input=times,output=ac,interpolation='LINEAR'))
            for node,path in sorted(active):
                values={'translation':c.t,'scale':c.s,'rotation':c.q}[path]
                track(node,path,values[:,node])
            track(self.face,'weights',c.face)
            self.g['animations'].append(ani)
def reduce(t,v,threshold):
    ids=[0,len(v)-1]
    stack=[ids.copy()]
    while stack:
        a,b=stack.pop()
        if b-a<2:continue
        u=((t[a+1:b]-t[a])/(t[b]-t[a]))[:,None]
        line=v[a]+u*(v[b]-v[a])
        error=np.max(abs(v[a+1:b]-line),axis=1)
        i=np.argmax(error)
        if error[i]>threshold:
            k=a+int(i)+1
            ids.append(k);stack.extend(((a,k),(k,b)))
    return sorted(ids)
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('roles',nargs='+',choices=list(META))
    ap.add_argument('--dest',type=Path,default=WORK/'cast')
    ap.add_argument('--rest',action='store_true')
    args=ap.parse_args()
    args.dest.mkdir(parents=True,exist_ok=True)
    for key in args.roles:
        rig=prepared(key)
        a=Cast(rig)
        if not args.rest:
            import motions
            a.clips(list(motions.clips(rig)))
        dest=args.dest/('party-'+key+'.glb')
        a.save(dest)
        print(key,'rig',rig.n,'material groups',len(a.g['materials']),'clips',len(a.g['animations']),
              'triangles',rig.model.count(),'bytes',dest.stat().st_size,sha(dest),flush=True)
if __name__=='__main__':main()
