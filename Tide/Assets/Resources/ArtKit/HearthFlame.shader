Shader "Milk/Tide/Hearth Flame"
{
    Properties
    {
        _Air ("Fog", Vector) = (52,.00813,0,0)
    }
    SubShader
    {
        Tags { "RenderType"="Transparent" "Queue"="Transparent+23" "DisableBatching"="True" }
        ZWrite Off
        ZTest LEqual
        Cull Back
        // Screen blend lets flames overlap in a shared mesh in any view order.
        Blend One OneMinusSrcColor
        ColorMask RGB
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "TideBase.cginc"

            struct Attributes
            {
                float4 vertex : POSITION;
                float3 normal : NORMAL;
                float4 profile : TEXCOORD0;
                float3 sparkRoot : TEXCOORD1;
            };

            struct Varyings
            {
                float4 pos : SV_POSITION;
                float3 eye : TEXCOORD0;
                half3 normal : TEXCOORD1;
                half4 shape : TEXCOORD2;
            };

            Varyings vert(Attributes v)
            {
                Varyings o;
                float t = v.profile.x;
                float seed = v.profile.y;
                float part = v.profile.z;
                float heat = v.profile.w;
                float3 p = v.vertex.xyz;
                float3 origin = mul(unity_ObjectToWorld, float4(0,0,0,1)).xyz;
                float offset = frac(dot(origin.xz, float2(.0113,.00719)));
                float seconds = _Time.y * (1 - saturate(_MilkTideStill));
                float phase = 6.2831853 * frac(seed + offset);
                float opacity;
                UNITY_BRANCH if (part > 1.5)
                {
                    float age = frac(seed + offset + seconds * (.47 + .37 * seed));
                    // The rising current speeds up, then a cooled fleck fades
                    // before the particle returns to the coals.
                    float lift = age * (.19 + .81 * age);
                    float wander = phase + age * (4 + 2.5 * seed);
                    p = v.sparkRoot + p * (1.04 - .61 * age);
                    p.xz += age * float2(.19 * sin(wander), .18 * cos(wander * 1.15));
                    p.y += (.59 + .49 * seed) * lift;
                    heat = 1 - age;
                    opacity = smoothstep(.025,.16,age) * (1 - smoothstep(.59,.96,age));
                }
                else if (part > .5)
                {
                    opacity = (.77 + .23 * sin(phase + seconds * (1.25 + .74 * seed)))
                        * smoothstep(.03,.68,t);
                }
                else
                {
                    float curl = phase + seconds * (3.38 + 1.81 * seed);
                    float wave = sin(curl - t * 5.45);
                    float twist = sin(curl * 1.43 - t * 8.38 + phase);
                    p.xz += t * t * float2(.104 * wave + .025 * twist,
                        .137 * cos(curl * .91 - t * 4.61) + .039 * twist);
                    p.y *= 1 + .095 * sin(curl + .51) + .049 * twist;
                    heat *= .92 + .08 * sin(curl * 1.2 + 4.3 * t);
                    opacity = (.88 + .12 * wave) * smoothstep(.015,.16,t)
                        * (1 - smoothstep(.50,.985,t));
                }

                float3 world = mul(unity_ObjectToWorld, float4(p,1)).xyz;
                o.pos = UnityWorldToClipPos(world);
                o.eye = _WorldSpaceCameraPos.xyz - world;
                o.normal = UnityObjectToWorldNormal(v.normal);
                o.shape = half4(t,part,heat,opacity);
                return o;
            }

            half4 frag(Varyings i) : SV_Target
            {
                half t = i.shape.x;
                half part = i.shape.y;
                half heat = i.shape.z;
                half alpha = i.shape.w;
                half facing = saturate(dot(normalize(i.normal),normalize(i.eye)));
                half center = smoothstep(.03,.88,facing);
                half3 color;
                UNITY_BRANCH if (part > 1.5)
                {
                    color = lerp(half3(1,.30,.083), half3(1,.865,.54), heat);
                    alpha *= .68 + .32 * center;
                }
                else if (part > .5)
                {
                    color = lerp(half3(.71,.137,.067), half3(1,.47,.12), heat);
                    alpha *= (.33 + .67 * center) * (.23 + .67 * heat);
                }
                else
                {
                    half foot = 1 - smoothstep(.22,.74,t);
                    half root = 1 - smoothstep(.085,.25,t);
                    half gold = saturate(.16 * heat + .57 * center + .32 * foot);
                    half core = smoothstep(.56,.99,gold) * heat * (.35 + .65 * foot);
                    half3 tint = lerp(half3(.99,.263,.082), half3(1,.654,.193), gold);
                    color = lerp(tint, half3(1,.926,.662), core);
                    color = lerp(color, half3(.78,.243,.162), root * .45);
                    alpha *= .09 + center * (.43 + .27 * heat);
                }
                alpha *= 1 - tideFog(length(i.eye));
                return half4(saturate(tidePigment(color) * alpha),0);
            }
            ENDCG
        }
    }
}
