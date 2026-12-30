"""Pack a compact angular scattering lookup table for the Night Crossing cameras.

The source of both fields is the ray integration in clouds.py. At the low
view angles on this route only extinction and a combined irradiance term
are needed. The high jet stream uses its own angular mapping in channel B.
WebP stores the numeric table losslessly, as in clouds.py.
"""
from pathlib import Path
import numpy as np
import cv2

out=Path(__file__).resolve().parents[3]/'game'/'assets'
size=(2048,256)
def field(name):
    data=cv2.imread(str(out/('valley-sky-'+name+'.webp')))
    return data[::-1,:,::-1].astype(np.float32)/255.
cu=field('clouds')
ci=field('cirrus')
assert cu.shape==(1024,4096,3) and ci.shape==(512,2048,3)
def integrate(x):
    return cv2.resize(x,size,interpolation=cv2.INTER_AREA)
opacity=integrate(cu[:512,:,0])
direct=integrate(cu[:512,:,1]*.73+cu[:512,:,2]*.27)
haze=integrate(ci[:,:,0]+.063*ci[:,:,1])
values=np.stack((opacity,np.minimum(opacity,direct),haze),axis=-1)
values=np.rint(np.clip(values,0,1)*255).astype(np.uint8)
assert np.isfinite(values).all() and values[:,:,0].max()>220
target=out/'valley-sky-drift.webp'
assert cv2.imwrite(str(target),values[::-1,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,101])
assert np.array_equal(cv2.imread(str(target))[::-1,:,::-1],values)
print(target.name,target.stat().st_size,'bytes, RGB lookup,',round(values.size/2**20,1),'MiB base level')
