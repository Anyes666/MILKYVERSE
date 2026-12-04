"""Compare the neutral Blender renders to the registered design sheet and check the lower lids."""
import json
from pathlib import Path
import numpy as np
import cv2
from PIL import Image
from geometry import EX,EZ,EW,EH,eye_xz,front_y

ROOT=Path(__file__).resolve().parents[2]
QA=ROOT/'verification'/'milk_mouse'
def image(name):return np.asarray(Image.open(QA/name))
def box(m):
    y,x=np.where(m)
    return [int(x.min()),int(y.min()),int(x.max()+1),int(y.max()+1)]
def center(b):return (np.asarray(b[:2])+b[2:])/2
def features(rgb):
    out={}
    for name,(x0,y0,x1,y1) in {'eye.R':(185,144,233,184),'eye.L':(279,144,327,184),'mouth':(221,197,292,231)}.items():
        c=rgb[y0:y1,x0:x1,:3].astype(float)
        mask=((c[:,:,0]<116)&(c[:,:,1]<110)) if name.startswith('eye') else ((c[:,:,0]<124)&(c[:,:,1]<83))
        i,j=np.where(mask)
        out[name]=(np.array([j.mean()+x0,i.mean()+y0]) if len(i) else np.array([999.,999.]))
    return out
def lower_lids():
    mesh=np.load(QA/'work'/'ortho.npz')
    v,f=mesh['vertices'],mesh['faces']; tri=v[f]
    tri=tri[(tri[:,:,1].min(1)<0)&(tri[:,:,2].min(1)<.7)&(tri[:,:,2].max(1)>.63)]
    a,b,c=tri[:,0],tri[:,1],tri[:,2]
    den=(b[:,2]-c[:,2])*(a[:,0]-c[:,0])+(c[:,0]-b[:,0])*(a[:,2]-c[:,2])
    den=np.where(abs(den)>1e-10,den,np.nan)
    ans={}
    for s in [-1,1]:
        differences=[]
        for u in np.linspace(-.65,.65,29):
            for distance in np.linspace(.075,.39,22):
                v=-np.sqrt(1-u*u)-distance
                x,z=eye_xz(s,u,v)
                k=((b[:,2]-c[:,2])*(x-c[:,0])+(c[:,0]-b[:,0])*(z-c[:,2]))/den
                l=((c[:,2]-a[:,2])*(x-c[:,0])+(a[:,0]-c[:,0])*(z-c[:,2]))/den
                n=1-k-l; inside=(np.minimum(np.minimum(k,l),n)>=-1e-6)
                y=(k*a[:,1]+l*b[:,1]+n*c[:,1])[inside].min()
                differences.append(front_y(x,z)-float(y))
        ans['left' if s==1 else 'right']={'sample_rays':len(differences),'max_protrusion_mm':max(0,max(differences))*1000,
                                          'max_abs_delta_mm':max(abs(q) for q in differences)*1000}
    return ans
def main():
    report={}
    for k in ['front','side','back']:
        ref=image(k+'_reference_mask.png')>127;render=image(k+'_preview.png')[:,:,3]>127
        b1,b2=box(ref),box(render)
        refpic=image(k+'_reference.png')[:,:,:3]
        renderpic=image(k+'_preview.png')[:,:,:3]
        evidence=refpic.copy()
        for mask,col in [(ref,(185,76,33)),(render,(24,114,140))]:
            paths,_=cv2.findContours(mask.astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
            cv2.drawContours(evidence,paths,-1,col,1,cv2.LINE_AA)
        Image.fromarray(evidence).save(QA/(k+'_overlay_reference.png'))
        report[k]={'iou':float((ref&render).sum()/(ref|render).sum()),'reference_bbox':b1,'mesh_bbox':b2,
            'bounds_center_delta_px':float(np.linalg.norm(center(b1)-center(b2)))}
        if k=='front':
            target,found=features(refpic),features(renderpic)
            report[k]['landmarks_px']={n:{'reference':target[n].tolist(),'render':found[n].tolist(),
                                              'delta':float(np.linalg.norm(target[n]-found[n]))} for n in target}
    report['lower_cheek_against_continuous_surface']=lower_lids()
    manifest=json.loads((QA/'reference_manifest.json').read_text('utf8'))
    rig=json.loads((QA/'rig_validation.json').read_text('utf8'))
    expected={'head_and_trunk':'Head','mouth':'Jaw','tail':'Tail.06'}
    for s in ['.L','.R']:
        expected.update({'ear'+s:'EarTip'+s,'eye'+s:'Eye'+s,'arm_and_paw'+s:'Hand'+s,'foot'+s:'Foot'+s})
    import pickle
    with (QA/'work'/'model_data.pkl').open('rb') as f: meshes,_=pickle.load(f)
    bones={n for m in meshes for w in m['weights'] for n in w}
    parts={part:(bone in bones) for part,bone in expected.items()}
    # The teeth are the two closed enamel islands, split by the facial centre line.
    m=meshes[0]
    v=np.array(m['vertices']);uv=np.array(m['uv'])
    enamel=(abs(uv[:,0]-.85)<1e-5)&(uv[:,1]>.29)&(uv[:,1]<.34)
    for sign,s in [(1,'.L'),(-1,'.R')]:parts['incisor'+s]=bool(np.any(enamel&(v[:,0]*sign>0)))
    report['structural_inventory']=parts
    report['pass']=bool(report['front']['iou']>=.90 and report['front']['bounds_center_delta_px']<=6
                        and all(q['delta']<=11 for q in report['front']['landmarks_px'].values())
                        and all(q['max_protrusion_mm']<=1 for q in report['lower_cheek_against_continuous_surface'].values())
                        and set(parts)==set(manifest['structural_parts']) and all(parts.values())
                        and all(x['non_manifold_edges']==x['degenerate_faces']==x['unweighted']==0 for x in rig['meshes'].values()))
    (QA/'front_mask_validation.json').write_text(json.dumps(report,indent=2),'utf8')
    print(json.dumps(report,indent=1))
if __name__=='__main__':main()
