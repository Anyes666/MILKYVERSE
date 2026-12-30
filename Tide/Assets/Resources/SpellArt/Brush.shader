Shader "Milk/Tide/SpellArt"
{
    Properties { _MainTex ("Coverage, pearl and radiance", 2D) = "black" {} }
    SubShader
    {
        // Let transparent danger marks with the default queue draw over us.
        Tags { "Queue"="Transparent-2" "RenderType"="Transparent" "IgnoreProjector"="True" }
        Pass
        {
            ZTest LEqual
            ZWrite Off
            Cull Off
            Blend One OneMinusSrcAlpha
            ColorMask RGB
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 2.0
            #include "UnityCG.cginc"
            sampler2D _MainTex;
            struct Varying
            {
                float4 vertex : SV_POSITION;
                float2 uv : TEXCOORD0;
                fixed4 tint : COLOR;
            };
            Varying vert(appdata_full v)
            {
                Varying o;
                float3 eye = UnityObjectToViewPos(v.vertex.xyz);
                o.vertex = mul(UNITY_MATRIX_P, float4(eye,1));
                o.uv = v.texcoord.xy;
                o.tint = v.color;
                // A dash through the camera must not flood the near plane.
                o.tint.a *= saturate((-eye.z-.24)*1.45);
                #ifndef UNITY_COLORSPACE_GAMMA
                o.tint.rgb = GammaToLinearSpace(o.tint.rgb);
                #endif
                return o;
            }
            fixed4 frag(Varying i) : SV_Target
            {
                half3 ink = tex2D(_MainTex,i.uv).rgb;
                half3 rgb = i.tint.rgb*(ink.r-ink.g) + ink.g + i.tint.rgb*ink.b*.62;
                return half4(rgb,ink.r)*i.tint.a;
            }
            ENDCG
        }
    }
    Fallback Off
}
