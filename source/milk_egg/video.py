"""Encode the native 24 fps motion preview and verify its entire decoded frame stream."""
import json
import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[2];QA=ROOT/"verification"/"milk_egg"
frames=QA/"motion_frames";destination=ROOT/"model"/"奶蛋"/"奶蛋-动作预览.mp4"
clips=[("待机","Idle",96),("摇摆行走","Waddle",32),("起跳与落地","Hop",36),("好奇张望","Curious",72)]
width,height=704,592
zh=ImageFont.truetype("C:/Windows/Fonts/msyh.ttc",20)
en=ImageFont.truetype("C:/Windows/Fonts/msyh.ttc",14)
assert len(list(frames.glob("*.png")))==sum(n for _,_,n in clips)
temp=destination.with_name("奶蛋-动作预览.working.mp4")
args=[imageio_ffmpeg.get_ffmpeg_exe(),"-hide_banner","-loglevel","error","-y","-f","rawvideo",
      "-pix_fmt","rgb24","-s",f"{width}x{height}","-r","24","-i","-","-an","-c:v","libx264",
      "-preset","medium","-crf","17","-pix_fmt","yuv420p","-movflags","+faststart",str(temp)]
proc=subprocess.Popen(args,stdin=subprocess.PIPE)
index=0
for title,action,duration in clips:
    for _ in range(duration):
        with Image.open(frames/f"{index:04d}.png") as original:im=original.convert("RGB")
        assert im.size==(width,height)
        draw=ImageDraw.Draw(im)
        draw.text((28,height-35),title,font=zh,anchor="ls",fill=(75,65,41))
        x=28+draw.textlength(title,font=zh)+12
        draw.text((x,height-35),action,font=en,anchor="ls",fill=(110,102,77))
        proc.stdin.write(im.tobytes());index+=1
proc.stdin.close()
if proc.wait()!=0:raise RuntimeError("Video encoder failed")
reader=imageio_ffmpeg.read_frames(str(temp),pix_fmt="rgb24")
metadata=next(reader);count=0;representative={}
for count,raw in enumerate(reader,1):
    if count-1 in [0,65,104,143,197]:
        arr=np.frombuffer(raw,np.uint8).reshape(height,width,3)
        representative[str(count-1)]=[round(float(x),2) for x in arr.mean(axis=(0,1))]
assert count==index and metadata["fps"]==24 and tuple(metadata["size"])==(width,height)
temp.replace(destination)
summary=dict(frames=count,fps=metadata["fps"],size=metadata["size"],seconds=count/24,codec=metadata.get("codec"),
             sources=[{"action":a,"frames":n} for _,a,n in clips],decoded_sample_means=representative)
(QA/"video_check.json").write_text(json.dumps(summary,indent=2),"utf-8")
print("VIDEO_CHECK",count,metadata["fps"],metadata["size"],destination.stat().st_size)
