Shader "Milk/Tide/Warning"
{
    SubShader
    {
        Tags { "Queue"="Transparent+28" "RenderType"="Transparent" "IgnoreProjector"="True" }
        Pass
        {
            Cull Off
            ZWrite Off
            ZTest LEqual
            Offset -1,-1
            Blend SrcAlpha OneMinusSrcAlpha
            ColorMask RGB
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #include "UnityCG.cginc"
            struct Varying
            {
                float4 vertex : SV_POSITION;
                float4 ground : TEXCOORD0;
                float4 mark : TEXCOORD1;
                float2 rim : TEXCOORD2;
            };
            Varying vert(appdata_full v)
            {
                Varying o;
                o.vertex=UnityObjectToClipPos(v.vertex);
                o.ground=v.texcoord;
                o.mark=float4(v.color.r*255,v.color.gba);
                float halfAngle=v.texcoord.w*.5;
                o.rim=float2(sin(halfAngle),cos(halfAngle));
                return o;
            }
            fixed4 frag(Varying i) : SV_Target
            {
                float2 p=i.ground.xy;
                float r=i.ground.z, w=i.ground.w, shape=i.mark.x;
                float progress=i.mark.y, active=step(.25,i.mark.z);
                float extent=length(p), edge=r-extent, travel=extent, span=r;
                if (shape>2.5)
                {
                    edge=min(edge,extent-w);
                    travel-=w;
                    span-=w;
                }
                else if (shape>1.5)
                {
                    edge=min(w*.5-abs(p.x),min(p.y,r-p.y));
                    travel=p.y;
                    span=min(w,r);
                }
                else if (shape>.5)
                {
                    // The same test works on either side of a 180-degree opening.
                    edge=min(edge,p.y*i.rim.x-abs(p.x)*i.rim.y);
                }
                float aa=clamp(fwidth(edge)*.6,.004,.05);
                float border=min(span*.28,.165);
                float advance=(shape>1.5 && shape<2.5 ? r:span)*progress-travel;
                float coverage=smoothstep(0,1.35*aa,edge);
                float rim=1-smoothstep(border-aa,border+aa,edge);
                float gold=smoothstep(.18*border-aa,.18*border+aa,edge)*
                           (1-smoothstep(.65*border-aa,.65*border+aa,edge));
                float wash=smoothstep(-aa,aa,advance);
                float front=1-smoothstep(.015,.055+aa,abs(advance));
                // At impact remove the fill immediately. Only a desaturated trace recedes.
                float urgency=smoothstep(.62,1,progress);
                half3 paint=lerp(half3(.89,.12,.16),half3(1,.33,.13),wash);
                paint=lerp(paint,half3(1,.88,.55),front*.86);
                half3 outline=lerp(half3(.54,.035,.12),half3(1,.78+.19*urgency,.42),gold);
                half3 rgb=lerp(half3(.94,.76,.56),lerp(paint,outline,rim),active);
                float fill=.25+.13*wash+.07*urgency+lerp(.13,.24,step(.75,i.mark.z))*front;
                float opacity=lerp(.43*rim,lerp(fill,.99,rim),active);
                #ifndef UNITY_COLORSPACE_GAMMA
                rgb=GammaToLinearSpace(rgb);
                #endif
                return half4(rgb,coverage*opacity*i.mark.w);
            }
            ENDCG
        }
    }
    Fallback Off
}
