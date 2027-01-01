Shader "Milk/Tide/ChartDisc"
{
    Properties { _MainTex ("Chart",2D)="white" {} }
    SubShader
    {
        Tags { "Queue"="Overlay" "IgnoreProjector"="True" "RenderType"="Transparent" }
        Cull Off ZWrite Off ZTest Always Blend SrcAlpha OneMinusSrcAlpha
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            sampler2D _MainTex;
            float4 _Placement;
            float4 _DiscTint;
            float _Radius;
            struct Data { float4 position:SV_POSITION; float2 uv:TEXCOORD0; };
            Data vert(appdata_base v)
            {
                Data o;
                o.position=UnityObjectToClipPos(v.vertex);
                o.uv=v.texcoord;
                return o;
            }
            fixed4 frag(Data i):SV_Target
            {
                float2 p=i.uv*_Placement.xy+_Placement.zw;
                fixed4 col=tex2D(_MainTex,i.uv)*_DiscTint;
                col.a*=saturate(_Radius+.5-length(p));
                return col;
            }
            ENDCG
        }
    }
}
