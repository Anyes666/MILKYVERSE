using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class FrostLanding
    {
        void Lamp(Vector3 p,float scale,Color glass)
        {
            Vector3 Rise(float y)=>Y(y*scale);
            art.Rod(p+Rise(.092f),p+Rise(.131f),.155f*scale,.194f*scale,Ebon,6);
            art.Rod(p+Rise(.131f),p+Rise(.492f),.141f*scale,.179f*scale,glass,6);
            art.Rod(p+Rise(.488f),p+Rise(.522f),.214f*scale,.19f*scale,Wal,6);
            art.Rod(p+Rise(.522f),p+Rise(.686f),.255f*scale,.072f*scale,Blue,6);
            art.Rod(p+Rise(.67f),p+Rise(.772f),.078f*scale,.031f*scale,Gilt,6);
            for(int k=0;k<6;k++){
                float a=k*PI/3;
                var d=P(Cos(a),0,Sin(a))*scale;
                art.Beam(p+Rise(.135f)+d*.139f,p+Rise(.498f)+d*.178f,.024f*scale,.024f*scale,Copper);
            }
            art.Glow(p+Rise(.3f),.425f*scale,glass);
        }
        void Balusters()
        {
            var caps=new System.Collections.Generic.HashSet<Vector3Int>();
            int palette=0;
            foreach(var row in rails){
                var a=row.from;var b=row.to;var along=b-a;
                if(along.sqrMagnitude<.0144f)continue;
                bool slope=Abs(a.y-b.y)>.01f;
                var side=Vector3.Cross(Vector3.up,along).normalized;
                var upright=Vector3.Cross(along,side).normalized;
                float lip=1.66f;
                int n=CeilToInt(along.magnitude/3.52f);
                art.Parapet(a,b,.17f,lip);
                art.Beam(a-Y(.185f),b-Y(.185f),.23f,.62f,Blue);
                art.Beam(a+Y(.12f),b+Y(.12f),.24f,.086f,Bone);
                art.Beam(a+Y(1.409f),b+Y(1.409f),.063f,.058f,Sea);
                art.Beam(a+Y(.996f),b+Y(.996f),.112f,.117f,Copper);
                art.Beam(a+Y(1.083f),b+Y(1.083f),.177f,.065f,Wal);
                art.Beam(a+Y(1.12f),b+Y(1.12f),.083f,.031f,Gilt);
                for(int j=0;j<=n;j++){
                    var p=a+along*((float)j/n);
                    var id=Vector3Int.RoundToInt(p*8f);
                    if(caps.Add(id)){
                        art.Box(p+Y(.672f),P(.182f,1.745f,.182f),Wal);
                        art.Box(p+Y(.293f),P(.258f,.122f,.258f),Blue);
                        art.Box(p+Y(1.218f),P(.245f,.061f,.245f),Gilt);
                        if(++palette%6==1) Lamp(p+Y(1.16f),.86f,(palette/6)%2==0?Candle:Ice);
                        else art.Rod(p+Y(1.249f),p+Y(1.359f),.184f,.065f,Copper,4);
                    }
                    if(j==0)continue;
                    var d=along/n;var q=p-d;
                    var m=(p+q)*.5f+Y(.589f);
                    art.Beam(q+Y(.907f),m,.042f,.05f,Sea);
                    art.Beam(p+Y(.907f),m,.042f,.05f,Sea);
                    art.Beam(p+Y(.312f),m,.051f,.055f,Blue);
                    art.Beam(q+Y(.312f),m,.051f,.055f,Blue);
                    art.Cube(m,P(.104f,.257f,.257f),Quaternion.LookRotation(d,Vector3.up)*Quaternion.Euler(45,0,0),Gilt);
                    if(j%3!=1||slope||d.sqrMagnitude<2)continue;
                    // Split wind tails hang between the balusters, far below the sight line.
                    var h=d.normalized*.204f;
                    var v=m+upright*.39f+side*.11f;
                    art.Sail(v-h,v+h,v+h-Y(.49f),v-Y(.351f),palette%2==0?Copper:Sea,0,0,.45f,.31f);
                    art.Sail(v-h,v-Y(.351f),v-h-Y(.49f),v-h-Y(.22f),palette%2==0?Copper:Sea,0,.31f,.45f,.2f);
                }
            }
        }

        static Vector3 Spin(float a)=>P(Cos(a),0,Sin(a));
        void Star(Vector3 center,float radius,Vector3 eye,Color gold)
        {
            var right=Vector3.Cross(eye,Vector3.up).normalized;
            Vector3 Rim(int i){
                float a=i*PI*.2f;
                return center+(Vector3.up*Cos(a)+right*Sin(a))*radius*(i%2==0?1:.432f);
            }
            for(int k=0;k<10;k++){
                var a=Rim(k);var b=Rim(k+1);
                var tint=k%2==0?gold:Color.Lerp(gold,Copper,.42f);
                art.Tri(center+eye*.24f*radius,a,b,tint);
                art.Tri(center-eye*.24f*radius,b,a,tint);
            }
        }
        void SnowTree()=>BuildSpruce();
    }
}
