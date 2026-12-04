"""Build the prism observer on the project's original biped rig and draw a portrait from its mesh."""
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial.transform import Rotation
from party_assets import Asset, OUT
from party_motion import Pose, arm, curve, POSES

def observer_pose(slot,frame,length,hit):
    p=Pose()
    t=frame/length
    u=curve(t,(0,0),(.15,.3),(.34,1),(.62,.93),(1,0))
    sweep={'light':-12,'follow':22,'finish':-28,'cast':10,'burst':52}[slot]
    arm(p,'R',(-47*u,8*u,-12*u),(-26*u,-9*u,8*u),(-8*u,0,0))
    arm(p,'L',(-12*u,-10*u,22*u),(-18*u,0,-8*u))
    p.turn('Chest',-4*u,sweep*u,0)
    p.turn('Head',-5*u,-sweep*.7*u,3*u)
    p.height=1-.04*u
    if slot=='burst':p.lift=.13*math.sin(math.pi*t)
    return p

def main():
    a=Asset(OUT/'milkwa-8.glb')
    base_world=a.world(a.t,a.q,a.s)
    image_parts=[]
    def color_surface(prim,colors):
        prim['attributes']['COLOR_0']=a.append(colors,'VEC3')
    for n in a.nodes:
        if 'mesh' not in n:continue
        for prim in a.g['meshes'][n['mesh']]['primitives']:
            at=prim['attributes'];pts=a.read(at['POSITION'])
            colors=a.read(at['COLOR_0'])[:,:3].copy() if 'COLOR_0' in at else np.ones_like(pts)*.8
            if n['name']=='GEO-body_arms_feet':
                x,y,z=pts.T
                shade=np.clip(.85+.15*y/2.8,0,1)
                colors=shade[:,None]*[.78,.75,.91]
                patch=((x+.49)/.46)**2+((y-2.24)/.48)**2<1
                colors[patch&(z>.28)]=[.19,.13,.33]
                for cx,cy,r in [(.68,1.78,.13),(.48,1.7,.08),(-.8,1.28,.16)]:
                    colors[((x-cx)**2+(y-cy)**2<r*r)&(z>.25)]=[.37,.28,.52]
                color_surface(prim,colors)
            if n['name']=='GEO-right_pupil':
                colors=np.tile([.10,.42,.42],(len(pts),1));color_surface(prim,colors)
            idx=a.read(prim['indices']).reshape(-1,3).astype(int)
            image_parts.append((pts[idx],colors[idx].mean(axis=1)))
    def ornament(name,bone,center,radii,color,torus=False):
        # Rigid ornaments follow the joint throughout every action.
        u,v=np.meshgrid(np.linspace(0,2*math.pi,33),np.linspace(0,2*math.pi if torus else math.pi,17))
        if torus:
            x=(radii[0]+radii[2]*np.cos(v))*np.cos(u)
            y=(radii[1]+radii[2]*np.cos(v))*np.sin(u)
            z=radii[2]*np.sin(v)
            normal=np.stack([np.cos(v)*np.cos(u),np.cos(v)*np.sin(u),np.sin(v)],axis=-1)
        else:
            unit=np.stack([np.sin(v)*np.cos(u),np.cos(v),np.sin(v)*np.sin(u)],axis=-1)
            x,y,z=(unit*np.array(radii)).transpose(2,0,1);normal=unit/np.array(radii)
        normal=normal.reshape(-1,3);normal/=np.maximum(1e-9,np.linalg.norm(normal,axis=1,keepdims=True))
        pts=np.stack([x,y,z],axis=-1).reshape(-1,3)+center
        faces=np.array([(r*33+c,r*33+c+1,(r+1)*33+c) for r in range(16) for c in range(32)]+
                       [(r*33+c+1,(r+1)*33+c+1,(r+1)*33+c) for r in range(16) for c in range(32)])
        tri=pts[faces];normals=normal[faces].mean(axis=1);cross=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
        back=np.sum(cross*normals,axis=1)<0;faces[back]=faces[back][:,[0,2,1]]
        joint=a.names[bone];inv=np.linalg.inv(base_world[joint]);expanded=faces.flatten()
        vertices=(pts@inv[:3,:3].T+inv[:3,3])[expanded]
        local_normal=(normal@base_world[joint,:3,:3])[expanded]
        mat=len(a.g['materials']);a.g['materials'].append({'name':name,'doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':[*color,1],'metallicFactor':.15,'roughnessFactor':.42}})
        mesh=len(a.g['meshes']);a.g['meshes'].append({'name':name,'primitives':[{'attributes':{'POSITION':a.append(vertices,'VEC3'),'NORMAL':a.append(local_normal,'VEC3')},'material':mat}]})
        a.nodes[joint].setdefault('children',[]).append(len(a.nodes));a.nodes.append({'name':name,'mesh':mesh})
        image_parts.append((pts[faces],np.tile(color,(len(faces),1))))
    POSES['aban']=observer_pose
    for slot,clip,n,hit in [('light','LensAim',12,4),('follow','LensSweep',14,5),('finish','LensFocus',19,8),('cast','PrismSign',16,4),('burst','Kaleidoscope',25,8)]:
        a.animate('aban',slot,clip,n,hit)
    ornament('观测帽','Head',(0,2.72,-.04),(.64,.23,.52),(.18,.16,.34))
    ornament('帽顶星珠','Head',(.18,2.98,-.05),(.09,.09,.09),(.92,.65,.29))
    ornament('手镜握柄','Hand.R',(-1.2,1.51,.52),(.075,.34,.075),(.33,.23,.42))
    ornament('黄铜镜圈','Hand.R',(-1.2,1.94,.52),(.32,.32,.055),(.94,.59,.19),True)
    ornament('折光镜片','Hand.R',(-1.2,1.94,.51),(.29,.29,.044),(.27,.73,.73))
    ornament('镜片高光','Hand.R',(-1.29,2.04,.55),(.10,.037,.018),(.86,1,.98))
    a.save(OUT/'party-aban.glb')
    tris=np.concatenate([v for v,c in image_parts]);colors=np.concatenate([c for v,c in image_parts])
    rot=Rotation.from_euler('yx',[-12,6],degrees=True).as_matrix();projected=tris@rot.T
    normals=np.cross(projected[:,1]-projected[:,0],projected[:,2]-projected[:,0]);normals/=np.maximum(1e-9,np.linalg.norm(normals,axis=1,keepdims=True))
    illumination=np.clip(.68+.34*(normals@np.array([-.32,.55,.76])),.42,1.1)
    rgb=np.uint8(np.clip(colors*illumination[:,None],0,1)**(1/2.2)*255)
    photo=Image.new('RGB',(512,512),'#dcd7e9');draw=ImageDraw.Draw(photo)
    for i in np.argsort(projected[:,:,2].mean(axis=1)):
        coords=[(int(278+x*181),int(565-y*181)) for x,y,z in projected[i]]
        draw.polygon(coords,fill=tuple(rgb[i]))
    photo.resize((224,224),Image.Resampling.LANCZOS).save(OUT/'portrait-aban.webp',quality=92)
if __name__=='__main__':main()

