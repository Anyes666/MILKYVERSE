Shader "Milk/Tide/Tea Steam"
{
    Properties
    {
        _Clock("seconds",float)=0
        _Calm("reduce motion",float)=0
        _Fade("density",float)=0
        _Span("billow",float)=1
    }
    SubShader
    {
        Tags { "Queue"="Transparent+22" "RenderType"="Transparent" "DisableBatching"="True" }
        ZWrite Off
        Cull Off
        Blend SrcAlpha OneMinusSrcAlpha
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            float _Clock,_Fade,_Calm;
            float _Span;
            struct toPixel {
                float4 pos:SV_POSITION;
                half2 disk:TEXCOORD0;
                half mist:TEXCOORD1;
            };
            toPixel vert(float4 p:POSITION, float2 uv:TEXCOORD0)
            {
                toPixel r;
                float offset=p.x;
                float age=frac(_Clock*(1-_Calm)*.74+offset);
                float radius=.038+.194*age;
                float angle=6.2832*(age+.36*offset+.55*p.y);
                float lean=age*(.15+.096*sin(1.73*angle));
                float depth=age*(.034+.14*cos(1.34*angle));
                float3 eye=UnityObjectToViewPos(float3(lean,age*(.91+p.y*.05),depth));
                eye.xy+=uv*radius*_Span;
                r.pos=mul(UNITY_MATRIX_P,float4(eye,1));
                r.disk=uv;
                r.mist=.343*_Fade*saturate(9*age)*(1-age*age)*saturate((length(eye)-.33)*1.75);
                return r;
            }
            half4 frag(toPixel p):SV_Target
            {
                half k=saturate(1-dot(p.disk,p.disk));
                return half4(.91,.931,1,p.mist*k*k);
            }
            ENDCG
        }
    }
}
