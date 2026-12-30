Shader "Hidden/Milk/Tide/Sail"
{
    Properties
    {
        _MainTex ("Base color", 2D) = "white" {}
        [NoScaleOffset] _Closeup ("Original face islands", 2D) = "white" {}
        [NoScaleOffset] _DetailNormal ("Surface", 2D) = "bump" {}
        [NoScaleOffset] _Mask ("G roughness, B metal", 2D) = "white" {}
        [NoScaleOffset] _Glow ("Emissive", 2D) = "white" {}
        _Tint ("Linear tint", Vector) = (1,1,1,1)
        _Emission ("Linear light", Vector) = (0,0,0,0)
        _Surface ("Metal, roughness, normal, eye", Vector) = (0,0.8,0,0)
        _InkWidth ("Ink, px", Range(0,3)) = 1.15
        _Cutoff ("Coverage threshold", Range(0,1)) = 0
        [Enum(UnityEngine.Rendering.CullMode)] _Cull ("Cull", Float) = 2
        [HideInInspector] _SrcBlend ("Source", Float) = 1
        [HideInInspector] _DstBlend ("Destination", Float) = 0
        [HideInInspector] _EyeR ("Right orbit", Vector) = (0,0,1,1)
        [HideInInspector] _EyeL ("Left orbit", Vector) = (0,0,1,1)
        [HideInInspector] _Face ("Face region", Vector) = (1,1,1,1)
        [HideInInspector] _Iris ("Iris region", Vector) = (0,0,1,1)
        [HideInInspector] _Complexion ("Skin", Vector) = (1,1,1,1)
        [HideInInspector] _Lash ("Eyelash", Vector) = (.2,.1,.1,1)
        [HideInInspector] _BlinkTiming ("Blink", Vector) = (1,4,0,0)
        _Lid ("Eyelid, -1 auto", Range(-1,1)) = -1
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" "IgnoreProjector"="True" "DisableBatching"="True" }
        CGINCLUDE
        #include "UnityCG.cginc"
        // Slots 1/2 are reserved only on the eligible Android rigs.
        // 12 affine matrices, each specified by its first three rows.
        float4 _TideRows[36];
        float _TideTwo;
        void TidePose(inout appdata_full v)
        {
            float4 w = v.texcoord1;
            int2 boneBytes = int2(v.texcoord2.xy);
            int4 ids = int4(boneBytes.x & 15, boneBytes.x >> 4, boneBytes.y & 15, boneBytes.y >> 4) * 3;
            if (_TideTwo > .5)
            {
                w.xy /= max(1.e-10, w.x + w.y);
                w.zw = 0;
            }
            float4 x = _TideRows[ids.x] * w.x;
            float4 y = _TideRows[ids.x+1] * w.x;
            float4 z = _TideRows[ids.x+2] * w.x;
            if (w.y > 0)
            {
                x += _TideRows[ids.y] * w.y;
                y += _TideRows[ids.y+1] * w.y;
                z += _TideRows[ids.y+2] * w.y;
            }
            if (w.z > 0)
            {
                x += _TideRows[ids.z] * w.z;
                y += _TideRows[ids.z+1] * w.z;
                z += _TideRows[ids.z+2] * w.z;
            }
            if (w.w > 0)
            {
                x += _TideRows[ids.w] * w.w;
                y += _TideRows[ids.w+1] * w.w;
                z += _TideRows[ids.w+2] * w.w;
            }
            v.vertex.xyz = float3(dot(x, v.vertex), dot(y, v.vertex), dot(z, v.vertex));
            v.normal = float3(dot(x.xyz, v.normal), dot(y.xyz, v.normal), dot(z.xyz, v.normal));
        }
        sampler2D _MainTex;
        float4 _MainTex_ST;
        half4 _Tint, _Surface, _Emission;
        half _Cutoff, _InkWidth;

        half3 linearColor(half3 rgb)
        {
            #if defined(UNITY_COLORSPACE_GAMMA)
                return GammaToLinearSpace(rgb);
            #else
                return rgb;
            #endif
        }
        half3 displayColor(half3 rgb)
        {
            #if defined(UNITY_COLORSPACE_GAMMA)
                return LinearToGammaSpace(rgb);
            #else
                return rgb;
            #endif
        }
        void coverage(half alpha)
        {
            #if defined(TIDE_MASKED)
                clip(alpha * _Tint.a - _Cutoff);
            #endif
        }
        ENDCG

        Pass
        {
            Name "PORCELAIN"
            Tags { "LightMode" = "ForwardBase" }
            Cull [_Cull]
            Blend [_SrcBlend] [_DstBlend]
            ZWrite On
            CGPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fwdbase nolightmap nodirlightmap nodynlightmap novertexlight
            #pragma multi_compile_fog
            #include "Lighting.cginc"
            #include "AutoLight.cginc"
            #if defined(TIDE_PORTRAIT)
                #include "../Tide/Shaders/ActorPortrait.cginc"
                sampler2D _Closeup;
            #endif

            sampler2D _DetailNormal, _Mask, _Glow;
            struct v2f
            {
                float4 pos : SV_POSITION;
                float2 uv : TEXCOORD0;
                half3 normal : TEXCOORD1;
                float3 world : TEXCOORD2;
                half4 color : COLOR0;
                #if defined(TIDE_SURFACE)
                    half4 tangent : TEXCOORD3;
                #endif
                SHADOW_COORDS(4)
                UNITY_FOG_COORDS(5)
                #if defined(TIDE_PORTRAIT)
                    float4 pose : TEXCOORD6;
                    float3 detail : TEXCOORD7;
                #endif
            };
            v2f vert(appdata_full v)
            {
                TidePose(v);
                v2f o;
                #if defined(TIDE_PORTRAIT)
                    o.pose = float4(v.texcoord1.xyz,TideBlink());
                    float fold = TideFoldLash(o.pose.xyz,o.pose.w,v.vertex);
                    v.vertex.z -= fold*.001;
                    o.detail = v.texcoord2.xyz;
                #endif
                o.pos = UnityObjectToClipPos(v.vertex);
                o.uv = TRANSFORM_TEX(v.texcoord, _MainTex);
                o.world = mul(unity_ObjectToWorld, v.vertex).xyz;
                o.normal = UnityObjectToWorldNormal(v.normal);
                o.color = v.color * _Tint;
                #if defined(TIDE_SURFACE)
                    o.tangent = half4(UnityObjectToWorldDir(v.tangent.xyz), v.tangent.w * unity_WorldTransformParams.w);
                #endif
                TRANSFER_SHADOW(o)
                UNITY_TRANSFER_FOG(o,o.pos);
                return o;
            }
            half4 frag(v2f i, fixed face : VFACE) : SV_Target
            {
                half4 tex = tex2D(_MainTex, i.uv);
                #if defined(TIDE_PORTRAIT)
                    tex.rgb = lerp(tex.rgb,tex2D(_Closeup,i.detail.xy).rgb,saturate(i.detail.z));
                #endif
                coverage(tex.a * i.color.a / max(_Tint.a, .001h));
                half3 base = linearColor(tex.rgb) * i.color.rgb;
                half3 n = normalize(i.normal);
                half3 form = n;
                half metal = _Surface.x;
                half rough = _Surface.y;
                #if defined(TIDE_SURFACE)
                    half2 map = tex2D(_DetailNormal, i.uv).rg * 2 - 1;
                    // UV.v is flipped from glTF. Its bitangent is reversed.
                    half3 b = cross(n, i.tangent.xyz) * i.tangent.w;
                    n = normalize(n + _Surface.z * (map.x * i.tangent.xyz - map.y * b));
                    half2 mask = tex2D(_Mask, i.uv).gb;
                    rough *= mask.x;
                    metal *= mask.y;
                #endif
                half facing = face >= 0 ? 1 : -1;
                n *= facing;
                half3 view = normalize(_WorldSpaceCameraPos.xyz - i.world);
                half3 light = normalize(_WorldSpaceLightPos0.xyz + half3(.12h,.24h,.06h));
                half3 sun = saturate(_LightColor0.rgb * .82h);
                half day = saturate(dot(sun, half3(.27h,.62h,.11h)));
                half ndl = dot(lerp(form*facing, n, .47h), light);
                half wrap = smoothstep(-.24h, .04h, ndl);
                half sunlit = wrap * lerp(.24h, 1.h, SHADOW_ATTENUATION(i));
                half sky = saturate(n.y*.5h+.5h);
                half eye = _Surface.w;
                #if defined(TIDE_PORTRAIT)
                    TidePortrait portrait = TideFace(base, i.pose.xyz, i.pose.w, form*facing, view, light);
                    eye = max(eye,portrait.eye);
                #endif

                // Keep the material hue readable at dusk, including lids and brown pupils.
                half3 shade = lerp(half3(.50h,.425h,.46h), half3(.58h,.65h,.79h), sky);
                shade *= .76h + .24h*day;
                half3 key = lerp(half3(.84h,.87h,1.h), half3(1.09h,1.035h,.98h), day);
                key *= .87h + .13h*sun;
                half3 diffuse = lerp(shade, key, sunlit);
                #if defined(TIDE_PORTRAIT)
                    half3 gentle = lerp(half3(.70h,.658h,.708h),key,smoothstep(-.50h,.89h,ndl));
                    diffuse = lerp(diffuse, gentle, portrait.skin*.78h);
                #endif
                diffuse = lerp(diffuse, max(diffuse, half3(.92h,.91h,.92h)), eye);
                half rim = 1-saturate(dot(n, view));
                half grazing = smoothstep(.56h,.93h,rim) * (.08h + .20h*sky) * (1-.65h*eye);
                half3 h = normalize(light + view + half3(0,.001h,0));
                half gloss = smoothstep(.90h+.084h*rough, .999h, saturate(dot(n, h)));
                half3 glint = lerp(half3(.076h,.068h,.057h), base*.68h, metal);
                glint *= (1-rough) * gloss * (sunlit + .3h*eye);
                half3 result = base * diffuse + glint;
                #if defined(TIDE_PORTRAIT)
                    grazing *= 1.-portrait.covered;
                    result += (base*.21h + half3(.046h,.038h,.034h))*portrait.gleam;
                    result += (base*.095h + half3(.018h,.019h,.031h))*portrait.hair*grazing;
                    // The lid receives the broad facial light. Using the iris
                    // normals here would print the eyeball relief through it.
                    half3 front = normalize(UnityObjectToWorldDir(half3(0,0,1)));
                    half3 lidLight = lerp(half3(.731h,.712h,.752h), key,
                                          smoothstep(-.48h,.29h,dot(front,light)));
                    result = lerp(result,base*lidLight,portrait.covered);
                #endif
                result += grazing * (base*.78h + half3(.064h,.062h,.053h));
                half3 glow = _Emission.rgb;
                #if defined(TIDE_GLOW)
                    glow *= linearColor(tex2D(_Glow, i.uv).rgb);
                #endif
                result += glow;
                half4 col = half4(displayColor(result), _Cutoff > 0 ? tex.a * i.color.a : 1);
                UNITY_APPLY_FOG(i.fogCoord, col);
                return col;
            }
            ENDCG
        }

        Pass
        {
            Name "INK"
            Tags { "LightMode"="Always" }
            Cull Front
            ZWrite On
            Offset 1, 2
            CGPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #if defined(TIDE_PORTRAIT)
                float4 _EyeR, _EyeL, _Face;
            #endif
            struct v2f
            {
                float4 pos : SV_POSITION;
                float2 uv : TEXCOORD0;
                half4 tint : COLOR0;
                UNITY_FOG_COORDS(1)
                #if defined(TIDE_PORTRAIT)
                    half skin : TEXCOORD2;
                #endif
            };
            v2f vert(appdata_full v)
            {
                TidePose(v);
                v2f o;
                o.pos = UnityObjectToClipPos(v.vertex);
                float2 d = mul((float3x3)UNITY_MATRIX_V, UnityObjectToWorldNormal(v.normal)).xy;
                // Screen-space expansion is capped for distant silhouettes.
                float span = _InkWidth * min(1., .012 * _ScreenParams.y / max(o.pos.w,.1));
                o.pos.xy += d * rsqrt(max(.08, dot(d,d))) * (2 * span * o.pos.w) / _ScreenParams.xy;
                o.tint = v.color * _Tint;
                #if defined(TIDE_PORTRAIT)
                    float3 rest = v.texcoord1.xyz;
                    float2 f = (rest.xy-(_EyeR.xy+_EyeL.xy)*.5)/_Face.xy;
                    // Reject the ink hull of recessed lashes, including side-facing
                    // fragments just behind the eye plane. Keep the back hair outlined.
                    o.skin = rest.z < _Face.z-.42*_Face.x ? 2 : length(f);
                #endif
                o.uv = TRANSFORM_TEX(v.texcoord,_MainTex);
                UNITY_TRANSFER_FOG(o,o.pos);
                return o;
            }
            half4 frag(v2f i) : SV_Target
            {
                #if defined(TIDE_PORTRAIT)
                    clip(i.skin - 1.18h);
                #endif
                half4 tex = tex2D(_MainTex, i.uv);
                coverage(tex.a * i.tint.a / max(_Tint.a, .001h));
                half3 pigment = linearColor(tex.rgb)*i.tint.rgb;
                half4 col = half4(displayColor(pigment * half3(.15h,.112h,.14h) + half3(.024h,.014h,.028h)), 1);
                UNITY_APPLY_FOG(i.fogCoord, col);
                return col;
            }
            ENDCG
        }
        Pass
        {
            Name "SHADOW"
            Tags { "LightMode"="ShadowCaster" }
            Cull [_Cull]
            ZWrite On
            CGPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_shadowcaster
            struct v2f { V2F_SHADOW_CASTER; float2 uv : TEXCOORD1; half alpha : TEXCOORD2; };
            v2f vert(appdata_full v)
            {
                TidePose(v);
                v2f o;
                o.uv = TRANSFORM_TEX(v.texcoord,_MainTex);
                o.alpha = v.color.a;
                TRANSFER_SHADOW_CASTER_NORMALOFFSET(o)
                return o;
            }
            float4 frag(v2f i) : SV_Target
            {
                coverage(tex2D(_MainTex, i.uv).a * i.alpha);
                SHADOW_CASTER_FRAGMENT(i)
            }
            ENDCG
        }
    }
    Fallback Off
}
