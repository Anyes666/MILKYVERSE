using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Keepsakes belong to the table, never to a save slot or inventory.
        readonly GameObject[] tablePieces=new GameObject[5];
        GameObject holding;
        float handClock, guestStep;
        Vector3 guestStart;
        void MakeTablePieces(TideArt parent)
        {
            var indigo=TideArt.C("175384");var sky=TideArt.C("71e4dd");var glaze=TideArt.C("fff2d2");
            var gold=TideArt.C("f1b655");var scarlet=TideArt.C("df3829");
            for(int i=0;i<tablePieces.Length;i++){
                var obj=tablePieces[i]=Child(i==4?"今日汤 · 荷叶青瓷":TableObjects[i],field.root.transform);
                var art=new TideArt(new TideLayout(Shore.Pier,obj.transform),parent);
                Vector3 Loop(float a)=>new Vector3(Sin(a)*.113f,.018f*Cos(a),.049f*Sin(2*a));
                if(i==0){
                    for(int j=0;j<44;j++)art.Rod(Loop(PI*j/22),Loop(PI*(j+1)/22),.009f,.009f,scarlet,6);
                    art.Ball(Up*.009f,new Vector3(.024f,.025f,.022f),gold,10);
                    for(int j=-1;j<=1;j+=2){
                        var from=new Vector3(.009f*j,0,0);var to=new Vector3(j*.043f,-.049f,-.058f);
                        art.Rod(from,to,.006f,.01f,scarlet);
                        art.Rod(to,to-Up*.014f,.013f,.013f,gold);
                        art.Rod(to-Up*.014f,to-Up*.053f,.01f,.019f,scarlet);
                    }
                }else if(i==1){
                    Vector3 Ear(float a)=>new Vector3(-.066f+.113f*Cos(a),.086f+.078f*Sin(a),.005f*Cos(a*2));
                    for(int n=0;n<27;n++){
                        var start=Ear((n-13.5f)*.126f);var end=Ear((n-12.5f)*.126f);
                        art.Rod(start,end,.019f,.019f,n==4||n==22?indigo:glaze,12);
                        art.Ball(start,Vector3.one*.0186f,glaze,8);
                    }
                    art.Ball(Ear(1.7f),new Vector3(.026f,.02f,.025f),glaze);
                }else if(i==2){
                    for(int n=-1;n<=1;n+=2){
                        Vector3 Stick(float t)=>new Vector3((t-.5f)*.19f,.016f+.025f*t,n*(.009f+.018f*t)+.09f*t);
                        art.Rod(Stick(0),Stick(1),.0054f,.010f,TideArt.C("6e3530"),9);
                        art.Rod(Stick(.65f),Stick(.98f),.009f,.0105f,scarlet);
                        art.Rod(Stick(.71f),Stick(.76f),.010f,.0103f,gold);
                        art.Rod(Stick(.97f),Stick(1.03f),.011f,.009f,gold);
                    }
                }else if(i==3){
                    var copper=TideArt.C("ab5c38");
                    art.Cube(Up*.014f,new Vector3(.223f,.016f,.152f),Quaternion.identity,glaze);
                    art.Cube(Up*.023f,new Vector3(.203f,.004f,.134f),Quaternion.identity,copper);
                    for(int j=0;j<5;j++)art.Beam(new Vector3(j*.036f-.081f,.027f,.067f),new Vector3(j*.036f-.077f,.027f,.043f),.006f,.005f,gold);
                    for(int j=0;j<5;j++){
                        float k=j==4?1.63f:1;
                        var thumb=new Vector3(j==4?.055f:-.065f+.044f*(j%2),.026f,j==4?-.015f:.005f-.043f*(j/2));
                        art.Ball(thumb,new Vector3(.011f,.002f,.009f)*k,glaze);
                        for(int finger=0;finger<4;finger++)art.Ball(thumb+new Vector3((finger-1.5f)*.0063f,0,.016f-Abs(finger-1.5f)*.003f)*k,new Vector3(.0026f,.002f,.0045f)*k,glaze);
                    }
                }else{
                    void Band(float a,float b,float r,float s,Color c)=>art.Rod(Up*a,Up*b,r,s,c,30);
                    Band(0,.016f,.057f,.058f,gold);Band(.016f,.045f,.055f,.089f,indigo);
                    Band(.045f,.084f,.089f,.11f,indigo);Band(.084f,.089f,.11f,.113f,sky);
                    Band(.089f,.111f,.113f,.118f,indigo);Band(.111f,.118f,.119f,.12f,gold);
                    Band(.118f,.121f,.113f,.112f,glaze);Band(.121f,.1225f,.105f,.105f,TideArt.C("e58739"));
                    for(int j=0;j<12;j++){
                        var p=Ahead(j*30)*.101f+Up*.065f;
                        art.Ball(p,new Vector3(.006f,.011f,.006f),glaze);
                        art.Ball(Ahead(j*30+15)*.101f+Up*.065f,Vector3.one*.005f,gold);
                    }
                    for(int n=0;n<3;n++){
                        var bit=Ahead(n*120)*.053f+Up*.122f;
                        art.Ball(bit,new Vector3(.027f,.018f,.024f),n==0?glaze:n==1?scarlet:TideArt.C("85b448"),10);
                        art.Ball(Ahead(n*120+54)*.061f+Up*.123f,new Vector3(.009f,.004f,.015f),TideArt.C("447d40"));
                    }
                }
                art.Finish();obj.SetActive(false);
            }
        }
        void HoldPiece(int p=-1)
        {
            if(holding)holding.SetActive(false);
            holding=p>=0?tablePieces[p]:null;handClock=0;
            if(holding)holding.SetActive(true);
        }
        // Two-link arm reach computed from this actor's bone lengths. The
        // source pose retains the wrist twist and upper body anticipation.
        void MealHands(Vector3 forward,Vector3 right)
        {
            if(!holding||!seatRig.TryGetValue("Head",out var head))return;
            bool eating=supper==HearthState.Sharing;
            float t=SmoothStep(0,1,handClock/.28f);
            float lift=eating?SmoothStep(0,1,(handClock-.22f)/.48f)*SmoothStep(0,1,(1.75f-handClock)/.45f):.34f;
            float weight=t*HearthWeight*(eating?SmoothStep(0,1,(1.954f-handClock)/.26f):1);
            var height=Clamp(head.position.y-pivot.position.y,.70f,1.68f);
            var target=pivot.position+Up*Lerp(height*.765f,height-.105f,lift)+forward*Lerp(.408f,.283f,lift);
            Vector3 Aim(string key,float side){
                var arm=seatRig["UpperArm"+key];var elbow=seatRig["Forearm"+key];var wrist=seatRig["Hand"+key];
                var to=target+right*(side*(eating?.092f:.065f))-Up*.022f-arm.position;
                var axis=to.normalized;float a=Vector3.Distance(elbow.position,arm.position);
                float b=Vector3.Distance(wrist.position,elbow.position);
                float d=Clamp(to.magnitude,Abs(a-b)+.002f,a+b-.002f);
                float x=(a*a-b*b+d*d)/Max(.0001f,2*d);
                var outward=Vector3.ProjectOnPlane(right*(side*.62f)-Up,axis).normalized;
                var bend=axis*x+outward*Sqrt(Max(0,a*a-x*x));
                var r=Quaternion.FromToRotation(elbow.position-arm.position,bend)*arm.rotation;
                arm.rotation=Quaternion.Slerp(arm.rotation,r,weight);
                r=Quaternion.FromToRotation(wrist.position-elbow.position,axis*d-bend)*elbow.rotation;
                elbow.rotation=Quaternion.Slerp(elbow.rotation,r,weight);
                return wrist.position;
            }
            var l=Aim(".L",-1);var r=Aim(".R",1);
            var center=(l+r)*.5f+forward*.035f+Up*.04f;
            holding.transform.SetPositionAndRotation(center,pivot.rotation*Quaternion.Euler(eating?-6*lift:19,0,0));
            holding.transform.localScale=Vector3.one*SmoothStep(0,1,weight*1.68f);
        }
        Vector3 GuestEntrance(){
            var back=Flat(across-TableCenter).normalized;
            for(int j=0;j<3;j++){
                var from=across+(Quaternion.Euler(0,j==0?0:j==1?42:-42,0)*back)*1.03f;
                if(Landing(from,out var safe)&&Abs(safe.y-across.y)<.18f&&!Physics.Linecast(safe+Up*.46f,across+Up*.46f,Walls))
                    return safe;
            }
            return across;
        }
    }
}
