Shader "Milk/Tide/BreezeWing"
{
    Properties
    {
        _Flight ("Spread, glide, time, motion", Vector) = (1,1,0,1)
        _Harness ("Clasp depth behind shoulders", Float) = .37
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" "DisableBatching"="True" }
        Cull Off
        Pass
        {
            Tags { "LightMode"="ForwardBase" }
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "TideBase.cginc"
            #include "Lighting.cginc"

            float4 _Flight;
            float _Harness;
            struct Vertex { float4 p:POSITION; float3 n:NORMAL; half4 c:COLOR; };
            struct Pixel {
                float4 pos:SV_POSITION;
                float3 world:TEXCOORD0;
                half3 normal:TEXCOORD1;
                half4 paint:TEXCOORD2;
            };
            float2 turn(float2 p,float a)
            {
                float s,c;
                sincos(a,s,c);
                return float2(c*p.x-s*p.y,s*p.x+c*p.y);
            }
            Pixel vert(Vertex v)
            {
                Pixel o;
                float3 p=v.p.xyz, n=v.n;
                float x=abs(p.x), side=sign(p.x), t=_Flight.z;
                if(x>.125 && x<.355 && p.z>-.05 && p.z<.195) {
                    // The belt ends tuck into the upper back even on a
                    // narrow torso or when the canopy is only partly open.
                    float pull=smoothstep(.075,.225,-p.y);
                    float scale=max(.44,_Flight.x*lerp(.87,1.,_Flight.y));
                    p.x-=side*.132*pull;
                    p.z+=max(0,(_Harness-.053)/scale-.11)*pull;
                }
                // The chase camera sees the -Z side. Turn the painted upper
                // surface toward it around the bamboo socket, not the origin.
                // The two coral streamers trail independently below the wing.
                float reach=max(0,x-.66), u=saturate(reach/1.77);
                float ribbon=(1-smoothstep(.62,.69,x))*smoothstep(.01,.08,-p.z);
                float hinge=smoothstep(.25,.74,x)*(1-ribbon);
                float pitch=lerp(-1.10,-.81,_Flight.y)*hinge;
                float wave=sin(t*6.1-1.6*u+.52*p.z)*_Flight.w;
                float fold=.75*(1-_Flight.x)+lerp(.31,.12,_Flight.y)
                          +wave*lerp(.108,.054,_Flight.y);
                float fringe=smoothstep(.07,.29,-p.z)*smoothstep(.66,1.20,x);
                float2 socket=float2(.14,.21);
                p.yz=turn(p.yz-socket,pitch)+socket;
                n.yz=turn(n.yz,pitch);
                float2 tip=turn(float2(reach,p.y),fold*smoothstep(0,.55,reach));
                float brace=smoothstep(.20,.66,x)*(1-smoothstep(.66,2.45,x))*(1-ribbon);
                p.x=side*(min(.66,x)+tip.x-.18*brace);
                p.y=tip.y+lerp(.28,.14,_Flight.y)*u*u;
                p.y+=(p.y-.032)*.38*(1-ribbon)*smoothstep(.24,.36,x)*(1-smoothstep(.50,.70,x));
                p.y+=(fringe*.045*sin(t*9-3*u)+ribbon*.047*smoothstep(.23,.62,x)*sin(10*x-6*t))*_Flight.w;
                p.z-=reach*(1-_Flight.x)*.39;
                n.xy=turn(n.xy,side*fold*smoothstep(0,.55,reach));
                o.world=mul(unity_ObjectToWorld,float4(p,1)).xyz;
                o.pos=UnityWorldToClipPos(o.world);
                o.normal=UnityObjectToWorldNormal(n);
                half foil=smoothstep(.12,.31,v.c.r-v.c.b)*smoothstep(.08,.21,v.c.g-v.c.b);
                half sweep=saturate(sin(4*x+v.p.z*2.5-t*3.3));
                sweep*=sweep;
                sweep*=sweep;
                o.paint=half4(tidePigment(v.c.rgb),foil*(.20+.48*sweep*sweep*_Flight.w));
                return o;
            }
            half4 frag(Pixel i):SV_Target
            {
                half3 viewDir=normalize(_WorldSpaceCameraPos.xyz-i.world);
                half3 n=normalize(i.normal);
                if(dot(n,viewDir)<0)n=-n;
                half diffuse=dot(n,_WorldSpaceLightPos0.xyz);
                half key=.53*smoothstep(-.2,.33,diffuse)+.47*saturate(diffuse);
                half rim=1-saturate(dot(n,viewDir));
                half3 dye=i.paint.rgb*lerp(half3(.81,.89,.98),half3(1.14,1.07,.94),key);
                dye+=half3(1,.73,.29)*i.paint.a;
                return half4(dye+half3(.165,.136,.063)*rim*rim*rim,1);
            }
            ENDCG
        }
    }
}
