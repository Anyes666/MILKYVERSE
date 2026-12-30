Shader "Milk/Tide/ValleyCraftJoinery"
{
    Properties {
        _Brush ("Watercolour",2D)="gray"{}
        _Air ("Fog",Vector)=(40,.0073,0,0)
        _Mist ("Horizon",Color)=(.86,.94,.98,1)
    }
    SubShader {
        Tags {"RenderType"="Opaque" "Queue"="Geometry"}
        Pass {
            Tags {"LightMode"="ForwardBase"}
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fwdbase nolightmap nodirlightmap nodynlightmap novertexlight
            #include "../ArtKit/TideBase.cginc"
            #include "Lighting.cginc"
            #include "AutoLight.cginc"

            struct Attributes {
                float4 vertex:POSITION;
                float3 normal:NORMAL;
                half4 color:COLOR;
            };
            struct Paint {
                float4 pos:SV_POSITION;
                float3 localPos:TEXCOORD0;
                float3 world:TEXCOORD1;
                half3 normal:TEXCOORD2;
                half4 color:TEXCOORD3;
                float2 grain:TEXCOORD4;
                UNITY_SHADOW_COORDS(5)
            };
            Paint vert(Attributes v){
                Paint o;
                UNITY_INITIALIZE_OUTPUT(Paint,o);
                o.localPos=v.vertex.xyz;
                o.world=mul(unity_ObjectToWorld,v.vertex).xyz;
                o.pos=UnityObjectToClipPos(v.vertex);
                o.normal=UnityObjectToWorldNormal(v.normal);
                o.color=v.color;
                float side=abs(v.normal.x)>abs(v.normal.z)?o.localPos.z:o.localPos.x;
                o.grain=abs(v.normal.y)>.65?o.localPos.xz:float2(side,o.localPos.y);
                UNITY_TRANSFER_SHADOW(o,float2(0,0));
                return o;
            }
            half4 frag(Paint i):SV_Target{
                float3 p=i.localPos;
                float3 eye=_WorldSpaceCameraPos-i.world;
                float d=length(eye);
                half3 n=normalize(i.normal);
                half3 pigment=i.color.rgb;
                half lit=saturate(dot(n,_WorldSpaceLightPos0.xyz));
                half shadow=UNITY_SHADOW_ATTENUATION(i,i.world);
                half3 brush=tex2D(_Brush,i.grain*float2(.82,.281)).rgb-.5;
                half bright=brush.g*.68+brush.r*.32;
                half contour=1.-saturate(abs(dot(n,eye/max(d,.0001))));
                half grain=tex2D(_Brush,i.grain*float2(3.07,.408)+float2(.412*bright,.06)).r-.5;
                if(i.color.a<.48){
                    half striation=smoothstep(.047,.2,abs(grain)+.12*bright);
                    half fibre=sin(i.grain.x*103.+bright*7.9+grain*3.72);
                    pigment*=1.+clamp(.37*grain+.16*bright-.074*striation+.028*fibre,-.19,.155);
                    pigment+=.048*contour*half3(1.,.66,.37);
                }else if(i.color.a<.81){
                    half wash=tex2D(_Brush,p.xz*.61+p.y*.58).r-.5;
                    pigment*=1.+.106*wash+.124*bright;
                    pigment*=lerp(half3(.637,.581,.584),half3(1,1,1),smoothstep(.21,.95,p.y));
                }
                half3 amb=lerp(half3(.557,.595,.719),half3(.829,.844,.881),saturate(.55*n.y+.47));
                half sun=shadow*(.69*smoothstep(.018,.48,lit)+.31*lit);
                half3 c=pigment*lerp(amb,half3(1.218,1.097,.903),sun);
                float2 corner=abs(p.xz);
                half interior=1.-smoothstep(2.704,2.984,max(max(corner.x,corner.y),dot(corner,float2(.7071,.7071))));
                half eave=smoothstep(2.08,2.82,p.y);
                half lamp=1.-smoothstep(.1,2.65,distance(p,float3(0,3.17,0)));
                c*=lerp(half3(1,1,1),half3(.729,.711,.753),eave);
                c+=lamp*half3(.181,.094,.032);
                c*=1.-interior*.098;
                half low=1.-smoothstep(.01,.152,abs(p.y));
                float2 shelf=max(abs(p.xz-float2(.34,.58))-float2(.926,.239),0.);
                float2 desk=max(abs(p.xz-float2(-2.287,.073))-float2(.254,.584),0.);
                half contact=1.-smoothstep(.012,.254,min(length(shelf),length(desk)));
                half wall=smoothstep(2.21,2.76,max(max(corner.x,corner.y),dot(corner,float2(.7071,.7071))));
                c*=1.-low*(.47*contact+.361*wall);
                c+=.021*half3(.79,.865,.976)*(1.-sun);
                return half4(lerp(tidePigment(c),_Mist.rgb,tideFog(d)),1.);
            }
            ENDCG
        }
        Pass {
            Tags {"LightMode"="ShadowCaster"}
            ZWrite On
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_shadowcaster
            #include "UnityCG.cginc"
            struct Shadows { V2F_SHADOW_CASTER; };
            Shadows vert(appdata_base v){
                Shadows o;
                TRANSFER_SHADOW_CASTER_NORMALOFFSET(o)
                return o;
            }
            float4 frag(Shadows i):SV_Target{ SHADOW_CASTER_FRAGMENT(i) }
            ENDCG
        }
    }
}
