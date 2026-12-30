"""Final volume changes shared by all neighbouring locks in an assembly.
The calf-midpoint anchor stays at X=0. A gentle turn of the head towards
viewer right makes the framing and expression match the frontal sheets.
"""
from locks import *
def set_form(m,rose):
    for p in m.parts:
        x,d,r=p.xyz.T.copy()
        if not any(k in p.weights for k in ['Head','Tuft','BackHair','Fringe','Lock.R','Lock.L','HairBow','Fall.R','Fall.L','Flow.R','Flow.L','Eye.L','Eye.R','Brow.L','Brow.R','Smile','Iris.L','Iris.R','Earring.L','Earring.R']):continue
        crown=(1-smooth(150,364,r))
        if rose:
            p.xyz[:,0]+=6*smooth(-50,137,d)
            p.xyz[:,1]+=smooth(-62,-232,d)*(59*crown+25*gauss(r-657,111))
            p.xyz[:,1]-=smooth(118,228,d)*(32*crown+11*gauss(r-300,88))
            if 'cowlick' in p.name:p.xyz[:,1]-=33
        else:
            p.xyz[:,0]+=13*smooth(-90,143,d)
            if p.name!='blue-crest':
                p.xyz[:,0]*=1-smooth(76,133,r)*(.088*crown+.047*gauss(r-308,83))
                if not p.name.startswith(('guard-twig','guard-ripple','blue-sweep-far')):
                    p.xyz[:,0]-=np.sign(x)*smooth(241,331,abs(x))*gauss(r-403,80)*18
                if p.name.startswith('blue-bang-'):
                    p.xyz[:,1]+=gauss(r-306,120)*9
                if p.name.startswith('blue-temple'):
                    p.xyz[:,1]-=gauss(r-538,46)*15
            p.xyz[:,1]+=smooth(-41,-210,d)*(51*crown+7*gauss(r-288,110))
            p.xyz[:,1]-=smooth(104,206,d)*(19*crown+8*gauss(r-321,91))
            if p.name=='blue-crest':
                p.xyz[:,0]+=19*gauss(r-124,42)-4*smooth(-156,-217,x)
                p.xyz[:,1]+=12*gauss(r-64,46)
            if p.name.startswith(('guard-frame','guard-turn','blue-inner-brow','blue-brow-outer')):
                p.xyz[:,0]+=np.sign(x)*gauss(r-444,66)*(27 if x.mean()>0 else 7)
                p.xyz[:,1]-=gauss(r-433,61)*13
        # Preserve analytic normals around small features.
        if p.surface=='hair':
            n,_=norms(p.xyz,p.f)
            p.normals=unit(n*.64+p.normals*.36)
def build(m):set_form(m,False)
