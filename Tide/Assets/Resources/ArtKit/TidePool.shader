Shader "Milk/Tide/Lagoon"
{
    Properties
    {
        _Brush ("Watercolour", 2D) = "gray" {}
        _Coast ("Shore distance", 2D) = "black" {}
        _Air ("Fog", Vector) = (50,.008,0,0)
        _Atlas ("Atlas transform", Vector) = (0,0,0,0)
        _Mist ("Horizon", Color) = (.86,.94,1,1)
        _Sky ("Zenith", Color) = (.4,.74,1,1)
        _Shade ("Sky light", Color) = (.7,.8,.95,1)
    }
    SubShader
    {
        Tags { "RenderType"="Transparent" "Queue"="Transparent-80" }
        Blend SrcAlpha OneMinusSrcAlpha
        ZWrite On
        Cull Off
        Pass
        {
            Tags { "LightMode"="ForwardBase" }
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "TideBase.cginc"
            #include "Lighting.cginc"
            #pragma multi_compile_local __ TIDE_WALKING_POOL
            #if defined(TIDE_WALKING_POOL)
            #include "../ValleyGround/TideWake.cginc"
            float4 _FootOrigin;
            #endif
            struct toPixel
            {
                float4 pos : SV_POSITION;
                float3 world : TEXCOORD0;
                half4 dye : TEXCOORD1;
            };
            toPixel vert(appdata_full v)
            {
                toPixel o;
                o.world = mul(unity_ObjectToWorld,v.vertex).xyz;
                o.pos = UnityObjectToClipPos(v.vertex);
                o.dye = half4(tidePigment(v.color.rgb),v.color.a);
                return o;
            }
            half4 frag(toPixel i) : SV_Target
            {
                float3 eye = _WorldSpaceCameraPos.xyz-i.world;
                float distanceToEye = max(.001,length(eye));
                half3 view = eye / distanceToEye;
                half3 lightDir = _WorldSpaceLightPos0.xyz;
                half3 lightTone = min(_LightColor0.rgb,half3(1.35,1.35,1.35));
                float2 p = i.world.xz;
                float t = _Time.y * (1 - _MilkTideStill);
                half4 longWave = tex2D(_Brush,p * float2(.043,.074) - t * float2(.012,.006));
                half4 shortWave = tex2D(_Brush,p * float2(.11,.33)
                    + (longWave.ra-.5)*.073 + t * float2(-.015,.022));
                half4 lace = tex2D(_Brush,p * float2(.119,.139)
                    + (shortWave.rg-.5)*.014 + t * float2(.008,-.005));
                half detail = saturate(1.28-distanceToEye*.031);
                half3 field = tideField(p);
                half nearShore = field.r;
                half fringe = (1-nearShore) * 2.1;
                half drift = (longWave.r-.5)*.35 + (shortWave.a-.5)*.17;
                half ripples = sin(10.6*(fringe+drift)-t*2.24+longWave.a*2);
                half lip = 1-smoothstep(.09,.32,fringe+drift*.41);
                half crest = smoothstep(.75,.99,ripples) * smoothstep(.13,.41,fringe);
                half froth = saturate(lip + crest*nearShore*(.43+.55*shortWave.a));
                half depth = saturate(.25+.8*nearShore + drift*.82 + .45*view.y);
                half3 ocean = i.dye.rgb * lerp(half3(.61,.77,.96),half3(1.14,1.1,1.03),depth);
                ocean += half3(.094,.115,.088) * (lace.b * detail * depth + .58*nearShore);

                // Sky bands and a broken sun path follow the same directional
                // light as the landscape. Roughness widens at low sun angles.
                half slope = saturate(abs(view.y)+drift*.49);
                half fresnel = 1-slope;
                fresnel *= fresnel;
                half3 reflected = lerp(_Mist.rgb,_Sky.rgb,saturate(slope*2.55));
                ocean = lerp(ocean,reflected,.095 + fresnel*(.49 + .21*longWave.a));
                half3 n = normalize(half3((longWave.a-.5)*.21,1,(shortWave.a-.5)*.26));
                half reflectedSun = saturate(dot(reflect(-lightDir,n),view));
                half alignment = dot(-lightDir.xz,view.xz) *
                    rsqrt(max(.0001,dot(view.xz,view.xz)*dot(lightDir.xz,lightDir.xz)));
                half path = smoothstep(.954,.999,alignment + drift*.064);
                path *= saturate(1.16-2.1*abs(view.y-lightDir.y));
                half sunset = saturate(1-lightDir.y*2);
                half glints = smoothstep(.68,.94,shortWave.a) * smoothstep(.33,.79,longWave.a);
                half sun = (.17+.4*sunset+glints*.66)*path + smoothstep(.977,.999,reflectedSun)*.42;
                ocean += sun * lerp(lightTone,half3(1,.63,.26),sunset*.71);
                ocean += glints * (.18+.14*detail) * lightTone;
                ocean = lerp(ocean,half3(.91,1,.98) * (.8+.2*lightTone),froth*.94);
                float fog = tideFog(distanceToEye);
                half alpha = lerp(.905,.99,saturate(fog + fresnel + froth));
                #if defined(TIDE_WALKING_POOL)
                alpha=lerp(.65,.92,saturate(fresnel+froth+fog));
                float2 feet = p - _FootOrigin.xy;
                UNITY_BRANCH if(all(feet>_TideWadeBounds.xy)&&all(feet<_TideWadeBounds.zw))
                    wade(feet,view,distanceToEye,longWave.r,shortWave.a,drift,ocean,alpha);
                #endif
                return half4(lerp(ocean,_Mist.rgb,fog),alpha * i.dye.a);
            }
            ENDCG
        }
    }
}
