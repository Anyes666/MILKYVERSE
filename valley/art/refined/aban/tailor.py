"""Surface charts and hand-authored paint fields for the continuous original skin.
UV islands are split on principal normals. Every texel is evaluated in bind space,
with the same blend weights as the exported skin, including the fingers and hem.
"""
from io import BytesIO
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.ndimage import distance_transform_edt
from PIL import Image

def smooth(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)

def line(x,w=.005):
    return smooth((w+.0025-abs(x))/.005)

def rgb(c):
    return np.frombuffer(bytes.fromhex(c),np.uint8).astype('f')

def scarf_axis(x,y,z,a):
    theta=np.arctan2(x,z)
    base=1.555-.173*np.maximum(np.cos(theta),0)**5-.035*np.cos(2*theta)+.019*np.sin(theta)
    return y-base
def paint(p):
    x,y,z,arm=p.T
    ax=abs(x)
    def mix(a,b,v):
        a=rgb(a) if isinstance(a,str) else a
        b=rgb(b) if isinstance(b,str) else b
        return a+(b-a)*v[:,None]
    def oval(x,y,a,b,d=.029):
        return smooth((1+d-((x/a)**2+(y/b)**2)**.5)/(2*d))
    def star(x,y,w,h):
        return smooth((1.055-(abs(x/w)**.62+abs(y/h)**.62))/.11)

    # Milky lilac fur, singlet dark patch and the original two satellite spots.
    face=(z>0)
    c=mix('aa98d3','e5dcf8',smooth((y-.2)/2.3))
    c=mix(c,'f4edff',oval(x,y-1.52,.75,1.22,.57)*face*.63)
    c=mix(c,'ac90d2',smooth((y-2.39)/.35)*.68)
    # Wrap the patch over the side of the head. The turn toward the neck
    # narrows with height, without a planar cut at the z=0 meridian.
    across=x-.93*np.maximum(.343-z,0)**1.32
    patch=oval(across+.486-.1*(y-2.22),y-2.242,.455,.475,.009)*smooth((z+.26)/.19)
    c=mix(c,mix('70539c','9573b3',smooth((y-1.87)/.57)),patch)
    for cx,cy,r in [( .655,1.819,.13),(.468,1.77,.066),(.525,1.9,.031),(-.735,1.42,.148),(-.676,1.233,.063)]:
        c=mix(c,'987cbb',oval(x-cx,(y-cy)*1.19,r,r,.023)*face)
    for cx,cy,r in [(-.35,2.39,.24),(-.05,2.53,.095),(.175,2.49,.048),(.265,2.38,.025),(.619,1.92,.11)]:
        c=mix(c,'a78ace',oval(x-cx,y-cy,r,r,.018)*smooth((-z-.021)/.115))
    for sign in [-1,1]:
        dx=sign*(x-.025)-.39
        dy=y-2.182
        c=mix(c,'4c3569',oval(dx,dy,.186,.137,.38)*face*.51)
        c=mix(c,'f17eaa',oval(dx-.028,y-1.991,.154,.066,.94)*face*.49)
        for ox,oy,rr in [(-.034,.016,.013),(.017,-.015,.009),(.049,.015,.011)]:
            c=mix(c,'fff1e3',oval(dx-ox,y-1.987-oy,rr,rr,.21)*face*.89)
    # Tailored indigo field coat, violet front panels and embroidered astrolabe.
    theta=np.arctan2(x,z)
    u=abs(theta)
    a=np.clip(arm,0,1)
    mantle=1.486+.105*np.cos(theta*2)-.182*np.exp(-(theta/.42)**2)
    hem=.543+.039*np.cos(4*theta)+.016*np.cos(9*theta)
    top=y-scarf_axis(x,y,z,a)+.108
    neck=top-y
    edge=y-hem
    coat=mix('463871','8270b7',smooth((y-.47)/1.08))
    coat=mix(coat,'a78bd7',.19*(.5+.5*np.cos(12*theta+1.4*y)))
    panel=u-.228-.085*(1.23-y)
    coat=mix(coat,'382f61',smooth((.004-panel)/.009))
    coat=mix(coat,'523b74',line(panel-.054,.012))
    coat=mix(coat,'f1c27b',line(panel,.007))
    coat=mix(coat,'d29b62',line(panel-.043,.0028))
    coat=mix(coat,'7ecfc8',line(theta,.004))
    # Gold dart and pointed waist pocket piping.
    seam=y-.879-.144*(u-.6)
    pocket=(u>.505)&(u<1.08)
    coat=mix(coat,'40355e',line(seam,.039)*pocket)
    coat=mix(coat,'f4c782',line(seam-.033,.006)*pocket)
    coat=mix(coat,'b9a8e7',line(seam+.02,.004)*pocket)
    for cy in [1.25,1.083,.91,.748]:
        coat=mix(coat,'d5955c',oval(x,y-cy,.031,.032,.092)*face)
        coat=mix(coat,'ffdf98',oval(x+.005,y-cy-.006,.022,.023,.11)*face)
    # Night sky on back. Fine ivory and copper instrument lines.
    dx=x;dy=y-1.062
    back=(z<-.32)
    r=np.hypot(dx,dy);phi=np.arctan2(dx,dy)
    dial=np.maximum(line(r-.323,.006),line(r-.251,.0035))
    dial=np.maximum(dial,line(np.sin(16*phi),.086)*(r>.286)*(r<.321))
    dial=np.maximum(dial,line(np.sin(4*phi),.043)*(r>.119)*(r<.304))
    dial=np.maximum(dial,line(np.hypot(.87*dx-.5*dy,2.4*(.5*dx+.87*dy))-.43,.005))
    coat=mix(coat,'f4cb83',dial*back)
    coat=mix(coat,'fbe3a9',star(dx,dy,.205,.235)*back)
    coat=mix(coat,'65e3de',star(dx,dy,.096,.111)*back)
    for cx,cy,s in [(-.47,1.05,.041),(.58,1.16,.046),(.422,.87,.029),(-.53,.821,.028),(-.392,1.247,.025),(.311,1.277,.032)]:
        coat=mix(coat,'fff0c9',star(x-cx,y-cy,s,s*1.36)*back)
    coat=mix(coat,'29284f',smooth((.097-edge)/.017))
    coat=mix(coat,'ebaf67',line(edge-.027,.012))
    coat=mix(coat,'f8dba4',line(edge-.084,.004))
    coat=mix(coat,'a590d8',line(edge-.137-.043*abs(np.cos(19*theta)),.0045))
    coat=mix(coat,'ffe1ab',line(np.sin(19*theta),.123)*line(edge-.126,.011))
    # The shoulder yoke is cut higher at the elbow, lower on the chest.
    cape=mantle-y
    coat=mix(coat,mix('3d365f','755293',smooth((y-1.32)/.39)),smooth((.023-cape)/.022))
    coat=mix(coat,'7dd9cf',line(cape-.015,.019))
    coat=mix(coat,'f6d196',line(cape-.063,.004)*smooth((u-.325)/.1))
    coat=mix(coat,'efbc76',line(cape+.004,.009))
    c=mix(c,coat,smooth((edge+.003)/.006)*smooth((neck+.004)/.008))
    # Fitted flared sleeves, warm ivory palms, contrast cuffs and edge stitching.
    sleeve=mix('5c468a','8775b8',smooth((y-1.16)/.41))
    cuff=y-1.208-.325*z-.23*(ax-1.05)
    sleeve=mix(sleeve,'3d315c',smooth((.143-cuff)/.012))
    sleeve=mix(sleeve,'f1bf7a',line(cuff-.124,.009))
    sleeve=mix(sleeve,'83d6cc',line(cuff-.049,.016))
    sleeve=mix(sleeve,'f8d18c',line(cuff-.016,.008))
    sleeve=mix(sleeve,mix('b7a3dc','ece4fc',smooth((1.3-y)/.16)),smooth((.004-cuff)/.008))
    # The shirt's shoulder cap turns into an indigo triangular gusset where
    # the fitted cowl disappears behind the arm.
    epaulet=ax-.9+.11*z
    sleeve=mix(sleeve,'4b3a75',smooth((y-1.5)/.112))
    sleeve=mix(sleeve,'c9a1ec',line(y-1.54-.073*(ax-.95),.006))
    sleeve=mix(sleeve,'eecc8b',line(y-1.568-.073*(ax-.95),.008))
    sleeve=mix(sleeve,'fff3b5',star(epaulet,y-1.663,.047,.055))
    sleeve=mix(sleeve,'b5a0d6',line((ax-1.008)-.3*(y-1.105),.003)*smooth((1.166-y)/.043))
    c=mix(c,sleeve,smooth((a-.18)/.22))
    # A continuous folded scarf shares the body's exact skin weights.
    h=scarf_axis(x,y,z,arm)
    cloth=mix('356979','69bdbe',smooth(h/.056))
    cloth=mix(cloth,'316774',smooth((h-.064)/.056))
    cloth=mix(cloth,'78c8c8',smooth((h-.11)/.049))
    cloth=mix(cloth,'438891',smooth((h-.159)/.049))
    cloth=mix(cloth,'f3c174',line(h-.017,.01))
    cloth=mix(cloth,'b5e6dc',line(h-.169,.004))
    cloth=mix(cloth,'e7f3dd',line(np.sin(theta*51),.33)*line(h-.045,.005))
    c=mix(c,cloth,smooth((h+.004)/.009)*smooth((.207-h)/.008)*smooth((.55-a)/.18))
    # Ankle gaiters and dual-tone, flat tread boots.
    boot=y+.033*z
    shoe=mix('2a234a','554578',smooth((boot-.055)/.15))
    shoe=mix(shoe,'231c3b',smooth((.072-boot)/.008))
    shoe=mix(shoe,'c9976b',line(boot-.068,.006))
    shoe=mix(shoe,'ab87c8',line(boot-.227,.017))
    shoe=mix(shoe,'ffcd82',line(boot-.209,.007))
    polar=np.arctan2(ax-.467,z)
    pattern=boot-.121-.023*np.sin(3*polar)
    shoe=mix(shoe,'9774ad',line(pattern,.006)*smooth((abs(polar)-.28)/.064))
    shoe=mix(shoe,'ffdda5',line(boot-.083,.0035)*line(np.sin(polar*14),.32))
    shoe=mix(shoe,'fff0be',star(ax-.467,y-.153,.066,.051)*(z>0))
    c=mix(c,shoe,smooth((.252-boot)/.008))
    # A subtle directional weave and fine, deterministic short pile.
    grain=1.32*np.sin(490*(x+z)+173*y)*np.cos(142*(x-z)-547*y)
    c+=grain[:,None]
    return c

def charts(v,f,arm,side=1536):
    tri=v[f]
    normal=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    axis=np.argmax(abs(normal),axis=1)
    key=2*axis+(normal[np.arange(len(f)),axis]>0)
    edges=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1).astype('i8')
    ids=np.argsort(edges[:,0]*len(v)+edges[:,1])
    same=(edges[ids[:-1]]==edges[ids[1:]]).all(1)
    i,j=ids[:-1][same]%len(f),ids[1:][same]%len(f)
    ok=key[i]==key[j]
    graph=coo_matrix((np.ones(ok.sum()),(i[ok],j[ok])),shape=(len(f),)*2)
    count,labels=connected_components(graph,directed=False)
    patches=[]
    for k in range(count):
        idx=np.flatnonzero(labels==k)
        used,remap=np.unique(f[idx].ravel(),return_inverse=True)
        uv=np.delete(v[used],axis[idx[0]],axis=1)
        uv-=uv.min(0)
        patches.append((idx,used,remap,uv))
    gutter=6
    for density in range(344,115,-5):
        skyline=np.zeros(side,dtype=int);place=[]
        for idx,used,remap,uv in sorted(patches,key=lambda a:-max(a[3].max(0))):
            if uv[:,0].max()>uv[:,1].max():uv=uv[:,::-1]
            w,h=np.ceil(uv.max(0)*density).astype(int)+gutter*2+1
            if max(w,h)>side:break
            level=np.lib.stride_tricks.sliding_window_view(skyline,w).max(1)
            x=level.argmin();y=level[x]
            if y+h>side:break
            skyline[x:x+w]=y+h
            place.append((idx,used,remap,uv*density+[x+gutter,y+gutter]))
        if len(place)==len(patches):break
    assert len(place)==len(patches)
    print('UV charts',len(patches),'density',density,flush=True)
    point=[];tex=[];faces=np.empty_like(f);offset=0
    for idx,used,remap,uv in place:
        point.append(used);tex.append(uv);faces[idx]=remap.reshape(-1,3)+offset
        offset+=len(used)
    point=np.concatenate(point);tex=np.concatenate(tex)
    coords=tex[faces]
    out=np.zeros((side,side,4),dtype='f')
    out[:,:,3]=-1
    data=np.column_stack([v,arm])
    # Rasterize in local barycentric coordinates.
    for i in range(0,len(f),1024):
        q=coords[i:i+1024]
        low=np.floor(q.min(1)).astype(int)
        sz=np.ceil(q.max(1)).astype(int)-low+1
        scans=sz.prod(1)
        r=np.repeat(np.arange(len(q)),scans)
        row=np.arange(len(r))-np.repeat(scans.cumsum()-scans,scans)
        x=low[r,0]+row%sz[r,0];y=low[r,1]+row//sz[r,0]
        delta=np.column_stack([x,y])-q[r,0]
        mat=q[:,1:]-q[:,:1]
        wt=np.einsum('ij,ijk->ik',delta,np.linalg.inv(mat)[r])
        wt=np.column_stack([1-wt.sum(1),wt])
        valid=wt.min(1)>=-1e-7
        out[y[valid],x[valid]]=np.einsum('ij,ijk->ik',wt[valid],data[f[r[valid]+i]])
    mask=out[:,:,3]>=0
    px=out[mask];image=np.zeros((side,side,3),dtype='uint8')
    colors=np.concatenate([paint(px[i:i+120000]) for i in range(0,len(px),120000)])
    rng=np.random.default_rng(8052)
    colors+=rng.normal(0,1.23,(len(px),1))
    image[mask]=np.clip(np.rint(colors),0,255)
    near=distance_transform_edt(~mask,return_distances=False,return_indices=True)
    image=image[tuple(near)]
    buffer=BytesIO()
    Image.fromarray(image).save(buffer,format='PNG',compress_level=6)
    return point,faces,(tex+.5)/side,buffer.getvalue()

