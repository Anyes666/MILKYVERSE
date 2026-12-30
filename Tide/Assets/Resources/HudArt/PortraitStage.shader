Shader "Milk/Tide/PortraitStage"
{
    Properties { _Ink("Ink",Color)=(.3,.88,1,1) _Phase("Time",Float)=0 _Kind("Gallery",Float)=0 _Zoom("Zoom",Float)=0 }
    SubShader
    {
        Tags{"Queue"="Background" "RenderType"="Opaque"}
        Cull Off ZWrite Off ZTest Always
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            struct IO{float4 pos:SV_POSITION;float2 uv:TEXCOORD0;};
            IO vert(appdata_base v){IO o;o.pos=UnityObjectToClipPos(v.vertex);o.uv=v.texcoord;return o;}
            half4 _Ink;float _Phase,_Kind,_Zoom;
            float noise(float2 n){return frac(52.982*frac(dot(n,float2(.06711056,.00583715))));}
            float spark(float2 p,float speed)
            {
                p.y-=_Phase*speed;
                float2 id=floor(p);float k=noise(id);
                float2 d=abs(frac(p)-.22-.54*float2(k,frac(k*24)));
                float s=1-smoothstep(.005,.072,1.34*sqrt(d.x*d.y)+max(d.x,d.y)*.31);
                return s*step(.68,k)*(.63+.37*cos(k*31+_Phase*2));
            }
            fixed4 frag(IO i):SV_Target
            {
                float2 p=(i.uv-.5)*float2(_ScreenParams.x/_ScreenParams.y,1);
                float r=length(p);
                half3 ink=_Ink.rgb;
                half lum=dot(ink,half3(.27,.60,.13));
                half3 dye=saturate(ink+(ink-lum)*.84);
                half3 sea=lerp(half3(.028,.093,.187),dye*.36,.42);
                half3 hue=lerp(dye,half3(.29,.39,.87),.19);
                half3 col=lerp(sea,hue,exp(-3.31*r*r)*(.67+.32*i.uv.y));
                col+=half3(.16,.13,.15)*exp(-10.*r*r);
                float tide=p.y-.043*sin(7.*p.x+_Phase*.16)+.114*cos(2.8*p.x+_Phase*.095);
                col+=.14*half3(.62,.55,.90)*exp2(-76.*tide*tide);
                float band=.024*sin(p.x*7.+_Phase*.12)+.018*cos(p.x*13.-_Phase*.11);
                col+=.10*exp(-20*(p.y+.12-band)*(p.y+.12-band))*hue;
                float2 sun=(p-float2(0,.038));
                float radius=length(sun);
                float ring=abs(radius-.366);
                float angle=atan2(sun.x,sun.y);
                float arcs=step(.28,cos(angle*12.+_Phase*.11));
                float wire=(1.-smoothstep(.0008,.00265,ring))*.29;
                wire+=arcs*(1.-smoothstep(.0008,.003,abs(radius-.383)))*.38;
                float2 disc=p-float2(0,-.349-.39*_Zoom);
                float foot=length(disc*float2(1.,6.48));
                col*=1-.54*exp2(-foot*foot*61.);
                wire+=.57*(1.-smoothstep(.002,.014,abs(foot-.245)));
                wire+=.25*(1.-smoothstep(.003,.015,abs(foot-.279)));
                col+=half3(1,.87,.58)*(wire+.74*spark(p*10,.11)+.33*spark(p*21,.32))*(1.-_Kind);
                col=lerp(col,hue*1.18,(_Kind*.46)*smoothstep(.26,.89,i.uv.y));
                col+=.015*(noise(i.pos.xy)-.5);
                return fixed4(col,1);
            }
            ENDCG
        }
    }
}
