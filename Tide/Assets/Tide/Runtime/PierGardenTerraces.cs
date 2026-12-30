using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        // A folded rosette. All four vertices move with the same stem;
        // double-sided leaves share the nursery's wind pass.
        void Rosette(Vector3 p,float reach,float phase,Color dark,Color light,int blades=9)
        {
            for(int j=0;j<blades;j++)
            {
                float t=phase+j*2.4f;
                float r=reach*(.72f+.24f*Sin(t*3));
                var ray=P(Cos(t),0,Sin(t));
                var wing=P(-ray.z,.16f,ray.x)*(.23f*r);
                var rib=p+ray*(r*.44f)+Y((.4f+.033f*j)*r);
                var tip=p+ray*r+Y((.08f+.063f*j)*r);
                var tint=Color.Lerp(dark,light,.49f+.46f*Cos(t*4));
                a.Sail(p,rib+wing,tip,rib-wing,tint,0,r*.041f,r*.11f,r*.041f);
            }
        }

        void Runner(Vector3 start,Vector3 tangent,Vector3 normal,float length,float phase)
        {
            var last=start;
            for(int k=1;k<=9;k++)
            {
                var node=start+tangent*(.069f*Sin(phase+k*.93f))-Y(length*k/9);
                var thin=tangent*.012f;
                a.Sail(last-thin,last+thin,node+thin,node-thin,C("416444"),0,0,0,0);
                float side=k%2==0?1:-1;
                float size=(1-.044f*k)*(.92f+.18f*Cos(k*2.81f+phase));
                var dir=tangent*(side*.235f*size);
                var tip=node+dir-Y(.258f*size)+normal*.141f;
                var middle=Vector3.Lerp(node,tip,.39f)+normal*.052f;
                var wing=Y(.066f*size)+dir*.33f;
                var green=Color.Lerp(C("256844"),lime,.49f+.41f*Cos(phase+3*k));
                var ridge=middle+normal*.035f;
                a.Sail(node,middle+wing,tip,ridge,green,0,.014f,.041f,.019f);
                a.Sail(node,ridge,tip,middle-wing,Color.Lerp(green,teal,.21f),0,.019f,.041f,.014f);
                last=node;
            }
        }

        // The round doors are set into planted stone cellars. The retaining
        // courses meet the original barrier; the street stays at grade.
        void TurfRoof(Vector3 p)
        {
            const int bays=32;
            var moss=C("407956");
            var low=C("506361");
            Vector3 Rim(float u,float y,float radius)
            {
                float t=u*PI*2/bays;
                var radial=P(4.75f*Cos(t),0,3.07f*Sin(t));
                float squash=Pow(Pow(Cos(t),4)+Pow(Sin(t),4),-.25f);
                return p+radial*(radius*squash)+Y(y);
            }
            for(int i=0;i<bays;i++)
            {
                var a0=Rim(i,-.12f,.98f);
                var a1=Rim(i+1,-.12f,.98f);
                var b0=Rim(i,1.94f,.94f);
                var b1=Rim(i+1,1.94f,.94f);
                a.Quad(a0,b0,b1,a1,low);
                for(int row=0;row<4;row++)
                {
                    float u=i+(row%2)*.51f;
                    float y=.451f*row;
                    float radius=1-.012f*row+.008f*Sin(3.8f*i+row);
                    var left=Rim(u+.022f,y,radius);
                    var right=Rim(u+.973f,y,radius);
                    var topL=Rim(u+.048f,y+.422f,radius-.01f);
                    var topR=Rim(u+.95f,y+.422f,radius-.01f);
                    var hue=Color.Lerp(C("728184"),C("c6b18e"),.52f+.31f*Sin(2.9f*u+row));
                    a.Quad(left,topL,topR,right,hue);
                    a.Quad(topL,Rim(u+.045f,y+.45f,radius-.041f),Rim(u+.95f,y+.45f,radius-.041f),topR,
                        Color.Lerp(hue,chalk,.43f));
                }
                Vector3 Turf(float u,int j)
                {
                    float t=u*PI*2/bays;
                    float wave=.15f*Sin(t*5)+.14f*Cos(t*3);
                    // Bring the earth down behind the lintel, with no thin
                    // air gap on either side of the existing door cylinder.
                    float lintel=Clamp01((-Sin(t)-.76f)*5);
                    if(j==0)return Rim(u,1.76f,.941f);
                    if(j==1)return Rim(u,1.91f+wave*.41f,1.01f);
                    if(j==2)return Rim(u,2.43f+wave,.953f+.073f*lintel);
                    if(j==3)return Rim(u,3.13f+wave,.777f+.22f*lintel);
                    return Rim(u,3.74f+wave*.49f,.429f+.28f*lintel);
                }
                for(int j=0;j<4;j++)
                {
                    var tone=Color.Lerp(moss,olive,.06f+.182f*j+.14f*Cos(i*1.91f+j));
                    var u=Turf(i,j);var v=Turf(i,j+1);
                    var q=Turf(i+1,j+1);var r=Turf(i+1,j);
                    a.Tri(u,v,q,tone);
                    a.Tri(u,q,r,Color.Lerp(tone,leaf,.26f));
                }
                a.Tri(Turf(i,4),p+Y(3.92f),Turf(i+1,4),leaf);
                var foot=Rim(i+.5f,0,1.016f);
                if(foot.z<p.z-2.2f&&Abs(foot.x-p.x)<2.57f)continue;
                var outward=(foot-p).normalized;
                var tangent=Vector3.Cross(outward,Vector3.up);
                if(i%2==0)
                {
                    a.Grass(foot+outward*.11f,.37f,7,leaf,91+i);
                    Rosette(foot+outward*.12f,.62f,i,moss,lime);
                    if(i%4==0)a.Flowers(foot+outward*.31f,.26f,4,i%8==0?ivory:C("f29496"),152+i);
                }
                var lip=Vector3.Lerp(Turf(i,2),Turf(i+1,2),.33f)+outward*.047f;
                Rosette(lip-Y(.075f),.86f,i*.8f,moss,lime,12);
                if(i%3!=1)
                    Runner(Turf(i,1)+outward*.043f,tangent,outward,1.11f+.53f*Cos(i*5),i);
                if(i%2==1)
                {
                    Rosette(Turf(i,3)-Y(.091f),.83f,i,leaf,lime);
                    a.Flowers(lip+Y(.056f),.17f,3,i%3==0?ivory:C("f89b83"),i+211);
                }
                if(i%4==1)
                    a.Rock(foot-Y(.13f),P(.89f,.54f,.66f),granite,51+i);
            }
            // Low stone vent, with a timber hood and a patinated copper cap.
            var vent=p+P(-1.83f,3.22f,.29f);
            a.Rod(vent,vent+Y(1.27f),.48f,.37f,granite,8);
            for(int j=0;j<=3;j++)
                a.Rod(vent+Y(.58f+j*.219f),vent+Y(.64f+j*.219f),.452f,.455f,chalk,8);
            a.Rod(vent+Y(1.28f),vent+Y(1.63f),.31f,.31f,shade,8);
            a.Rod(vent+Y(1.61f),vent+Y(1.71f),.68f,.66f,bark,8);
            a.Rod(vent+Y(1.71f),vent+Y(2.06f),.69f,.096f,teal,8);
            a.Rod(vent+Y(2.04f),vent+Y(2.19f),.113f,.052f,brass,8);
        }

        void GardenEdges()
        {
            // 002. Shade the foot of each lamp. No brush in the route axis.
            foreach(int s in new[]{-1,1})
            {
                foreach(float z in new[]{-29.72f,-22.51f})
                {
                    var foot=G(s*3.18f,z);
                    a.Grass(foot,.89f,23,leaf,44+s);
                    Rosette(foot+Z(.58f),.72f,z,C("28634b"),lime);
                    a.Flowers(foot-Z(.63f),.45f,6,ivory,(int)-z);
                }
                // The trees are already part of the original grove.
                foreach(var tree in new[]{G(-5.3f,-14.32f),G(-6.2f,8.33f),G(-14.77f,19.24f),
                    G(-26.83f,-3.42f),G(27.52f,8.72f),G(13.76f,30.9f),G(-31,29.53f),G(-27.96f,18.6f)})
                {
                    var foot=tree+P(.47f*s,0,.34f);
                    Rosette(foot,.58f,foot.x,C("306e57"),lime);
                    a.Grass(foot,.63f,8,leaf,(int)(foot.x*56));
                }
                foreach(var g in TideLayout.Gates)
                {
                    var foot=g+P(3.46f*s,0,-2.35f);
                    Rosette(foot+X(s*.39f),.71f,foot.x,C("326458"),lime);
                    a.Grass(foot,.91f,15,leaf,(int)(foot.x*28));
                }
            }
            // 016. Retain sightlines through both ends of the arched frame.
            for(int j=0;j<9;j++)
            {
                var foot=G(-36.22f,6.16f+j*1.16f);
                Rosette(foot,.77f,j*.615f,C("205450"),leaf);
                a.Grass(foot,.56f,9,lime,j+732);
            }
        }
    }
}
