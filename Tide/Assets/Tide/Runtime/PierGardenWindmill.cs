using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        // 005. The first floor of the existing riverside mill. Above the
        // ceiling it keeps the original taper, bands, rotor and silhouette.
        // No additional random draws: the gardens are planted after the mill.
        static Vector3 MillOut(float i)=>P(Sin(i*PI/8),0,Cos(i*PI/8));
        static float MillRadius(float h)=>3.28f-h*1.13f/10.51f;
        void MillShell(Vector3 foot)
        {
            var inside=C("bd8155");
            var plaster=C("f3deae");
            var ash=C("a39c8b");
            const float inner=2.738f,top=4.16f;
            a.Rod(foot+Y(top),foot+Y(10.51f),MillRadius(top),2.15f,plaster,16);
            // A common deck beneath the planks. There is no raised collision
            // seam at the door or at the centre of the sixteen wedges.
            a.Rod(foot-Y(.074f),foot+Y(.067f),3.142f,3.142f,bark,16);
            for(int i=-7;i<=7;i++)
            {
                float z=.353f*i;
                float r=Sqrt(Max(0,2.733f*2.733f-(Abs(z)+.092f)*(Abs(z)+.092f)));
                a.Box(foot+P(0,.045f,z),P(2*r,.067f,.346f),
                    Color.Lerp(heart,sand,.23f+.097f*Sin(i*3.68f)));
                if(i%3==0)for(int j=-1;j<=1;j+=2)
                    a.Rod(foot+P(j*r*.83f,.071f,z),foot+P(j*r*.83f,.0815f,z),.022f,.022f,shade,5);
            }
            for(int i=0;i<16;i++)
            {
                float angle=(i+.5f)*22.5f;
                var n=MillOut(i+.5f);
                var l=MillOut(i);var r=MillOut(i+1);
                a.Walk(foot+n*1.463f-Y(.013f),P(1.174f,.182f,2.946f),Quaternion.Euler(0,angle,0));
                bool portal=i==7||i==8;
                bool light=i==1||i==5||i==10||i==12||i==14;
                Vector3 Outside(Vector3 side,float y)=>foot+side*MillRadius(y)+Y(y);
                Vector3 Inside(Vector3 side,float y)=>foot+side*inner+Y(y);
                void Wall(float low,float high)
                {
                    Vector3 ol=Outside(l,low),edge=Outside(r,low),ot=Outside(l,high),ou=Outside(r,high);
                    Vector3 il=Inside(l,low),ir=Inside(r,low),it=Inside(l,high),iu=Inside(r,high);
                    var topLight=Color.Lerp(plaster,sand,.054f*(i%4));
                    var lowLight=Color.Lerp(topLight,ash,low<1?.45f:.09f);
                    var lightWash=Color.Lerp(inside,plaster,.44f+.19f*Cos(i*.64f));
                    a.WashQuad(ol,edge,ou,ot,lowLight,lowLight,topLight,topLight);
                    a.WashQuad(ir,il,it,iu,inside,inside,lightWash,lightWash);
                }
                if(portal){Wall(3.08f,top);continue;}
                a.Block(foot+n*2.93f+Y(2.09f),P(1.24f,4.18f,.484f),angle);
                if(light)
                {
                    const float sill=1.23f,head=2.87f;
                    Wall(0,sill);Wall(head,top);
                    var A=Outside(l,sill);var B=Outside(r,sill);
                    var C0=Inside(l,sill);var D=Inside(r,sill);
                    var E=Outside(l,head);var F=Outside(r,head);
                    var G0=Inside(l,head);var H=Inside(r,head);
                    a.Quad(A,B,D,C0,chalk);a.Quad(F,E,G0,H,heart);
                    a.Quad(A,C0,G0,E,bark);a.Quad(D,B,F,H,bark);
                    float mid=(sill+head)*.5f;
                    var across=Vector3.Cross(Vector3.up,n);
                    Vector3 bar=foot+n*2.854f+Y(mid);
                    a.Box(bar-Y(.846f),P(1.32f,.129f,.677f),heart,angle);
                    a.Box(bar+Y(.852f),P(1.32f,.13f,.56f),heart,angle);
                    for(int j=-1;j<=1;j++)a.Box(bar+across*(j*.509f),
                        P(j==0?.047f:.097f,1.65f,.125f),j==0?brass:bark,angle);
                    a.Box(bar+Y(.327f),P(1.098f,.058f,.145f),bark,angle);
                    // A small sunburst in the high light leaves both lower
                    // panes completely open to the bridge and the riverside.
                    for(int j=-1;j<=1;j+=2)
                    {
                        var cross=bar+across*(.448f*j)+Y(.347f);
                        a.Beam(cross,bar+Y(.761f),.044f,.053f,brass);
                    }
                }
                else Wall(0,top);
                for(int j=0;j<3;j++)
                {
                    float y=.156f+.302f*j;
                    var tone=Color.Lerp(granite,chalk,.24f+.16f*Sin(i*3.82f+j));
                    a.Box(foot+n*(3.218f-.11f*y)+Y(y),P(1.211f,.288f,.186f),tone,angle);
                    if(j==2)a.Box(foot+n*3.134f+Y(.953f),P(1.252f,.103f,.218f),chalk,angle);
                }
                if(i%2==1)
                {
                    var stud=foot+l*2.727f;
                    a.Box(stud+Y(2.06f),P(.141f,4.08f,.174f),bark,i*22.5f);
                    a.Beam(stud+Y(2.87f),stud-l*.823f+Y(3.88f),.152f,.152f,heart);
                }
            }

            a.Block(foot+Y(4.13f),P(5.43f,.419f,5.43f));
            // Restore the high tower as an occluder without filling the room.
            for(int i=0;i<4;i++)a.Block(foot+Y(7.41f),P(5.607f,6.57f,2.301f),45*i);
            a.Block(foot+Y(11.683f),P(4.67f,2.002f,4.67f));
            a.Rod(foot+Y(3.962f),foot+Y(4.163f),2.782f,2.774f,bark,16);
            for(int i=-3;i<=3;i++)
            {
                float x=i*.739f;
                float outside=Abs(x)+.366f;
                float length=2*Sqrt(2.736f*2.736f-outside*outside);
                a.Box(foot+P(x,4.007f,0),P(.732f,.136f,length),i%2==0?heart:bark);
            }
            for(int s=-1;s<=1;s+=2)
            {
                a.Box(foot+P(s*1.066f,3.807f,0),P(.218f,.246f,5.14f),bark);
                a.Box(foot+P(0,3.829f,s*1.19f),P(4.97f,.207f,.256f),heart);
            }
            a.Floor(foot+P(0,.078f,-3.02f),new Vector2(2.21f,1.47f),.142f,bark);
            a.Box(foot+P(0,.052f,-3.575f),P(2.34f,.06f,.253f),sand);
            var front=foot-Z(2.985f);
            a.Box(front+Y(3.242f),P(2.53f,.393f,.735f),bark);
            a.Block(front+Y(3.6f),P(2.39f,1.132f,.781f));
            a.Box(front+P(0,3.69f,-.029f),P(2.041f,.673f,.392f),plaster);
            a.Box(front+P(0,3.079f,-.442f),P(2.72f,.113f,.199f),brass);
            RoundLight(front+P(0,3.689f,-.21f),.411f);
            for(int s=-1;s<=1;s+=2)
            {
                var post=front+X(1.156f*s);
                a.Box(post+Y(1.603f),P(.249f,3.164f,.817f),heart);
                a.Box(post+P(0,.28f,-.068f),P(.318f,.493f,.837f),chalk);
                a.Block(post+P(0,1.639f,.249f),P(.266f,3.28f,1.343f));
                // Two doors pinned open, with their straps and latch
                // visible from inside the mill.
                var board=post+P(-.048f*s,1.49f,.363f);
                a.Box(board,P(.112f,2.818f,1.064f),bark);
                for(int i=-2;i<=2;i++)
                    a.Box(board+P(-.058f*s,0,i*.201f),P(.059f,2.792f,.195f),i%2==0?teal:C("277e76"));
                for(int j=-1;j<=1;j+=2)
                    a.Box(board+P(-.088f*s,j*.852f,0),P(.057f,.106f,.97f),brass);
                var pin=board+P(-.128f*s,-.346f,.327f);
                a.Rod(pin+X(.056f*s),pin-X(.024f*s),.087f,.076f,brass,8);
                a.Beam(post+P(0,2.59f,-.386f),post+P(-.46f*s,3.038f,-.386f),.115f,.118f,bark);
            }
            MillStock(foot);
        }

        void MillStock(Vector3 foot)
        {
            // The bran tub and the sheaf leave the east exit lane clear.
            var grain=C("e7b950");var husk=C("d79637");var fibre=C("d5b785");
            var tub=foot+P(-1.394f,.081f,1.884f);
            a.Rod(tub,tub+Y(.689f),.251f,.325f,heart,12);
            for(int i=0;i<12;i++)
            {
                var n=MillOut(i*4f/3);
                a.Beam(tub+n*.247f,tub+n*.325f+Y(.701f),.036f,.033f,bark);
            }
            a.Rod(tub+Y(.102f),tub+Y(.157f),.283f,.289f,granite,12);
            a.Rod(tub+Y(.588f),tub+Y(.649f),.334f,.342f,brass,12);
            a.Rod(tub+Y(.689f),tub+Y(.711f),.282f,.274f,grain,12);
            a.Ball(tub+Y(.71f),P(.27f,.09f,.269f),fibre,10);
            // At the jump apex the capsule's lower centre is 1.612 m
            // above the foundation. Keep its full radius against the rim
            // through the descent so landing cannot embed it in a corner.
            a.Block(tub+Y(.825f),P(.573f,1.650f,.583f),-36);
            // A short shelf and its hanging linen bag occupy the upper
            // part of the narrow alcove, above the low rim of the bin.
            var beam=tub+Y(1.356f);
            a.Box(beam+P(-.051f,0,.081f),P(.566f,.081f,.429f),bark,-36);
            for(int i=-1;i<=1;i+=2)
            {
                var leg=beam+P(.181f*i-.117f,0,.132f*i+.161f);
                a.Beam(leg,leg-Y(.749f),.057f,.066f,heart);
            }
            a.Ball(beam+P(.056f,-.21f,-.072f),P(.152f,.164f,.136f),fibre,8);
            a.Rod(beam+P(.056f,-.12f,-.072f),beam+P(.056f,-.024f,-.072f),.051f,.033f,red,6);
            var straw=foot+P(2.296f,.079f,.521f);
            a.Block(straw+Y(.825f),P(.526f,1.650f,.558f),77);
            for(int i=0;i<13;i++)
            {
                var d=MillOut(i*6.11146f);
                var root=straw+d*.208f;
                var tie=straw+d*.113f+Y(.592f);
                var end=straw+d*(i%2==0?.251f:.167f)+Y(1.02f+.16f*Sin(i*3.82f));
                a.Rod(root,tie,.044f,.039f,i%2==0?husk:grain,5);
                a.Rod(tie,end,.038f,.012f,grain,5);
                var blade=Vector3.Cross(Vector3.up,d);
                a.CityLeaf(tie,tie+.19f*d+.46f*Y(1),blade*.062f,.048f*d,leaf,false);
                a.Rod(end-Y(.015f),end+Y(.236f),.013f,.008f,grain,4);
                for(int j=0;j<5;j++)
                {
                    var bud=end+Y(j*.046f);
                    var wing=blade*(j%2==0?.059f:-.059f);
                    a.Rod(bud,bud+Y(.108f)+wing,.041f,.009f,j%2==0?grain:fibre,4);
                }
            }
            for(int j=-1;j<=1;j++)a.Rod(straw+Y(.571f+j*.048f),straw+Y(.61f+j*.048f),
                .171f,.173f,j==0?red:bark,10);
            // Lower bearing, stone table and wooden flour chute.
            var table=foot+Z(.174f);
            a.Rod(table+Y(.071f),table+Y(.21f),.707f,.677f,bark,12);
            for(int i=0;i<8;i++)
            {
                var p=table+MillOut(i*2+.5f)*.51f;
                a.Box(p+Y(.336f),P(.185f,.438f,.219f),heart,45*i+11.25f);
            }
            a.Rod(table+Y(.485f),table+Y(.543f),.708f,.724f,brass,16);
            a.Rod(table+Y(.543f),table+Y(.687f),.72f,.693f,granite,16);
            a.Rod(table+Y(.687f),table+Y(.716f),.697f,.692f,chalk,16);
            a.Rod(table+Y(.608f),table+Y(.659f),.721f,.72f,shade,16);
            a.Block(table+Y(2.02f),P(1.407f,4.037f,1.406f));
            var chute=table+P(0,.473f,-.7f);
            a.Box(chute,P(.344f,.069f,.258f),heart);
            a.Block(chute+Y(.406f),P(.344f,1.645f,.265f));
            for(int s=-1;s<=1;s+=2)
                a.Box(chute+P(s*.154f,.057f,0),P(.041f,.139f,.293f),bark);
            a.Ball(table+P(0,.163f,-.638f),P(.25f,.116f,.18f),fibre,8);
            a.Box(table+P(.45f,3.821f,0),P(2.038f,.213f,.261f),bark);
            a.Block(table+P(.402f,3.568f,0),P(2.056f,.857f,1.269f));
        }

        // Gear and runner share the pivot. The two wheels have matching
        // pitch and an initial half-tooth stagger to keep them in mesh.
        void GrindingTrain(Vector3 foot,PierGardenRotor drive)
        {
            var p=foot+Z(.174f);const float pitch=.0315f;
            Transform Spur(bool runner)
            {
                int n=runner?18:12;
                float r=n*pitch;
                var owner=new GameObject(runner?"风磨 · 上扇":"风磨 · 传动");
                owner.transform.SetParent(w.root,false);
                owner.transform.localPosition=p+(runner?Vector3.zero:X(30*pitch));
                var gear=new TideArt(new TideLayout(w.zone,owner.transform),a);
                var c=Y(3.327f);
                var axis=runner?Y(.738f):Y(3.117f);
                gear.Rod(axis,Y(4.098f),.099f,.113f,bark,8);
                gear.Rod(c-Y(.157f),c+Y(.159f),.159f,.157f,brass,10);
                gear.Rod(c-Y(.073f),c+Y(.072f),r-.049f,r-.049f,heart,n);
                for(int j=0;j<n;j++)
                {
                    float angle=360f*j/n;
                    var spoke=MillOut(16f*angle/360);
                    gear.Box(c+spoke*(r-.014f),P(.079f,.129f,.114f),j%3==0?sand:chalk,angle);
                    if(j%3==0)gear.Beam(c+spoke*.126f-Y(.074f),c+spoke*(r-.079f)-Y(.074f),.078f,.047f,bark);
                }
                if(runner)
                {
                    gear.Rod(Y(.719f),Y(.963f),.687f,.627f,C("b6ada1"),16);
                    gear.Rod(Y(.792f),Y(.837f),.68f,.669f,shade,16);
                    gear.Rod(Y(.919f),Y(.964f),.651f,.639f,brass,16);
                    gear.Rod(Y(.962f),Y(1.015f),.328f,.254f,bark,12);
                    for(int j=0;j<16;j++)
                    {
                        var start=MillOut(j)*.333f+Y(.966f);
                        var end=MillOut(j+.52f)*.593f+Y(.966f);
                        gear.Beam(start,end,.017f,.011f,j%2==0?chalk:granite);
                    }
                    for(int j=0;j<4;j++)
                    {
                        var ring=Y(1.013f+j*.032f);
                        gear.Rod(ring,ring+Y(.027f),.143f,.144f,j%2==1?red:brass,8);
                    }
                    gear.Rod(Y(2.944f),Y(3.047f),.141f,.154f,granite,8);
                }
                gear.Finish();
                return owner.transform;
            }
            drive.Connect(Spur(true),Spur(false));
        }
    }
}
