Shader "Milk/Tide/Pearl"
{
    SubShader
    {
        Tags { "Queue"="Transparent-8" "RenderType"="Transparent" "IgnoreProjector"="True" }
        Pass
        {
            Cull Off
            ZWrite Off
            ZTest LEqual
            Blend One OneMinusSrcAlpha
            ColorMask RGB
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 2.0
            #include "UnityCG.cginc"
            struct Varying
            {
                float4 vertex : SV_POSITION;
                float3 uv : TEXCOORD0;
                fixed4 color : COLOR;
            };
            Varying vert(appdata_full v)
            {
                Varying o;
                float3 eye=UnityObjectToViewPos(v.vertex.xyz);
                o.vertex=mul(UNITY_MATRIX_P,float4(eye,1));
                o.color=v.color;
                o.color.a*=saturate((-eye.z-.23)*1.24);
                o.uv=v.texcoord.xyz;
                #ifndef UNITY_COLORSPACE_GAMMA
                o.color.rgb=GammaToLinearSpace(o.color.rgb);
                #endif
                return o;
            }
            fixed4 frag(Varying i) : SV_Target
            {
                half k=saturate(1-dot(i.uv.xy,i.uv.xy));
                half a=i.color.a*k*k*k;
                return half4(i.color.rgb,1-i.uv.z*.58)*a;
            }
            ENDCG
        }
    }
    Fallback Off
}
