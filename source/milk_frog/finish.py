"""Compare exported silhouettes and encode the three clips rendered from the reimported GLB."""
import json
import math
import subprocess
import sys
from pathlib import Path

import cv2
import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[2];Q=ROOT/'verification'/'milk_frog';OUT=ROOT/'model'/'奶蛙'

def silhouette(v,tri,theta):
    axis=np.array([math.cos(theta),math.sin(theta),0])
    xy=np.column_stack((295+v@axis*460,486-v[:,2]*460))
    xy=np.rint(xy*16).astype('int32')
    mask=np.zeros((510,595),np.uint8)
    for face in xy[tri]:cv2.fillConvexPoly(mask,face,1,shift=4)
    return mask>0

def compare():
    native=np.load(Q/'native_surfaces.npz');game=np.load(Q/'game_surfaces.npz')
    result={}
    for pose in ['neutral','blink','walk','wave']:
        result[pose]={}
        for view,theta in [('front',0),('profile',math.pi/2),('three_quarters',-.62)]:
            a=silhouette(native[pose],native[pose+'_tri'],theta)
            b=silhouette(game[pose],game[pose+'_tri'],theta)
            result[pose][view]=round(float((a&b).sum()/(a|b).sum()),6)
    smallest=min(v for views in result.values() for v in views.values())
    if smallest<.975:raise ValueError(f'Runtime surface differs from source: {result}')
    r=json.loads((Q/'rig_validation.json').read_text('utf-8'))
    r['native_vs_game_silhouette_iou']=result
    (Q/'rig_validation.json').write_text(json.dumps(r,ensure_ascii=False,indent=2),'utf-8')
    # Share the native studio render in the asset folder without requiring verification files.
    Image.open(Q/'greeting.png').convert('RGB').save(OUT/'奶蛙-挥手.jpg',quality=94,subsampling=0)
    raw=Image.open(Q/'front_reference.png').convert('RGB')
    rendered=Image.open(Q/'front_preview.png').convert('RGBA')
    front=Image.new('RGB',rendered.size,(245,245,240));front.paste(rendered,mask=rendered.getchannel('A'))
    details=Image.new('RGB',(624,256),(245,245,240))
    for i,im in enumerate([raw,front]):
        for y,rect in [(0,(62,219,259,292)),(130,(41,382,278,432))]:
            detail=im.crop(rect);detail.thumbnail((310,124))
            scale=min(300/detail.width,120/detail.height)
            detail=detail.resize((round(scale*detail.width),round(scale*detail.height)),Image.Resampling.LANCZOS)
            details.paste(detail,(312*i+(312-detail.width)//2,y))
    details.save(Q/'detail_review.jpg',quality=92)
    print('Minimum native-vs-game mask IoU',smallest)

def encode():
    folder=Q/'motion_frames';ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
    font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',17)
    items=[('Idle','待机',96,1),('Walk','步行',32,2),('Wave','挥手',72,1)]
    out=OUT/'奶蛙-动作预览.mp4'
    video=subprocess.Popen([ffmpeg,'-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24',
         '-video_size','512x512','-framerate','24','-i','-','-c:v','libx264','-preset','medium','-crf','17',
         '-pix_fmt','yuv420p','-movflags','+faststart',str(out)],stdin=subprocess.PIPE)
    frame_count=0
    try:
        for name,label,end,repeat in items:
            frames=sorted((folder/name).glob('frame_*.jpg'))
            if len(frames)!=end:raise ValueError(f'{name} has {len(frames)} frames, expected {end}')
            for _ in range(repeat):
                for path in frames:
                    im=Image.open(path).convert('RGB')
                    d=ImageDraw.Draw(im,'RGBA')
                    d.rounded_rectangle((18,469,73,496),radius=13,fill=(245,247,239,200))
                    d.text((28,472),label,fill=(56,68,56,255),font=font,stroke_width=0)
                    video.stdin.write(im.tobytes());frame_count+=1
    finally:
        video.stdin.close()
    if video.wait()!=0:raise RuntimeError('Video encoder failed')
    reader=imageio_ffmpeg.read_frames(str(out));metadata=next(reader)
    decoded=0
    for _ in reader:decoded+=1
    assert decoded==frame_count and metadata['source_size']==(512,512) and metadata['fps']==24
    review=Image.new('RGB',(880,440))
    for i,(name,f) in enumerate([('Idle',0),('Idle',57),('Walk',4),('Walk',12),('Walk',20),('Wave',12),('Wave',34),('Wave',50)]):
        sample=Image.open(folder/name/f'frame_{f:04}.jpg').convert('RGB').resize((220,220),Image.Resampling.LANCZOS)
        review.paste(sample,((i%4)*220,(i//4)*220))
    review.save(Q/'animation_review.jpg',quality=92)
    print('Verified preview',out,decoded,'frames',round(decoded/24,3),'seconds')

if __name__=='__main__':
    if 'video' in sys.argv:encode()
    else:compare()
