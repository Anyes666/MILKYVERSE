using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        sealed partial class Ridge
        {
            Transform paddles,gateBoard;
            GameObject stream;
            float flow,drift;
            public bool Pouring=>flow>0;
            public void Pour()
            {
                flow=Pouring?0:7.5f;
                stream.SetActive(Pouring);
            }
            void RestAndSpillway()
            {
                var bench=Stops[4];var tray=bench+Y(.602f);
                art.Joinery(tray,P(1.19f,.071f,.52f),.062f,Teal,I);
                art.Block(bench+Y(.735f),P(1.21f,.35f,.53f));
                var pot=tray+Y(.036f);
                art.Rod(pot,pot+Y(.19f),.163f,.187f,Vermilion,14);
                art.Rod(pot+Y(.19f),pot+Y(.29f),.187f,.117f,Vermilion,14);
                art.Rod(pot+Y(.29f),pot+Y(.35f),.136f,.048f,Gold,14);
                Ring(art,pot+Y(.32f),X,Up,.175f,.019f,Plum);
                art.Rod(pot+X*.12f+Y(.15f),pot+X*.26f+Y(.26f),.066f,.042f,Gold);
                for(int s=-1;s<=1;s+=2){
                    var cup=pot+X*.42f*s;
                    art.Rod(cup,cup+Y(.14f),.074f,.089f,Cream,12);
                    art.Rod(cup+Y(.14f),cup+Y(.147f),.074f,.074f,Oak,12);
                    Ring(art,cup+X*s*.087f+Y(.08f),X,Up,.045f,.009f,Cream,10);
                }
                // Exposed wheel below a short bypass from the topmost pool.
                // Neither its spray nor any of the blades cross the dry lane.
                var valve=Stops[5];
                art.Joinery(valve+Y(.53f),P(.37f,1.09f,.52f),.048f,Teal,I);
                art.Block(valve+Y(.57f),P(.46f,1.16f,.64f));
                var p=valve+Y(1.09f);
                art.Rod(p,p+Y(.22f),.049f,.063f,Gold);
                Ring(art,p+Y(.23f),X,Z,.29f,.033f,Vermilion);
                for(int k=0;k<4;k++)art.Rod(p+Y(.23f),p+Y(.23f)+Ahead(k*90)*.29f,.021f,.021f,Gold);
                var hub=P(-47.76f,.86f,-65.46f);
                art.Rod(hub-X*.69f,hub+X*1.93f,.102f,.102f,Teal);
                art.Block(hub,P(.99f,2.13f,2.1f));
                paddles=Piece("叠水 · 叶轮",hub,a=>{
                    for(int side=-1;side<=1;side+=2){
                        var t=X*side*.36f;
                        Ring(a,t,Up,Z,.92f,.064f,Oak,20);
                        Ring(a,t,Up,Z,.78f,.036f,Gold,20);
                        a.Rod(t-X*.089f,t+X*.09f,.216f,.216f,Gold,12);
                        for(int k=0;k<10;k++){
                            var rot=Quaternion.Euler(36*k,0,0);
                            a.Beam(t,t+rot*Y(.967f),.058f,.063f,Plank);
                            if(side==1)a.Cube(rot*Y(.932f),P(.84f,.25f,.062f),rot,k%2==0?Oak:Plank);
                        }
                    }
                }).transform;
                var start=P(-47.76f,2.29f,-68.57f);
                var end=P(-47.76f,2.09f,-66.29f);
                art.Beam(start,end,.52f,.074f,Plum);
                art.Block((start+end)*.5f,P(.6f,.4f,2.31f));
                for(int s=-1;s<=1;s+=2){
                    var rail=X*s*.24f+Y(.076f);
                    art.Beam(start+rail,end+rail,.062f,.20f,Plank);
                    art.Rod(start+rail+Z*1.12f-Y(2.1f),start+rail+Z*1.12f+Y(.21f),.064f,.066f,Oak);
                }
                gateBoard=Piece("叠水 · 滑闸",Vector3.zero,a=>{
                    a.Joinery(start+Y(.218f)+Z*1.12f,P(.49f,.41f,.088f),.042f,Teal,I);
                    a.Rod(start+Y(.42f)+Z*1.12f,start+Y(.67f)+Z*1.12f,.051f,.051f,Gold);
                }).transform;
                stream=Piece("叠水 · 分流",Vector3.zero,a=>{
                    a.Beam(start+Y(.102f),end+Y(.102f),.39f,.048f,Skyblue);
                    for(int k=0;k<7;k++){
                        var u=end+X*((k-3)*.055f)+Y(.103f);
                        var v=u+P(0,-.25f,.17f);var t=v+P(0,-.62f,.075f);
                        var tint=k%3==0?C("d0f6f6"):C("7bcfd7");
                        a.Rod(u,v,.04f,.041f,tint,5);a.Rod(v,t,.041f,.035f,tint,5);
                        a.Ball(t,P(.073f,.096f,.115f),C("d0f6f6"),5);
                    }
                });
            }
        }
    }
}
