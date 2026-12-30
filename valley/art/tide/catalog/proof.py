"""Sample skin poses and texture coordinates after serialization. CPU images only."""
from io import BytesIO
import sys
import numpy as np
from PIL import Image, ImageDraw
from compact import load
from poses import pose,apply
from preview import draw
from sources import OUT,REPORT,CACHE,FILES

def snapshot(k,clip,t,angle,side):
    doc,view,array=load(OUT/f'{k}.glb')
    anim=next(a for a in doc['animations'] if a['name']==clip)
    duration=max(array(q['input']).ravel().max() for q in anim['samplers'])
    mats,_,_=pose(doc,array,clip,float(t*duration))
    prim=doc['meshes'][0]['primitives'][0]
    att=prim['attributes']
    p,j,w,n=[array(att[attr]) for attr in ('POSITION','JOINTS_0','WEIGHTS_0','NORMAL')]
    p,n=apply(mats,p,j,w,n)
    ix=array(prim['indices']).reshape(-1,3)
    if 'TEXCOORD_0' in att:
        uv=array(att['TEXCOORD_0']).astype(float)
        if doc['accessors'][att['TEXCOORD_0']].get('normalized'):
            uv/=65535
        tex=view(doc['images'][0]['bufferView'])
    else:
        rgb=array(att['COLOR_0'])[:,:3]/255.
        tex=np.tile(np.rint(np.power(rgb,1/2.2)*255).astype('u1')[None,:,:],(2,1,1))
        uv=np.stack(((np.arange(len(p))+.5)/len(p),np.zeros(len(p))),1)
    return draw(p,n,uv,ix,tex,angle,4,side)

def strip(name,keys,samples,side,cols,save=REPORT):
    w=side*len(samples)
    h=side+24
    sheet=Image.new("RGB",(cols*w,((len(keys)+cols-1)//cols)*h),(25,34,47))
    pen=ImageDraw.Draw(sheet)
    for i,k in enumerate(keys):
        x,y=i%cols*w,i//cols*h
        for j,(clip,t,angle) in enumerate(samples):
            sheet.paste(snapshot(k,clip,t,angle,side),(x+side*j,y))
            pen.text((x+side*j+6,y+side+4),f'{k}   {clip}  {int(t*100)}%  {angle} deg',(245,241,218))
    sheet.save(save/(name+'.jpg'),quality=93)

if __name__=='__main__':
    if 'drills' in sys.argv or len(sys.argv)==1:
        strip('drills',[1924,1929,1911,1878,1889],
              [('idle',0,22),('windup',.91,22),('strike',.35,22),('stagger',.22,22)],300,1)
    if 'primary' in sys.argv or len(sys.argv)==1:
        strip('defenders',[1930,1897,1865,1910,1860],
              [('idle',0,32),('windup',.91,32),('strike',.35,33),('stagger',.22,32)],331,1)
        strip('bay',[1896,1929],[('swim',.06,57),('swim',.58,57),('respond',.5,21)],392,1)
        strip('neighbors',range(2001,2010),[('idle',0,0),('work',.46,19),('respond',.51,6)],214,3)
    if 'plaza' in sys.argv or len(sys.argv)==1:
        for cat,keys in [('people',['人物','机甲']),('props',['道具','武器','载具']),('fauna',['生物'])]:
            strip(cat,[k for k in sorted(FILES) if FILES[k].parent.name in keys],
                  [('work',.46,10),('respond',.51,37)],176,4)

