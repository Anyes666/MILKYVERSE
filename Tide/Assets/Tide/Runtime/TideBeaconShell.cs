using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    internal sealed partial class BeaconInk
    {
        struct Find { public bool visible; public Vector3 foot; }
        struct Echo { public Vector3 center; public Color tint; public float size,time; }
        // The tilted glow can extend past the shell in any world direction.
        static readonly Vector3 ShellExtents=V(1.08f,1.18f,1.08f);
        readonly Find[] finds=new Find[31];
        readonly Echo[] echoes=new Echo[12];
        int next;

        internal void Shell(int id,Vector3 foot,bool visible)
        {
            if ((uint)id>=finds.Length) return;
            finds[id]=new Find { foot=foot,visible=visible };
        }
        internal void Pulse(Vector3 point,Color tint,float size)
        {
            if (size<=0) return;
            echoes[next]=new Echo { center=point,tint=tint,size=size };
            next=(next+1)%echoes.Length;
        }

        void Collectibles()
        {
            for (int i=0;i<finds.Length;i++)
            {
                if (!finds[i].visible) continue;
                var foot=finds[i].foot;
                var delta=foot-eye;
                if (delta.sqrMagnitude>=48*48 || !InFrame(foot+Y*.9f,ShellExtents)) continue;
                float phase=clock*1.86f+i*2.416f;
                float distance=delta.magnitude;
                float alpha=Clamp01((48-distance)/11);
                bool detail=!low && distance<21;
                var center=foot+Y*(.89f+.095f*Sin(phase));
                var gold=Ink(0xffbf46);
                Glow(foot+Y*.055f,X*.43f,Z*.35f,A(Ink(0x673446),.76f*alpha));
                Glow(foot+Y*.058f,X*.31f,Z*.23f,A(gold,.53f*alpha));
                Glow(center,right*.71f,up*.72f,A(gold,(low?.28f:.49f)*alpha));
                if (detail)
                {
                    var tilt=Z*.39f+Y*.14f;
                    Arc(center,X*.43f,tilt,phase,3.5f,.023f,A(Ink(0xfff5ae),.85f*alpha),11);
                }
                Conch(center,phase,alpha,detail);
                var ray=center+right*(.39f*Cos(phase))+up*(.27f*Sin(phase));
                Glint(ray,.092f+.037f*Cos(phase*2),A(Ink(0xfffbcf),alpha),phase*.4f);
                if (detail)
                    Glint(center-right*.23f+up*(.26f+.06f*Sin(phase)),.067f,A(Color.white,.89f*alpha),.26f);
            }
        }

        void Conch(Vector3 center,float phase,float alpha,bool detail)
        {
            // The two slopes of each flute catch the specular streak at different times.
            float tilt=.17f*Sin(phase*.84f);
            float yaw=.87f*Sin(phase*.69f);
            var across=right*Cos(tilt)+up*Sin(tilt);
            var y=up*Cos(tilt)-right*Sin(tilt);
            var x=across*Cos(yaw)+look*Sin(yaw);
            var normal=across*Sin(yaw)-look*Cos(yaw);
            var hinge=center-y*.22f;
            int folds=detail?9:7;
            var deep=A(Ink(0x225275),alpha);
            var azure=A(Ink(0x2dcac4),alpha);
            var milk=A(Ink(0xfff9d0),alpha);
            var brass=A(Ink(0xf89b32),alpha);
            var ice=A(Ink(0xb2fff2),alpha);
            for (int j=-1;j<=1;j+=2)
            {
                var wing=hinge+x*(j*.18f)-y*.014f;
                Tri(hinge-y*.037f,wing,hinge+y*.18f,brass,milk);
            }
            for (int j=0;j<folds;j++)
            {
                float t=(j+.5f)/folds*2-1;
                float a=t*1.21f,h=1.21f/folds;
                float length=.443f-.114f*t*t;
                var u=hinge+(x*Sin(a-h)+y*Cos(a-h))*(.41f-.114f*(t-1f/folds)*(t-1f/folds));
                var v=hinge+(x*Sin(a+h)+y*Cos(a+h))*(.41f-.114f*(t+1f/folds)*(t+1f/folds));
                var crest=hinge+(x*Sin(a)+y*Cos(a))*length+normal*.028f;
                var highlight=Color.Lerp(ice,milk,Clamp01(1-Abs(t-yaw)*2));
                var left=(u+crest)*.5f+(crest-hinge)*.031f;
                var rightLip=(v+crest)*.5f+(crest-hinge)*.031f;
                Tri(u,crest,hinge,highlight,azure);
                Tri(crest,v,hinge,Color.Lerp(azure,ice,.24f),deep);
                Quad(u,Vector3.Lerp(u,hinge,.082f),Vector3.Lerp(crest,hinge,.067f),left,brass,milk);
                Quad(rightLip,Vector3.Lerp(crest,hinge,.067f),Vector3.Lerp(v,hinge,.082f),v,milk,brass);
                Tri(left,rightLip,crest,milk,milk);
                Tri(left,rightLip,Vector3.Lerp(crest,hinge,.067f),milk,milk);
            }
            var pearl=hinge+y*.18f+normal*.075f;
            // Enamel star, with a dark bezel so the silhouette holds on bright sand.
            for (int j=0;j<5;j++)
            {
                float a=j*Turn/5;
                var d=x*Sin(a)+y*Cos(a);
                var cross=(x*Cos(a)-y*Sin(a))*.056f;
                var tip=pearl+d*.147f;
                var basePoint=pearl+d*.045f;
                Quad(pearl,basePoint-cross*1.23f,tip+d*.026f,basePoint+cross*1.23f,deep,deep);
                Tri(pearl,basePoint-cross,tip,milk,milk);
                Tri(pearl,basePoint+cross,tip,brass,milk);
            }
            if (detail) Glow(pearl,right*.10f,up*.10f,A(milk,.72f));
        }

        void Pulses(float dt)
        {
            for (int i=0;i<echoes.Length;i++)
            {
                ref var e=ref echoes[i];
                if (e.size<=0) continue;
                float t=e.time/.54f;
                e.time+=dt;
                if (t>=1) { e.size=0; continue; }
                float q=1-t;
                float spread=e.size*(1-.84f*q*q);
                var p=e.center+Y*.062f;
                // Includes the diagonal of the billboard glow, the arc stroke and rising sparks.
                float extent=1.42f*spread+.23f*e.size*q+.08f;
                if (!InFrame(p,Vector3.one*extent)) continue;
                float opacity=q*(low?.69f:.95f);
                var tint=Color.Lerp(e.tint,Color.white,.29f);
                Arc(p,X*spread,Z*spread,0,Turn,e.size*.068f*q,A(tint,opacity),low?16:28);
                if (!low)
                {
                    Glow(p,right*spread,up*spread,A(e.tint,q*q*.38f));
                    Arc(p,X*(spread*.86f),Z*(spread*.86f),i+t*3,3.9f,.025f,A(Color.white,opacity),12);
                }
                int n=low?4:9;
                for (int k=0;k<n;k++)
                {
                    float u=k*Turn/n+1.68f*i+t*.41f;
                    var ray=X*Cos(u)+Z*Sin(u);
                    var point=p+ray*(spread*(.71f+.21f*Sin(k*7)))+Y*(spread*(.23f+.23f*Cos(k*3)+.26f*q));
                    Glint(point,e.size*(.06f+.046f*Sin(k+1))*q,A(k%2==0?tint:Color.white,opacity),u);
                }
            }
        }
    }
}
