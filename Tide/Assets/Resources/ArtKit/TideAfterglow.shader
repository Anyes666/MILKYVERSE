Shader "Milk/TideAfterglow" {
    Properties { _Warm ("印色", Color) = (0.4,0.97,0.92,0.58) }
    SubShader {
        Tags {"Queue"="Transparent-9" "RenderType"="Transparent" "IgnoreProjector"="True"}
        // One depth silhouette keeps the layered hair, costume and eyes from
        // adding up to a bright opaque blob over the player's hands.
        Pass {
            ZWrite On ZTest LEqual ColorMask 0 Cull Back
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            float4 vert(float4 p:POSITION):SV_POSITION{return UnityObjectToClipPos(p);}
            half4 frag():SV_Target{return 0;}
            ENDCG
        }
        Pass {
            Cull Back ZWrite Off ZTest LEqual Blend SrcAlpha OneMinusSrcAlpha
            CGPROGRAM
            #include "UnityCG.cginc"
            #pragma vertex vert
            #pragma fragment frag
            struct data {float4 pos:SV_POSITION;half3 tint:TEXCOORD0;float y:TEXCOORD1;half rim:TEXCOORD2;};
            half4 _Warm;
            data vert(appdata_base v) {
                data r;
                r.pos=UnityObjectToClipPos(v.vertex);
                float3 world=mul(unity_ObjectToWorld,v.vertex).xyz;
                half3 normal=UnityObjectToWorldNormal(v.normal);
                r.rim=1-saturate(abs(dot(normal,normalize(_WorldSpaceCameraPos-world))));
                r.tint=_Warm.rgb*(0.52+0.32*dot(normal,half3(.2,.88,.38)));
                r.y=world.y;return r;
            }
            half4 frag(data v):SV_Target{
                half w=saturate(1-abs(frac(v.y*.65-_Time.y*.29)-.5)*27);
                half rim=v.rim*v.rim;
                return half4(v.tint+rim*half3(.62,.75,.68)+.17*w, _Warm.a*.62+.32*rim+.10*w);
            }
            ENDCG
        }
    }
}