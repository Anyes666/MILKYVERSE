using UnityEngine;

namespace Milk.Tide
{
    public static partial class CityGarden
    {
        sealed partial class Garden
        {
            // 051. Recessed panels sit on the existing leaf; the repeated
            // street doors keep their original width, height and clearance.
            void DoorJoinery(Vector3 face,Vector3 n,float width,float height,bool glazed,bool amber)
            {
                Vector3 x=Vector3.Cross(U,-n);
                var stonework=amber?pearl:stone;
                var frame=amber?wood:tile;
                var trim=amber?Color.Lerp(orange,wood,.65f):Color.Lerp(blue,tile,.48f);
                var cap=face+U*height;
                a.CityTrim(cap-x*(width*.56f),cap+x*(width*.56f),n,.18f,.076f,stonework);
                a.CityTrim(cap-x*(width*.61f)+.114f*U,cap+x*(width*.61f)+.114f*U,n,.104f,.115f,gold);
                for(int s=-1;s<=1;s+=2)
                {
                    var post=face+width*.492f*s*x;
                    a.CityTrim(post,post+U*(height+.098f),n,.165f,.08f,stonework);
                    a.CityTrim(post,post+.391f*U,n,.211f,.093f,shade);
                }
                for(int j=0;j<3;j++)
                {
                    var bar=face+U*height*(j==0?.085f:j==1?.36f:.932f);
                    a.CityTrim(bar-x*width*.48f,bar+x*width*.48f,n,.122f,.043f,trim);
                }
                var bottom=face+height*.36f*U+.013f*n;
                for(int i=-2;i<2;i++)
                {
                    var corner=bottom+width*.204f*i*x;
                    var edge=width*.204f*x;
                    if(glazed)
                    {
                        float tint=i%2==0?.22f:.11f;
                        a.CityGlass(corner,edge,height*.57f,n,Color.Lerp(amber?wood:tile,ink,tint),
                            Color.Lerp(amber?gold:blue,ink,tint),Color.Lerp(amber?honey:glass,ink,tint));
                    }
                    if(i%2==0||glazed)a.CityTrim(corner,corner+height*.57f*U,n,.054f,.031f,frame);
                }
                a.CityTrim(bottom+width*.408f*x,bottom+width*.408f*x+height*.57f*U,n,.054f,.031f,frame);
                if(glazed)
                    for(int i=1;i<=2;i++)
                    {
                        var rail=bottom+U*height*.19f*i+n*.008f;
                        a.CityTrim(rail-width*.427f*x,rail+width*.427f*x,n,.054f,.034f,frame);
                    }
                for(int s=-1;s<=1;s+=2)
                {
                    var center=face+.224f*height*U+s*.207f*width*x;
                    var half=x*(width*.163f);
                    var high=U*(.096f*height);
                    a.CityTrim(center-half-high,center+half-high,n,.055f,.029f,trim);
                    a.CityTrim(center-half+high,center+half+high,n,.055f,.029f,trim);
                    a.CityTrim(center-half-high,center-half+high,n,.055f,.029f,trim);
                    a.CityTrim(center+half-high,center+half+high,n,.055f,.029f,trim);
                }
            }

            // 017: the arch is a passage. The two runs of houses frame the
            // water terrace at the end of the lane, not a painted vanishing point.
            void FlowerLane()
            {
                Terrace(-20,-10,-23,-10,High,pearl);
                a.Box(V(-15,2.72f,-16.5f),V(9.8f,7.3f,12.98f),shade);
                Railing(V(-20,High,-22.87f),V(-17.74f,High,-22.87f),true);
                Railing(V(-12.26f,High,-22.87f),V(-10,High,-22.87f),true);
                for(int s=-1;s<=1;s+=2)
                {
                    Vector3 inward=-s*R;
                    for(int i=0;i<3;i++)
                    {
                        var p=V(-15+3.45f*s,High,-9.55f-4.22f*i);
                        float height=6.38f+.69f*((i+s+2)%3);
                        var wall=p-inward*.76f+U*(height*.5f-3.75f);
                        var extent=V(1.52f,height+7.5f,4.24f);
                        a.Box(wall,extent,i==1?chalk:plaster);
                        a.Block(wall,extent);
                        a.Box(p+U*.23f,V(.27f,.46f,4.21f),stone);
                        // A staggered stone plinth brightens the shaded foot
                        // of the lane without placing loose stones on the path.
                        for(int k=0;k<5;k++)
                        {
                            var start=p+.137f*inward+U*.249f+F*(k*.84f-2.09f);
                            var tint=Color.Lerp(pearl,shade,.21f+.12f*Mathf.Cos(k*2.75f+i+s));
                            a.CityTrim(start,start+F*.819f,inward,.392f,.024f,tint);
                        }
                        a.CityTrim(p-2.1f*F+.47f*U+.114f*inward,p+2.1f*F+.47f*U+.114f*inward,
                            inward,.077f,.067f,stone);
                        a.Box(p+height*U-.58f*inward,V(2.21f,.23f,4.31f),pearl);
                        a.Box(p+inward*.13f+U*1.4f,V(.25f,2.8f,1.49f),ink);
                        a.Block(p+inward*.16f+U*1.4f,V(.32f,2.8f,1.49f));
                        for(int j=-3;j<=3;j++)
                        {
                            var slat=p+inward*.251f+F*(j*.196f);
                            a.CityTrim(slat,slat+2.67f*U,inward,.194f,.062f,j%2==0?tile:Color.Lerp(tile,blue,.35f));
                        }
                        DoorJoinery(p+inward*.316f,inward,1.49f,2.8f,i==1,s>0);
                        a.Ball(p+inward*.39f+U*1.17f+F*.46f,V(.09f,.09f,.09f),gold,6);
                        Window(p+4.11f*U+inward*.09f,1.47f,1.72f,s*90,i%2==0);
                        for(int k=-1;k<=1;k+=2)
                        {
                            var shutter=p+inward*.078f+U*4.73f+F*(1.048f*k);
                            a.Box(shutter,V(.164f,1.46f,.458f),tile);
                            for(int j=-3;j<=3;j++)
                            {
                                var slat=shutter+.091f*inward+.178f*j*U;
                                a.CityTrim(slat-.185f*F,slat+.185f*F,inward,.15f,.031f,Color.Lerp(tile,blue,.47f));
                            }
                        }
                        a.Beam(p+3.69f*U+inward*.71f,p+3.69f*U-inward*.08f,.14f,.12f,wood);
                        Spray(p+3.977f*U+inward*.41f+F*.47f,1.05f,i==2?peach:ruby,true);
                        var box=p+3.68f*U+inward*.41f+F*.47f;
                        a.Box(box,V(.69f,.31f,1.91f),wood);
                        a.Box(box+.149f*U,V(.77f,.073f,1.98f),gold);
                        for(int k=-1;k<=1;k+=2)
                        {
                            var arm=box+.685f*k*F-.168f*U;
                            a.Beam(arm-.433f*inward,arm+.29f*inward,.095f,.091f,wood);
                            a.Beam(arm-.395f*inward-.428f*U,arm+.149f*inward,.085f,.087f,wood);
                        }
                        Runner(box+.375f*inward+.69f*F+.23f*U,F,inward,1.39f+.149f*i,s+i,true);
                        Runner(box+.36f*inward-.79f*F+.18f*U,F,inward,1.22f-.13f*i,s-i,true);
                        if((i+s+3)%3!=1)
                        {
                            var peg=p+F*1.39f+U*(2.56f+.175f*i);
                            var hook=peg+.47f*inward;
                            a.Beam(peg-.18f*U,peg+.192f*U,.12f,.118f,wood);
                            a.Beam(peg,hook,.068f,.072f,wood);
                            a.Beam(peg-.183f*U,hook-.107f*inward,.058f,.054f,gold);
                            a.Rod(hook,hook-.122f*U,.028f,.031f,ink,5);
                            Lamp(hook-.358f*U,.251f);
                        }
                        var pot=p+inward*.74f-F*1.28f;
                        Planter(pot,.59f,i%2==0?orange:pink);
                        for(int j=0;j<3;j++)
                        {
                            var bud=pot+U*1.42f+Ray(j*2.094f)*.26f;
                            a.Rod(pot+1.116f*U,bud,.018f,.011f,leaf,4);
                            a.CityBloom(bud,(inward+.69f*U).normalized,.18f,j==0?light:honey,j,true);
                        }
                    }
                    var tip=V(-15+4.78f*s,High,-19.99f);
                    Railing(tip,tip-F*2.88f,false);
                    Planter(tip+inward*.94f-F*1.6f,.92f,ruby);
                    var bracket=V(-15+2.8f*s,High+5.3f,-14.7f);
                    a.Rod(bracket,bracket-inward*.84f,.055f,.062f,wood,6);
                    Pendant(bracket,1.35f);
                }
                for(int j=0;j<16;j++)
                    for(int k=-2;k<=2;k++)
                    {
                        var p=V(-15+k*.93f+(j%2==0?.18f:-.18f),High+.016f,-8.16f-j*.88f);
                        var color=Color.Lerp(stone,poolTile,Pick(.11f,.69f));
                        var dx=R*.43f;var dz=F*.404f;
                        a.Quad(p-dx-dz,p-dx+dz*.86f,p+dx+dz,p+dx-dz*.93f,color);
                    }
                Compass(V(-15,High+.022f,-20.99f),1.29f,blue,honey);

                // 014: a sheltered loggia over the water on the far shore.
                Terrace(-15.25f,-4.75f,65,69.5f,0,pearl);
                Railing(V(-15.23f,0,69.36f),V(-4.77f,0,69.36f),false);
                foreach(int s in new[]{-1,1})
                {
                    var p=V(-10+3.82f*s,0,68.04f);
                    Planter(p,.91f,peach);
                    a.Tree(p+.69f*U,4.08f,jade,30+s);
                    a.Block(p+U*1.88f,V(.61f,3.74f,.61f));
                }
            }

            // 091: bamboo joints, folded leaves and low floating lanterns
            // bracket the stepping stones; the boat crosses further north.
            void LanternBank()
            {
                for(int i=-7;i<=7;i++)
                {
                    var foot=V(i*1.91f,Pool,9.56f);
                    a.Rock(foot,V(1.25f,.61f,.74f),shadow,180+i);
                    for(int j=-1;j<=1;j++)
                    {
                        var start=foot+R*j*.39f+F*Pick(-.15f,.17f);
                        var delta=V(Pick(-.32f,.32f),Pick(3.56f,6.34f),Pick(.06f,.57f));
                        a.Rod(start,start+delta,.099f,.062f,j==0?leaf:jade,6);
                        for(int n=1;n<=4;n++)
                        {
                            var ring=start+delta*(n*.2f);
                            a.Rod(ring,ring+.066f*U,.112f,.104f,jade,6);
                            if(n<3)continue;
                            var end=ring+V(j==1?-.57f:.49f,.25f,.32f);
                            a.Sail(ring,end-.19f*F,end+.31f*F-.15f*U,end+.19f*U,leaf,0,.05f,.14f,.05f);
                        }
                    }
                    if(i%2==0)continue;
                    Vector3 lamp=V(i*1.87f,Pool+.1f,15.21f+.21f*Mathf.Cos(i));
                    a.Rod(lamp-.18f*U,lamp,.36f,.39f,wood,8);
                    Lamp(lamp+U*.29f,.33f);
                    Disk(lamp-.057f*U,.55f,glass,10);
                    for(int j=0;j<3;j++)
                        Inlay(lamp+F*(.54f+j*.27f)-.048f*U,.53f-j*.12f,.058f,honey);
                }
            }
        }
    }
}
