Shader "Milk/Tide/Daylight"
{
    Properties
    {
        _Billow ("Coverage / sunlight / stars", 2D) = "black" {}
    }
    SubShader
    {
        Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
        Cull Off ZWrite Off
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #include "UnityCG.cginc"
            sampler2D _Billow;
            half3 _Top, _Middle, _Haze, _Nadir, _Shadow, _Cotton;
            float4 _Disk; // direction to sun, angular radius in radians
            float4 _Weather; // azimuth offset in turns, cloud sea, sunset, rose

            struct Ray { float4 pos : SV_POSITION; float3 d : TEXCOORD0; };
            Ray vert(float4 v : POSITION)
            {
                Ray o;
                o.pos = UnityObjectToClipPos(v);
                o.d = v.xyz;
                return o;
            }

            half4 frag(Ray i) : SV_Target
            {
                float3 d = normalize(i.d);
                float y = d.y;
                float2 uv = float2(atan2(d.x,d.z+1e-7)*.159154943 + _Weather.x,
                                   (424.0 + 652.0*y)/1024.0);
                half3 field = tex2D(_Billow, uv).rgb;
                half sea = _Weather.z;
                half3 middle = lerp(_Middle,half3(1,.645,.77),_Weather.w);
                half3 zenith = lerp(_Top,half3(.65,.41,.81),_Weather.w*.72);
                half3 sky = lerp(_Haze,middle,smoothstep(-.036,.24,y));
                sky = lerp(sky,zenith,smoothstep(.085,.74,y));
                sky = lerp(sky,_Nadir,smoothstep(.01,.63,-y));
                // Fade both poles to flat colour before the cylindrical mapping pinches.
                half banks = smoothstep(.0,.065,y) + _Weather.y*smoothstep(.0,.105,-y);
                banks *= 1.0 - smoothstep(.51,.65,-y);
                half cover = field.r*banks;
                half3 cloud = _Shadow*cover + (_Cotton-_Shadow)*min(field.g,field.r)*banks;
                half3 color = sky*(1.0-cover) + cloud;

                float3 toDisk = d - _Disk.xyz;
                float r2 = dot(toDisk,toDisk);
                half halo = rcp(1.0 + r2*lerp(21.0,8.7,sea));
                half aureole = rcp(1.0 + r2*310.0);
                half disk = 1.0 - smoothstep(.935,1.065,r2/(_Disk.w*_Disk.w));
                half3 glow = lerp(half3(1,.984,.80),half3(1,.57,.19),sea);
                half transmission = 1.0-cover*(.92-.53*sea);
                color += (1.0-color)*glow*halo*lerp(.86,1.24,sea);
                color += glow*(lerp(.45,.29,sea)*aureole*transmission + halo*sea*.05);
                color = lerp(color,half3(1,1,.94),disk*transmission);
                color += half3(.8,.865,1)*sea*max(0,field.b-.05)*smoothstep(.11,.31,y)*(1.0-cover);
                return half4(color,1);
            }
            ENDCG
        }
    }
}
