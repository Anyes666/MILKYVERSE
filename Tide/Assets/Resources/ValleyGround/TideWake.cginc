#ifndef TIDE_CONTACT_WATER
#define TIDE_CONTACT_WATER
// Original valley metres must stay highp on GLES/WebGL. The z/w
// channels carry the current radius and smooth lifetime envelope.
float4 _TideWadeBounds, _TideWadeFoot;
float4 _TideWadeWaves[5];

half2 waveFront(float2 p,float4 wave,float warp,float soft,half facet)
{
    float edge=length(p-wave.xy)-wave.z+warp;
    half lip=1-smoothstep(.007,.043+soft,abs(edge));
    half hollow=1-smoothstep(.009,.082+soft,abs(edge-.074));
    half echo=1-smoothstep(.004,.036+soft,abs(edge+.13+warp));
    return half2((lip+.42*echo*facet)*(.21+.86*facet),hollow*(.57+.43*facet))*wave.w;
}

void wade(float2 p,float3 view,float eyeDistance,half a,half b,half ripple,
          inout half3 water,inout half alpha)
{
    // Only the small active patch has a wake. Break crests with
    // the existing slanted flow texture, with no extra samples.
    float warp=.205*ripple+.185*(a-b);
    half facet=smoothstep(-.045,.052,ripple+.53*(a-b));
    float2 rel=p-_TideWadeFoot.xy;
    float soft=min(.06,.0021*eyeDistance);
    float along=dot(rel,view.xz);
    float across=rel.x*view.z-rel.y*view.x;
    // A soft, view-aligned contact tint. Foreshortens at high
    // angles, even when the character is standing quite still.
    float2 shape=float2((across+warp*1.6)*1.65,(along-.3)*.92);
    half shadow=(1-smoothstep(.09,.49,dot(shape,shape)+
                               .48*dot(rel,rel)*abs(view.y)))*_TideWadeFoot.z;
    water=lerp(water,half3(.034,.185,.265),shadow*(.37+.22*facet));
    alpha=saturate(alpha+.13*shadow);
    float foot=length(rel)+warp;
    half breakwater=(1-smoothstep(.012,.072+soft,abs(foot-.245-.084*facet)))
                      *_TideWadeFoot.z*(.32+.52*saturate(_TideWadeFoot.w))*(.29+.71*facet);
    half2 wake=0;
    UNITY_BRANCH if(_MilkTideStill<.5&&_TideWadeFoot.w>=0){
        [unroll] for(int k=0;k<5;k++)wake+=waveFront(p,_TideWadeWaves[k],warp,soft,facet);
    }
    half foam=saturate(.95*wake.x+breakwater);
    water=lerp(water,half3(.012,.268,.37),.45*saturate(wake.y));
    water=lerp(water,half3(.93,1.,.98),foam);
    alpha=saturate(alpha+.54*foam+.11*wake.y);
}
#endif
