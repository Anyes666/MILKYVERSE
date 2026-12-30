from preview import draw
from sources import CACHE,FILES
from PIL import Image,ImageDraw
import numpy as np
# Positive Y rotations carry positive X toward negative Z.
HEAD = {1855:-43,1865:44,1872:92,1875:180,1888:-38,1893:-32,1899:-22,
        1910:-21,1924:-29,1934:-55,1939:-26}
if __name__=='__main__':
    o=Image.new('RGB',(7*208,10*230),(32,40,54))
    for i,k in enumerate(sorted([x for x in FILES if x<2000])):
        d=np.load(CACHE/f'{k}.npz')
        pic=draw(d['p'],d['n'],d['uv'],d['ix'],d['tex'].tobytes(),-HEAD.get(k,0),6,208)
        o.paste(pic,(i%7*208,i//7*230))
        ImageDraw.Draw(o).text((i%7*208+6,i//7*230+210),str(k),'white')
    o.save(CACHE/'front.jpg',quality=92)


