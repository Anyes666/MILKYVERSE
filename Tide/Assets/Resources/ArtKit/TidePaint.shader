Shader "Milk/Tide/Porcelain"
{
    Properties
    {
        [HideInInspector] _Cull ("Culling", Float) = 2
        _Brush ("Watercolour", 2D) = "gray" {}
        _Coast ("Contact field", 2D) = "black" {}
        _Air ("Fog", Vector) = (50,.008,0,0)
        _Atlas ("Atlas transform", Vector) = (0,0,0,0)
        _Mist ("Horizon", Color) = (.86,.94,1,1)
        _Sky ("Zenith", Color) = (.4,.74,1,1)
        _Shade ("Sky light", Color) = (.7,.8,.95,1)
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" }
        Cull [_Cull]
        Pass
        {
            Tags { "LightMode"="ForwardBase" }
            CGPROGRAM
            #pragma target 3.0
            #pragma multi_compile_local __ TIDE_SOLID
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fwdbase nolightmap nodirlightmap nodynlightmap novertexlight
            #include "TideBase.cginc"
            #include "Lighting.cginc"
            #include "AutoLight.cginc"

            struct inputData
            {
                float4 vertex : POSITION;
                float3 normal : NORMAL;
                half4 color : COLOR;
                #ifndef TIDE_SOLID
                    float2 detail : TEXCOORD0;
                #endif
            };
            struct toPixel
            {
                float4 pos : SV_POSITION;
                float3 world : TEXCOORD0;
                half3 normal : TEXCOORD1;
                half4 paint : TEXCOORD2;
                float4 wash : TEXCOORD3;
                UNITY_SHADOW_COORDS(4)
            };
            toPixel vert(inputData v)
            {
                toPixel o;
                UNITY_INITIALIZE_OUTPUT(toPixel,o);
                float3 p = mul(unity_ObjectToWorld,v.vertex).xyz;
                o.wash.xy = p.xz + float2(.43,.76) * p.y;
                #ifdef TIDE_SOLID
                o.wash.zw = o.wash.xy * .043;
                // Across the top of a plank, along the sill of an opening.
                // Mip-filtered grain is locked to the surface at every zoom.
                float3 side = abs(UnityObjectToWorldNormal(v.normal));
                float run = side.x > side.z ? p.z : p.x;
                float2 face = side.y > .68 ? p.xz : float2(run, p.y);
                half wood = smoothstep(.065,.235,v.color.r-v.color.b)
                          * smoothstep(.02,.095,v.color.g-v.color.b);
                o.wash.xy = face * lerp(float2(2.56,2.98),float2(1.36,4.82),wood);
                #else
                // Two oblique axes keep a rounded crown from turning into
                // long brush streaks where either projection is edge-on.
                float2 across = p.zy + float2(-.63,.25) * p.x;
                o.wash.zw = lerp(o.wash.xy*.043,across*.313,saturate(2*v.detail.y-1));
                p += tideBreeze(p,v.detail.x);
                #endif
                o.world = p;
                o.pos = UnityWorldToClipPos(p);
                o.normal = UnityObjectToWorldNormal(v.normal);
                #ifdef TIDE_SOLID
                o.paint = half4(tidePigment(v.color.rgb), wood);
                #else
                o.paint = half4(tidePigment(v.color.rgb), v.detail.y);
                #endif
                UNITY_TRANSFER_SHADOW(o,float2(0,0));
                return o;
            }
            half4 frag(toPixel i) : SV_Target
            {
                float3 eye = _WorldSpaceCameraPos.xyz - i.world;
                float distanceToEye = max(length(eye),.0001);
                half3 viewDir = eye / distanceToEye;
                half3 n = normalize(i.normal);
                half3 sunDir = _WorldSpaceLightPos0.xyz;
                half3 sunColour = min(_LightColor0.rgb,half3(1.35,1.35,1.35));
                #ifdef TIDE_SOLID
                const half leaf = 0;
                #else
                half leaf = i.paint.a;
                #endif
                half crown = saturate(leaf * 2 - 1);
                half light = dot(n, sunDir);
                half ndv = saturate(abs(dot(n,viewDir)));
                half shadow = UNITY_SHADOW_ATTENUATION(i,i.world);

                half4 fibre = tex2D(_Brush, i.wash.xy * .267);
                half4 broad = tex2D(_Brush, i.wash.zw + float2(.147,.253));
                half broken = smoothstep(.27,.76,(fibre.g + broad.g)*.5);
                half dabs = lerp(fibre.g,broken,crown) - .5;
                half variation = (broad.r-.5) * .092 + (fibre.r-.5)*.046;
                #ifdef TIDE_SOLID
                half nearWeight = saturate((14.0 - distanceToEye) * .1);
                half bristle = (fibre.g-.48) * .053 + (fibre.r-.44) * .071;
                half grain = (fibre.a-.45) * .132 + (fibre.g-.48) * .054;
                half tooth = lerp(bristle,grain,i.paint.a) * nearWeight;
                #endif
                half3 field = tideField(i.world.xz);
                half ao = field.g * saturate(1 - abs(i.world.y - (field.b * 42.5 - 12)) * 1.6);
                ao *= saturate(n.y * .86 + .32);

                // Soft terminator, two wide bands of colour, cool reflected
                // sky below the eaves and a warm broken edge on the canopy.
                half lambert = light + dabs * (.04 + .42*crown) + variation;
                half band = smoothstep(-.16,.18,lambert);
                half direct = (.65 * band + .35 * saturate(lambert)) * shadow;
                half slope = saturate(n.y * .5 + .5);
                half3 cool = (.38 + .47 * _Shade.rgb) * half3(.89,.955,1.07);
                cool *= .88 + .15 * slope;
                half3 warm = .46 + .65 * sunColour;
                half3 lit = i.paint.rgb * lerp(cool, warm, direct);
                lit *= 1 + variation + dabs * (.018 + .25*crown);
                #ifdef TIDE_SOLID
                lit *= 1 + tooth * half3(.92,1,1.16);
                #endif
                lit += (1-direct) * (.025 + .024 * slope) * _Sky.rgb;
                half rim = 1 - ndv;
                rim *= rim;
                rim *= rim;
                half glow = rim * saturate(.28 + .72*light) * shadow;
                lit += glow * (.086 + leaf * .12) * sunColour;
                lit += leaf * .073 * sunColour * saturate(.36 - light);
                lit *= 1 - ao * half3(.98,.90,.76);
                // Layer separation before the linearly fogged distance.
                half haze = min(.085, distanceToEye * .0019);
                lit = lerp(lit, _Sky.rgb, haze);
                return half4(lerp(lit, _Mist.rgb, tideFog(distanceToEye)),1);
            }
            ENDCG
        }

        Pass
        {
            Tags { "LightMode"="ShadowCaster" }
            ZWrite On
            ZTest LEqual
            CGPROGRAM
            #pragma target 3.0
            #pragma multi_compile_local __ TIDE_SOLID
            #pragma vertex vertShadow
            #pragma fragment fragShadow
            #pragma multi_compile_shadowcaster
            #include "TideBase.cginc"

            struct toDepth { V2F_SHADOW_CASTER; };
            toDepth vertShadow(appdata_base v)
            {
                toDepth o;
                #ifndef TIDE_SOLID
                float3 p = mul(unity_ObjectToWorld,v.vertex).xyz;
                v.vertex.xyz += mul((float3x3)unity_WorldToObject,tideBreeze(p,v.texcoord.x));
                #endif
                TRANSFER_SHADOW_CASTER_NORMALOFFSET(o)
                return o;
            }
            half4 fragShadow(toDepth i) : SV_Target
            {
                SHADOW_CASTER_FRAGMENT(i)
            }
            ENDCG
        }
    }
}
