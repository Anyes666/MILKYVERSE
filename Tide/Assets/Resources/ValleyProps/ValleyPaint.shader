Shader "Milk/Tide/ValleyPropPaint"
{
    Properties
    {
        _Kind ("0 solid, 1 tree, 2 plant, 3 camp fire", Float) = 0
        _Species ("0 broad, 1 pine, 2 birch", Float) = 0
        _Brush ("Bark and leaves", 2D) = "gray"{}
        _Mist ("Horizon", Color) = (.82,.92,.98,1)
        _Air ("Fog", Vector) = (52,.00813,0,0)
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" }
        Cull Off
        Pass
        {
            Tags { "LightMode"="ForwardBase" }
            CGPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #pragma multi_compile_local _ VALLEY_GRAFT VALLEY_HERB VALLEY_STRATA
            #include "../ArtKit/TideBase.cginc"
            float _Kind,_Species;
            float4 _BrushSight;
            struct Vertex
            {
                float4 vertex : POSITION;
                float4 normal : NORMAL;
                half4 color : COLOR;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };
            struct Varyings
            {
                float4 pos : SV_POSITION;
                half3 paint : COLOR;
                float3 world : TEXCOORD0;
                #if defined(VALLEY_STRATA)
                    half3 cliff : TEXCOORD1;
                #endif
                #if defined(VALLEY_HERB)
                    half3 etch : TEXCOORD1;
                #endif
                #if defined(VALLEY_GRAFT)
                    half2 blade : TEXCOORD1;
                    float3 local : TEXCOORD2;
                #endif
            };
            Varyings vert(Vertex v)
            {
                UNITY_SETUP_INSTANCE_ID(v);
                Varyings o;
                #if defined(VALLEY_HERB)
                    o.etch=half3(v.normal.w,v.color.a*(255./224.),sign(v.normal.w));
                #endif
                float3 local = v.vertex.xyz;
                float3 world = mul(unity_ObjectToWorld,v.vertex).xyz;
                float t = _Time.y * (1.0 - _MilkTideStill);
                bool tree = _Kind == 1.0;
                bool leaves = tree || _Kind == 2.0;
                bool fire = _Kind == 3.0;
                if (leaves)
                {
                    float tip = tree ? smoothstep(1.8,5.0,local.y) : smoothstep(0.,.65,local.y);
                    float wave = sin(t*1.43+world.z*.35+world.x*.26)+.33*sin(t*3.3+world.x*1.2);
                    world.xz += tip * float2(wave*(tree ? .063 : .042),.021*cos(t+world.x*.3))*(1.-_MilkTideStill);
                }
                #if defined(VALLEY_GRAFT)
                    o.blade=half2(v.normal.w,v.color.a);
                    o.local=local;
                    float reach=length(local.xz);
                    float spring=step(.0,v.normal.w)*v.color.a*smoothstep(.4,2.,reach)*(1.-_MilkTideStill);
                    float flutter=sin(dot(local.xz,float2(1.75,3.22))+t*(3.92-.53*min(reach,3.)));
                    world.y+=spring*.055*flutter;
                    world.z+=spring*.033*sin(flutter+t*2.03);
                    // Root flares turn into the ground, never as part of the wind.
                    world.y-=smoothstep(.36,.89,reach)*(1-smoothstep(.0,.46,local.y))*.15;
                #endif
                if (fire)
                {
                    float heat = smoothstep(.44,1.28,local.y)*(1.-_MilkTideStill);
                    float f = t*5.1+local.x*5.8-local.z*.74;
                    world.x += heat*(.078*sin(f)+.054*sin(t*8.7+world.z));
                    world.z -= heat*.059*sin(f*.91+1.2);
                    world.y += heat*(.072*cos(f*.81)+.058*sin(f*1.524));
                }
                half3 n = UnityObjectToWorldNormal(v.normal.xyz);
                #if defined(VALLEY_STRATA)
                    o.cliff=n;
                #endif
                half lift = saturate(n.y*.5+.5);
                half lam = dot(n,_WorldSpaceLightPos0.xyz);
                half light = smoothstep(-.076,.53,lam)*.54+max(0.,lam)*.46;
                half rim = 1.-saturate(abs(dot(n,normalize(_WorldSpaceCameraPos.xyz-world))));
                half3 paint = v.color.rgb;
                if (leaves)
                {
                    half leaf = smoothstep(-.04,.065,paint.g-paint.r)+smoothstep(.54,.77,paint.r)*.63;
                    half high = tree?smoothstep(2.,8.4,local.y):smoothstep(0.,.66,local.y);
                    half volume = saturate(.26+high*.59+dot(local.xz,float2(-.085,-.049)));
                    half blade = tree?min(leaf,1.)*smoothstep(1.,2.7,local.y):.77;
                    light = lerp(light,volume,blade*.74);
                    lift = lerp(lift,high,blade*.68);
                    paint *= lerp(half3(.69,.937,1.22),half3(1.18,1.133,.92),light)*(.92+.17*high);
                    paint += half3(.145,.107,.052)*rim*rim*light;
                }
                half3 ambient = lerp(half3(.43,.437,.545),half3(.627,.706,.868),lift);
                half3 c = paint*(ambient+light*half3(.618,.459,.237));
                #if defined(VALLEY_GRAFT)
                    half sky = smoothstep(1.1,7.15,local.y);
                    half edge = saturate((length(local.xz)-.79)*.49);
                    half lit = smoothstep(-.32,.83,lam);
                    half inner = saturate(.39 + sky*.36 + edge*.21 + lit*.22);
                    half3 green = v.color.rgb*lerp(half3(.62,.86,1.17),half3(1.22,1.15,.87),inner);
                    green *= lerp(half3(.55,.663,.823),half3(1.14,1.08,.97),inner);
                    green += (.025+.081*sky)*rim*rim*half3(1.,.91,.47);
                    half3 bark = v.color.rgb*lerp(half3(.508,.597,.77),half3(1.225,1.093,.922),.19+lit*.81);
                    c = v.normal.w<-.48? bark:green;
                #endif
                if (!leaves) c += half3(.06,.054,.032)*rim*rim*light;
                if (fire)
                {
                    half3 flame = lerp(half3(1.,.901,.392),half3(1.,.376,.069),smoothstep(.32,1.21,local.y));
                    flame.g += .079*sin(t*6.+local.x*11.);
                    c = lerp(c,flame,smoothstep(.34,.55,local.y)*.78);
                }
                o.pos = UnityWorldToClipPos(world);
                o.world = world;
                o.paint = tidePigment(c);
                return o;
            }
            half4 frag(Varyings i) : SV_Target
            {
                float d = distance(i.world,_WorldSpaceCameraPos.xyz);
                #if defined(VALLEY_HERB)
                    // Derivatives must precede divergent clips. Fade blades
                    // thinner than about eight pixels, even near the eye.
                    half brushPixel=fwidth(i.etch.x);
                #endif
                // Keep nearby foliage out of the centre of the follow camera.
                if (_Kind == 1.0 && d < 3.75)
                {
                    float2 axis = mul(UNITY_MATRIX_V,float4(i.world,1.)).xy;
                    clip(length(axis) - (1.31 * (1.-smoothstep(2.6,3.75,d))));
                }
                if (_Kind == 2.0 && d < 1.76)
                {
                    float2 axis = mul(UNITY_MATRIX_V,float4(i.world,1.)).xy;
                    clip(length(axis) - (.93 * (1.-smoothstep(.82,1.76,d))));
                }
                // Preserve foreground stems outside the traveller's silhouette.
                // No change to distant plants, depth ordering or the shadow mesh.
                if ((_Kind==1. || _Kind==2.) && d<13. && _BrushSight.w>0.)
                {
                    float3 sight=i.world-_WorldSpaceCameraPos.xyz;
                    sight.y*=.54;
                    float t=dot(sight,_BrushSight.xyz)*_BrushSight.w;
                    float3 gap=sight-saturate(t)*_BrushSight.xyz;
                    float room=.19+.43*saturate(t);
                    float feather=frac(52.982*frac(dot(floor(i.pos.xy),float2(.06711056,.00583715))));
                    // A bough near the character can be well beyond the
                    // camera's near clip. Open a feathered sightline through
                    // the foreground only, preserving branches behind them.
                    float open = _Kind==1. ? 1.-smoothstep(1.005,1.055,t) : 1.;
                    clip(length(gap)-open*(room+feather*.37));
                }
                #if defined(VALLEY_HERB)
                    // A continuous wash on the folds, with a warm midrib and
                    // fine paired veins. Keep both edges and all depth intact.
                    UNITY_BRANCH if (i.etch.y<1.09 && d<6.5 && brushPixel<.27)
                    {
                        half u=i.etch.x, v=i.etch.y, a=abs(u), margin=abs(i.etch.z);
                        half amount=(1.-smoothstep(2.75,6.5,d))*saturate(1.30-4.82*brushPixel);
                        amount*=saturate(4.6*v)*saturate(6.*(1.05-v));
                        half fold=clamp(5.*u,-1.,1.);
                        half rib=saturate(1.-a*(12.+6.*v));
                        half phase=frac(6.75*v-a*(.42+.39*a)+.086*u);
                        half veins=saturate(1.-11.*abs(phase-.5))*saturate(10.*a)*(1.-margin);
                        half edge=saturate(6.25*margin-5.25);
                        half trough=saturate(12.*a)*saturate(1.-2.65*a);
                        half3 wash=fold*half3(.085,.049,-.021)-trough*half3(.132,.085,.026);
                        wash+=(rib+.58*veins+edge*(.27+.18*fold))*half3(.35,.25,.085);
                        i.paint*=1.+amount*wash;
                    }
                #endif
                #if defined(VALLEY_GRAFT)
                    half u=i.blade.x,v=i.blade.y;
                    half detail=1.-smoothstep(8.,15.,d);
                    if(u<-.48){
                        float2 grain=float2(35.*u,5.4*v);
                        if(_Species==2.)grain=grain.yx*float2(2.7,.66);
                        half broad=tex2D(_Brush,grain).g-.5;
                        half split=tex2D(_Brush,grain*float2(3.76,1.18)+broad*.21).r-.5;
                        i.paint*=1.+detail*clamp(.93*broad+.69*split,-.38,.245);
                    }else if(u>=0.){
                        half side=abs(u-.5);
                        half phase=frac(v*(_Species==1.?12.:6.)-1.54*side);
                        half stroke=1.-smoothstep(.018,.105,abs(phase-.52));
                        half stem=1.-smoothstep(.009,.031,side);
                        half facing=smoothstep(.15,.81,v);
                        half crease=lerp(.884,1.046,smoothstep(.46,.531,u));
                        i.paint*=lerp(1.,crease,detail);
                        i.paint+=detail*(.046*stroke+.094*stem+.049*facing)*half3(.91,1.,.48);
                        half edge=smoothstep(.17,.469,side);
                        if(_Species==1.)clip(.496-side-detail*.24*stroke*edge);
                        else clip(.499-side-detail*.10*stroke*edge);
                    }else{
                        half dapple=tex2D(_Brush,i.local.xz*.716+i.local.y*.44).g-.5;
                        i.paint*=.931+.62*dapple;
                    }
                #endif
                #if defined(VALLEY_STRATA)
                    // Map in metres across the existing cliff groups. Respect
                    // their cool shadows and the green vein below each shelf.
                    float3 rock=i.world+float3(500.,28.,268.);
                    half3 w=i.cliff*i.cliff;
                    w*=w;
                    w*=rcp(max(.01h,w.x+w.y+w.z));
                    float2 u=rock.zy*float2(.132,.211);
                    float2 v=rock.xy*float2(.132,.211);
                    float2 h=(rock.xz+rock.y*float2(.44,.72))*.142;
                    float2 g=float2(rock.x*.397+rock.z*.271,rock.y*.916-rock.z*.063);
                    // Resolve footprints before the distance branch. Pixels
                    // in the same GLES/WebGL quad can straddle the fade.
                    float2 ux=ddx(u),uy=ddy(u),vx=ddx(v),vy=ddy(v);
                    float2 hx=ddx(h),hy=ddy(h),gx=ddx(g),gy=ddy(g);
                    half coverage=1.-smoothstep(23.,48.,d);
                    UNITY_BRANCH if(coverage>.001)
                    {
                        half2 grains=tex2Dgrad(_Brush,u,ux,uy).rg*w.x+tex2Dgrad(_Brush,h,hx,hy).rg*w.y+tex2Dgrad(_Brush,v,vx,vy).rg*w.z;
                        half grit=tex2Dgrad(_Brush,g,gx,gy).g-.503;
                        half ore=grains.r-.51;
                        half patina=grains.g-.506;
                        float joint=rock.y*.463+dot(rock.xz,float2(.137,-.081))+.39*patina+.19*ore+.016*grit;
                        half cut=abs(frac(joint)-.5);
                        half seam=saturate(1.-28.*cut)*saturate(.7+4.*ore);
                        half edge=saturate(1.-18.*abs(cut-.062));
                        half t=clamp(.66*ore+.69*grit+.51*patina,-.23,.25)-.172*seam+.094*edge;
                        half herbs=saturate((i.paint.g-i.paint.r+.011)*15.+.37*w.y);
                        half moss=smoothstep(-.032,.124,patina-.49*ore+.51*grit)*herbs;
                        half3 grain=i.paint*(1.+t)+half3(.026,.047,.067)*saturate(2.9*ore);
                        half3 tint=lerp(half3(.21,.314,.134),half3(.584,.711,.282),saturate(.32+2.91*grit+.43*w.y));
                        i.paint=lerp(i.paint,lerp(grain,tint,.56*moss),coverage);
                    }
                #endif
                return half4(lerp(i.paint,_Mist.rgb,tideFog(d)),1.);
            }
            ENDCG
        }
    }
}
