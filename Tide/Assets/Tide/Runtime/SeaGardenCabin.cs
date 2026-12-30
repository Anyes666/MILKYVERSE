using UnityEngine;

namespace Milk.Tide
{
    public static partial class SeaGarden
    {
        sealed partial class Bay
        {
            // A refit of the working cabin. Keep the original four clear bores,
            // open entrance, chart, worktops and compass rose.
            void CabinFittings(Vector3 p)
            {
                for(int i=0;i<4;i++) PortClamps(p+P(4.51f,2.22f,(i-1.5f)*1.84f));
                for(int i=-1;i<=1;i++) SightGlass(p+P(4.51f,2.79f,i*1.84f),i);
                PressureLines(p);
                CabinLight(p);
                for(int s=-1;s<=1;s+=2) DeckAccess(p+P(1.72f,.038f,2.48f*s),s);
            }

            // An octagonal rim and a dished, shaded centre. The two in-plane
            // axes wind towards the viewer. Back is buried in a solid surface.
            void CabinPlate(Vector3 p,Vector3 x,Vector3 y,float w,float h,float cut,
                            float depth,Color metal,Color body)
            {
                var n=Vector3.Cross(x,y);
                Vector3 Corner(int i,float inset)
                {
                    int j=i%8;
                    float u=w*.5f-inset,v=h*.5f-inset;
                    float c=cut-inset*.52f;
                    if(j==1||j==2||j==5||j==6)u-=c;else v-=c;
                    return x*(j<2||j>5?u:-u)+y*(j<4?v:-v);
                }
                Color shade=Color.Lerp(body,midnight,.45f);
                for(int i=0;i<8;i++){
                    Vector3 q=p+Corner(i,0),r=p+Corner(i+1,0);
                    Vector3 a0=p+Corner(i,cut*.46f)+n*depth,b0=p+Corner(i+1,cut*.46f)+n*depth;
                    Vector3 a1=p+Corner(i,cut*.85f)+n*(depth*.72f),b1=p+Corner(i+1,cut*.85f)+n*(depth*.72f);
                    var tint=Color.Lerp(metal,i<3?light:walnut,i<3?.39f:.41f);
                    a.Quad(q,r,b0,a0,tint);
                    a.Quad(a0,b0,b1,a1,i<3?walnut:metal);
                    a.Tri(a1,b1,p+n*(depth*.72f),i<3?body:shade);
                }
            }

            void PortClamps(Vector3 c)
            {
                // The .631 m aperture starts inside the gold return. These
                // catches bridge the flange at 11 and 1 o'clock, between studs.
                for(int s=-1;s<=1;s+=2){
                    var radial=P(0,.92388f,s*.38268f);
                    var tandem=P(0,-s*.38268f,.92388f);
                    var heel=c+radial*.768f-P(.154f,0,0);
                    var q=Quaternion.Euler(s*22.5f,0,0);
                    a.Cube(heel,P(.105f,.179f,.151f),q,walnut);
                    a.Cube(heel-P(.049f,0,0),P(.054f,.173f,.108f),q,brass);
                    var pin=heel-P(.078f,0,0)+radial*.029f;
                    a.Rod(pin-tandem*.105f,pin+tandem*.105f,.033f,.033f,gold,7);
                    a.Cube(heel-P(.066f,0,0)-radial*.072f,P(.038f,.045f,.114f),q,light);
                }
                // Segmented reflections on the reveal, matching the 32 flats.
                Vector3 Lip(int i,float r) => c-P(.1765f,0,0)+P(0,Mathf.Sin(Turn*i/32),Mathf.Cos(Turn*i/32))*r;
                for(int i=0;i<32;i++){
                    var color=i<3||i>27?brass:i>4&&i<10||i>17&&i<21?white:light;
                    a.Quad(Lip(i,.66f),Lip(i,.672f),Lip(i+1,.672f),Lip(i+1,.66f),color);
                }
            }

            void SightGlass(Vector3 p,int i)
            {
                // Set into the upper spandrels, above the existing hinge
                // pins and beyond the instruments standing on the counter.
                var glass=p-P(.201f,0,0);
                a.Box(p+P(-.082f,.016f,0),P(.173f,.553f,.067f),dark);
                CabinPlate(p-P(.096f,0,0),Vector3.forward,Vector3.up,.226f,.482f,.05f,.061f,brass,patina);
                a.Box(glass+P(.036f,0,0),P(.058f,.419f,.116f),midnight);
                float level=.143f+.061f*(1-i);
                var basePoint=glass-Up(.177f);
                a.TrialTurn(basePoint,8,(0,.052f,patina),(level-.022f,.052f,teal),
                    (level,.052f,foam),(level+.015f,.052f,jade),(.354f,.052f,dark));
                for(int j=0;j<2;j++){
                    var cap=basePoint+Up(j*.354f);
                    a.TrialTurn(cap-Up(.042f),8,(0,.069f,bronze),(.024f,.082f,gold),(.071f,.079f,brass),(.084f,.062f,light));
                }
                for(int j=1;j<7;j++){
                    var tick=basePoint+P(-.054f,.048f*j,0);
                    var d=P(0,0,j%3==0?.029f:.017f);
                    a.Quad(tick-d,tick+d,tick+d+Up(.009f),tick-d+Up(.009f),white);
                }
            }

            void PressureLines(Vector3 p)
            {
                // The old pressure chart feeds a pair of shutoff wheels and
                // the riser beside it. The hardware stays shallower than the
                // face of the large dial, outside the walking lane.
                var panel=p+P(1.973f,2.26f,-3.587f);
                for(int s=-1;s<=1;s+=2){
                    var wheel=panel+P(s*.456f,-1.102f,.211f);
                    a.Rod(wheel-P(0,0,.107f),wheel,.084f,.054f,bronze,8);
                    var rim=s<0?terra:jade;
                    a.TrialHoop(wheel,Vector3.right*.136f,Up(.136f),.022f,rim,16);
                    for(int j=0;j<4;j++){
                        var arm=Radial(Turn*j/4+.36f);
                        a.Beam(wheel,wheel+arm*.134f,.023f,.033f,brass);
                    }
                    a.Rod(wheel-P(0,0,.007f),wheel+P(0,0,.032f),.052f,.043f,gold,6);
                    a.Rod(wheel+P(0,0,.029f),wheel+P(0,0,.041f),.029f,.027f,walnut,6);
                    var branch=wheel-P(0,.003f,.119f);
                    a.TrialCord(branch,branch+Up(.312f),branch+P(-.152f*s,.312f,-.041f),.034f,.029f,brass,5);
                    a.Rod(branch+Up(.05f),branch+Up(.107f),.05f,.048f,bronze,7);
                    // Plated feet, screws and changeover flags on the dials.
                    var end=panel+P(.875f*s,-.634f,.075f);
                    CabinPlate(end-P(0,0,.011f),Vector3.right,Vector3.up,.174f,.139f,.03f,.028f,brass,patina);
                    a.Rod(end+P(0,0,.007f),end+P(0,0,.039f),.041f,.028f,light,6);
                    var tube=panel+P(.607f,.28f*s,.117f);
                    a.Rod(tube,tube+P(.448f,0,0),.033f,.033f,bronze,7);
                    for(int j=0;j<2;j++){
                        var band=tube+P(.263f+j*.107f,0,0);
                        a.Rod(band,band+P(.038f,0,0),.047f,.047f,gold,7);
                    }
                    var signal=panel+P(.607f,.614f*s,.071f);
                    CabinPlate(signal-P(0,0,.005f),Vector3.right,Vector3.up,.46f,.137f,.031f,.022f,brass,midnight);
                    for(int j=-3;j<=3;j++)
                        a.Box(signal+P(j*.052f,0,.016f),P(.033f,.054f,.021f),
                            j>s+1?dark:j==s+1?white:s>0?jade:terra);
                }
                var dial=panel+P(-.251f,0,.084f);
                a.TrialHoop(dial,Vector3.right*.604f,Up(.604f),.018f,bronze,32);
                for(int j=0;j<12;j++){
                    var pin=dial+Radial(Turn*j/12+.13f)*.607f;
                    a.Rod(pin-P(0,0,.018f),pin+P(0,0,.031f),.037f,.024f,light,6);
                }
                var riser=p+P(.52f,0,-3.31f);
                foreach(var h in new[]{.24f,1.16f,3.19f,3.86f}){
                    var q=riser+Up(h);
                    a.TrialTurn(q,10,(-.091f,.134f,walnut),(-.066f,.165f,brass),
                        (.012f,.164f,bronze),(.039f,.168f,gold),(.065f,.139f,brass));
                    a.Box(q+P(0,0,-.214f),P(.191f,.119f,.211f),dark);
                }
                var feed=riser+P(.364f,1.526f,-.165f);
                a.TrialCord(riser+Up(1.16f),riser+P(.364f,1.16f,0),feed,.051f,.042f,brass,6);
                a.Rod(feed,feed+P(.057f,0,0),.067f,.069f,gold,7);
            }

            void CabinLight(Vector3 p)
            {
                // A shallow compass light fits in the clear bay between the
                // existing overhead pipes and mirrors the brass deck inlay.
                var crown=p+P(1.485f,4.577f,0);
                a.TrialTurn(crown,24,(-.184f,.343f,white),(-.169f,.41f,light),
                    (-.163f,.431f,bronze),(-.185f,.464f,gold),(-.146f,.49f,brass),
                    (-.112f,.523f,walnut),(-.071f,.568f,patina),(-.038f,.585f,brass),(.01f,.589f,midnight));
                var lens=crown-Up(.187f);
                a.Rod(lens+Up(.016f),lens-Up(.036f),.086f,.064f,brass,12);
                for(int j=0;j<8;j++){
                    var d=Ray(Turn*j/8);var x=Ray(Turn*(j+2)/8);
                    var inner=lens+d*.063f;
                    a.Tri(inner-x*.026f,inner+x*.026f,lens+d*(j%2==0?.345f:.206f),j%2==0?brass:honey);
                    var bolt=lens+d*.455f;
                    a.Rod(bolt+Up(.025f),bolt-Up(.012f),.031f,.021f,light,6);
                }
                a.Glow(lens-Up(.041f),.81f,gold);
                for(int s=-1;s<=1;s+=2){
                    var lamp=crown+P(0,0,2.14f*s);
                    CabinPlate(lamp+Up(.012f),Vector3.right,Vector3.forward,.607f,1.668f,.113f,.123f,
                        bronze,midnight);
                    for(int j=-1;j<=1;j++){
                        var strip=lamp+P(j*.132f,-.082f,0);
                        a.Box(strip,P(.089f,.042f,1.268f),j==0?white:jade);
                    }
                    for(int j=-1;j<=1;j+=2){
                        var collar=lamp+P(0,-.088f,j*.616f);
                        a.Box(collar,P(.448f,.072f,.084f),brass);
                    }
                }
            }

            // A pair of removable edged deck panels with slatted drains and
            // recessed pull rings. All are below 4 cm above the collision floor.
            void DeckAccess(Vector3 p,int s)
            {
                CabinPlate(p,Vector3.forward,Vector3.right,.794f,2.419f,.093f,.009f,brass,dark);
                for(int j=-1;j<=1;j++){
                    var q=p+P(.741f*j,.006f,0);
                    CabinPlate(q,Vector3.forward,Vector3.right,.591f,.699f,.048f,.005f,bronze,j==0?enamel:patina);
                    if(j!=0){
                        for(int k=-3;k<=3;k++){
                            var mid=q+P(k*.072f,.006f,0);
                            var x=P(.021f,0,0);var z=P(0,0,.195f);
                            a.WashQuad(mid-x-z,mid-x+z,mid+x+z,mid+x-z,midnight,midnight,dark,dark);
                            a.Quad(mid+x-z,mid+x+z,mid+x+z+P(.011f,0,0),mid+x-z+P(.011f,0,0),jade);
                        }
                    }else{
                        var turn=q+Up(.006f);
                        a.Rod(turn-Up(.004f),turn,.161f,.157f,midnight,16);
                        a.TrialHoop(turn+Up(.003f),Vector3.forward*.117f,Vector3.right*.117f,.009f,gold,14);
                        a.Box(turn+P(0,.003f,.108f*s),P(.096f,.014f,.047f),brass);
                    }
                }
            }
        }
    }
}
