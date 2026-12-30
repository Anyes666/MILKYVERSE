#ifndef MILK_TIDE_ART
#define MILK_TIDE_ART
#include "UnityCG.cginc"

sampler2D _Brush;
sampler2D _Coast;
float4 _Air, _Atlas;
half4 _Sky, _Shade, _Mist;
half _MilkTideStill;

float tideFog(float distanceToEye)
{
    return saturate((distanceToEye - _Air.x) * _Air.y);
}

half3 tideField(float2 pointXZ)
{
    float2 coord = pointXZ * _Atlas.xy + _Atlas.zw;
    half2 edge = saturate((.5 - abs(coord - .5)) * 24);
    return tex2D(_Coast,coord).rgb * (edge.x * edge.y);
}

half3 tidePigment(half3 gamma)
{
    #ifdef UNITY_COLORSPACE_GAMMA
        return gamma;
    #else
        return GammaToLinearSpace(gamma);
    #endif
}

// Position-based wind transports crests in the +X,+Z direction. Neighbouring
// flag panels evaluate the same displacement at every shared control point.
float3 tideBreeze(float3 pos, float weight)
{
    float ph = dot(pos.xz, float2(.93,.354)) + pos.y * .52;
    float wave = .63 * sin(ph - 2.24 * _Time.y)
        + .27 * sin(ph * 2.1 + pos.z * 1.3 - 3.62 * _Time.y);
    return weight * (1 - _MilkTideStill) * float3(wave, .19 * wave + .11 * sin(ph - _Time.y), .38 * wave);
}
#endif
