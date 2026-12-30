Shader "Milk/Tide/HudBatch"
{
    Properties
    {
        _Font ("Font alpha", 2D) = "white" {}
        _Image0 ("Image 0", 2D) = "white" {}
        _Image1 ("Image 1", 2D) = "white" {}
        _Image2 ("Image 2", 2D) = "white" {}
        _Image3 ("Image 3", 2D) = "white" {}
        _Image4 ("Image 4", 2D) = "white" {}
        _Image5 ("Image 5", 2D) = "white" {}
    }
    SubShader
    {
        Tags { "Queue"="Overlay" "IgnoreProjector"="True" }
        Pass
        {
            Cull Off ZWrite Off ZTest Always
            Blend SrcAlpha OneMinusSrcAlpha, One OneMinusSrcAlpha
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #include "UnityCG.cginc"

            float2 _ToClip;
            sampler2D _Font, _Image0, _Image1, _Image2, _Image3, _Image4, _Image5;
            struct Vertex
            {
                float4 pos : POSITION;
                half4 tint : COLOR;
                float4 uv : TEXCOORD0; // uv, texture slot (-2 = font, -1 = flat), radius
                float4 box : TEXCOORD1; // pixel offset from centre, half extents
            };
            struct Pixel
            {
                float4 pos : SV_POSITION;
                half4 tint : COLOR0;
                float4 uv : TEXCOORD0;
                float4 box : TEXCOORD1;
            };
            Pixel vert(Vertex v)
            {
                Pixel p;
                p.pos = float4(v.pos.xy * _ToClip + float2(-1,1), .5, 1);
                // Render textures on D3D invert the camera projection.
                p.pos.y *= _ProjectionParams.x;
                p.tint = v.tint;
                p.uv = v.uv;
                p.box = v.box;
                return p;
            }
            half4 frag(Pixel i) : SV_Target
            {
                half4 color = i.tint;
                float slot = i.uv.z;
                if (slot < -1.5) color.a *= tex2D(_Font, i.uv.xy).a;
                else if (slot > -.5)
                {
                    if (slot < .5) color *= tex2D(_Image0, i.uv.xy);
                    else if (slot < 1.5) color *= tex2D(_Image1, i.uv.xy);
                    else if (slot < 2.5) color *= tex2D(_Image2, i.uv.xy);
                    else if (slot < 3.5) color *= tex2D(_Image3, i.uv.xy);
                    else if (slot < 4.5) color *= tex2D(_Image4, i.uv.xy);
                    else color *= tex2D(_Image5, i.uv.xy);
                }
                float r = i.uv.w;
                if (r > 0)
                {
                    float2 q = abs(i.box.xy) - i.box.zw + r;
                    float d = length(max(q,0)) + min(max(q.x,q.y),0) - r;
                    color.a *= saturate(.5-d);
                }
                return color;
            }
            ENDCG
        }
    }
}
