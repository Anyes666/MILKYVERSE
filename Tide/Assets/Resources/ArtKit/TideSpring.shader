Shader "Milk/Tide/MarketSpring"
{
    Properties
    {
        _Brush ("Watercolour", 2D) = "gray" {}
        _Air ("Fog", Vector) = (50,.008,0,0)
        _Mist ("Horizon", Color) = (.86,.94,1,1)
        _Sky ("Zenith", Color) = (.4,.74,1,1)
    }
    SubShader
    {
        Tags { "RenderType"="Transparent" "Queue"="Transparent-60" "DisableBatching"="True" }
        Blend SrcAlpha OneMinusSrcAlpha
        ZWrite Off
        Cull Back
        Pass
        {
            Tags { "LightMode"="ForwardBase" }
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "TideBase.cginc"
            #include "Lighting.cginc"

            struct SpringPixel
            {
                float4 pos : SV_POSITION;
                float3 world : TEXCOORD0;
                half3 normal : TEXCOORD1;
                float4 uv : TEXCOORD2;
                half2 foam : TEXCOORD3;
            };

            SpringPixel vert(appdata_full v)
            {
                SpringPixel o;
                float clock = _Time.y*(1-_MilkTideStill);
                float4 f = v.texcoord;
                float4 s = v.texcoord1;
                float3 p = v.vertex.xyz;
                float3 n = v.normal;
                float theta = f.x*6.2831853;
                float age = f.y-clock;
                float seed = f.z;
                float bubbles;
                float opacity = 1;
                if (f.w<.5)
                {
                    // Accelerating, elongated streaks follow time of flight.
                    // Frequencies around each circumference are integer cycles.
                    float w = sin(theta*2 + age*23 + seed*31);
                    float chop = sin(theta*3 - age*41 + seed*15);
                    p += n*(s.x*(w*.067+chop*.046)*(.42+s.y));
                    p.z += s.x*s.y*.16*sin(age*18+seed*25);
                    bubbles = smoothstep(.81,1.02,s.y)*(.65+.26*chop);
                    o.uv = float4(f.x+seed+.041*w,age*.49+seed,f.x,age);
                }
                else if (f.w<1.5)
                {
                    float w = sin(theta*6+clock*14+seed*19);
                    float chop = sin(theta*11-clock*18+seed*27);
                    p.y += max(s.x,0)*(.39*w+.31*chop);
                    bubbles = .82+.12*chop;
                    opacity = saturate((1-f.y)*1.6+.17*w);
                    o.uv = float4(f.x+seed,f.y*.23-clock*.33,f.x,age*.35);
                }
                else
                {
                    // Ballistic spray. Hide each reset just below the waterline.
                    float t = frac(clock/f.y+f.x);
                    p.xz += s.xy*t;
                    p.y += 4.905*f.y*f.y*t*(1-t)-.008;
                    p += n*float3(1,1.15+abs(2*t-1),1)*s.z;
                    bubbles = .69+.31*s.w;
                    opacity = saturate(9*min(t,1-t));
                    o.uv = float4(n.xz*.052+seed+t*.086,seed,t);
                }
                o.world = mul(unity_ObjectToWorld,float4(p,1)).xyz;
                o.pos = UnityObjectToClipPos(float4(p,1));
                o.normal = UnityObjectToWorldNormal(n);
                o.foam = half2(bubbles,opacity);
                return o;
            }

            half4 frag(SpringPixel i) : SV_Target
            {
                float3 ray = _WorldSpaceCameraPos.xyz-i.world;
                float dist = max(.001,length(ray));
                half3 view = ray/dist;
                half4 eddy = tex2D(_Brush,i.uv.xy);
                float2 threads = float2(i.uv.z+.027*eddy.r,i.uv.w*.19+.031*eddy.a);
                half4 streak = tex2D(_Brush,threads);
                half3 n = normalize(i.normal+(half3(streak.a,eddy.r,eddy.a)-.5)*half3(.32,.24,.29));
                half rim = 1-saturate(dot(n,view));
                half fresnel = rim*rim;
                half3 reflected = reflect(-view,n);
                // Analytic environment refraction, not a scene colour copy.
                // Reuse the pool's brush texture as the underwater pattern.
                half3 through = refract(-view,n,.752);
                half4 bend = tex2D(_Brush,i.uv.xy + through.xz*.094 + n.xy*.072);
                half3 teal = tidePigment(half3(.19,.60,.64));
                half3 mint = tidePigment(half3(.58,.92,.86));
                half lit = saturate(.27+.44*bend.a+.23*eddy.r+.20*through.y);
                half3 col = lerp(teal,mint,lit);
                half3 sky = lerp(_Mist.rgb,_Sky.rgb,saturate(reflected.y*1.4));
                half shine = smoothstep(.61,.92,streak.a+.32*(eddy.r-.5));
                half strand = smoothstep(.56,.87,eddy.a+.18*(streak.g-.5));
                half glint = smoothstep(.94,.998,dot(reflected,_WorldSpaceLightPos0.xyz));
                half3 ice = tidePigment(half3(.91,1,.96));
                col = lerp(col,sky,.13+.53*fresnel);
                col = lerp(col,ice,saturate(.33*shine+.19*strand+.48*fresnel));
                half foam = saturate(i.foam.x*(.75+.43*bend.r));
                col = lerp(col,ice,foam);
                col += min(_LightColor0.rgb,half3(1.2,1.2,1.2))*(.34*glint+.14*shine*strand);
                half alpha = saturate(.52+.28*fresnel+.18*shine+.12*strand+.26*foam);
                return half4(lerp(col,_Mist.rgb,tideFog(dist)),alpha*i.foam.y);
            }
            ENDCG
        }
    }
}

