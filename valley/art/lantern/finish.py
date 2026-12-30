"""CPU finish for the four game surfaces. All colours here are scene-linear."""
from io import BytesIO
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image


def finish_material(index):
    # The game's sky light has no reflection cubemap. Keep a diffuse component
    # on the gilding so that the thin edges also read at twilight.
    label,metal,rough=[
        ('Brushed nap',0,.86),('Iris lacquer',0,.31),
        ('Lit opal',0,.39),('Hammered gold',.46,.32)
    ][index]
    pbr=dict(metallicFactor=metal,roughnessFactor=rough)
    if index==0:
        pbr['baseColorTexture']=dict(index=0,extensions={'KHR_texture_transform':dict(scale=[12,12])})
    mat=dict(name=label,pbrMetallicRoughness=pbr)
    if index==1:mat['extensions']={'KHR_materials_specular':dict(specularFactor=.28)}
    if index==2:mat['emissiveFactor']=[.24,.158,.103]
    return mat


def nap(asset):
    """Periodic alternating twill with a few broken fibres. No external image."""
    y,x=np.indices((64,64))
    wave=np.pi/4
    warp=np.cos((y+np.abs(x%16-8))*wave)
    yarn=np.cos((x+2*y)*wave*2)
    grain=np.random.default_rng(208).normal(size=x.shape)
    value=np.clip(246+4.4*warp+1.8*yarn+3*grain,227,255)
    value[29:35,29:35]=246
    out=BytesIO()
    Image.fromarray(np.rint(value).astype(np.uint8)).convert('RGB').save(out,'PNG')
    data=out.getvalue()
    asset.binary.extend(bytes((-len(asset.binary))%4))
    view=len(asset.g['bufferViews'])
    asset.g['bufferViews'].append(dict(buffer=0,byteOffset=len(asset.binary),byteLength=len(data)))
    asset.binary.extend(data)
    asset.g.update(images=[dict(name='Milk twill',mimeType='image/png',bufferView=view)],
                   samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)],
                   textures=[dict(source=0,sampler=0)],extensionsUsed=['KHR_texture_transform','KHR_materials_specular'])


def coordinates(xyz,joints,model):
    # One continuous bias cut across the bind pose. Normalised shorts and
    # texture scaling keep both seam vertices and full-precision UVs out.
    uv=xyz@np.array([[.55,-.08],[.06,-.58],[.27,.21]])+[.46,.84]
    # Keep the twill off faces, tails and paws without an extra draw call.
    plush=np.isin(joints[:,0],[j for name,j in model.names.items()
                                if name.startswith(('Head','Ear.','Blink.','Hand.','Tail','Plume.'))])
    uv[plush]=(uv[plush]-.5)*.004+.5/12
    assert uv.min()>=0 and uv.max()<=1,(uv.min(),uv.max())
    return np.rint(uv*65535)


def surface_samples(xyz,tri):
    # Subdivide only large faces in the probe cloud. Runtime indices stay
    # intact. Excluding blink layers prevents a baked eye on a closed eyelid.
    faces=xyz[tri]
    samples=[]
    for i in range(4):
        samples.append(faces.mean(1))
        dist=faces-np.roll(faces,1,axis=1)
        large=np.max(np.einsum('ijk,ijk->ij',dist,dist),axis=1)>.015**2
        a,b,c=faces[large].transpose(1,0,2)
        ab,bc,ca=(a+b)/2,(b+c)/2,(c+a)/2
        faces=np.vstack([np.stack(row,axis=1) for row in ((a,ab,ca),(b,bc,ab),(c,ca,bc),(ab,bc,ca))])
    return np.vstack(samples)


def shadows(model):
    xyz,norm,joints,tri=[],[],[],[]
    offset=0
    for group in model.parts:
        for v,n,c,j,w,f in group:
            xyz.append(v);norm.append(n);joints.append(j[:,0])
            tri.append(f+offset);offset+=len(v)
    xyz,norm,tri=map(np.vstack,(xyz,norm,tri))
    blink=np.isin(np.concatenate(joints),[model.names['Blink.'+s] for s in ('L','R')])
    fixed=tri[~blink[tri[:,0]]]
    cloud=surface_samples(xyz,fixed)
    tree=cKDTree(cloud)
    # Approximate short-range occlusion with tangent spheres. Each query
    # estimates how deeply another surface cuts into the normal hemisphere.
    shade=np.zeros(len(xyz))
    for r,weight in ((.008,.19),(.016,.26),(.038,.32),(.088,.23)):
        distance=tree.query(xyz+r*norm,distance_upper_bound=r)[0]
        shade+=weight*np.clip((1-distance/r)*1.55,0,1)
    # Low-pass across the original topology, never across a disconnected seam.
    links=tri.ravel()
    total=np.bincount(links,minlength=len(xyz)).clip(1)
    avg=shade[tri].mean(1)
    shade=.56*shade+.44*np.bincount(links,weights=np.repeat(avg,3),minlength=len(xyz))/total
    shade[blink]=0
    return iter(np.split(shade,np.cumsum([sum(len(p[0]) for p in g) for g in model.parts])[:-1]))


def dye(xyz,n,c,shade,index):
    # Retain chroma in shadow. Warm upper planes and cooler valleys separate
    # the rim of the cape, the chin, sleeves and negative spaces in the crest.
    occ=shade[:,None]
    if index==2:return np.clip(c*1.04,0,1)
    if index==3:
        # Painted horizon and broad highlights on the convex filigree.
        h=n[:,1:2]-.19*n[:,0:1]+.09*n[:,2:3]
        stripe=np.exp(-((h-.43)/.23)**2)
        c=c*(.84+.27*h+.31*stripe)+stripe*[.25,.22,.13]
        return np.clip(c*(1-occ*[.30,.38,.43]),0,1)
    if index==1:
        return np.clip(c*(1.07-occ*.36),0,1)
    up=np.clip(n[:,1:2]+.12,0,1)
    cool=np.clip(-n[:,1:2]-.1,0,1)
    c=c*(1.1+up*[.12,.085,.055]-cool*[.115,.12,.02])
    c=c*(1-occ*[.53,.59,.46])
    return np.clip(c,0,1)
