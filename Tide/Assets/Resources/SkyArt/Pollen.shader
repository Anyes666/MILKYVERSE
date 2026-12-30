Shader "Milk/Tide/Pollen"
{
    SubShader
    {
        Tags { "Queue"="Transparent+6" "RenderType"="Transparent" "DisableBatching"="True" }
        Cull Off ZWrite Off
        Blend SrcAlpha OneMinusSrcAlpha
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #include "UnityCG.cginc"

            float4 _Flow; // wrapped wind displacement in box lengths, phase
            half _Petals;
            struct Mote
            {
                float3 seed : POSITION;
                float2 uv : TEXCOORD0;
                half4 tint : COLOR;
            };
            struct Varyings
            {
                float4 pos : SV_POSITION;
                half2 uv : TEXCOORD0;
                half4 color : COLOR;
            };

            Varyings vert(Mote a)
            {
                // World-space drift, recycled at the invisible edges of a camera-centred box.
                float3 extent = float3(22,11,22);
                float phase = a.seed.y*61.0 + _Flow.w;
                float3 offset = float3(sin(phase),.27*cos(phase*2.0),.45*sin(phase+a.seed.x*9.0));
                float3 p = frac(a.seed+_Flow.xyz+(offset-_WorldSpaceCameraPos)/extent+.5)-.5;
                float3 rel = p*extent;
                float3 edge = smoothstep(.37,.495,abs(p));
                float opacity = (1.0-max(edge.x,max(edge.y,edge.z)))*smoothstep(1.5,3.6,length(rel));
                float twist = cos(phase*2.0 + a.seed.z*6.0);
                float angle = phase + .74*twist;
                float s,c;
                sincos(angle,s,c);
                float2 quad = a.uv;
                quad.x *= lerp(1.0,.25 + .52*abs(twist),_Petals);
                quad = float2(c*quad.x-s*quad.y, s*quad.x+c*quad.y);
                float3 centre = mul((float3x3)UNITY_MATRIX_V,rel);
                centre.xy += quad*lerp(.041,.077,_Petals)*(.63+a.seed.x*.72);
                Varyings o;
                o.pos = mul(UNITY_MATRIX_P,float4(centre,1.0));
                o.uv = a.uv;
                o.color = half4(a.tint.rgb,a.tint.a*opacity*(.84+.16*twist));
                return o;
            }

            half4 frag(Varyings i) : SV_Target
            {
                half2 q = i.uv;
                half r2 = dot(q,q);
                half mote = .68*(1.0-smoothstep(.0,.22,r2)) + .32*(1.0-smoothstep(.0,.99,r2));
                q.x = (q.x-.19*q.y*q.y)*(1.21-.28*q.y);
                half notch = max(.0,.27-abs(q.x))*smoothstep(.36,.68,q.y);
                half petal = 1.0 - smoothstep(.65,.93,dot(q,q)+notch*1.85);
                half3 color = lerp(i.color.rgb,half3(1,.97,.92),_Petals*saturate(.27+.47*q.y+.26*q.x));
                return half4(color,i.color.a*lerp(mote,petal,_Petals));
            }
            ENDCG
        }
    }
}
