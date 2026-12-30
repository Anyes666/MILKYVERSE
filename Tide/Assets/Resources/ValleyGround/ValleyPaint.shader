Shader "Milk/Tide/ValleyPaint"
{
    Properties
    {
        _Tracks ("Footpaths",2D)="black"{}
        _Ground ("Canopy shadow, tone, occlusion",2D)="white"{}
        _Trail ("Leaves, sand, petals",2D)="gray"{}
        _Stone ("Shale, court, brass",2D)="gray"{}
    }
    SubShader
    {
        Tags {"RenderType"="Opaque" "Queue"="Geometry"}
        Cull Off
        Pass
        {
            Tags {"LightMode"="ForwardBase"}
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #pragma multi_compile_local _ VALLEY_RIDGE VALLEY_DETAIL
            #pragma multi_compile_fwdbase nolightmap nodirlightmap nodynlightmap novertexlight
            #pragma multi_compile_fog
            #include "UnityCG.cginc"
            #include "Lighting.cginc"
            #include "AutoLight.cginc"
            sampler2D _Ground,_Trail,_Stone,_Tracks;
            half _MilkTideStill;
            struct Vertex
            {
                float4 vertex:POSITION;
                float3 normal:NORMAL;
                half4 color:COLOR;
            };
            struct Varyings
            {
                float4 pos:SV_POSITION;
                float3 p:TEXCOORD0;
                float3 world:TEXCOORD1;
                half3 normal:TEXCOORD2;
                half4 paint:COLOR;
                UNITY_SHADOW_COORDS(3)
                UNITY_FOG_COORDS(4)
            };
            Varyings vert(Vertex v)
            {
                Varyings o;
                UNITY_INITIALIZE_OUTPUT(Varyings,o);
                o.p=v.vertex.xyz;
                #ifdef VALLEY_DETAIL
                    v.vertex.x+=.052*(1-_MilkTideStill)*v.color.a*sin(_Time.y*1.73+o.p.z*1.14+o.p.x*.52);
                #endif
                o.world=mul(unity_ObjectToWorld,v.vertex).xyz;
                o.pos=UnityObjectToClipPos(v.vertex);
                o.normal=v.normal;
                o.paint=v.color;
                UNITY_TRANSFER_SHADOW(o,float2(0,0));
                UNITY_TRANSFER_FOG(o,o.pos);
                return o;
            }
            half district(float2 p,float2 center,float2 span)
            {
                float2 q=(p-center)/span;
                return 1-smoothstep(.12,1.,dot(q,q));
            }

            // The source WebP masks and baked JPEG use a top-left origin.
            half3 terrain(Varyings i,half3 n)
            {
                float2 p=i.p.xz;
                float2 uv=(p+float2(238,66))/float2(470,522);
                #ifdef VALLEY_RIDGE
                    uv=1-abs(1-abs(uv));
                #endif
                half3 baked=tex2D(_Ground,float2(uv.x,1-uv.y)).rgb;
                half3 broad=tex2D(_Trail,float2(.8*p.x-.6*p.y,-.6*p.x-.8*p.y)/17.37).rgb;
                half wash=tex2D(_Trail,p*float2(.019,-.021)).g-.5;
                float2 drift=float2(wash,baked.g-.5);
                half3 pen=tex2D(_Trail,(p+.88*drift)*float2(1,-1)/10.24).rgb;
                half daub=tex2D(_Trail,p*float2(.39,-.39)).r-.5;
                half grain=(pen.g-.505)*.63+(broad.g-.505)*.34;
                half leaf=(pen.r-.511)*.48+(broad.r-.511)*.27;
                half tone=smoothstep(.19,.81,baked.g+wash*.27+daub*.16);
                half pigment=saturate(.52+(tone-.5)*.62+daub*.32+grain*.48);
                float2 land=p+9*drift;
                half grove=district(land,float2(-170,241),float2(163,107));
                half crag=district(land,float2(-177,99),float2(121,89));
                half wind=district(land,float2(178,231),float2(161,183));
                half3 low=half3(.147,.516,.391)+grove*half3(-.048,-.059,.029)+wind*half3(.186,.087,-.066);
                half3 high=half3(.733,.848,.356)+grove*half3(-.219,-.044,.128)+wind*half3(.157,.034,.004);
                half3 grass=lerp(low,high,tone)+leaf*half3(.74,.73,.43);
                half face=1-smoothstep(.57,.89,n.y);
                float2 fault=float2(.91*p.x-.41*p.y,-.41*p.x-.91*p.y-1.82*i.p.y);
                // Mix paint values, never metre-scale coordinates. In a
                // transition the old normal-dependent UV slid by hundreds
                // of metres per triangle. Flat terrain keeps its old tap.
                half slab=tex2D(_Stone,fault/float2(18.7,10.8)).r-.49;
                float3 bed=float3(p.x/13.7,-i.p.y/8.15,p.y/12.9);
                float3 dx=ddx(bed),dy=ddy(bed);
                UNITY_BRANCH if(face>.001)
                {
                    // Gradients precede the branch for GLES3 and WebGL2.
                    half side=tex2Dgrad(_Stone,bed.zy,dx.zy,dy.zy).r;
                    half front=tex2Dgrad(_Stone,bed.xy,dx.xy,dy.xy).r;
                    half across=smoothstep(-.28,.28,abs(n.x)-abs(n.z));
                    slab=lerp(slab,lerp(front,side,across)-.49+.047*daub,face);
                }
                half exposure=smoothstep(.34,.72,baked.g+wash*.52+daub*.23+slab*.52);
                half3 shale=lerp(half3(.374,.531,.512),half3(.686,.756,.648),pigment);
                shale+=crag*half3(.122,.014,-.048)+half3(.79,.81,.85)*slab+grain*.35;
                half3 c=lerp(grass,shale,max(face,.76*crag*exposure+.49*grove*(1-exposure)));
                half wear=tex2D(_Tracks,(p+float2(384,160)+.28*drift)/768.).r;
                #ifdef VALLEY_RIDGE
                    half woods=smoothstep(.37,.61,i.paint.r+leaf+.3*grain);
                    half3 trees=lerp(half3(.052,.272,.259),half3(.168,.481,.316),tone);
                    half3 ridge=lerp(grass,trees,woods*.91);
                    half cliff=max(smoothstep(48,86,i.p.y+29*wash),smoothstep(.19,.39,1-n.y+.22*grain));
                    half strata=.037*sin(dot(i.p,float3(.194,.509,.17))+wash*8);
                    ridge=lerp(ridge,shale*half3(.81,.87,1.03)+strata,cliff);
                    half snow=smoothstep(78,125,i.p.y+31*wash+15*slab)*smoothstep(.34,.77,n.y+grain*.23);
                    ridge=lerp(ridge,half3(.86,.94,.98)+grain*.19,snow);
                    c=lerp(c,ridge,i.paint.b)*(.85+.30*i.paint.g);
                    half3 lane=lerp(half3(.603,.416,.291),half3(.916,.798,.565),pigment)+.74*grain+.16*slab;
                    c=lerp(c,lane,smoothstep(.22,.77,wear+.38*grain-.33*leaf)*(1-face)*.94);
                    // OldValley/Journey, raised timber frames at 31 and 32.
                    // Folds both rows of four feet into one local contact.
                    UNITY_BRANCH if (all(abs(p-float2(335.18705,272.64620))<float2(8.58875,25.44540)))
                    {
                        float4 frame=p.y<272.64620?
                            float4(331.59830,252.20080,-0.82741788,-1.15458684):
                            float4(338.77580,293.09160,-1.18446409,-0.49061217);
                        float2 d=p-frame.xy;
                        half2 q=abs(float2(dot(d,frame.zw),dot(d,float2(-frame.w,frame.z))));
                        half2 lip=max(q-half2(1.82,.79),0.);
                        half2 toe=half2(min(abs(q.x-.7),abs(q.x-2.)),q.y-1.);
                        half under=1.-smoothstep(.03,1.74,dot(lip,lip));
                        half baseShade=1.-smoothstep(.065,.54,dot(toe,toe));
                        c*=1.-half3(.25,.192,.125)*under-half3(.37,.32,.245)*baseShade;
                    }
                    baked.rb=lerp(baked.rb,half2(1,1),saturate(i.paint.b*23));
                #else
                    half soil=max(i.paint.r,wear*.83);
                    // Two worn approaches share the original camp trail.
                    // Dirt fibres split the edges instead of a geometric decal.
                    float2 approach=p-float2(3.09,-39.89);
                    float2 lineA=float2(5.89,5.65);
                    float2 line2=float2(3.92,8.14);
                    float2 f=approach-lineA*saturate(dot(approach,lineA)/dot(lineA,lineA));
                    float2 g=approach-line2*saturate(dot(approach,line2)/dot(line2,line2));
                    half apron=1.-smoothstep(.39,1.37,min(dot(f,f),dot(g,g))+daub*.76+grain*.92);
                    soil=max(soil,apron*.716);
                    half path=smoothstep(.229,.588,soil+.117*wash+.21*daub+.46*grain-.39*leaf);
                    half3 trail=lerp(half3(.679,.424,.261),half3(.969,.803,.531),pigment);
                    trail+=half3(.056,.077,.078)*(smoothstep(.45,.93,soil+.19*daub)-.36)+half3(.87,.81,.71)*grain;
                    half dust=smoothstep(.46,.93,soil-.42*daub);
                    trail=lerp(trail,trail*half3(1.115,1.007,.941)+half3(.016,.034,.023),.75);
                    trail+=dust*half3(.047,.034,.027);
                    trail-=smoothstep(.08,.174,grain-daub*.186)*half3(.063,.075,.048);
                    trail=lerp(trail,shale+half3(.078,.039,.007),grove*(.37+.51*exposure)+crag*(.73-.43*exposure));
                    c=lerp(c,trail,path);
                    half petals=max(pen.b-.189,(broad.b-.189)*.63);
                    c=lerp(c,lerp(half3(1,.91,.48),half3(1,.706,.727),grove),petals*(.25+.84*grove+.38*wind));
                    half shore=i.paint.b*8-4+wash*.55+daub*.47+grain*.57;
                    half3 sand=lerp(half3(.511,.602,.484),half3(.934,.821,.612),smoothstep(-.46,.88,shore));
                    c=lerp(c,lerp(half3(.339,.529,.468),half3(.773,.758,.555),tone)+grain*.56,i.paint.g);
                    c=lerp(c,sand+grain*half3(.9,.86,.73)+slab*.11,(1-smoothstep(.52,1.81,shore))*smoothstep(.53,.95,n.y));
                    float2 court=p-float2(5,419);
                    half2 cut=tex2D(_Stone,court*float2(1,-1)/32+.5).gb;
                    half3 brass=half3(.912,.703,.363)+grain*.46;
                    half3 stone=lerp(half3(.426,.579,.607),half3(.674,.751,.731),pigment)+.7*(cut.x-.5)+grain*.31;
                    c=lerp(c,lerp(stone,brass,.85*cut.y),1-smoothstep(12.81,14.24,length(court)+daub*.62+leaf*.83));
                    // The existing baked canopy gives a stable shadow outline.
                    // Old painted leaf clusters break up the blue penumbra.
                    half canopy=1.-smoothstep(.32,.982,baked.r);
                    half shafts=smoothstep(-.014,.068,leaf+.59*grain+.15*daub);
                    c*=lerp(half3(1,1,1),lerp(half3(.83,.945,1.106),half3(1.51,1.255,1.04),shafts),canopy);
                    c*=lerp(half3(1,1,1),half3(.67,.754,.88),1.-smoothstep(2.89,3.74,length(p-float2(11,-31))));
                    half garden=district(p+drift*1.6,float2(7.59,-42.68),float2(5.25,4.29));
                    half pools=smoothstep(-.055,.049,.52*leaf+.23*grain+.42*daub);
                    c*=lerp(half3(1,1,1),lerp(half3(.53,.621,.772),half3(1.046,.994,.934),pools),garden);
                    c*=1.-.44*(1.-smoothstep(.31,1.416,length(p-float2(10.43,-42.55))));
                #endif
                c*=lerp(half3(.535,.674,.862),half3(1,1,1),smoothstep(.14,.966,baked.r));
                return c*lerp(half3(.54,.611,.713),half3(1,1,1),smoothstep(0,.96,baked.b));
            }

            half4 frag(Varyings i):SV_Target
            {
                half3 n=normalize(i.normal+half3(0,.0001,0));
                #ifdef VALLEY_DETAIL
                    half3 c=i.paint.rgb;
                #else
                    half3 c=terrain(i,n);
                #endif
                half shadow=UNITY_SHADOW_ATTENUATION(i,i.world);
                half sun=saturate(dot(n,_WorldSpaceLightPos0.xyz));
                c*=.80+.295*sun;
                c*=lerp(half3(.66,.76,.88),half3(1,1,1),shadow);
                half4 result=half4(c,1);
                UNITY_APPLY_FOG(i.fogCoord,result);
                return result;
            }
            ENDCG
        }
    }
}
