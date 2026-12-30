using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    internal sealed partial class BeaconInk
    {
        // Covers the floor wash, pillars and billboard sparks as well as the doorway.
        static readonly Vector3 GateExtents=V(2.9f,2.8f,2.03f);

        void Gate(int kind,Vector3 ground,Vector3 player)
        {
            var p=ground+Y*2.43f;
            var delta=p-eye;
            if (delta.sqrMagnitude>=68*68 || !InFrame(p,GateExtents)) return;
            float far=Clamp01((68-delta.magnitude)/17);
            float near=SmoothStep(0,1,Clamp01((7-(ground-player).magnitude)/5));
            float t=clock*(low?.62f:1)+kind*2.3f;
            Color main=Ink(kind==0?0xff933e:kind==1?0xf65089:0x23c5e6);
            Color lit=Ink(kind==0?0xfff4bc:kind==1?0xffedda:0xc5fffc);
            Color shade=Ink(kind==0?0xd45534:kind==1?0x883876:0x2856ae);
            var floor=ground+Y*.067f;
            var foot=X*2.19f;
            var depth=Z*(.93f+.36f*near);
            Glow(floor,foot*1.28f,depth*1.5f,A(main,far*(.59f+.21f*near)));
            Arc(floor,foot,depth,0,Turn,.041f,A(lit,.83f*far),low?24:46);
            for (int i=0;i<2;i++)
            {
                float q=Cycle(t*.46f+i*.5f);
                Arc(floor,foot*(.79f+.31f*q),depth*(.43f+q),PI,PI,.069f,A(lit,far*Sin(q*PI)),20);
            }
            // A shallow bowl of colour in the thickness of the gate. Clear centre
            // and a deeper inner surface give parallax when walking past a post.
            int n=low?36:64;
            Vector3 oldOuter=default,oldCore=default,oldInner=default;
            Color outer=default,core=default,inner=default;
            for (int i=0;i<=n;i++)
            {
                float a=Turn*i/n,x=Cos(a),y=Sin(a);
                float bend=.021f*Sin(4*a-1.3f*t)+.014f*Cos(7*a+t);
                float bow=1+.31f*x*x*y*y;
                var v=V(x*2.18f,y*2.28f)*bow;
                var edge=p+v*(1.038f+.27f*bend);
                var ridge=p+v*(.93f+bend+.038f*near)+Z*(.08f*Sin(t+3*a));
                var inside=p+v*(.58f+.23f*near+.65f*bend)+Z*.30f;
                float current=.5f+.5f*Cos(3*a-t*1.54f);
                var ca=A(shade,0);
                var cb=A(Color.Lerp(main,lit,current*.46f),far*(.60f+.25f*current+.1f*near));
                var cc=A(shade,far*.23f*(1-near*.76f));
                if (i>0 && light.used+12<=light.data.Length)
                {
                    // Adjacent slices share their endpoint colours as well as positions.
                    light.Put(oldOuter,outer); light.Put(edge,ca); light.Put(ridge,cb); light.Put(oldCore,core);
                    light.Put(oldCore,core); light.Put(ridge,cb); light.Put(inside,cc); light.Put(oldInner,inner);
                    var center=p+Z*.36f;
                    var clear=A(main,.075f*far*(1-near));
                    light.Put(oldInner,inner); light.Put(inside,cc); light.Put(center,clear); light.Put(center,clear);
                }
                oldOuter=edge; oldCore=ridge; oldInner=inside;
                outer=ca; core=cb; inner=cc;
            }
            float scene=far*(1-.64f*near);
            if (kind==0) PaperSky(p,t,scene);
            else if (kind==1) Orchard(p,t,scene);
            else Whale(p,t,scene);

            for (int i=0;i<(low?2:4);i++)
            {
                float u=i*PI+.88f*t+(i>=2?1.3f:0);
                float r=(i>=2?.84f:.96f)+.047f*near;
                float z=i>=2?-.065f:.045f;
                Arc(p+Z*z,X*(2.18f*r),Y*(2.3f*r),u,2.19f,
                    i>=2?.031f:.076f,A(lit,.96f*far),low?14:25);
            }
            for (int side=-1;side<=1;side+=2)
            {
                var pillar=p+X*(side*2.23f)-Z*.16f;
                Glow(pillar,X*(.38f+.17f*near),Y*2.72f,A(main,far*(.46f+.35f*near)));
                for (int j=0;j<3;j++)
                {
                    var bead=pillar+Y*(1.58f*(j-1)+.14f*Sin(t*1.35f+j+side));
                    float h=j==1?.21f:.12f;
                    var x=X*h*.47f;
                    var y=Y*h*1.38f;
                    Quad(bead-x,bead+y,bead+x,bead-y,A(lit,far),A(shade,far));
                    Glint(bead,h*(1+.46f*near),A(lit,far));
                }
            }
            Motes(kind,p,t,near,far,lit,main);
        }

        void PaperSky(Vector3 p,float t,float a)
        {
            // A tiny suspended island and a turning windmill seen beyond the paper birds.
            var c=p+V(-.78f,.64f+.08f*Sin(t),.22f);
            var rock=A(Ink(0x317485),.72f*a);
            var sun=A(Ink(0xffecac),.96f*a);
            var red=A(Ink(0xec5a36),.93f*a);
            var roof=A(Ink(0x78d589),a);
            Tri(c-X*.71f,c+X*.58f,c+V(-.16f,-.64f),rock,A(Ink(0x539296),.18f*a));
            Quad(c-X*.71f,c+X*.58f,c+V(.41f,.123f),c+V(-.52f,.123f),roof,sun);
            var axle=c+Y*.66f;
            Quad(c-X*.19f,c+X*.17f,axle+X*.09f,axle-X*.09f,red,sun);
            for (int j=0;j<4;j++)
            {
                float u=t*.69f+PI*.5f*j;
                var blade=V(Cos(u),Sin(u));
                var wing=V(-blade.y,blade.x)*.127f;
                Tri(axle+blade*.46f,axle+blade*.39f+wing,axle,sun,red);
            }
            Glint(axle,.109f,sun);
            for (int j=0;j<3;j++)
            {
                float q=Cycle(t*.113f+j*.33f);
                float flap=Sin(q*19+j);
                var bird=p+V(q*3.67f-1.84f,-.5f+1.39f*q+.23f*Sin(q*8),-.16f+.28f*Cos(q*6));
                float scale=(j==0?.53f:.28f)*Sin(q*PI);
                var nose=bird+V(1,.19f)*scale;
                var back=bird-V(.45f,.13f)*scale;
                var top=bird+V(-.61f,.76f+flap*.37f,.33f)*scale;
                var wingtip=bird+V(-1.18f,.37f+flap*.41f,-.34f)*scale;
                Tri(nose,top,bird,sun,red);
                Tri(back,nose,wingtip,red,A(Color.white,a));
                Tri(wingtip,nose,bird,A(Color.white,a),sun);
                Tri(bird,back,bird-V(1,.66f)*scale,sun,red);
            }
        }

        void Orchard(Vector3 p,float t,float a)
        {
            for (int i=-1;i<=1;i++)
            {
                var bud=p+V(i*.92f,1.12f-.25f*Cos(t*.56f+i*2),.14f);
                var silk=A(Ink(0xffdfb2),a*.92f);
                var rose=A(Ink(0xd72c77),a*.94f);
                var milk=A(Ink(0xffebe2),a);
                var stem=p+V(i*.76f,1.93f);
                Quad(stem-X*.018f,stem+X*.018f,bud+X*.015f,bud-X*.015f,silk,rose);
                float size=i==0?.46f:.29f;
                for (int k=0;k<5;k++)
                {
                    float u=k*Turn/5+t*.25f+i;
                    var v=V(Cos(u),Sin(u))*size;
                    var n=V(-v.y,v.x)*.32f;
                    var mid=bud+v*.66f;
                    var edge=bud+v*.94f;
                    Quad(bud,mid+n,edge+n*.59f,edge-v*.14f,rose,milk);
                    Quad(bud,mid-n,edge-n*.59f,edge-v*.14f,rose,silk);
                }
                Glint(bud,size*.43f,silk,t*.16f);
                var jewel=bud-Y*(size+.22f+.13f*Cos(t+i))-.054f*Z;
                Quad(bud-X*.011f,bud+X*.011f,jewel+X*.011f,jewel-X*.011f,silk,silk);
                Quad(jewel-X*.07f,jewel+Y*.14f,jewel+X*.07f,jewel-Y*.18f,silk,rose);
            }
        }

        void Whale(Vector3 p,float t,float a)
        {
            var head=p+V(.73f+.36f*Sin(t*.48f),.59f+.26f*Cos(t*.78f),.16f);
            var back=A(Ink(0x175c94),a*.97f);
            var blue=A(Ink(0x2dcacb),a*.91f);
            var milk=A(Ink(0xc5fffa),a);
            Vector3 high=default,mid=default,lowPoint=default;
            for (int i=0;i<=18;i++)
            {
                float q=i/18f;
                float r=.049f+.42f*Sqrt(Max(0,1-Pow((q-.31f)/.32f,2)))*(1-.46f*q);
                if (q>.31f) r=.049f+.36f*Pow(1-(q-.31f)/.69f,1.8f);
                if (i==0) r=0;
                var c=head+V(-1.86f*q,.33f*q*q*Sin(t*2.19f-4*q)+.11f*q);
                var u=c+Y*r;
                var v=c-Y*r*.49f;
                var b=c-Y*r;
                if (i>0)
                {
                    Quad(high,u,v,mid,back,blue);
                    Quad(mid,v,b,lowPoint,milk,blue);
                }
                high=u; mid=v; lowPoint=b;
            }
            var tail=(high+lowPoint)*.5f;
            for (int side=-1;side<=1;side+=2)
            {
                var tip=tail+V(-.46f,.29f*side+.13f*Sin(t*2.19f-4.41f),.2f*side);
                Quad(tail,tail+V(-.11f,.18f*side),tip,tail-X*.25f,blue,back);
            }
            var fin=head-V(.72f,.126f,.021f);
            Quad(fin,fin+V(-.21f,0),fin+V(-.56f,-.39f),fin+V(-.20f,-.29f),back,milk);
            Glint(head+V(-.24f,-.056f,-.064f),.073f,milk);
            for (int j=0;j<4;j++)
            {
                float q=Cycle(.38f*t+j*.25f);
                var crest=p+V(.12f*Sin(t+j),-.41f-1.42f*q,.11f);
                Arc(crest,X*(1.62f-.49f*q),Y*.16f,.11f,2.96f,.063f,A(milk,Sin(PI*q)*a*.88f),18);
            }
        }

        void Motes(int kind,Vector3 p,float t,float near,float alpha,Color lit,Color main)
        {
            for (int i=0;i<(low?8:18);i++)
            {
                float u=t*(.63f+.06f*(i%5))+i*4.733f;
                float q=Cycle(t*(.125f+.019f*(i%4))+i*.618f);
                float side=(i%2==0?1:-1);
                float span=1.48f+.43f*Cos(u)+.22f*near;
                var pos=p+V(side*span,(q-.5f)*(kind==1?-4.34f:4.34f),-.26f+.56f*Sin(u));
                float r=(.066f+.039f*Sin(i*2.8f))*Sin(q*PI)*(1+.31f*near);
                var c=A(lit,alpha);
                var b=A(main,alpha);
                var v=V(Cos(u),Sin(u),.41f*Sin(2*u))*r;
                var n=V(-v.y,v.x);
                if (i%4==0) Glint(pos,r*1.46f,c,u);
                else if (kind==0)
                {
                    Quad(pos-v-n*.56f,pos-v+n*.56f,pos+v+n*.56f,pos+v-n*.56f,c,b);
                    Tri(pos+v+n*.56f,pos+v-n*.56f,pos+v*1.43f+Z*r,b,c);
                }
                else if (kind==1)
                {
                    Quad(pos-v,pos+n*.81f,pos+v,pos+n*.10f,b,c);
                    Quad(pos-v,pos-n*.81f,pos+v,pos+n*.10f,b,c);
                }
                else
                {
                    Arc(pos,right*r,up*r,u,5.26f,r*.31f,c,9);
                    Glow(pos+up*r*.53f,right*r*.6f,up*r*.55f,c);
                }
            }
        }
    }
}
