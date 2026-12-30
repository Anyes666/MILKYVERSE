using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        // Half-round pan tiles bedded in the roof. Only the crown is exposed,
        // so the buried half-cylinder and its two internal caps are omitted.
        void PanTile(Vector3 from,Vector3 to,Color tile,bool lip)
        {
            var along=(to-from).normalized;
            var across=Vector3.Cross(along,Vector3.up).normalized;
            var up=Vector3.Cross(across,along);
            var edgeA=from+across*.075f;
            var edgeB=to+across*.098f;
            for(int j=1;j<=4;j++)
            {
                var radial=across*Cos(j*PI*.25f)+up*Sin(j*PI*.25f);
                var nextA=from+radial*.075f;
                var nextB=to+radial*.098f;
                a.Quad(edgeA,edgeB,nextB,nextA,tile);
                var end=to+along*(lip?.047f:.018f);
                a.Tri(nextB,edgeB,end,lip?bark:Color.Lerp(tile,bark,.29f));
                if(lip)
                {
                    var stud=end+along*.002f;
                    a.Tri(Vector3.Lerp(stud,nextB,.52f)+along*.004f,
                        Vector3.Lerp(stud,edgeB,.52f)+along*.004f,stud,sand);
                }
                edgeA=nextA;edgeB=nextB;
            }
        }

        // The closed sashes are set in a deep, shaded reveal. A divided
        // transom, awning and two corbels sit above the planted sill.
        void Casement(Vector3 c,Vector3 axis,Vector3 outwards,bool side)
        {
            Vector3 Size(float w,float h,float d)=>side?P(d,h,w):P(w,h,d);
            if(Vector3.Dot(Vector3.Cross(axis,Vector3.up),outwards)<0)axis=-axis;
            var glass=c+outwards*.143f;
            var light=C("ffe29a");
            for(int j=0;j<3;j++)
            {
                var basePoint=glass+Y(.156f+.196f*j);
                var wing=axis*.806f;
                a.Quad(basePoint-wing,basePoint+wing,basePoint+wing+Y(.199f),basePoint-wing+Y(.199f),
                    Color.Lerp(C("ebac60"),C("bb7650"),.34f*j));
            }
            foreach(int s in new[]{-1,1})
            {
                var post=c+axis*(s*.865f)+outwards*.177f;
                a.Box(post,Size(.128f,1.72f,.243f),heart);
                a.Box(post-axis*(s*.071f)+outwards*.104f,Size(.035f,1.61f,.033f),sand);
                var brace=c+axis*(s*.705f)+outwards*.139f;
                a.Beam(brace+Y(.819f)+outwards*.3f,brace+Y(.53f),.076f,.087f,bark);
                a.Beam(brace-Y(.985f)+outwards*.224f,brace-Y(1.38f)-outwards*.093f,.085f,.092f,heart);
                var fan=glass+outwards*.052f+Y(.181f);
                a.Beam(fan+axis*(.38f*s),fan+Y(.552f)+axis*(.773f*s),.044f,.038f,bark);
                a.Beam(fan+axis*(.38f*s),fan+Y(.552f),.046f,.04f,bark);
                var jamb=glass+axis*(.36f*s)-Y(.243f);
                a.Box(jamb+outwards*.021f,Size(.033f,.806f,.047f),bark);
                var glint=jamb-Y(.23f)-axis*.19f+outwards*.005f;
                a.Quad(glint,glint+axis*.076f,glint+axis*.27f+Y(.41f),glint+axis*.211f+Y(.41f),light);
                var hinge=c+axis*(1.17f*s);
                for(int k=-2;k<=2;k++)
                {
                    var slat=hinge+Y(k*.205f)+outwards*.079f;
                    var wing=axis*.189f;
                    a.Quad(slat-wing,slat+wing,slat+wing+Y(.046f),slat-wing+Y(.046f),C("205763"));
                }
            }
            a.Box(c+Y(.812f)+outwards*.23f,Size(2.19f,.117f,.49f),bark);
            a.Box(c+Y(.901f)+outwards*.234f,Size(2.26f,.077f,.54f),heart);
            a.Box(c+Y(.921f)+outwards*.506f,Size(2.21f,.034f,.047f),sand);
            var basket=c+outwards*.32f-Y(.97f);
            a.Box(basket+outwards*.19f+Y(.117f),Size(1.8f,.075f,.053f),heart);
            for(int j=-2;j<=2;j++)
            {
                var root=basket+axis*(.326f*j)+Y(.16f);
                var leaves=Tint(leaf,.22f);
                float size=R(.1f,.17f);
                Rosette(root,.365f,j+c.x,C("216459"),leaves);
                var tip=root+Y(.055f+size)+outwards*(.089f+.018f*j);
                var petal=j%2==0?C("ffeed1"):C("f77074");
                for(int k=0;k<5;k++)
                {
                    float angle=k*PI*.4f+j;
                    var reach=(axis*Cos(angle)+Y(Sin(angle)))*size;
                    var mid=tip+reach*.55f+outwards*.062f;
                    var wing=(axis*Sin(angle)-Y(Cos(angle)))*(.386f*size);
                    a.Sail(tip,mid-wing,tip+reach+outwards*.041f,mid+wing,petal,0,.011f,.019f,.011f);
                }
                a.Ball(tip+outwards*.036f,P(.05f,.05f,.05f),brass,4);
                if(j==-2||j==1)
                    Runner(root+outwards*.228f,axis,outwards,j==-2?.66f:.44f,j+c.x);
            }
        }

        void Eaves(Vector3 p,float half,float depth,float top)
        {
            foreach(int s in new[]{-1,1})
            {
                var trough=p+P((half+1.022f)*s,top-.475f,0);
                var copper=C("507979");
                var edge=X(s*.115f);
                for(int i=0;i<4;i++)
                {
                    Vector3 Rim(int j)=>trough+X(.157f*Cos(j*PI/4))-Y(.155f*Sin(j*PI/4));
                    var z=Z(depth+.1f);
                    a.Quad(Rim(i)-z,Rim(i)+z,Rim(i+1)+z,Rim(i+1)-z,copper);
                }
                for(int i=-2;i<=2;i++)
                {
                    var hook=trough+Z(depth*.466f*i);
                    a.Beam(hook-edge-Y(.118f),hook+edge-Y(.129f),.052f,.087f,brass);
                    a.Beam(hook+edge-Y(.129f),hook+edge+Y(.031f),.052f,.055f,brass);
                }
            }
        }
    }
}

