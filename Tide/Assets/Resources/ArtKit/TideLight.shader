Shader "Milk/Tide/Lantern"
{
    Properties
    {
        _Air ("Fog", Vector) = (50,.008,0,0)
        _Mist ("Horizon", Color) = (.86,.94,1,1)
    }
    SubShader
    {
        Tags { "RenderType"="Transparent" "Queue"="Transparent+25" "DisableBatching"="True" }
        ZWrite Off
        Cull Off
        Blend One OneMinusSrcColor
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "TideBase.cginc"

            struct toPixel
            {
                float4 pos : SV_POSITION;
                half2 disk : TEXCOORD0;
                half3 colour : TEXCOORD1;
            };
            toPixel vert(appdata_full v)
            {
                toPixel o;
                float3 world = mul(unity_ObjectToWorld,v.vertex).xyz;
                float3 eye = UnityObjectToViewPos(v.vertex);
                // Fir bulbs encode their wind weight in the lantern's normal.x channel.
                UNITY_BRANCH if (v.normal.x > 0)
                {
                    float3 drift = tideBreeze(world,v.normal.x);
                    world += drift;
                    eye += mul((float3x3)UNITY_MATRIX_V,drift);
                }
                float radius = abs(v.texcoord.x);
                float distanceToEye = length(eye);
                half pulse = .945 + (1 - _MilkTideStill) * .055 * sin(dot(world,float3(.7,1.6,.31)) + _Time.y*1.63);
                // A lamp's emitter is inside its opaque paper shell. Move the
                // halo towards its front by at most 22 cm, still depth tested
                // against walls and people, preserving the projected radius.
                float push = min(radius*.32,.22);
                float scale = saturate(1 - push/max(.001,distanceToEye));
                eye.xy += v.texcoord.xy * pulse;
                eye *= scale;
                o.pos = mul(UNITY_MATRIX_P,float4(eye,1));
                o.disk = v.texcoord.xy / max(.00001, radius);
                half fade = saturate((distanceToEye - radius*.34) / max(.2, radius));
                o.colour = tidePigment(v.color.rgb) * v.color.a * pulse * fade * (1-tideFog(distanceToEye));
                return o;
            }
            half4 frag(toPixel i) : SV_Target
            {
                half r2 = dot(i.disk,i.disk);
                half halo = saturate(1-r2);
                half glow = (.41*halo*halo) / (1+6*r2);
                half core = .69*saturate(1-64*r2);
                half2 p = abs(i.disk);
                half ray = saturate(1-42*min(p.x,p.y));
                ray *= .32 * ray * saturate(1-2.24*max(p.x,p.y));
                return half4(i.colour*(glow+core+ray),0);
            }
            ENDCG
        }
    }
}
