"""Sculpted cranium with a continuous muzzle, cheek and neck. +Z faces the camera."""
from travellers import V, rgb, np, pi, faces as ring_faces, PchipInterpolator, WHITE
from face_plumes import ears, ruff, blend, fade
from face_expression import eye, smile
from groom import meridians, nape

# Width, height and projection ratios of the lower cheek, muzzle and crown.
# Angular mask boundary samples run from the bridge of the nose to the nape.
PROFILES = {
    'ember': (.94, .126, .026, .091, .027, 'FFF3E5', [.823,.819,.802,.782,.776,.785,.797,.804,.81,.76,.68,.65]),
    'brook': (.99, .133, .020, .113, .023, 'FFF8F5', [.844,.838,.818,.794,.789,.79,.787,.782,.76,.71,.663,.65]),
    'gale':  (.99, .079, .012, .081, .011, 'FFF3D7', [.822,.853,.891,.911,.919,.91,.884,.827,.79,.754,.663,.65]),
    'moss':  (.95, .138, .032, .087, .025, 'FFEBD8', [.823,.817,.871,.919,.927,.904,.861,.808,.787,.747,.667,.65]),
    'volt':  (.96, .110, .018, .105, .020, 'FFF1F8', [.841,.834,.806,.782,.779,.783,.789,.794,.764,.727,.669,.65]),
    'frost': (.92, .125, .021, .084, .021, 'FFF9FD', [.84,.837,.82,.81,.798,.796,.801,.802,.778,.73,.67,.65]),
    'dune':  (.95, .082, .019, .082, .046, 'FFE8CD', [.846,.854,.88,.907,.907,.892,.849,.816,.763,.701,.66,.65]),
    'luna':  (.96, .091, .016, .098, .015, 'FFF6F4', [.848,.861,.888,.911,.912,.9,.859,.798,.775,.729,.669,.65]),
}

class Skull:
    def __init__(self,m):
        self.m=m
        self.k=m.k
        self.h=.818
        (self.width,self.taper,self.bulge,self.snout,self.length,cream,edge)=PROFILES[m.k]
        self.cream=rgb(cream)
        self.boundary=PchipInterpolator([0,.14,.275,.422,.54,.67,.805,.95,1.13,1.42,1.8,pi],edge)

    def section(self,y):
        q=(y-self.h)/self.m.ry
        r=np.maximum(0,1-q*q)**.441
        cheek=np.exp(-((q+.361)/.278)**2)
        return (self.m.rx*r*(self.width-self.taper*q+self.bulge*cheek),
                .017-.007*q, .221*r*(1-.02*q))

    def relief(self,x,y):
        # The muzzle rises smoothly out of the face. Subtle paired cheek pads
        # under the eyes turn into a continuous ledge when seen in profile.
        dx=abs(x)
        snout=np.exp(-(x/self.snout)**2-((y-.777)/.063)**2)
        cheek=np.exp(-((dx-.145)/.073)**2-((y-.749)/.047)**2)
        socket=np.exp(-((dx-.109)/.062)**2-((y-.833)/.058)**2)
        return self.length*snout+(.009+ self.bulge*.3)*cheek-.005*socket

    def front(self,x,y):
        w,z,d=self.section(y)
        h=np.sqrt(np.maximum(0,1-(x/w)**2))
        return z+d*h+self.relief(x,y)*h

    def build(self):
        m=self.m
        # A pair of closely spaced rings follows the actual edge of the pale
        # markings. The surface stays welded there, even at sharp mask cusps.
        a=meridians(m.k)
        edge=self.boundary(abs(a))+.032*fade((.68-np.cos(a))*3)*fade((np.cos(a)+.23)*4)
        lo=self.h-m.ry
        hi=self.h+m.ry
        steps=np.r_[np.linspace(0,1,17)[1:-1]**1.29,.991]
        lower=lo+(edge-lo)*steps[:,None]
        upper=hi-(hi-edge)*steps[::-1,None]
        y=np.vstack([lower,upper])
        y,az,lift,colour=nape(self,a,y)
        w,z,d=self.section(y)
        x=(w+lift)*np.sin(az)
        front=np.cos(az)
        d=d+lift
        z=z+d*front+self.relief(x,y)*np.maximum(0,front)
        flare,lift,fan=ruff(m.k,y,front)
        x=x+np.sign(x)*flare
        y=y+lift
        z=z+fan
        points=np.stack([x,y,z],axis=-1).reshape(-1,3)
        # The painterly undercoat darkens towards the neck and the temples.
        light=fade((y-.68)*3+.27*front)
        fur=blend(rgb(m.shade),rgb(m.fur),.36+.64*light)
        if m.k=='gale':
            fur=blend(fur,rgb('ADDF97'),fade((.956-y)*7)*fade(abs(x)*6)*.9)
        if m.k=='frost':
            fur=blend(fur,rgb('F8F3FF'),.64)
        if m.k=='moss':
            stripe=fade((.027-abs(x)-.23*(.995-y))/.01)*fade((y-.873)/.072)
            fur=blend(fur,rgb('FFE0AA'),stripe*fade(front*2))
        if m.k=='volt':
            blaze=fade((.032-abs(abs(x)-.062))/.016)*fade((.936-y)/.055)
            fur=blend(fur,rgb('F8CFF6'),blaze*.7*fade(front*2))
        if colour:
            fur=colour(fur)
        milk=blend(rgb('EABBA9' if m.k not in ('frost','luna','volt') else 'CFAFD8'),
                   self.cream,.45+.55*fade((y-lo)/.119))

        mask=((y-lift)<edge)*fade((front+.22)*2.9)
        col=blend(fur,milk,mask)
        blush=np.exp(-((abs(x)-.155)/.039)**2-((y-.754)/.019)**2)
        col=blend(col,rgb('FF818C'),.79*blush*fade(front*4))
        col=col.reshape(-1,3)
        points=np.vstack([[0,lo,.024],points,[0,hi,.01]])
        colors=np.vstack([rgb(m.shade),col,rgb(m.fur)])
        m.mesh(points,ring_faces(len(y),len(a)),colors)

    def ink(self,x,y,z,color,mat=0):
        """Curved polar inlay with a single centre, followed by closed rings."""
        x,y,z=np.broadcast_arrays(x,y,z)
        n=x.shape[1]
        points=np.stack((x,y,z),axis=-1).reshape(-1,3)
        cols=np.broadcast_to(color,points.shape if np.ndim(color)<=1 else (*x.shape,3)).reshape(-1,3)
        # ring_faces starts with a bottom pole and finishes with a top pole;
        # the front winding is counterclockwise viewed from +Z.
        tri=ring_faces(len(x)-1,n)[:-n,::-1]
        self.m.mesh(points[n-1:],tri,cols[n-1:],mat=mat)

    def spot(self,cx,cy,w,h,col,turn=0,lift=.0035,surface=None,mat=0,n=14):
        a=np.arange(n)*2*pi/n
        r=V([0,.67,1])[:,None]
        u=w*r*np.cos(a)
        v=h*r*np.sin(a)
        x=cx+u*np.cos(turn)-v*np.sin(turn)
        y=cy+v*np.cos(turn)+u*np.sin(turn)
        z=(surface or self.front)(x,y)+lift
        self.ink(x,y,z,rgb(col),mat)

    def stroke(self,xy,rs,col,offset=.004,mat=0,surface=None,bone=None):
        x,y=V(xy).T
        z=(surface or self.front)(x,y)+offset
        # Re-pin true zero endpoints after interpolation. Tiny residuals
        # would create one extra ring of zero-area triangles at a brush tip.
        t=np.arange(len(rs))
        curve=PchipInterpolator(t,np.column_stack([x,y,z,rs]))
        points=curve(np.linspace(0,t[-1],len(t)*2-1))
        points[[0,-1],3]=rs[0],rs[-1]
        self.m.path(points[:,:3],points[:,3],col,6,bone,mat,flat=.58)

    def finishes(self,s):
        k=self.k
        if k in ('ember','luna'):
            self.spot(s*.073,.908,.024,.011,'FFE2CA' if k=='ember' else 'F7DDFE',.47*s)
        if k in ('moss','frost'):
            self.stroke([(s*.086,.902),(s*.099,.907),(s*.115,.906)],
                        [0,.003,0],'B87B5D' if k=='moss' else 'BBABD2')
        if k not in ('gale','dune'):
            for i in range(3):
                a=.137+i*.012
                self.stroke([(s*(a-.005),.746),(s*a,.755),(s*(a+.005),.762)],
                            [0,.0015,0],'F48089',.003)
        self.spot(s*.175,.762,.006,.0028,'FFF4EB',.28*s)
        if k in ('brook','volt'):
            for i in range(2):
                y=.762-.024*i
                self.m.path([(s*.181,y,self.front(.181,y)),(s*.209,y+.011,.175),
                             (s*.257,y+.013-.014*i,.167),(s*.316,y-.024*i,.144)],
                            [.002,.0033,.002,0],WHITE,6,sub=3)

def face(m):
    head=Skull(m)
    m.bone='Head'
    head.build()
    smile(head)
    for s,l in ((-1,'R'),(1,'L')):
        m.bone='Head'
        head.finishes(s)
        eye(head,s,l)
        m.bone='Ear.'+l
        ears(head,s)
    m.bone='Head'


