using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideFx
    {
        // Each ring is a snapshot of one resolved rule beat. No dependence on
        // the lifetime of a strike, on an actor's renderer or on future hits.
        const int RimSamples=32;
        sealed class Beat
        {
            public Paint dye;
            public Vector3 center,axis;
            public float radius,width,age;
            public bool live,curtain;
            public int index;
            public readonly Vector3[] rim=new Vector3[RimSamples];
        }
        readonly Beat[] beats={new Beat(),new Beat(),new Beat(),new Beat(),
                               new Beat(),new Beat(),new Beat(),new Beat()};
        int nextBeat;
        Beat BeginBeat(string id,Vector3 center,float radius,int index)
        {
            var b=beats[nextBeat];
            nextBeat=(nextBeat+1)%beats.Length;
            b.dye=PaintFor(id); b.center=center; b.radius=radius; b.age=b.width=0;
            b.live=true; b.curtain=false; b.index=index;
            return b;
        }

        static Vector3 OnDeck(Vector3 point)
        {
            if(Physics.Raycast(point+U*1.32f,-U,out var h,2.64f,1<<8,QueryTriggerInteraction.Ignore)
               && h.normal.y>.58f)point.y=h.point.y;
            return point+U*.085f;
        }

        public void FieldBeat(string id,Vector3 center,float radius,int index,bool curtain=false)
        {
            var b=BeginBeat(id,center,radius,index);
            b.curtain=curtain;
            // Sample only once on the release step. Never raycast per render.
            for(int i=0;i<RimSamples;i++){
                float angle=Tau*i/RimSamples;
                b.rim[i]=OnDeck(center+(X*Cos(angle)+Z*Sin(angle))*radius);
            }
        }

        public void StripBeat(string id,Vector3 center,Vector3 axis,float length,float width,int index)
        {
            var b=BeginBeat(id,center,length,index);
            b.axis=axis; b.width=width;
            var side=Vector3.Cross(U,axis)*width;
            for(int i=0;i<=8;i++){
                var p=center+axis*Lerp(-.4f,length,i/8f);
                b.rim[i]=OnDeck(p-side);
                b.rim[i+9]=OnDeck(p+side);
            }
        }

        void DrawBeats(float dt)
        {
            foreach(var b in beats){
                if(!b.live)continue;
                var m=b.dye;
                bool lamps=m.kind==Art.Peony&&!b.curtain;
                float t=Clamp01(b.age/(lamps?.456f:.306f));
                float fade=1-SmoothStep(0,1,t);
                if(b.width>0){
                    for(int lane=0;lane<=9;lane+=9){
                        for(int i=0;i<8;i++)
                            Line(b.rim[lane+i],b.rim[lane+i+1],.082f,m.edge,fade);
                        int j=Min(7,(int)(t*8));
                        Stamp(Brush.Plume,Vector3.Lerp(b.rim[lane+j],b.rim[lane+j+1],t*8-j),
                              .27f,m.accent,fade,b.index*.74f+t);
                    }
                }else{
                    // The edge is already at full radius on the damage frame.
                    // The petals lift away from that edge, never telegraph a
                    // later collision or expand past the actual extent.
                    var gold=Rgb(0xffbf57);
                    var tint=lamps?Color.Lerp(m.accent,gold,b.index*.43f):m.edge;
                    Nib band=default,lip=default;
                    int stride=low&&!lamps?2:1;
                    for(int i=0;i<=RimSamples;i+=stride){
                        int j=i%RimSamples;
                        var p=b.rim[j];
                        var outward=Unit(Vector3.ProjectOnPlane(p-b.center,U),X);
                        float u=i/(float)RimSamples;
                        float pressure=.67f+.23f*Cos(Tau*(u*8-t-.25f*b.index));
                        Stroke(Brush.Silk,ref band,p,outward*.063f+U*.045f,tint,fade*pressure,u);
                        if(!low)Stroke(Brush.Comet,ref lip,p-outward*.089f,outward*.124f,
                                       m.ink,fade*.53f,u);
                        if(i==RimSamples||i%(low?8:4)!=0)continue;
                        float angle=Tau*u+b.index*.41f;
                        if(lamps){
                            float lift=.21f+.079f*b.index+(.22f+.061f*Sin(angle*3))*Ease(t);
                            var flower=p-outward*.19f+U*lift;
                            LampFlower(flower,.225f+.054f*b.index,m,gold,fade);
                            Line(p,flower,.025f,gold,.75f*fade);
                            if(!low)Stamp(Brush.Petal,flower-outward*(t*.41f)+U*(.41f*t),
                                          .147f,m.accent,Sine(t),angle+t*3);
                        }else{
                            Stamp(Mote(m.kind,i/4+b.index),p+U*(.108f+.24f*Ease(t)),
                                  .162f,m.accent,fade,angle+t*1.75f);
                        }
                    }
                    if(lamps){
                        // Keep the beat legible in a close camera where the
                        // outer row of lamps may be outside the view.
                        for(int n=0;n<3+b.index;n++){
                            float a=Tau*n/(3+b.index)+b.index*.5f+t*.45f;
                            var at=b.center+U*(.19f+.28f*t)+(X*Cos(a)+Z*Sin(a))*(.92f+.16f*b.index);
                            Stamp(Brush.Petal,at,.194f,m.accent,fade,a+t);
                            Jewel(at,.094f,gold,fade);
                        }
                    }
                }
                b.age+=dt;
                if(t>=1)b.live=false;
            }
        }
    }
}
