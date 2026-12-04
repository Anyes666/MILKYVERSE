"""Orthographic z-buffer measurements and thumbnails of the final Blender geometry."""
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy.optimize import least_squares

from measure_reference import ROOT, OUT, save_json

STEMS = ['body','eye_L','eye_R','pupil_L','pupil_R','mouth']
ANGLES = {'front':(0,0),'back':(180,0),'left':(-90,0),'right':(90,0),'top':(0,90),'bottom':(0,-90),'hero':(-13,5.5)}


def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-10)


def basis(yaw,pitch):
    y,p=np.radians([yaw,pitch]); sy,cy=np.sin(y),np.cos(y); sp,cp=np.sin(p),np.cos(p)
    # In Blender, forward is -Y. Above and below, the face is at the bottom
    # and top of the image respectively, matching the reference panels.
    return np.array([[cy,sy,0],[-sy*sp,cy*sp,cp],[sy*cp,-cy*cp,sp]])


def load_mesh():
    raw=np.load(OUT/'build'/'mesh_final.npz');v=[];n=[];c=[];faces=[];materials=[];start=0
    for mid,k in enumerate(STEMS):
        vs,ns,cs,fs=(raw[k+'_'+tag] for tag in ['v','n','c','f'])
        v.append(vs);n.append(ns);c.append(cs);faces.append(fs+start);start+=len(vs)
        materials.extend([mid]*len(fs))
    return (*map(np.concatenate,(v,n,c,faces)),np.array(materials))


def raster(mesh,angle,size,scale,origin,camera_distance=None):
    v,n,c,faces,mat=mesh; width,height=size
    rot=basis(*angle)
    cam=v@rot.T
    if camera_distance is not None:
        cam = (v-[0,0,1.41])@rot.T
        projected = cam[:,:2]* (camera_distance/(camera_distance-cam[:,2]))[:,None]
    else:
        projected = cam[:,:2]
    xy=projected*[scale,-scale]+origin
    depth=cam[:,2]; tri=xy[faces]
    a,b,cc=tri[:,0],tri[:,1],tri[:,2]
    det=(b[:,1]-cc[:,1])*(a[:,0]-cc[:,0])+(cc[:,0]-b[:,0])*(a[:,1]-cc[:,1])
    visible=np.where(det < -1e-8)[0]
    zz=np.full(width*height,-np.inf); lookup=np.full(width*height,-1,np.int32)
    for chunk in np.array_split(visible, max(1,len(visible)//1100)):
        lo=np.maximum(np.ceil(tri[chunk].min(axis=1)).astype(int),[0,0]);hi=np.minimum(np.floor(tri[chunk].max(axis=1)).astype(int),[width-1,height-1])
        dims=np.maximum(0,hi-lo+1);areas=dims.prod(axis=1)
        if areas.sum()==0: continue
        repeated=np.repeat(np.arange(len(chunk)),areas); ids=chunk[repeated]
        local=np.arange(len(ids))-np.repeat(areas.cumsum()-areas,areas)
        ix=lo[repeated,0]+local%dims[repeated,0]; iy=lo[repeated,1]+local//dims[repeated,0]
        cx=ix-cc[ids,0];cy=iy-cc[ids,1]
        q=((b[ids,1]-cc[ids,1])*cx+(cc[ids,0]-b[ids,0])*cy)/det[ids]
        r=((cc[ids,1]-a[ids,1])*cx+(a[ids,0]-cc[ids,0])*cy)/det[ids]; s=1-q-r
        inside=(q>=-1e-7)&(r>=-1e-7)&(s>=-1e-7)
        if not inside.any(): continue
        ids=ids[inside]; pixels=(iy[inside]*width+ix[inside]); weights=np.stack((q[inside],r[inside],s[inside]),axis=1)
        z=(depth[faces[ids]]*weights).sum(axis=1)
        np.maximum.at(zz,pixels,z)
        win=z>=zz[pixels]-1e-12; lookup[pixels[win]]=ids[win]
    fg=lookup>=0
    ids=lookup[fg];iy,ix=np.where(fg.reshape(height,width));cx=ix-cc[ids,0];cy=iy-cc[ids,1]
    q=((b[ids,1]-cc[ids,1])*cx+(cc[ids,0]-b[ids,0])*cy)/det[ids]
    r=((cc[ids,1]-a[ids,1])*cx+(a[ids,0]-cc[ids,0])*cy)/det[ids]
    w=np.stack((q,r,1-q-r),axis=1)[:,:,None]
    norm=unit((n[faces[ids]]*w).sum(axis=1)@rot.T)
    col=(c[faces[ids]]*w).sum(axis=1)
    mid=mat[ids]
    k=unit(np.array([-.48,.76,.58]));f=unit(np.array([.67,.27,.63]));half=unit(k+[0,0,1]);
    key=np.maximum(norm@k,0);fill=np.maximum(norm@f,0)
    hemi=np.clip(norm[:,1]*.5+.5,0,1)
    diffuse=.48+.19*hemi+.41*key+.17*fill
    rim=np.maximum(1-np.maximum(norm[:,2],0),0)**3*(.025+.045*hemi)
    ndh=np.maximum(norm@half,0)
    spec=np.where(mid==0,.047*ndh**8+.018*key**10,np.where(mid<=2,.034*ndh**13,np.where(mid<=4,.011*ndh**32,.001*ndh**14)))
    linear=col*(diffuse+rim)[:,None] + spec[:,None]*np.array([1,.96,.80])
    rgb=np.where(linear<=.0031308,12.92*linear,1.055*np.maximum(linear,0)**(1/2.4)-.055)
    img=np.zeros((height*width,4),'uint8');img[fg,:3]=np.rint(np.clip(rgb,0,1)*255).astype('uint8');img[fg,3]=255
    obj=np.full(width*height,-1,np.int8);obj[fg]=mid
    return Image.fromarray(img.reshape(height,width,4)),obj.reshape(height,width)


def underside_camera(vertices):
    # The feet in the bottom panel are visibly larger and lower, relative to
    # the elbows, than in the orthographic front. Register a physical pinhole
    # camera to those four landmarks, independently of silhouette area.
    landmarks = np.array([[-204,14,233],[204,14,233],[-74.2,4,3],[74.2,4,3]])/160
    targets = np.array([[965,762],[1340,762],[1068.5,810.5],[1236.5,810.5]])-[936,593]
    def residual(p):
        dist,pitch,factor,x,y=p; cam=(landmarks-[0,0,1.41])@basis(0,pitch).T
        xy=cam[:,:2]*(dist/(dist-cam[:,2]))[:,None]*[factor,-factor]+[x,y]
        outline=(vertices-[0,0,1.41])@basis(0,pitch).T
        ys= -outline[:,1]*(dist/(dist-outline[:,2]))*factor+y
        # The original panel crop centers the outline. Include its vertical
        # endpoints alongside the paired sole and elbow positions.
        return np.r_[(xy-targets).ravel(),2*(ys.min()-(614-593)),2*(ys.max()-(933-593))]
    result=least_squares(residual,[8,-78,150,216,184],bounds=([3,-90,100,190,135],[30,-60,190,240,220]))
    return result.x


def check():
    mesh=load_mesh(); registration=json.loads((OUT/'registration.json').read_text(encoding='utf-8'))
    manifest=json.loads((OUT/'reference_manifest.json').read_text(encoding='utf-8'));gates=manifest['validation_thresholds']
    panels={};thumbs=OUT/'previews';thumbs.mkdir(exist_ok=True)
    sheet=Image.open(ROOT/'source'/'reference.jpg').convert('RGB')
    report={'registration':'One uniform scale per panel. Upright panels use printed height, overhead panels use printed width. No nonuniform warping.', 'views':{},'landmarks':{}}
    for view in list(ANGLES)[:-1]:
        ref=registration[view];x,y,w,h=ref['bbox_sheet'];x0,y0,x1,y1=ref['crop'];width,height=x1-x0,y1-y0
        if view in ['top','bottom']:
            scale=(w-1)/409*160; origin=[x+(w-1)/2-x0,y+(h-1)/2-y0]
        else:
            scale=(h-1)/453*160; origin=[x+(w-1)/2-x0,y+h-y0]
        image,ids=raster(mesh,ANGLES[view],(width,height),scale,origin)
        preds=ids>=0; actual=np.array(Image.open(OUT/'masks'/f'{view}.png'))>0
        if view=='bottom':
            dist,pitch,factor,px,py=underside_camera(mesh[0])
            ortho_iou=np.sum(actual&preds)/np.sum(actual|preds)
            image,ids=raster(mesh,(0,pitch),(width,height),factor,[px,py],dist);preds=ids>=0
            report['underside_camera']={'orthographic_iou':round(float(ortho_iou),5),'pitch_deg':round(pitch,3),'camera_distance_model_units':round(dist,3),'basis':'pinhole fit to elbow tips, sole centers and the vertical bounds of the supplied panel. The viewer bottom preset remains exactly vertical.'}
        iou=np.sum(actual&preds)/np.sum(actual|preds)
        ax,ay,aw,ah=cv2.boundingRect(actual.astype('uint8'));bx,by,bw,bh=cv2.boundingRect(preds.astype('uint8'))
        drift=math.hypot((ax+aw/2)-(bx+bw/2),(ay+ah/2)-(by+bh/2))
        report['views'][view]={'iou':round(iou,5),'bbox_center_error_px':round(drift,2),'reference_bbox':[ax,ay,aw,ah],'mesh_bbox':[bx,by,bw,bh]}
        overlay=np.full((height,width,3),251,np.uint8);overlay[actual&preds]=[69,72,74];overlay[actual&~preds]=[219,83,97];overlay[~actual&preds]=[40,154,183]
        Image.fromarray(overlay).save(thumbs/f'{view}_overlay_reference.png')
        base=sheet.crop((x0,y0,x1,y1));beauty=Image.new('RGB',image.size,(249,248,245));beauty.paste(image,mask=image.getchannel('A'))
        beauty.save(thumbs/f'{view}_preview.png')
        panels[view]=[base,beauty,Image.fromarray(overlay)]
        if view=='front':
            Image.fromarray(preds.astype('uint8')*255).save(OUT/'masks'/'mesh_front.png')
            background_count,_,stats,centers=cv2.connectedComponentsWithStats((~preds).astype('uint8'))
            arm_holes=[(cx+x0,cy+y0) for (cx,cy),s in zip(centers[1:],stats[1:]) if s[4]>=12 and s[4]<600 and 248<cy+y0<292]
            feet=np.flatnonzero(np.diff(np.r_[False,preds[471-y0],False])).reshape(-1,2)
            report['structural_check']={'main_front_components':int(cv2.connectedComponents(preds.astype('uint8'))[0]-1),'underarm_openings':len(arm_holes),'separate_feet_at_row_471':len(feet)}
            for m,name,refpoint in [(3,'left_pupil',registration['face']['pupil_centers_sheet_px'][0]),(4,'right_pupil',registration['face']['pupil_centers_sheet_px'][1]),(5,'mouth',registration['face']['mouth_center_sheet_px'])]:
                py,px=np.where(ids==m)
                if not len(px): raise RuntimeError('Hidden face detail: '+name)
                center=[float(px.mean()+x0),float(py.mean()+y0)];err=math.dist(center,refpoint)
                report['landmarks'][name]={'reference_xy':refpoint,'mesh_xy':[round(a,2) for a in center],'error_px':round(err,2)}
        # Transparent model thumbnails. Equal scale across standard elevations.
        angle=ANGLES[view]; tilt=math.radians(angle[1]); span=3.42 if view in ['top','bottom'] else 3.56
        grid=320; factor=grid/span
        pict,_=raster(mesh,angle,(grid,grid),factor,[grid/2,grid/2+1.41*math.cos(tilt)*factor]);pict.resize((150,150),Image.Resampling.LANCZOS).save(thumbs/f'{view}.webp',quality=91,method=6)
    collage=Image.new('RGB',(3*210,6*225),(248,247,244))
    for row,v in enumerate(panels.values()):
        for col,p in enumerate(v):
            q=p.copy();q.thumbnail((204,217),Image.Resampling.LANCZOS);collage.paste(q,(col*210+(210-q.width)//2,row*225+(225-q.height)//2))
    collage.save(OUT/'six-view-comparison.jpg',quality=93)
    report['registration']+=' The supplied underside uses the perspective camera described below. The strict orthographic value is also retained.'
    body_faces=np.load(OUT/'build'/'mesh_final.npz')['body_f']
    edges=np.concatenate([body_faces[:,[0,1]],body_faces[:,[1,2]],body_faces[:,[2,0]]]);edges.sort(axis=1)
    _,edge_counts=np.unique(edges,axis=0,return_counts=True)
    report['body_boundary_or_nonmanifold_edges']=int(np.count_nonzero(edge_counts!=2))
    parts=report['structural_check']
    report['pass']=bool(sum(parts.values())==manifest['expected_primary_parts']['count'] and list(parts.values())==[1,2,2] and report['body_boundary_or_nonmanifold_edges']==0 and all(d['iou']>=(gates['front_iou_min'] if v=='front' else gates['other_view_iou_min']) for v,d in report['views'].items()) and all(d['bbox_center_error_px']<=max(2.5,.015*panels[v][0].width) for v,d in report['views'].items()) and report['views']['front']['bbox_center_error_px']<=gates['front_center_tolerance_px'] and all(d['error_px']<=(gates['mouth_center_tolerance_px'] if k=='mouth' else gates['pupil_center_tolerance_px']) for k,d in report['landmarks'].items()))
    report['triangles']=len(mesh[3]); report['vertices']=len(mesh[0]);save_json(OUT/'view-fit.json',report)
    preview,_=raster(mesh,ANGLES['hero'],(700,740),205,[350,370+1.41*205*math.cos(math.radians(5.5))]);preview.save(thumbs/'portrait.webp',quality=94,method=6)
    print(json.dumps(report,ensure_ascii=False),flush=True)


if __name__=='__main__':
    check()
