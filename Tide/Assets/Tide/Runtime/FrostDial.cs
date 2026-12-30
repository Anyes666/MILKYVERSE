using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class FrostLanding
    {
        GameObject Piece(string title,Vector3 at,System.Action<TideArt> paint)
        {
            var go=new GameObject(title);
            go.transform.SetParent(area.root,false);go.transform.localPosition=at;
            var model=new TideArt(new TideLayout(Shore.Pier,go.transform),art);
            paint(model);model.Finish();
            return go;
        }
        Transform globe,dial,regulator,bell,dish,flag;
        GameObject signal,stack,tea;
        Material stackMat,teaMat;
        readonly GameObject[] paintStars=new GameObject[3],stars=new GameObject[3];
        GameObject mistGlow,festoon;
        void Dial()
        {
            var center=Look[4];
            globe=Piece("Terrestrial globe",center,a=>CedarAtlas.Globe(a,Vector3.zero)).transform;
            var hub=center+Y(1.071f);
            art.Rod(center+Y(.558f),hub,.032f,.035f,Rivet,8);
            art.Rod(hub-X*.056f,hub, .406f,.416f,Blue,24);
            art.Rod(hub,hub+X*.027f,.372f,.372f,Ebon,24);
            for(int i=0;i<30;i++){
                float t=i*PI/15;
                var dir=Y(Cos(t))+Z*Sin(t);
                var p=hub+X*.04f;
                art.Beam(p+dir*(i%5==0?.314f:.355f),p+dir*.386f,.012f,.011f,Bone);
            }
            for(int i=0;i<14;i++){
                Vector3 Rim(int k)=>hub+X*.072f+Y(.288f)+P(0,Cos(k*PI/7),Sin(k*PI/7))*.163f;
                art.Beam(Rim(i),Rim(i+1),.029f,.029f,Gilt);
            }
            dial=Piece("Sky pointer",hub+X*.086f,a=>{
                a.Beam(Vector3.zero,Y(.278f),.035f,.034f,Gilt);
                a.Rod(-X*.018f,X*.021f,.059f,.062f,Rivet,8);
                var c=Y(.277f);
                for(int k=0;k<10;k++){
                    Vector3 Tip(int j)=>c+P(0,Cos(j*PI*.2f),Sin(j*PI*.2f))*(j%2==0?.104f:.047f);
                    a.Tri(c+X*.027f,Tip(k),Tip(k+1),Candle);
                    a.Tri(c-X*.019f,Tip(k+1),Tip(k),Rivet);
                }
            }).transform;
            signal=Piece("In ring",hub+Y(.29f)+X*.119f,a=>a.Glow(Vector3.zero,.231f,Candle));
            for(int k=0;k<3;k++){
                var v=hub+Y(-.5f)+Z*((k-1)*.21f);
                art.Rod(v,v+X*.051f,.09f,.088f,Rivet,9);
                stars[k]=Piece("Marked pupil "+k,v+X*.069f,a=>{
                    a.Ball(Vector3.zero,P(.054f,.073f,.073f),Candle,7);
                    a.Glow(X*.035f,.144f,Candle);
                });
            }
        }
        void Props()
        {
            Dial();
            HillMarket.Vapour(area,art,Engine+P(4.898f,5.77f,0),"Locomotive steam",out stack,out stackMat);
            stack.transform.localScale=Vector3.one*3.75f;
            stackMat.SetFloat("_Span",4.46f);
            HillMarket.Vapour(area,art,Look[7]+Y(.153f),"Teacup",out tea,out teaMat);
            var hub=Look[0];
            art.Rod(hub-Z*.785f,hub,.088f,.098f,Rivet,8);
            regulator=Piece("Regulator",hub,a=>{
                for(int i=0;i<16;i++){
                    Vector3 Ac(int t)=>P(Cos(t*PI/8),Sin(t*PI/8),0)*.462f;
                    a.Rod(Ac(i),Ac(i+1),.053f,.053f,Scarlet,6);
                    if(i%4==0)a.Rod(Ac(i),Vector3.zero,.027f,.044f,Rivet,6);
                }
                a.Ball(Vector3.zero,P(.121f,.121f,.13f),Wheel,8);
                a.Rod(Y(.459f),Y(.459f)+Z*.218f,.043f,.049f,Rivet,7);
            }).transform;
            var chime=Look[1]+Y(1.15f);
            art.Rod(chime,chime+Y(1.87f),.021f,.032f,Rivet,6);
            bell=Piece("Conductor bell",chime,a=>{
                a.Rod(Vector3.zero,-Y(.46f),.087f,.264f,Gilt,12);
                a.Rod(-Y(.414f),-Y(.49f),.278f,.289f,Ochre,12);
                a.Ball(-Y(.565f),P(.073f,.122f,.073f),Rivet,8);
                a.Rod(-Y(.612f),-Y(.873f),.014f,.014f,Gilt,6);
                a.Ball(-Y(.913f),P(.057f,.064f,.056f),Scarlet,6);
            }).transform;
            dish=Piece("Tangerines",Look[3],a=>{
                a.Rod(Vector3.zero,Y(.065f),.194f,.292f,Blue,12);
                a.Rod(Y(.06f),Y(.084f),.31f,.31f,Gilt,12);
                for(int j=0;j<5;j++){
                    var c=Spin(j*PI*.4f)*.163f+Y(.149f);
                    a.Ball(c,P(.102f,.091f,.105f),j==2?Scarlet:Ochre,8);
                    a.Ball(c+Y(.079f),P(.033f,.024f,.035f),Spruce,5);
                }
                a.Ball(Y(.248f),P(.136f,.116f,.122f),Gilt,9);
            }).transform;
            Color[] pigments={Gilt,Blue,Scarlet};
            for(int i=0;i<3;i++){
                var tone=pigments[i];
                paintStars[i]=Piece("Window pigment "+i,Look[5]+P(-.302f,.413f,-.018f),a=>{
                    for(int k=0;k<10;k++){
                        Vector3 Arm(int j)=>P(Sin(j*PI/5),Cos(j*PI/5),0)*(j%2==0?.245f:.124f);
                        a.Tri(-Z*.014f,Arm(k),Arm(k+1),k%2==0?tone:Color.Lerp(tone,Bone,.25f));
                    }
                });
            }
            mistGlow=Piece("Stone lantern",Look[6],a=>a.Glow(Vector3.zero,.885f,Candle));
            flag=Piece("Model sloop",Look[8],a=>CanvasLodge.Ship(a,Vector3.zero)).transform;
        }
        static void Active(GameObject part,bool on)
        {if(part.activeSelf!=on)part.SetActive(on);}
        void Cloud(GameObject plume,Material material,float t,float length,bool calm)
        {
            Active(plume,t>0);
            if(t<=0)return;
            material.SetFloat("_Clock",length-t);
            material.SetFloat("_Calm",calm?1:0);
            material.SetFloat("_Fade",(material==stackMat?3.85f:1.42f)*Min(Clamp01((length-t)*4),Clamp01(t*2)));
        }
        void UpdateProps(bool calm)
        {
            float Curl(int i)=>calm?0:Sin(ages[i]*10.8f)*Sin(PI*ages[i]/1.07f);
            Cloud(stack,stackMat,steamTime,2.61f,calm);
            Cloud(tea,teaMat,ages[7],1.07f,calm);
            Active(festoon,bright);
            Active(mistGlow,ages[6]>0);
            for(int i=0;i<3;i++){Active(paintStars[i],color==i);Active(stars[i],streak>i);}
            Active(signal,Aligned||repeat&&phase==0);
            dial.localRotation=Quaternion.AngleAxis(angle,X);
            globe.localRotation=Quaternion.Euler(-11,(calm?0:angle)+streak*64,14);
            regulator.localRotation=Quaternion.AngleAxis(calm?0:Sin(PI*Clamp01(steamTime/2.61f))*174,Z);
            bell.localRotation=Quaternion.AngleAxis(32*Curl(1),Z);
            flag.localRotation=Quaternion.Euler(0,Curl(8)*32,0);
            dish.localRotation=Quaternion.Euler(0,calm?0:180*SmoothStep(0,1,ages[3]/1.07f),0);
        }
    }
}
