"""Source registration and independent four-view silhouette measurements.
No generated view is shifted or rescaled to maximize a score.
"""
from proof import *
import hashlib,json
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
META={
 'indigo':dict(label='蓝铃',subjects='porcelain blue_hair hoodie hands steps comb',
   origins={'front':511,'back':511,'sideL':486,'sideR':524},
   eyes=[[443,492],[617,492]],smile=[530,584],shoeLine=1508),
 'rose':dict(label='桃绒',subjects='pink_face rose.longhair rose.cardigan rose.hands_rose rose.skirt rose.jewels comb_rose',
   origins={'front':504,'back':508,'sideL':479,'sideR':471},
   eyes=[[416,519],[623,505]],smile=[527,595],shoeLine=1498)}
LIMITS={'minimumIoU':{'front':.92,'back':.88,'sideL':.86,'sideR':.86},'maxEyeMeanPx':6,'maxSmileOriginPx':7,
        'verticalSizeErrorPx':21,'maxLateralCentrePx':53}
def source(key,v):return HERE.parent/key/'references'/(v+'.png')
def mask(key,v):
    # The low-chroma studio background and support shadows are not geometry.
    im=cv2.imread(str(source(key,v)))[:,:,::-1].astype(np.float32)
    r,g,b=im.transpose(2,0,1);u=np.arange(len(r))[:,None]
    if key=='indigo':fg=(g<188)|((r-g>12)&(g<227))|(b-r>29)|((u>1310)&(r>246))
    else:fg=(g<175)|((r-g>22)&(r>190))|(b-g>19)|((r>244)&(g>180))
    limit=META[key]['shoeLine']
    fg[u[:,0]>limit+2]=False
    fg[(u[:,0]>limit-7)]=fg[(u[:,0]>limit-7)]&(np.ptp(im[(u[:,0]>limit-7)],axis=2)>11)
    closed=cv2.morphologyEx(fg.astype('uint8'),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    n,l,stats,_=cv2.connectedComponentsWithStats(closed,8)
    idx=1+stats[1:,cv2.CC_STAT_AREA].argmax()
    main=(l==idx).astype('uint8')
    # Low-chroma model shoes and cheeks blend into the white paper in the blue
    # set. Fixed annotations mark these source contours by hand. The two
    # sides and the two feet have separate outlines. No mesh data is read.
    if key=='indigo':
        polygons={
          'front':[[(360,1346),(370,1358),(379,1343),(454,1343),(464,1368),(475,1378),(482,1428),(482,1494),(477,1503),(467,1507),(364,1507),(352,1501),(349,1492),(351,1435),(361,1390)],
                   [(549,1391),(566,1351),(571,1343),(649,1343),(657,1365),(666,1369),(673,1432),(673,1496),(669,1504),(659,1507),(555,1507),(543,1503),(541,1493),(543,1430)]],
          'back':[[(358,1363),(378,1363),(454,1363),(468,1377),(478,1412),(482,1481),(477,1501),(465,1507),(360,1507),(351,1503),(350,1477),(352,1417)],
                  [(553,1376),(569,1353),(650,1353),(666,1376),(674,1430),(674,1495),(663,1507),(554,1507),(542,1501),(542,1430)]],
          'sideL':[[(419,1370),(440,1353),(523,1359),(545,1391),(548,1440),(551,1485),(548,1504),(536,1507),(373,1507),(348,1504),(336,1498),(334,1470),(340,1446),(354,1434),(378,1421),(391,1409)],
                   [(314,399),(368,426),(384,596),(353,620),(328,614),(310,602),(295,572),(283,534),(284,526),(299,518),(307,507),(311,483)]],
          'sideR':[[(469,1394),(480,1375),(577,1350),(603,1369),(627,1402),(634,1419),(657,1433),(674,1453),(678,1477),(676,1498),(661,1506),(480,1507),(465,1503),(462,1477)],
                   [(691,408),(632,421),(631,605),(666,620),(694,611),(712,597),(724,566),(732,539),(729,526),(710,513),(704,501)]]}
        main[1467:]=0
        cv2.fillPoly(main,[np.asarray(p,np.int32) for p in polygons[v]],1)
    # Recover interior bright patches, preserving the real openings between
    # legs and through the exterior hair wisps at the boundary.
    holes=1-main
    n,l,stats,_=cv2.connectedComponentsWithStats(holes,8)
    mid=(stats[:,cv2.CC_STAT_AREA]<7800)
    return (main>0)|mid[l]
def metrics(mask):
    y,x=np.nonzero(mask)
    return dict(bbox=[int(x.min()),int(y.min()),int(np.ptp(x)+1),int(np.ptp(y)+1)],centre=[round(float(x.mean()),2),round(float(y.mean()),2)],pixels=int(len(x)))
def overlay(A,B):
    # Diagnostic plots generated from two binary classifications. Gold is
    # reference-only, blue is mesh-only, ink is coverage agreed in both.
    im=np.zeros((*A.shape,3),np.uint8);im[:]=[245,243,239]
    im[A]=[225,143,48];im[B]=[63,149,208];im[A&B]=[37,61,76]
    return im
def compare(key,m,dst):
    meta=META[key]
    result=dict(role=key,criteria=LIMITS,coordinateUnit='source pixels, 1024 × 1536',
        method='Offline neutral pose. Fixed projection scale and axes. Threshold segmentation ignores most ground shadow. Area overlap is a silhouette measurement, not artistic or facial similarity.',
        views={},issues=m.issues,materials=m.group(),triangles=m.count(),pieces=len(m.parts))
    for v,(angle,centre) in VIEWS.items():
        centre=meta['origins'][v]
        a=mask(key,v)
        _,vis,_=render(m,angle,1024,1536,(512-centre,768),matte=True)
        b=vis>=0
        if dst:save(dst/(v+'-coverage.png'),overlay(a,b))
        A=metrics(a);B=metrics(b)
        x,y,w,h=A['bbox'];X,Y,W,H=B['bbox']
        iou=round(float((a&b).sum()/(a|b).sum()),5)
        mid=[round(X+W/2-x-w/2,2),round(Y+H/2-y-h/2,2)]
        info=dict(source=source(key,v).name,sha=sha(source(key,v)),row0=0,column0=centre,target=A,mesh=B,
            iou=iou,bboxCentreOffset=mid,sizeOffset=[W-w,H-h])
        if v=='front':
            eyes=[]
            for s,mark in zip(('R','L'),meta['eyes']):
                k=next(j for j,p in enumerate(m.parts) if p.name=='pupil.'+s)
                pupil=metrics(vis==k)['centre']
                eyes.append(dict(centre=pupil,reference=mark,distance=round(float(np.linalg.norm(np.array(pupil)-mark)),2)))
            mouth=metrics(vis==next(j for j,p in enumerate(m.parts) if p.name=='smile'))['centre']
            miss=np.linalg.norm(np.array(mouth)-meta['smile'])
            result['eyes']=eyes
            result['smile']=dict(centre=mouth,reference=meta['smile'],distance=round(float(miss),2))
            result['landmarksOK']=bool(np.mean([x['distance'] for x in eyes])<=LIMITS['maxEyeMeanPx'] and miss<=LIMITS['maxSmileOriginPx'])
        info['shapeOK']=bool(iou>=LIMITS['minimumIoU'][v] and abs(mid[0])<=LIMITS['maxLateralCentrePx'] and abs(H-h)<=LIMITS['verticalSizeErrorPx'])
        print(v,'overlap',iou,'offset',mid,'size delta',(W-w,H-h),'OK',info['shapeOK'],flush=True)
        result['views'][v]=info
    print(result['eyes'],result['smile'],flush=True)
    result['geometryOK']=bool(result['landmarksOK'] and all(q['shapeOK'] for q in result['views'].values()) and not result['issues'])
    return result

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('key',nargs='+',choices=list(META))
    ap.add_argument('--out',type=Path,default=WORK/'measure')
    args=ap.parse_args()
    for k in args.key:
        M=Model().include(META[k]['subjects'].split())
        dst=args.out/k
        report=compare(k,M,dst)
        (dst/'registration.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
