"""Validate the binary deliverable, eye revision and the actual player read-back."""
from pathlib import Path
import json
import struct
import pickle
import numpy as np
from PIL import Image
from geometry import EX,EZ,EW,EH,cornea

ROOT=Path(__file__).resolve().parents[2];QA=ROOT/'verification'/'milk_mouse';WORK=QA/'work';OUT=ROOT/'model'/'milk_mouse'
def main():
    b=(OUT/'MilkMouse.glb').read_bytes()
    magic,version,size=struct.unpack_from('<4sII',b,0)
    assert magic==b'glTF' and version==2 and size==len(b)
    jl=struct.unpack_from('<I',b,12)[0];doc=json.loads(b[20:20+jl]);buffer=b[28+jl:]
    def read(i):
        a=doc['accessors'][i];view=doc['bufferViews'][a['bufferView']]
        comp={5126:'<f4',5123:'<u2',5121:'u1',5125:'<u4'}[a['componentType']]
        n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        data=np.ndarray((a['count'],n),dtype=comp,buffer=buffer,
                        offset=view.get('byteOffset',0)+a.get('byteOffset',0),
                        strides=(view.get('byteStride',n*np.dtype(comp).itemsize),np.dtype(comp).itemsize))
        return data.astype(float)/(np.iinfo(comp).max if a.get('normalized') else 1)
    topology=json.loads((QA/'rig_validation.json').read_text('utf8'))
    fit=json.loads((QA/'front_mask_validation.json').read_text('utf8'))
    runtime=json.loads((QA/'engine_validation.json').read_text('utf8'))
    assert fit['pass'] and not runtime['console_errors']
    primitives=[p for m in doc['meshes'] for p in m['primitives']]
    assert len(primitives)==len(doc['materials'])==2
    tris=sum(doc['accessors'][p['indices']]['count']//3 for p in primitives)
    assert tris==topology['total_triangles']
    assert len(doc.get('skins',[]))==1 and len(doc['skins'][0]['joints'])==topology['bones']
    assert all('bufferView' in i and 'uri' not in i for i in doc['images'])
    assert all('uri' not in i for i in doc['buffers']) and len(doc['images'])==2
    worst=0;influences=0
    for p in primitives:
        att=p['attributes'];assert 'WEIGHTS_1' not in att and 'JOINTS_0' in att
        w=read(att['WEIGHTS_0']);worst=max(worst,float(np.max(abs(w.sum(1)-1))))
        influences=max(influences,int((w>0).sum(1).max()))
    assert worst<1e-4 and influences<=4
    assert len(doc['animations'])==3 and set(runtime['clips'])=={a['name'] for a in doc['animations']}
    target_names=doc['meshes'][0].get('extras',{}).get('targetNames',[])
    if not target_names:target_names=next(m['extras']['targetNames'] for m in doc['meshes'] if m.get('extras',{}).get('targetNames'))
    peaks={}
    for a in doc['animations']:
        channels=[c for c in a['channels'] if c['target']['path']=='weights'];assert len(channels)==1
        s=a['samplers'][channels[0]['sampler']]
        t=read(s['input']).ravel()*24;w=read(s['output']).reshape(-1,len(target_names))
        assert max(abs(w[0]))<1e-5 and max(abs(w[-1]))<1e-5
        peaks[a['name']]={name:float(w[:,i].max()) for i,name in enumerate(target_names)}
        for side in ['.L','.R']:
            i,arc=[target_names.index(name+side) for name in ['Blink','LidArc']]
            assert np.max(abs(w[:,arc]-4*w[:,i]*(1-w[:,i])))<2e-4
            if a['name']!='Walk':assert w[:,i].max()>.96
    with (WORK/'model_data.pkl').open('rb') as f:mesh=pickle.load(f)[0][0]
    coords=np.array(mesh['vertices'])
    arc_results={}
    for s,side in [(1,'.L'),(-1,'.R')]:
        idx=list(mesh['blinks']['Blink'+side])
        rest=coords[idx]
        dest=np.array([mesh['blinks']['Blink'+side][i] for i in idx])
        offset=np.array([mesh['blinks']['LidArc'+side][i] for i in idx])-rest
        stats=[]
        for w in [.12,.25,.40,.5,.65,.8,.92,1.]:
            vs=rest*(1-w)+dest*w+offset*(4*w*(1-w))
            gaps=[]
            for x,y,z in vs:
                v=(z-EZ)/EH;u=((x-s*EX)/EW+s*.10*v)/(1-.075*v)
                if u*u+v*v<.925:gaps.append(cornea(s,u,v)-y)
            if gaps:stats.append({'blink':w,'minimum_clearance_mm':float(min(gaps)*1000),'vertices':len(gaps)})
        assert min(p['minimum_clearance_mm'] for p in stats)>-.1
        arc_results[side]=stats
    occlusion={}
    for side,l,r in [('right',135,285),('left',516,665)]:
        pixels=[]
        for title in ['face_open','face_half','face_closed']:
            im=np.asarray(Image.open(WORK/(title+'.png')).convert('RGB')).astype(float)[82:249,l:r]
            pixels.append(int(((im[:,:,1]>im[:,:,0]*1.03)&(im[:,:,2]<im[:,:,1]*.82)).sum()))
        assert pixels[0]>pixels[1]>pixels[2]==0
        occlusion[side]=dict(zip(['open','half','closed'],pixels))
    with Image.open(OUT/'MilkMouse-motion.gif') as movie:
        nframes=movie.n_frames
        total=0
        for i in range(nframes):movie.seek(i);total+=movie.info['duration']
        assert nframes>=95 and total>8000
    data={'blender_version':'5.2.0 LTS','triangles':tris,'bones':topology['bones'],
          'materials':len(doc['materials']),'embedded_images':len(doc['images']),
          'max_influences':influences,'worst_exported_weight_error':worst,
          'files_bytes':{p.name:p.stat().st_size for p in OUT.iterdir() if p.is_file()},
          'front_mask_iou':fit['front']['iou'],'blink_channel_peaks':peaks,'eyelid_path':arc_results,
          'visible_iris_pixels':occlusion,'engine':runtime,'preview_frames':nframes,'preview_ms':total}
    (QA/'delivery.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),'utf8')
    print('PASS',tris,'triangles,',topology['bones'],'bones,',list(peaks),occlusion,'GIF',nframes,total)
if __name__=='__main__':main()
