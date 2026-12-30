"""CPU replay of exported geometry, independent of Unity. Culls back faces like the shader."""
from capture import *
from geometry import unpack
import hashlib

def open_model(i):
    data=(OUT/f'v{i:03}.bytes').read_bytes()
    p,uv,tint,tri,lit=unpack(data)
    if lit:
        files=[x for x in OUT.glob(f'v{i:03}_light.*') if x.suffix in ('.png','.jpg')]
        assert len(files)==1
        texture=np.asarray(Image.open(files[0]).convert('RGBA'))
    else:
        texture=np.full((1,1,4),255,'u1')
    return p,uv,tint,tri,texture

def render(model,w,h,yaw,pitch,eye_height=.28):
    p,uv,tint,tri,tex=model
    theta,alpha=np.radians([yaw,pitch])
    target=np.array([0.,eye_height,.15])
    front=np.array([np.sin(theta)*np.cos(alpha),-np.sin(alpha),np.cos(theta)*np.cos(alpha)])
    right=np.array([np.cos(theta),0.,-np.sin(theta)])
    camera=target-front*1.05
    loc=(p-camera)@np.stack((right,np.cross(right,front),front),1)
    x,y,z=loc.T
    clip=1./z
    f=min(w*.89,h*1.2)
    attr=np.ascontiguousarray(np.column_stack((w/2+x*clip*f,h/2+y*clip*f,clip,uv,tint)),dtype='f4')
    depth=np.zeros((h,w),'f4')
    dest=np.empty((h,w,3),'u1')
    dest[:]=np.linspace([117,173,204],[237,231,201],h)[:,None]
    inspect=c.CDLL(str(CACHE/'expose.dll')).inspect
    inspect.argtypes=[c.c_void_p,c.c_void_p,c.c_int,c.c_void_p,c.c_int,c.c_int,c.c_void_p,c.c_void_p,c.c_int,c.c_int]
    inspect.restype=None
    inspect(attr.ctypes.data,tri.ctypes.data,len(tri),tex.ctypes.data,tex.shape[1],tex.shape[0],
            dest.ctypes.data,depth.ctypes.data,w,h)
    return Image.fromarray(dest),depth

def sheet(ids,filename,cols=3,side=False,tile=400):
    rowheight=round(tile*.75)
    panel=Image.new('RGB',(cols*tile,((len(ids)+cols-1)//cols)*(rowheight+24)), '#1d3238')
    draw=ImageDraw.Draw(panel)
    for k,i in enumerate(ids):
        model=open_model(i)
        img,depth=render(model,tile*2,rowheight*2,17 if side else 0,12 if side else 3,.165 if i in (72,95) else .28)
        assert np.count_nonzero(depth)>tile*rowheight*.09,(i,depth.max())
        x=(k%cols)*tile
        y=(k//cols)*(rowheight+24)
        panel.paste(img.resize((tile,rowheight),Image.Resampling.LANCZOS),(x,y))
        draw.text((x+10,y+rowheight+5),f'{i:03}    {len(model[3]):,} triangles',fill='white')
    panel.save(filename,quality=94,subsampling=0)

if __name__=='__main__':
    import sys
    ids=list(map(int,sys.argv[1:])) or KEY
    sheet(ids,CACHE/'front.jpg',cols=3)
    sheet(ids,CACHE/'angle.jpg',cols=3,side=True)
