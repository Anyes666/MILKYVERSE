"""Core glTF 2.0 GLB output, with no runtime codecs or external resources."""
import hashlib
import json
import struct
import numpy as np
from sources import CACHE, OUT

class Model:
    def __init__(self,key):
        self.key=key
        self.bin=bytearray()
        self.doc=dict(asset=dict(version='2.0',generator='Echo Valley / Tide catalog'),
                      scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],materials=[],skins=[],
                      animations=[],accessors=[],bufferViews=[])
        self.accessors={}

    def view(self,data,target=None):
        self.bin.extend(b'\0'*(-len(self.bin)%4))
        item=dict(buffer=0,byteOffset=len(self.bin),byteLength=len(data))
        if target:
            item['target']=target
        self.bin.extend(data)
        self.doc['bufferViews'].append(item)
        return len(self.doc['bufferViews'])-1

    def array(self,data,dtype='f4',target=None,bounds=False,normalized=False,shared=False):
        a=np.asarray(data,dtype=dtype)
        count=a.shape[0]
        a=a.reshape(count,-1)
        assert count and np.isfinite(a).all()
        buf=a.tobytes()
        if shared:
            key=(hashlib.sha256(buf).digest(),a.shape,dtype,bounds)
            if key in self.accessors:
                return self.accessors[key]
        item=dict(bufferView=self.view(buf,target), count=count,
                  componentType={'f4':5126,'u4':5125,'u2':5123,'u1':5121}[dtype],
                  type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[a.shape[1]])
        if bounds:
            item.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        if normalized:
            item['normalized']=True
        self.doc['accessors'].append(item)
        index=len(self.doc['accessors'])-1
        if shared:
            self.accessors[key]=index
        return index

    def material(self,texture=None,double=False,metal=.08,rough=.76):
        pbr=dict(metallicFactor=metal,roughnessFactor=rough)
        if texture:
            self.doc['images']=[dict(bufferView=self.view(texture),mimeType='image/jpeg')]
            self.doc['textures']=[dict(source=0)]
            pbr['baseColorTexture']=dict(index=0)
        self.doc['materials'].append(dict(pbrMetallicRoughness=pbr,doubleSided=double))

    def primitive(self,p,n,uv,ix,joints,weights,rgb=None):
        def attr(data,dtype='f4',bounds=False,normalized=False):
            return self.array(data,dtype,34962,bounds,normalized)
        assert np.max(joints)<256
        weights=np.maximum(0,weights)
        weights=weights/np.maximum(weights.sum(1,keepdims=True),1.e-12)
        quant=np.rint(weights*255).astype('i4')
        quant[np.arange(len(quant)),np.argmax(weights,axis=1)]+=255-quant.sum(1)
        assert quant.min()>=0 and quant.max()<=255 and np.all(quant.sum(1)==255)
        attrs=dict(POSITION=attr(p,bounds=True),NORMAL=attr(n),
                   JOINTS_0=attr(joints,'u1'),WEIGHTS_0=attr(weights) if self.key>=2000 else attr(quant,'u1',normalized=True))
        if uv is not None:
            if uv.min()>=0 and uv.max()<=1:
                attrs['TEXCOORD_0']=attr(np.rint(uv*65535),'u2',normalized=True)
            else:
                attrs['TEXCOORD_0']=attr(uv)
        if rgb is not None:
            attrs['COLOR_0']=attr(np.rint(np.clip(rgb,0,1)*255),'u1',normalized=True)
        prim=dict(attributes=attrs,material=0,
                  indices=self.array(ix.ravel(),'u2' if ix.max()<65535 else 'u4',34963))
        self.doc['meshes']=[dict(name='Tide_'+str(self.key),primitives=[prim])]

    def clip(self,name):
        result=dict(name=name,samplers=[],channels=[])
        self.doc['animations'].append(result)
        return result

    def track(self,clip,node,path,times,values,mode='LINEAR'):
        s=len(clip['samplers'])
        clip['samplers'].append(dict(input=self.array(times,bounds=True,shared=True),
                                     output=self.array(values,shared=True),interpolation=mode))
        clip['channels'].append(dict(sampler=s,target=dict(node=int(node),path=path)))

    def reset_tracks(self):
        # A client stopping one action and playing another may leave the old
        # value on a joint unkeyed by the new clip. Fill only missing tracks.
        rest={'translation':[0,0,0],'rotation':[0,0,0,1],'scale':[1,1,1]}
        def keyed(clip):
            return {(c['target']['node'],c['target']['path']) for c in clip['channels']}
        union=set().union(*(keyed(c) for c in self.doc['animations']))
        for clip in self.doc['animations']:
            duration=max(self.doc['accessors'][s['input']]['max'][0] for s in clip['samplers'])
            for idx,path in sorted(union-keyed(clip)):
                val=self.doc['nodes'][idx].get(path,rest[path])
                self.track(clip,idx,path,[0,duration],[val,val])

    def save(self):
        self.reset_tracks()
        self.doc['buffers']=[dict(byteLength=len(self.bin))]
        self.bin.extend(b'\0'*(-len(self.bin)%4))
        j=json.dumps(self.doc,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode('utf-8')
        j+=b' '*(-len(j)%4)
        raw=struct.pack('<4sIII4s',b'glTF',2,len(j)+len(self.bin)+28,len(j),b'JSON')+j
        raw+=struct.pack('<I4s',len(self.bin),b'BIN\0')+self.bin
        f=CACHE/f'{self.key}.tmp'
        f.write_bytes(raw)
        f.replace(OUT/f'{self.key}.glb')
        return len(raw)


