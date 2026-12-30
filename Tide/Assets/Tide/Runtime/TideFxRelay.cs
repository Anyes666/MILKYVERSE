using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void RenderRelay()
        {
            if(GuardReady)fx.Seal(guardPoint,GuardLeft/3,GuardArmed);
            if(curtain.Live)fx.FanBeat("tide_petal",pos,curtain.axis,curtain.radius,PI*2/3,true,.75f-curtain.life);
            if(wingGuard.Live)fx.FanBeat("serenna",pos,wingGuard.axis,1.28f,PI,true);
            if(threadStart.Live)fx.Trace("peach",threadStart.at,ThreadEnd(),true);
            if(thread.Live)fx.Trace("peach",thread.at,thread.at+thread.axis,false);
            if(rail.Live)fx.Trace("mio",rail.at,rail.at+rail.axis,false);
            if(frostEdge.Live)fx.FanBeat("serenna",frostEdge.at,frostEdge.axis,frostEdge.radius,PI*2/3,true);
            if(sentry.Live)fx.Pin("aster",sentry.at,1.5f,sentry.axis,sentryHit);
            if(lamp.Live)fx.Pin("milu",lamp.at,3,Vector3.zero,lampLife<=0);
            if(pool.Live)fx.Pin("sunny",pool.at,pool.radius);
            if(sealPaper.Live)fx.Pin("shiori",sealPaper.at,sealPaper.radius);
            if(decoy.Live)fx.Pin("verna",decoy.at,decoy.radius);
            if(slowClock.Live)fx.Pin("eve",slowClock.at,slowClock.radius,Ahead(slowClock.life*90));
            if(corner.Live)fx.Pin("tide_swift",corner.at,.55f,corner.axis);
            if(bobber.Live)fx.Pin("tide_reel",bobber.at,.27f);
        }
    }
    public sealed partial class TideFx
    {
        struct GlyphFx
        {
            public int kind,shape;
            public Vector3 p,d,q;
            public Paint dye;
            public float width,radius,life,age;
            public bool armed;
        }
        // One bounded CPU-side stream in the existing character FX batch.
        // Zero-life commands come from the current rule state every render.
        readonly GlyphFx[] marks=new GlyphFx[40];
        int markCount;
        void Issue(GlyphFx m){if(markCount<marks.Length)marks[markCount++]=m;}
        public void Unhook(){if(active!=null){active.hook=null;active.pullTime=0;}}
        public void Seal(Vector3 p,float ratio,bool armed)=>Issue(new GlyphFx{p=p,width=ratio,armed=armed});
        public void Pin(string id,Vector3 p,float radius,Vector3 axis=default,bool spent=false)=>
            Issue(new GlyphFx{kind=1,p=p,radius=radius,d=axis,dye=PaintFor(id),armed=spent});
        public void Trace(string id,Vector3 p,Vector3 q,bool ghost)=>
            Issue(new GlyphFx{kind=2,p=p,q=q,dye=PaintFor(id),armed=ghost,life=id=="milu"?.44f:0});
        public void Bend(Vector3 p,Vector3 q,Vector3 end)=>
            Issue(new GlyphFx{kind=3,p=p,q=q,d=end,dye=PaintFor("tide_swift"),life=.24f});
        public void FanBeat(string id,Vector3 p,Vector3 dir,float radius,float arc,bool fixedField=false,float age=0)=>
            Issue(new GlyphFx{kind=4,p=p,d=dir,radius=radius,width=arc,dye=PaintFor(id),life=fixedField?0:.22f,age=age});
        public void LockLine(Vector3 p,Vector3 dir,float length,float width,int shape)=>
            Issue(new GlyphFx{kind=5,p=p,d=dir,radius=length,width=width,shape=shape});
        public void WarningContact(Vector3 p,Vector3 dir,float length,float width,int shape)=>
            Issue(new GlyphFx{kind=5,p=p,d=dir,radius=length,width=width,shape=shape,life=.14f});
        void DrawRelay(float dt)
        {
            int count=0;
            for(int k=0;k<markCount;k++){
                var m=marks[k];var p=m.p+U*.106f;var f=m.d;var x=Vector3.Cross(U,f);var dye=m.dye;
                float opacity=m.life==0?1:Clamp01(m.life*8);
                float r=m.radius,w=m.width;
                if(m.kind==0){
                    var tint=m.armed?Rgb(0xaaffed):Rgb(0x73caff);
                    Crescent(p,X*1.1f,Z*1.1f,0,Tau,.063f,Rgb(0x2798ba),tint,.95f,Brush.Silk,28);
                    Crescent(p,X*.97f,Z*.97f,PI*.5f,Tau*w,.066f,tint,Color.white,.98f,Brush.Comet,28);
                    var hub=p+U*.57f;var a=eyeRight*.22f;var b=eyeUp*.19f;
                    Line(hub-a+b,hub+a+b,.045f,tint,1);
                    for(int j=-1;j<=1;j+=2){
                        var outer=hub+a*j;
                        Line(outer+b,outer-b*.36f,.043f,tint,1);Line(outer-b*.36f,hub-b*1.3f,.044f,tint,1);
                        if(m.armed)Fold(hub-b*1.3f,outer+b,outer-b*.36f,tint,tint,.96f);
                    }
                    if(m.armed){Fold(hub-b*1.3f,hub-a+b,hub+a+b,tint,tint,.98f);Jewel(hub,.125f,Color.white,.91f);}
                }else if(m.kind==1){
                    float power=m.armed?.44f:.91f;
                    Crescent(p,X*r,Z*r,0,Tau,.056f,dye.ink,dye.edge,power,Brush.Silk,22);
                    var hub=p+U*(dye.kind==Art.Beacon?.49f:dye.kind==Art.Aster?.65f:.26f);
                    Line(p,hub,.034f,dye.edge,power);
                    Stamp(dye.kind==Art.Letter?Brush.Seal:dye.kind==Art.Carp?Brush.Bubble:Brush.Star,hub,.175f,dye.accent,power);
                    if(f.sqrMagnitude>.2f)Line(p,p+f*r,.044f,dye.edge,power);
                }else if(m.kind==2){
                    var q=m.q+U*.106f;
                    if(dye.kind==Art.Beacon){Line(p,q,.061f,dye.edge,opacity);}
                    else if(dye.kind==Art.Parasol){
                        var offset=Unit(Vector3.Cross(U,q-p),X)*.27f;
                        for(int j=-1;j<=1;j+=2)Line(p+offset*j,q+offset*j,.054f,dye.edge,.86f);
                        for(int j=0;j<=6;j++){var t=Vector3.Lerp(p,q,j/6f);Line(t-offset,t+offset,.043f,dye.ink,.8f);}
                    }else{
                        Sweep(p+U*.38f,q+U*.38f,-U*.12f,.048f,dye.ink,dye.edge,m.armed?.42f:.97f);
                        Jewel(p+U*.38f,.13f,dye.accent,.96f);Jewel(q+U*.38f,.13f,dye.accent,.96f);
                    }
                }else if(m.kind==3){
                    Line(m.p,m.q,.047f,dye.ink,opacity);Line(m.q,m.d,.064f,dye.edge,opacity);
                    Stamp(Brush.Plume,m.q,.23f,dye.accent,opacity);
                }else if(m.kind==4||m.shape==1){
                    bool mask=m.kind==4;
                    Color c=mask?dye.edge:Rgb(0xffbe62);
                    Crescent(p,f*r,x*r,-w*.5f,w,.071f,c,c,opacity,Brush.Silk,22);
                    if(mask&&dye.kind==Art.Peony){
                        // Hang the lamps exactly on the two limiting rays. The
                        // middle stays low and open so the enemy tell remains
                        // readable. A spent curtain generates no further marks.
                        var gold=Rgb(0xffc877);
                        float spread=low?1:SmoothStep(0,1,Clamp01(m.age*6.7f));
                        Nib stitch=default,veil=default;
                        for(int j=-6;j<=6;j++){
                            float t=j/6f,a=t*w*.5f;
                            var radial=f*Cos(a)+x*Sin(a);
                            var hem=p+radial*r;
                            float edge=t*t;
                            float wave=low?0:.048f*Sin(m.age*13+.86f*j);
                            var top=hem+U*(.33f+edge*(.54f+.21f*spread)+wave);
                            Stroke(Brush.Silk,ref stitch,top,U*(.022f+edge*.021f),
                                   Color.Lerp(dye.accent,dye.edge,edge),(.48f+.47f*edge)*opacity,(t+1)*.5f);
                            if(!low)Stroke(Brush.Paper,ref veil,(top+hem)*.5f,(top-hem)*.5f,
                                   dye.ink,(.036f+.14f*edge)*opacity,(t+1)*.5f);
                            if(Abs(j)==6){
                                Line(p,hem,.043f,dye.edge,.76f*opacity);
                                Line(hem,top,.052f,dye.ink,.83f*opacity);
                                LampFlower(top,.19f+.052f*spread,dye,gold,opacity);
                            }else if(!low&&j%2==0){
                                Stamp(Brush.Petal,top+U*.038f,.117f+.041f*edge,dye.edge,.93f*opacity,-t+wave);
                            }
                        }
                    }else for(int j=-1;j<=1;j+=2)Line(p,p+(f*Cos(w*.5f)+x*Sin(w*.5f)*j)*r,.054f,c,opacity);
                }else{
                    var tint=Rgb(0xffbe62);
                    if(m.shape==2){
                        for(int j=-1;j<=1;j+=2){
                            var a=p+x*j*w*.5f;Line(a,a+f*r,.068f,tint,opacity);
                        }
                        Line(p+f*r-x*w*.5f,p+f*r+x*w*.5f,.062f,tint,opacity);
                    }else{
                        Crescent(p,X*r,Z*r,0,Tau,.084f,tint,tint,opacity,Brush.Silk,32);
                        if(m.shape==3)Crescent(p,X*w,Z*w,0,Tau,.075f,tint,tint,opacity,Brush.Silk,24);
                    }
                }
                if(m.life>0&&(m.life-=dt)>0)marks[count++]=m;
            }
            markCount=count;
        }
    }
}
