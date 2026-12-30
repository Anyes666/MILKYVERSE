using UnityEngine;

namespace Milk.Tide
{
    public static partial class CityGarden
    {
        sealed partial class Garden
        {
            void Column(Vector3 p,float h,float r,Color color)
            {
                Vector3 q=p+U*h;
                a.Rod(p,q,r,r*.76f,color);
                a.Rod(p,p+U*.34f,r*1.56f,r*1.22f,tile);
                a.Rod(p+.34f*U,p+.48f*U,r*1.24f,r*1.14f,gold);
                a.Rod(q-.54f*U,q-.25f*U,r*.77f,r*1.52f,stone);
                a.Rod(q-.25f*U,q,r*1.59f,r*1.59f,honey);
            }

            void Star(Vector3 p,float h)
            {
                Vector3 q=p+.46f*h*U;
                a.Rod(p,q,.015f,.22f*h,gold,5);
                a.Rod(q,p+h*U,.22f*h,.015f,light,5);
                a.Rod(q-.48f*h*R,q,.01f,.13f*h,honey,5);
                a.Rod(q,q+.48f*h*R,.13f*h,.01f,honey,5);
                a.Glow(q,h*1.2f,honey);
            }

            void Lamp(Vector3 p,float r)
            {
                a.Rod(p-r*.76f*U,p+r*.57f*U,r*.45f,r*.74f,light,6);
                a.Rod(p+r*.57f*U,p+r*U,r*.93f,r*.25f,orange,6);
                a.Rod(p-r*U,p-r*.76f*U,r*.25f,r*.6f,gold,6);
                a.Glow(p,r*2.9f,honey);
            }

            void Pendant(Vector3 p,float length)
            {
                var q=p-U*length;
                a.Beam(p,q,.036f,.036f,wood);
                Lamp(q,.38f);
                a.Rod(q-.28f*U,q-.76f*U,.049f,.092f,ruby,5);
            }

            // The camera can see through a parapet. Its low physical stop is
            // split on slopes so that it follows the visible coping.
            void Railing(Vector3 from,Vector3 to,bool filigree)
            {
                Vector3 along=to-from;
                float yaw=Mathf.Atan2(along.x,along.z)*Mathf.Rad2Deg;
                float flat=new Vector2(along.x,along.z).magnitude;
                int n=Mathf.Max(1,Mathf.CeilToInt(flat/2.58f));
                a.Beam(from+.73f*U,to+.73f*U,.16f,.11f,honey);
                a.Beam(from+.62f*U,to+.62f*U,.12f,.1f,wood);
                a.Beam(from+.12f*U,to+.12f*U,.24f,.22f,stone);
                for(int i=0;i<=n;i++)
                {
                    var p=from+along*(i/(float)n);
                    a.Box(p+.44f*U,V(.21f,.88f,.21f),filigree?tile:plaster,yaw);
                    a.Box(p+.88f*U,V(.26f,.095f,.26f),gold,yaw);
                    if(i==n) continue;
                    Vector3 mid=p+.5f*along/n;
                    a.Block(mid+.37f*U,V(.21f,.81f+Mathf.Abs(along.y)/n,flat/n),yaw);
                    if(filigree)
                    {
                        a.Beam(p+.61f*U,mid+.21f*U,.065f,.065f,blue);
                        a.Beam(mid+.21f*U,p+.61f*U+along/n,.065f,.065f,blue);
                    }
                }
            }

            // Eight stone voussoirs share their spring and crown edges.
            // The gilded chamfer replaces the underside of the original
            // second beam; internal end caps between stones are omitted.
            void Vault(Vector3 from,Vector3 to,float top,float rise,Color color,bool filled)
            {
                var along=to-from;
                var normal=Vector3.Cross(along,U).normalized;
                var edge=normal*.243f;
                var inner=normal*.19f;
                Vector3 begin=from+(top-rise)*U;
                var previous=(U*along.magnitude-along.normalized*rise*3.72f).normalized;
                for(int i=1;i<=8;i++)
                {
                    float t=i*.125f,u=t*2-1;
                    var end=Vector3.Lerp(from,to,t)+U*(top-rise*(.14f*Mathf.Abs(u)+.86f*u*u));
                    float slope=i==4?0:(.14f*Mathf.Sign(u)+1.72f*u)*2*rise;
                    var radial=(U*along.magnitude+along.normalized*slope).normalized;
                    var b0=begin-previous*.19f;
                    var b1=end-radial*.19f;
                    var m0=begin-previous*.095f;
                    var m1=end-radial*.095f;
                    var t0=begin+previous*.16f;
                    var t1=end+radial*.16f;
                    var tone=i%2==0?color:Color.Lerp(color,shade,.22f);
                    a.Quad(t0-edge,t0+edge,t1+edge,t1-edge,tone);
                    a.Quad(b0-inner,b1-inner,b1+inner,b0+inner,gold);
                    for(int s=-1;s<=1;s+=2)
                    {
                        var rim=s*edge;
                        Panel(m0+rim,t0+rim,t1+rim,m1+rim,s<0,tone);
                        Panel(b0+s*inner,m0+rim,m1+rim,b1+s*inner,s<0,honey);
                    }
                    if(i==1)
                    {
                        a.Quad(m0-edge,m0+edge,t0+edge,t0-edge,tone);
                        a.Quad(b0-inner,b0+inner,m0+edge,m0-edge,gold);
                    }
                    if(i==8)
                    {
                        a.Quad(m1+edge,m1-edge,t1-edge,t1+edge,tone);
                        a.Quad(b1+inner,b1-inner,m1-edge,m1+edge,gold);
                    }
                    if(filled)
                    {
                        Vector3 h=begin+U*(from.y+top+.35f-begin.y), k=end+U*(from.y+top+.35f-end.y);
                        a.Quad(begin,h,k,end,shade);
                        a.Quad(end,k,h,begin,shade);
                    }
                    begin=end;
                    previous=radial;
                }
            }

            void Arcade(int side)
            {
                float x=20*side;
                float[] piers={9.55f,15.45f,22,26.5f,33.5f,38,42,47.6f};
                for(int i=0;i<piers.Length;i++)
                {
                    Vector3 basePoint=V(x-side*3.58f,0,piers[i]);
                    Column(basePoint,6.4f,.34f,plaster);
                    a.Block(basePoint+3.2f*U,V(.81f,6.4f,.81f));
                    if(i==0) continue;
                    Vault(V(basePoint.x,0,piers[i-1]),basePoint,6.07f,2.42f,pearl,true);
                    if(i%2==1) Pendant(basePoint+.52f*side*R+4.55f*U,1);
                }
                // Extensions behind the bridge frame the view into each wing.
                for(int i=0;i<2;i++)
                {
                    Vector3 p=V(x+3.56f*side,0,37+i*5.35f);
                    Column(p,6.38f,.34f,chalk);
                    a.Block(p+3.2f*U,V(.8f,6.4f,.8f));
                    Vault(p,p+5.35f*F,6.07f,2.35f,stone,true);
                }
                Vector3 pt=V(x+3.56f*side,0,47.7f);
                Column(pt,6.38f,.34f,chalk);
                a.Block(pt+3.2f*U,V(.8f,6.4f,.8f));
                a.Beam(V(side*16,6.48f,9),V(side*16,6.48f,48),.48f,.24f,gold);
                a.Beam(V(side*16,6.85f,9),V(side*16,6.85f,48),.56f,.18f,plaster);
                Railing(V(side*16.16f,High,9),V(side*16.16f,High,42),true);
                Railing(V(side*23.84f,High,9),V(side*23.84f,High,side<0?48:42),false);
                Railing(V(side*23.84f,High,9),V(side*26.54f,High,9),false);
                Railing(V(side*33.46f,High,9),V(side*38.77f,High,9),false);
                if(side>0){
                    Railing(V(38.77f,High,9),V(38.77f,High,7),false);
                    Railing(V(38.77f,High,3),V(38.77f,High,-9),false);
                }else Railing(V(side*38.77f,High,9),V(side*38.77f,High,-9),false);
                if(side>0)
                {
                    Railing(V(16,High,47.82f),V(26,High,47.82f),false);
                    Railing(V(24,High,42.18f),V(26,High,42.18f),false);
                }
                for(int i=0;i<3;i++)
                {
                    Vector3 root=V(x-side*3.48f,High,12+i*9.8f);
                    Vector3 end=root+side*6.96f*R;
                    foreach(var b in new[]{root,end})
                    {
                        Column(b,4,.21f,plaster);
                        a.Block(b+U*2,V(.53f,4,.53f));
                        Spray(b+U*3.96f,1.12f,i%2==0?pink:peach);
                    }
                    Vault(root,end,6.4f,2.57f,chalk,false);
                    Pendant((root+end)*.5f+6.2f*U,1.2f);
                }
                for(int s=-1;s<=1;s+=2)
                {
                    var p=V(x+3.48f*s,High+4,12);
                    a.Beam(p,p+19.6f*F,.17f,.19f,blue);
                    for(int i=0;i<2;i++) Garland(p+i*9.8f*F,p+(i+1)*9.8f*F);
                }
                // 092. Narrow roof lights are open along the ridge. The
                // long purlins tie each glazed bay to a real column pair.
                var ridge=V(x,High+6.39f,12);
                var span=F*19.6f;
                a.Beam(ridge,ridge+span,.15f,.16f,gold);
                for(int s=-1;s<=1;s+=2)
                {
                    var slope=R*s*2.6f-1.45f*U;
                    var shoulder=ridge+slope;
                    var lintel=V(x+s*3.48f,High+4,12);
                    var purlin=ridge+.36f*slope;
                    a.Beam(shoulder,shoulder+span,.128f,.14f,blue);
                    a.Beam(purlin,purlin+span,.084f,.092f,honey);
                    for(int i=0;i<=8;i++)
                    {
                        var along=F*(i*2.45f);
                        var p=ridge+along;
                        var q=shoulder+along;
                        a.Beam(p,q,.108f,.125f,pearl);
                        a.Beam(q,lintel+along,.115f,.145f,i%2==0?gold:blue);
                        if(i==8)continue;
                        var step=2.45f*F;
                        var start=purlin+along;
                        var tint=s<0?Color.Lerp(mint,glass,.23f):Color.Lerp(peach,chalk,.41f);
                        a.Sail(start,start+step,q+step,q,tint,0,0,0,0);
                        if(i%2==1)
                        {
                            var joint=lintel+along;
                            Runner(joint-.05f*s*R,F,-s*R,1.16f+.26f*Mathf.Cos(i+s),i+s,false);
                        }
                        if(i%4==0||i%4==3)
                        {
                            var foot=lintel+along+(i%4==3?step:Vector3.zero);
                            var reach=F*(i%4==3?-1:1);
                            a.Beam(foot-1.23f*U,foot+.36f*reach-.57f*U,.115f,.143f,blue);
                            a.Beam(foot+.36f*reach-.57f*U,foot+1.27f*reach,.124f,.156f,pearl);
                            a.Beam(foot-1.26f*U,foot-.095f*U+1.21f*reach,.06f,.068f,gold);
                        }
                    }
                }
                for(int z=10;z<48;z+=2)
                {
                    Inlay(V(x,High+.008f,z),5.98f,1.92f,z%4==0?chalk:pearl);
                    Inlay(V(x,.01f,z),5.8f,1.94f,z%4==0?slate:poolTile);
                }
                for(int s=-1;s<=1;s+=2)
                {
                    a.Box(V(x+s*2.79f,High+.014f,28.5f),V(.095f,.01f,39),gold);
                    a.Box(V(x+s*2.75f,.017f,28.5f),V(.15f,.012f,39),chalk);
                }
            }

            void SmallBridge(int side)
            {
                for(int s=-1;s<=1;s+=2)
                {
                    var p=V(side*8.12f,0,Iris+s*2.27f);
                    var q=V(side*16,0,p.z);
                    Railing(p,q,true);
                    Vault(p-3.42f*U,q-3.42f*U,3.1f,1.32f,blue,false);
                }
                for(int i=0;i<8;i++)
                    Inlay(V(side*(8.5f+i),.012f,Iris),.93f,3.94f,i%2==0?chalk:stone);
                Compass(V(side*12,0,Iris),1.36f,blue,honey);
            }

            void Garland(Vector3 start,Vector3 end)
            {
                var p=start;
                for(int i=1;i<=11;i++)
                {
                    float u=i/11f;
                    var q=Vector3.Lerp(start,end,u)-U*(3.5f*u*(1-u));
                    a.Beam(p,q,.045f,.045f,wood);
                    if(i%3==0) Lamp(q-.2f*U,.245f);
                    else
                    {
                        var mid=(p+q)*.5f;
                        var v=(q-p)*.3f;
                        var tip=mid-U*Pick(.38f,.73f);
                        a.Sail(mid-v,mid+v,tip+.08f*R,tip-.08f*R,i%2==0?peach:glass,0,0,.31f,.31f);
                    }
                    p=q;
                }
            }
        }
    }
}
