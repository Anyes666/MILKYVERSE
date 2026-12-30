Shader "Milk/Tide/ValleyCrowns"
{
    Properties
    {
        _MainTex ("Canopy", 2D) = "white" {}
        _Near ("Three dimensional tree range", Float) = 35
        _Mist ("Horizon", Color) = (.82,.92,.98,1)
        _Air ("Fog", Vector) = (52,.00813,0,0)
    }
    SubShader
    {
        Tags { "RenderType"="TransparentCutout" "Queue"="AlphaTest" }
        Cull Off
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "../ArtKit/TideBase.cginc"
            sampler2D _MainTex;
            float _Near;
            struct Vertex {float4 vertex:POSITION;float2 uv:TEXCOORD0;float2 corner:TEXCOORD1;};
            struct Varyings {float4 pos:SV_POSITION;float2 uv:TEXCOORD0;half fog:TEXCOORD1;};
            Varyings vert(Vertex v)
            {
                Varyings o;
                float3 world = v.vertex.xyz;
                float2 view = _WorldSpaceCameraPos.xz-world.xz;
                float r = length(view);
                o.fog = tideFog(r);
                o.uv = v.uv;
                if (r < _Near || o.fog >= 1.)
                {
                    o.pos = float4(2.,2.,2.,1.);
                    return o;
                }
                world.xz += float2(-view.y,view.x)*(v.corner.x/r);
                world.y += v.corner.y;
                o.pos = UnityWorldToClipPos(world);
                return o;
            }
            half4 frag(Varyings i) : SV_Target
            {
                half4 ink = tex2D(_MainTex,i.uv);
                clip(ink.a-.43);
                // canopy/bake.py writes compensated display colours to the atlas.
                #ifndef UNITY_COLORSPACE_GAMMA
                    ink.rgb = LinearToGammaSpace(ink.rgb);
                #endif
                half3 c = ink.rgb*half3(.879,.973,1.091);
                return half4(lerp(tidePigment(c),_Mist.rgb,i.fog),1.);
            }
            ENDCG
        }
    }
}
