Shader "Milk/Tide/VistaSurface"
{
    Properties { _MainTex ("Baked light", 2D) = "white" {} }
    SubShader
    {
        Tags { "Queue"="AlphaTest" "RenderType"="TransparentCutout" "IgnoreProjector"="True" }
        Pass
        {
            Cull Back
            ZWrite On
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #include "UnityCG.cginc"
            sampler2D _MainTex;
            struct Interpolated
            {
                float4 pos : SV_POSITION;
                float2 uv : TEXCOORD0;
                fixed4 tint : COLOR;
                UNITY_FOG_COORDS(1)
            };
            Interpolated vert(appdata_full input)
            {
                Interpolated o;
                o.pos = UnityObjectToClipPos(input.vertex);
                o.uv = input.texcoord.xy;
                o.tint = input.color;
                #ifndef UNITY_COLORSPACE_GAMMA
                o.tint.rgb = GammaToLinearSpace(o.tint.rgb);
                #endif
                UNITY_TRANSFER_FOG(o,o.pos);
                return o;
            }
            fixed4 frag(Interpolated input) : SV_Target
            {
                fixed4 color = lerp(fixed4(1,1,1,1),tex2D(_MainTex,input.uv),input.tint.a);
                color.rgb *= input.tint.rgb;
                clip(color.a - .46);
                UNITY_APPLY_FOG(input.fogCoord,color);
                return fixed4(color.rgb,1);
            }
            ENDCG
        }
    }
    Fallback Off
}

