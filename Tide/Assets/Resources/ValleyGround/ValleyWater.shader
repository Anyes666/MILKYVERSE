Shader "Milk/Tide/ValleyWater"
{
    Properties {
        _Trail ("Flow pigment",2D)="gray"{}
        _Ground ("Canopy shadow, tone, occlusion",2D)="white"{}
    }
    SubShader
    {
        Tags {"RenderType"="Transparent" "Queue"="Transparent-10"}
        Cull Off
        ZWrite Off
        Blend SrcAlpha OneMinusSrcAlpha
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #pragma multi_compile_fog
            #include "UnityCG.cginc"
            sampler2D _Trail,_Ground;
            half _MilkTideStill;
            #include "TideWake.cginc"
            struct Varyings
            {
                float4 pos:SV_POSITION;
                float3 p:TEXCOORD0;
                float3 eye:TEXCOORD1;
                half3 paint:COLOR;
                UNITY_FOG_COORDS(2)
            };
            Varyings vert(float4 vertex:POSITION,half4 color:COLOR)
            {
                Varyings o;
                o.pos=UnityObjectToClipPos(vertex);
                o.p=vertex.xyz;
                o.eye=_WorldSpaceCameraPos.xyz-mul(unity_ObjectToWorld,vertex).xyz;
                o.paint=color.rgb;
                UNITY_TRANSFER_FOG(o,o.pos);
                return o;
            }
            half4 frag(Varyings i):SV_Target
            {
                float t=_Time.y*(1-_MilkTideStill);
                float2 p=i.p.xz;
                half3 c;
                half alpha;
                if(i.paint.g>.5){
                    float2 flow=float2(p.x*.57+p.y*.16,i.p.y*.051+t*.59);
                    half streak=tex2D(_Trail,flow).r;
                    half ribbon=tex2D(_Trail,flow*float2(2.38,.81)+float2(.3,.21*t)).g;
                    half foam=smoothstep(.68,.99,i.paint.b);
                    half spray=smoothstep(.036,.19,streak-ribbon);
                    c=lerp(half3(.08,.47,.614),half3(.935,.995,.981),saturate(.81*streak+.54*ribbon-.225+.37*foam+.23*spray));
                    alpha=.67+.27*streak;
                }else{
                    half depth=i.paint.r;
                    float wave=.09*sin(p.x*2.1+p.y*1.84+t*1.64);
                    half a=tex2D(_Trail,float2(p.x*.16,p.y*.35+t*.081+wave)).g;
                    half b=tex2D(_Trail,float2(.23*p.x+.17*p.y,.41*p.y-.23*p.x+t*.117)).r;
                    float3 view=normalize(i.eye);
                    half rim=1-saturate(abs(view.y));
                    half glint=smoothstep(.661,.736,a*.64+b*.56);
                    float2 shear=float2(.42*p.x+t*.028,1.14*p.y+t*.17+wave);
                    half ripple=tex2D(_Trail,shear).g-.5;
                    half crest=smoothstep(.041,.112,ripple+.18*(a-b));
                    // Use the existing terrain's canopy field as a blurred
                    // bank tint, so the view follows the actual bend in the river.
                    float2 farBank=p-view.xz*(4.9+rim*4.7)+float2(a-.5,b-.5)*4.3;
                    float2 uv=(farBank+float2(238,66))/float2(470,522);
                    half3 bank=tex2D(_Ground,float2(uv.x,1-uv.y)).rgb;
                    half leaf=(1.-smoothstep(.36,.95,bank.r))*(1.-smoothstep(.56,.91,bank.g));
                    half3 reflection=lerp(half3(.578,.884,.957),half3(.072,.398,.404),leaf*.84);
                    half strand=abs(depth-.086-.037*sin(.88*t+p.y)-.19*ripple);
                    half foam=(1-smoothstep(.013,.092,depth))*(.47+.47*crest);
                    foam+=.62*(1-smoothstep(.003,.016,strand))*smoothstep(.37,.59,b);
                    // Two real rows of ford stones. Wake breaks up on the
                    // upstream edge, never along an arbitrary screen-space line.
                    float2 q=p-(p.y>100.?float2(-4.958,248.):float2(-11.042,-32.));
                    q.x-=1.53*clamp(floor(q.x/1.53+.5),-3.,3.);
                    float edge=length(q*float2(1.21,.815));
                    half wake=1-smoothstep(.015,.081,abs(edge-1.089-.16*ripple-.42*wave));
                    foam+=wake*(.21+.59*crest);
                    c=lerp(half3(.417,.86,.772),half3(.036,.341,.506),smoothstep(0,.836,depth));
                    c=lerp(c,reflection,saturate(.13+.64*rim*rim+.19*ripple));
                    c+=.211*(a+b-1)+.32*glint*crest+.056*crest;
                    c=lerp(c,half3(.903,1.,.963),saturate(foam));
                    c=min(c,half3(.931,.989,.988));
                    alpha=saturate(.426+.51*depth+.239*rim+.26*foam);
                    // Water spills off the perched pool in 卷水街. The crest,
                    // bubble streaks and narrow white sill follow its sloped
                    // rim. The five existing curtains drive the broken wash.
                    float2 lip=(p-float2(-29.,12.6))*float2(.17094,.24691);
                    float radius2=dot(lip,lip);
                    UNITY_BRANCH if(radius2<1.55)
                    {
                        float angle=atan2(lip.x,-lip.y+.00001);
                        float bearing=angle-1.57079633;
                        float outline=1.+.064*sin(3.*bearing+.8)+.035*sin(7.*bearing);
                        float r=sqrt(radius2)/outline;
                        float side=angle*(18./6.28318531);
                        float flow=i.p.y*.876-1.385*r+1.47*t;
                        float2 lanes=float2(side+.025*wave+.017*sin(11.*angle+.83*t),flow*.122);
                        half level=saturate((length(i.eye)-11.)*.068);
                        half stream=tex2Dlod(_Trail,float4(lanes,0,2.24+level*2.)).r-.498;
                        half rush=tex2Dlod(_Trail,float4(lanes*float2(1.5,.639)+float2(.03*wave,.052*t),0,2.59+level*2.)).g-.5;
                        half wash=saturate(.33+2.05*stream+2.84*rush+.92*ripple);
                        half rimFlow=smoothstep(.74,.886,r+.049*stream)*(1.-smoothstep(1.04,1.162,r));
                        half cascade=smoothstep(.033,.315,.72-i.p.y)*smoothstep(.085,.26,depth);
                        half backwash=1.-smoothstep(.16,.47,abs(.72-i.p.y-.033*(b-a)));
                        half lipBreak=saturate(1.-27.*abs(r-.865-.073*stream-.035*rush-.22*wave));
                        half spray=saturate(1.-6.*abs(.648-i.p.y-.168*stream-.54*wave));
                        half falling=wash*rimFlow*max(lipBreak*.69,max(cascade,spray));
                        half trough=smoothstep(.043,.219,.72-i.p.y)*(1.-smoothstep(.21,.53,.72-i.p.y));
                        half edgeFoam=smoothstep(.594,.948,r)*(1.-smoothstep(.091,.198,depth));
                        c=lerp(c,half3(.043,.327,.446),rimFlow*(.26+.52*trough)*(1.-wash));
                        c=lerp(c,half3(.649,.946,.941),rimFlow*(.072+.31*wash)*cascade);
                        half under=abs(p.y-12.58+.22*sin(p.x*1.98)+.56*ripple);
                        half hit=(1.-smoothstep(.11,.88,under))*(1.-smoothstep(.77,1.035,r))*
                            saturate(.26+1.84*ripple+2.16*(b-a)+wash*.47)*backwash;
                        half frost=saturate(.746*falling+.63*edgeFoam*wash+hit+.49*rimFlow*spray*wash);
                        c=lerp(c,half3(.908,.987,.978),frost);
                        alpha=saturate(alpha+.46*frost);
                    }
                    UNITY_BRANCH if(all(p>_TideWadeBounds.xy)&&all(p<_TideWadeBounds.zw))
                        wade(p,view,length(i.eye),a,b,ripple,c,alpha);
                }
                half4 result=half4(c,alpha);
                UNITY_APPLY_FOG(i.fogCoord,result);
                return result;
            }
            ENDCG
        }
    }
}
