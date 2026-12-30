using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class Isles
    {
        void Horizon()
        {
            // Each vista is viewed across a different length of open air.
            // Give the far edges a footing in solid rock and vapor.
            Vista(84,V(-9,3,110),75,-8);
            Vista(30,V(-83,-6,67),58,-68);
            Vista(10,V(87,-6,18),55,103);
            Vista(55,V(12,-9,-48),61,167);

            var falls=V(-6,16,53);
            Outcrop(falls,6.4f,18,157);
            Pine(falls+V(-3.2f,0,.8f),7,3);
            Pine(falls+V(-.8f,0,2),5.3f,5);
            Pine(falls+V(3,0,1),3.8f,8);
            Outcrop(V(53,17,24),6.4f,26,248);
            Mill(V(54,17,25),.73f,49,false);
            Outcrop(V(-45,12,-7),8.7f,21,48);
            Tower(V(-48,12,-9),.74f,false);
            Outcrop(V(70,23,89),8,25,208);
            Tower(V(72,23,90),.84f,false);
            Outcrop(V(-52,22,87),7,21,127);
            Mill(V(-53,22,88),.82f,-31,false);
            Outcrop(V(24,6,-26),4.4f,13,-1);
            Outcrop(V(-25,2,6),3.9f,10,-1);
            Outcrop(V(3,4,89),4.8f,16,-1);
            Outcrop(V(63,3,55),3.1f,9,-1);
            Outcrop(V(-33,11,86),3.2f,11,-1);

            // Low broken banks along the perimeter, leaving blue openings
            // between the high paths and the skybox's deeper cloud layer.
            var centre=V(0,-17,37);
            for(int i=0;i<31;i++)
            {
                float height=Rand(-2,8);
                var p=centre+D(i*137.51f)*Rand(22,107)+U*height;
                Cloud(p,Rand(5,13));
            }
        }

        void Vista(int id,Vector3 p,float width,float yaw)
        {
            w.Vista(id,p,width,yaw);
            var forward=D(yaw);var side=D(yaw+90);
            var center=p+forward*(width*.135f);
            var rim=new Vector3[28];
            for(int i=0;i<rim.Length;i++)
            {
                float angle=i*2*PI/rim.Length;
                rim[i]=center+width*(side*(Sin(angle)*.48f)+forward*(Cos(angle)*.131f));
            }
            Crag(center,rim,width*.46f,grass);
            for(int i=-2;i<=2;i++)
            {
                var foot=p+side*(i*width*.214f)+U*Rand(-.056f*width,.003f*width);
                Cloud(foot,width*(i==0?.103f:.145f));
            }
        }

        void Outcrop(Vector3 p,float r,float depth,float fallsYaw)
        {
            var edge=new Vector3[21];
            for(int i=0;i<edge.Length;i++)
                edge[i]=p+D(i*360f/edge.Length)*(r*Rand(.925f,1.045f));
            for(int i=0;i<edge.Length;i++)
                a.Tri(p,edge[i],edge[(i+1)%edge.Length],Dye(grass,Rand(-.18f,.06f)));
            Crag(p,edge,depth,grass);
            if(fallsYaw>=0)
            {
                var f=D(fallsYaw);
                var side=D(fallsYaw+90);
                var crest=p+f*r+U*.13f;
                Cascade(crest,side,f,r*.52f,p.y+14);
                Cascade(p+D(fallsYaw+43)*r+U*.14f,D(fallsYaw+133),D(fallsYaw+43),r*.19f,p.y+10);
                Cloud(crest-U*(p.y+11),r*.9f);
            }
            else
            {
                Pine(p,r*.93f,3);
                Pine(p+X*(r*.45f),r*.69f,5);
            }
        }

        void Cascade(Vector3 crest,Vector3 side,Vector3 f,float width,float depth)
        {
            var pool=crest-f*(width*.75f);
            a.Ball(pool-U*.09f,V(width*1.11f,.19f,width*.92f),sea,10);
            var stream=C("91ebfc");
            for(int j=0;j<14;j++)
            {
                float h=depth*Rand(.9f,1.06f);
                var origin=crest+side*((j-6.5f)*width/14f);
                var half=side*(width*.042f);
                var previous=origin-f*.86f;
                var color=j==0||j==13||j%4==1?milk:j%3==0?sea:stream;
                for(int i=1;i<=8;i++)
                {
                    float t=i*.125f;
                    var p=origin+f*(.24f+1.7f*t)-U*(h*t*t*t)+X*(t*t*1.04f);
                    var edge=side*(width*(.044f+.017f*t));
                    a.Sail(previous-half,previous+half,p+edge,p-edge,color,
                        .26f*(t-.125f),.26f*(t-.125f),.26f*t,.26f*t);
                    previous=p;half=edge;
                }
                if(j%3==0)
                {
                    a.Ball(origin+f*.24f,V(.36f,.21f,.34f),milk,6);
                    var fleck=origin+f*Rand(1,2)-U*Rand(.7f,4.8f);
                    a.Glow(fleck,.34f,milk);
                    a.Ball(fleck,V(.048f,.25f,.048f),milk,5);
                }
            }
        }

        void Cloud(Vector3 p,float r)
        {
            var low=C("c8e2fb");var light=C("f2fbff");
            a.Ball(p-U*(r*.15f),V(1.5f,.36f,.9f)*r,low,8);
            for(int j=0;j<5;j++)
            {
                var q=p+V((j-2)*.49f,Rand(-.07f,.14f),Rand(-.22f,.21f))*r;
                float h=(1-Abs(j-2)*.17f)*Rand(.53f,.86f);
                a.Ball(q,V(.72f,h,.64f)*r,Color.Lerp(low,light,Rand(.62f,1)),j==2?8:6);
            }
        }

        void RoseTree(Vector3 foot,float height)
        {
            a.Tree(foot,height,C("ff9c93"),random.Next(1,900));
            a.Block(foot+U*(height*.29f),V(.52f,height*.58f,.52f));
            a.Flowers(foot,.92f,11,milk,16);
        }

        void Pines(Cay c,params (float x,float z,float height)[] group)
        {
            foreach(var plant in group)
            {
                var foot=c.At(plant.x,plant.z);
                Pine(foot,plant.height,random.Next(1,80),c==arch || c==ledge);
                a.Block(foot+U*(plant.height*.4f),V(.42f,plant.height*.8f,.42f));
                a.Flowers(foot,.8f,6,paint,7);
            }
        }

        // Each ridge continues all the way into the crown. Taper and twist
        // the flutes gradually so there is no sleeve round the first joint.
        void FlutedBark(Vector3 bottom,Vector3 lean,float h,int seed,Color bark)
        {
            const int count=18;
            Vector3 Ring(float v,int corner)
            {
                float k=corner%count;
                float scale=.0465f-.0428f*v;
                float rough=1+(.061f*Cos(k*PI)+.035f*Sin(k*2.2f+seed))*(1-v);
                float a=seed*3+k*(360f/count)+v*31f+Sin(k+seed*1.2f+v*5f)*3.12f;
                return bottom+U*(h*v)+lean*(v*v)+D(a)*(scale*rough*h);
            }
            var dark=Color.Lerp(bark,C("472938"),.62f);
            var light=Color.Lerp(bark,C("de9562"),.31f);
            Color Grain(float y,int j)
            {
                int k=j%count;
                float hue=.5f+.216f*Cos(k*PI)+.141f*Sin(k*11.6f+seed-y*8f)+.063f*Sin(seed+k*6.84f);
                return Color.Lerp(dark,light,hue*SmoothStep(.24f,1,InverseLerp(-.012f,.209f,y)));
            }
            float prev=-.006f;
            for(int ring=1;ring<=9;ring++)
            {
                float y=ring/9f;
                var b=Ring(prev,0);var t=Ring(y,0);
                var lo=Grain(prev,0);var hi=Grain(y,0);
                for(int j=1;j<=count;j++)
                {
                    var c=Ring(prev,j);var d=Ring(y,j);
                    var low=Grain(prev,j);var high=Grain(y,j);
                    a.WashQuad(b,c,d,t,lo,low,high,hi);
                    if(ring==9)a.Tri(bottom+U*h+lean,t,d,high);
                    b=c;t=d;lo=low;hi=high;
                }
                prev=y;
            }
        }


        // Two lateral fans emerge along the bough. The terminal spray follows
        // its upturn. Shared ridges have identical positions and wind weights.
        void PineFans(Vector3 root,Vector3 fork,Vector3 tip,Vector3 side,
            float span,Color tint,int phase)
        {
            var breeze=V(.064f,0,.024f)*span;
            for(int k=-1;k<=1;k++)
            {
                int hand=(phase&1)==0?k:-k;
                var anchor=k==0?fork:Vector3.Lerp(root,fork,.42f+.145f*hand);
                var end=k==0?tip+.045f*span*U:
                    Vector3.Lerp(fork,tip,.54f+.102f*hand)+span*(side*(k*.317f)-U*.103f);
                end+=breeze;
                var color=Dye(tint,.055f*hand);
                a.NeedleFan(anchor,end-U*(k==0?.039f:.158f)*span,span*(k==0?1:.82f),
                    color,phase*7+k);
            }
        }

        // Each whorl is made of separate bowed limbs. Gaps between their
        // wind-bent sprays keep the sky visible through the upper canopy.
        void Pine(Vector3 p,float h,int seed,bool cliff=false)
        {
            var lean=D(seed*17f)*(h*.052f);
            Vector3 Stem(float t)=>p+U*(t*h)+lean*t*t;
            var trunk=C("624031");
            for(int i=0;i<4;i++)
            {
                float t=i*.25f;
                if(cliff){if(i==0)FlutedBark(p,lean,h,seed,trunk);}
                else a.Rod(Stem(t),Stem(t+.26f),h*(.046f-.041f*t),h*(.036f-.041f*t),trunk,7);
                var foot=p+D(seed+i*93f)*(.112f*h);
                a.Rod(Stem(.102f),foot,.027f*h,.004f*h,timber,5);
            }
            for(int level=0;level<6;level++)
            {
                float h0=cliff?Clamp(3.24f/h,.383f,.608f):.329f;
                float height=Lerp(h0,.924f,level*.2f);
                int count=level<3?7:5;
                var dye=Color.Lerp(C("225956"),C("87bd63"),level*.158f);
                if(cliff)dye=Color.Lerp(C("1d5843"),C("8bc453"),level*.163f);
                for(int j=0;j<count;j++)
                {
                    float angle=seed*11+level*37+j*(360f/count);
                    var dir=D(angle);
                    var cross=D(angle+90);
                    float span=h*(.258f-level*.035f)*(.946f+.136f*Sin(j*17+level*3+seed));
                    var root=Stem(height+.021f*Cos(j*4+seed));
                    if(cliff)span*=.964f+.071f*Sin(angle+seed);
                    var fork=root+dir*(span*.56f)-U*(span*.117f);
                    var tip=root+dir*span+U*(span*(.099f+.071f*level));
                    if(cliff)
                    {
                        tip-=U*span*(.088f+Sin(seed+j*7.1f)*.078f);
                        a.Rod(root,fork,.013f*h,.006f*h,trunk,4);
                        a.Rod(fork,tip,.007f*h,.001f*h,timber,3);
                        var hue=Color.Lerp(dye,C("63ab42"),.143f+.084f*Cos(seed+j*7));
                        PineFans(root,fork,tip,cross,span,hue,level+j+seed);
                        if(level<2&&(seed+j+level)%4==0){
                            var bud=fork+dir*.027f-U*.101f;
                            a.Rod(fork,bud,.014f,.044f,trunk,5);
                            a.Rod(bud,bud-U*.092f,.046f,.011f,C("80492b"),6);
                            a.Rod(bud-U*.012f,bud-U*.033f,.047f,.044f,C("af7340"),6);
                        }
                        if(level==5)
                            a.NeedleFan(Stem(.885f),Stem(1.083f)+dir*(h*.067f),h*.168f,
                                Color.Lerp(dye,grass,.27f),j+seed);
                        continue;
                    }
                    a.Rod(root,fork,.013f*h,.006f*h,trunk,5);
                    a.Rod(fork,tip,.007f*h,.001f*h,timber,4);
                    for(int k=-1;k<=1;k++)
                    {
                        var basePt=Vector3.Lerp(root,fork,.39f);
                        var end=tip+cross*(k*span*.266f)-dir*(Abs(k)*span*.139f);
                        var spine=Vector3.Lerp(basePt,end,.499f)+U*(span*.146f);
                        var leafColor=Dye(dye,.092f*Sin(level+j*1.71f+k));
                        foreach(int sign in new[]{-1,1})
                        {
                            var wing=spine+cross*(sign*span*.189f)-U*(span*.242f);
                            var endEdge=Vector3.Lerp(wing,end,.6f)-U*(.089f*span);
                            a.Sail(basePt,wing,endEdge,spine,leafColor,0,.018f,.025f,.015f);
                            a.Sail(spine,endEdge,end,Vector3.Lerp(spine,end,.54f)+U*(span*.038f),
                                Color.Lerp(leafColor,grass,.22f),.015f,.025f,.046f,.027f);
                        }
                    }
                }
            }
        }
    }

    public sealed partial class TideArt
    {
        // A raised midrib and split, drooping tips. Use the crown channel
        // for diffuse leaf light and the same wind as the ridge flowers.
        internal void NeedleFan(Vector3 root,Vector3 end,float span,Color dye,int phase)
        {
            var v=end-root;
            var up=Vector3.up;
            var wing=Vector3.Cross(up,v).normalized;
            var aim=v.normalized;
            var sky=Vector3.Cross(aim,wing).normalized;
            var batch=At(root,Kind.Silk);
            float bend=Mathf.Clamp(span*.026f,.017f,.058f);
            var dark=Color.Lerp(dye,new Color(.034f,.155f,.182f),.58f);
            var green=Color.Lerp(dye,new Color(.49f,.70f,.25f),.14f);
            var bright=Color.Lerp(green,new Color(.86f,.91f,.35f),.24f);
            var first=batch.Add(root,sky,dark,0,.77f);
            var spine1=root+v*.33f+up*(span*.095f);
            var spine2=root+v*.69f+up*(span*.088f);
            var mid=batch.Add(spine1,sky,green,bend*.21f,.75f);
            var ridge=batch.Add(spine2,sky,green,bend*.60f,.89f);
            var main=batch.Add(end,(sky+aim*.3f).normalized,bright,bend,1);
            for(int side=-1;side<=1;side+=2)
            {
                float stagger=Mathf.Sin(phase*8.32f+side*.82f);
                var edge=wing*side;
                var n=(sky*.58f+edge*.8f).normalized;
                var p=spine1+(edge*(.084f+.017f*stagger)-up*.078f)*span;
                var q=spine2+(edge*(.085f-.019f*stagger)-up*.084f)*span;
                Color rim=side==1?dye:green;
                var left=batch.Add(p,n,dye,bend*.49f,.83f);
                var right=batch.Add(q,n,rim,bend*.77f,.92f);
                batch.Face(first,left,mid);
                batch.Panel(mid,left,right,ridge);
                batch.Face(ridge,right,main);
                // Stagger the needle tufts rather than tapering a single
                // broad triangle from the core of each shoot to its tip.
                int last=first;
                for(int j=1;j<=9;j++)
                {
                    int i=(j-1)/3,m=1+(j-1)%3;
                    float t=m*(1f/3);
                    var a=i==0?root:i==1?p:q;
                    var b=i==0?p:i==1?q:end;
                    float x=i==0?0:i==1?.49f:.77f,y=i==0?.49f:i==1?.77f:1f;
                    var basePoint=Vector3.Lerp(a,b,t);
                    int next=m==3?(i==0?left:i==1?right:main):
                        batch.Add(basePoint,n,rim,bend*Mathf.Lerp(x,y,t),.87f);
                    var sprout=(j+phase*41.9f)*4.37f+side;
                    float flick=Mathf.Sin(sprout);
                    float length=span*(.154f+.051f*flick+.039f*stagger);
                    var ray=(.55f+.082f*j)*aim+(.88f-.037f*j)*edge-up*(.48f+.25f*Mathf.Cos(sprout));
                    var tip=basePoint+length*ray;
                    var hue=Color.Lerp(rim,bright,(.54f+.39f*flick)*(.59f+.044f*j));
                    int point=batch.Add(tip,(n+aim*.37f).normalized,hue,bend*(.52f+.065f*j),.98f);
                    batch.Face(last,point,next);
                    last=next;
                }
                if((phase+side*3)%4==0)
                {
                    var young=spine2+span*(.141f*edge+.38f*aim+.092f*up);
                    var tip=batch.Add(young,sky,bright,bend*1.06f,1);
                    batch.Face(mid,tip,ridge);
                }
            }
            batch.padding=Mathf.Max(batch.padding,bend*1.17f);
        }
    }
}
