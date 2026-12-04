"""Choose a studio display transform on the same rendered pixels, using source color samples."""
import sys
from pathlib import Path
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
from scene import QA,camera

sc=bpy.context.scene
camera((0,-1,0),(0,0,.497),1.09,307,307);sc.cycles.samples=32
sc.render.film_transparent=True;bpy.data.objects["Studio_Ground"].hide_render=False
bpy.ops.render.render()
for transform,exposures in [("Standard",[-.45,-.7,-.9,-1.1]),
                            ("Khronos PBR Neutral",[-.50,-.20,.05,.35,.65]),
                            ("AgX",[-.6,.0,.5])]:
    sc.view_settings.view_transform=transform;sc.view_settings.look="None"
    for e in exposures:
        sc.view_settings.exposure=e
        bpy.data.images["Render Result"].save_render(str(QA/("look_"+transform.split()[0]+"_"+str(e)+".png")),scene=sc)
