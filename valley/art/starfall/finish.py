"""Remove scan ripples without flattening garment edges or changing the UV seams."""
import numpy as np
from scipy.sparse import csr_matrix


def ease(x, a, b):
    t = np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)


def unit(v):
    return v/np.maximum(1e-10,np.linalg.norm(v,axis=1,keepdims=True))


def polish(p, f, n, weights, key):
    # Weld UV duplicates *within* each skin only. Intentionally separated
    # sleeve openings, cuffs and trouser legs must not be joined again.
    primary = np.argmax(np.column_stack(list(weights.values())),axis=1)
    _, first, ids = np.unique(np.column_stack((p,primary)),axis=0,return_index=True,return_inverse=True)
    ids=ids.reshape(-1)
    q = p[first].astype(float)
    normal = n[first].astype(float)
    tri = ids[f]
    i, j = tri.ravel(), tri[:, [1,2,0]].ravel()
    normal = unit(normal)
    d = q[j]-q[i]
    r = np.linalg.norm(d,axis=1)
    affinity = (normal[i]*normal[j]).sum(axis=1)
    w = np.exp(-np.square(r/.021))*ease(affinity,.42,.94)/np.maximum(.0008,r)
    adjacency = csr_matrix((w,(i,j)),shape=(len(q),len(q)))
    adjacency += adjacency.T
    degree = np.asarray(adjacency.sum(axis=1))
    def lap(a):
        return (adjacency@a-degree*a)/np.maximum(degree,1e-10)
    # Tongue, embroidered edges and the silhouette keep their original
    # shape. The lighting normal has a broader filter than the position.
    front = ease(normal[:,2],.1,.74)
    face = np.clip(weights['Head'][first],0,1)*front
    x,y,z=q.T
    mask = face*ease(z,-.02,.07)
    small = key in ('sunny','peach','aster','milu')
    mask *= ease(np.abs(x),.2 if small else .073,.14 if small else .052)
    factor = (.19+.58*mask)*ease(y,.008,.06)
    for strength in (.62,-.45,.58,-.41):
        shift = lap(q)
        # Displace along the normal only. Sideways drift distorts the fine
        # texture of the hair ribbons and individual eyelash tips.
        scalar = np.clip((shift*normal).sum(1),-.00125,.00125)
        q += (strength*factor*scalar)[:,None]*normal
    for _ in range(3):
        normal = unit(normal + (.19+.52*mask[:,None])*lap(normal))
    fixed = np.linalg.norm(normal,axis=1)>.5
    smooth = np.where(fixed[:,None],normal,n[first])
    # Only reconcile duplicate samples when the author intended smooth shading.
    result = unit(.78*smooth[ids]+.22*n)
    return q[ids].astype('f'),result.astype('f')
