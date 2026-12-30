"""Rest anatomy for Bluebell and Rose. No inherited scale or bind twist.
.L is on the character's left (+X). Matrices act on column vectors.
"""
from sculpt import *

SIDES=((1,'.L'),(-1,'.R'))
def copy_role(rose):
    return ('rose',1498.) if rose else ('indigo',1508.)

def anatomy(rose):
    key,sole=copy_role(rose)
    tree={}
    def place(name,parent,x,d,r):
        assert name not in tree and (parent==None or parent in tree)
        tree[name]=(parent,np.asarray([x,sole-r,d])*SCALE)
    place('Root',None,0,0,sole)
    place('Pelvis','Root',0,0,988 if rose else 1040)
    place('Spine','Pelvis',0,0,902 if rose else 946)
    place('Chest','Spine',0,0,773 if rose else 799)
    place('Neck','Chest',0,-6,687 if rose else 688)
    place('Head','Neck',0,-6,635 if rose else 619)
    place('Smile','Head',24 if rose else 19,204 if rose else 176,596 if rose else 584.5)
    place('Fringe','Head',-29 if rose else -2,151 if rose else 125,183 if rose else 201)
    place('Tuft','Head',*(-45,38,118) if rose else (-4,14,133))
    place('BackHair','Head',0,-153,304)
    place('HairBow','Head',271,66,342) if rose else place('Hood','Chest',0,-94,704)
    for s,dot in SIDES:
        def side(name,parent,v):
            place(name+dot,parent,*[s*v[0],*v[1:]])
        side('Clavicle','Chest',(50,0,745 if rose else 750))
        side('UpperArm','Clavicle'+dot,(134,0,762) if rose else (141,0,763))
        side('Forearm','UpperArm'+dot,(199,4,882) if rose else (201,7,898))
        side('Hand','Forearm'+dot,(250,12,1014) if rose else (234,11,1045))
        knuckles=[(235,41,1042),(272,37,1040),(274,17,1042),(274,-4,1040),(271,-22,1037)] if rose else [
                  (215,36,1066),(241,26,1082),(246,7,1085),(248,-11,1081),(248,-28,1077)]
        for name,pos in zip(['Thumb','Index','Middle','Ring','Little'],knuckles):
            side(name,'Hand'+dot,pos)
        side('Thigh','Pelvis',(89,0,1038) if rose else (88,0,1068))
        side('Shin','Thigh'+dot,(93,13,1223) if rose else (91,11,1220))
        side('Foot','Shin'+dot,(94,0,1395) if rose else (92,0,1392))
        side('Toe','Foot'+dot,(94,86,1454) if rose else (92,83,1466))
        side('Skirt','Pelvis',(89,0,978) if rose else (88,0,1080))
        side('Lock','Head',(211,84,333) if rose else (209,71,331))
        if rose:
            side('Flow','Head',(149,-129,388))
            side('Fall','Flow'+dot,(177,-150,696))
            place('Earring'+dot,'Head',205 if s==1 else -183,44,599 if s==1 else 609)
        else:
            side('Cord','Chest',(63,116,703))
        cx=(15+s*105 if rose else 19+s*87.5)
        cz=(514-s*6 if rose else 492-s*.26)
        place('Eye'+dot,'Head',cx,170 if rose else 147,cz)
        place('Iris'+dot,'Eye'+dot,cx,190 if rose else 169.5,cz)
        place('Brow'+dot,'Head',cx,159 if rose else 139,369 if rose else 361)
    return tree

def weights(points,names):
    # Select four strongest links only, then quantize to exactly 65535.
    m=len(points.xyz);C=np.zeros((m,max(len(points.weights),4)))
    J=np.zeros_like(C,np.uint8)
    for n,(k,w) in enumerate(points.weights.items()):
        C[:,n]=np.maximum(w,0)
        J[:,n]=names[k]
    i=np.argsort(-C,axis=1,kind='stable')[:,:4]
    j=np.take_along_axis(J,i,axis=1)
    w=np.take_along_axis(C,i,axis=1)
    w=w/w.sum(axis=1,keepdims=True)
    exact=np.floor(w*65535+.5).astype(np.int32)
    exact[:,0]+=65535-exact.sum(1)
    assert np.min(exact)>=0 and np.max(exact)<=65535
    j[exact==0]=0
    return j,exact.astype('<u2')

class Rig:
    def __init__(self,model,rose):
        self.model=model
        self.rose=rose
        self.key,self.sole=copy_role(rose)
        tree=anatomy(rose)
        self.bones=list(tree)
        self.ids={b:i for i,b in enumerate(tree)}
        self.n=len(tree)
        self.parent=np.asarray([self.ids.get(parent,-1) for parent,_ in tree.values()])
        self.bind=np.stack([v for _,v in tree.values()])
        self.local=self.bind.copy()
        self.local[1:]-=self.bind[self.parent[1:]]
        self.inverse=np.tile(np.eye(4),(self.n,1,1))
        self.inverse[:,:3,3]=-self.bind
        assert self.n<128
        self.weight=[weights(p,self.ids) for p in model.parts]
        self.geom=[self.xyz(p.xyz) for p in model.parts]
        self.feet={s:self.subset(dot) for s,dot in SIDES}
        self.parts={p.name:i for i,p in enumerate(model.parts)}
    def subset(self,dot):
        points=[];joints=[];weights=[]
        for p,x,(j,w) in zip(self.model.parts,self.geom,self.weight):
            if 'Foot'+dot not in p.weights and 'Toe'+dot not in p.weights:continue
            valid=(x[:,1]<.056)
            if np.any(valid):
                points.append(x[valid]);joints.append(j[valid]);weights.append(w[valid]/65535.)
        return tuple(np.concatenate(q,axis=0) for q in [points,joints,weights])
    def xyz(self,x):
        return (np.asarray(x)[...,[0,2,1]]*[1,-1,1]+[0,self.sole,0])*SCALE
    def matrices(self,t,q,s):
        f=len(t)
        world=np.broadcast_to(np.eye(4),(f,self.n,4,4)).copy()
        world[:,:,:3,:3]=Rotation.from_quat(q.reshape(-1,4)).as_matrix().reshape(f,self.n,3,3)*s[:,:,None,:]
        world[:,:,:3,3]=t
        for i,parent in enumerate(self.parent):
            if parent>=0:world[:,i]=world[:,parent]@world[:,i]
        return world
    def meshes(self,t,q,s):
        return (self.matrices(t,q,s)@self.inverse)[:,:,:3]
    def minimum(self,matrices):
        # Only the Y component is needed for the grounding pass.
        pair=[]
        for x,j,w in self.feet.values():
            n=len(x)
            subset=matrices[:,:,1]
            y=np.full(len(subset),np.inf)
            x=np.c_[x,np.ones(n)]
            for start in range(0,n,300):
                rows=slice(start,start+300)
                vals=np.einsum('fnij,ni,nj->fn',subset[:,j[rows]],w[rows],x[rows])
                y=np.minimum(y,vals.min(1))
            pair.append(y)
        return np.stack(pair,1)
