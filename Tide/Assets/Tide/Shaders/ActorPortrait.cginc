#ifndef MILK_ACTOR_PORTRAIT
#define MILK_ACTOR_PORTRAIT

// Measured in the unskinned model, in mm. The right eye is on image left.
// The two anchors do not assume a level or perfectly symmetric face.
float4 _EyeR, _EyeL, _Face, _Iris, _BlinkTiming;
half4 _Complexion, _Lash;
float _Lid, _MilkTidePreviewSeconds;

half TideBlink()
{
    if (_Lid >= 0) return saturate(_Lid);
    // The party viewer pauses the world. Use its own clock so the instant
    // the menu opens cannot hold a character halfway through a blink.
    float age = (_MilkTidePreviewSeconds>0 ? _MilkTidePreviewSeconds : _Time.y) - _BlinkTiming.x;
    if (age < 0) return 0;
    float cycle = floor((age + .7) / _BlinkTiming.y);
    float stroke = age - cycle * _BlinkTiming.y - .51 * sin(2.239 * cycle);
    if (fmod(cycle, 5.) == 3. && stroke > .32) stroke -= .368;
    return smoothstep(0., .081, stroke) * (1.-smoothstep(.114, .262, stroke));
}

// The scan models the long lashes in relief. Set the raised tips down on
// each lid as it closes, before shading. Full-open geometry stays untouched.
float TideFoldLash(float3 rest, half blink, float4 position)
{
    if (_BlinkTiming.w!=9. || blink<=.001 || abs(rest.y-992.)>27.) return 0;
    float side=rest.x<0.?-1.:1.;
    float4 eye=side<0.?_EyeR:_EyeL;
    float2 d=rest.xy-eye.xy;
    float x=side*d.x/eye.z;
    float y=(d.y-d.x*_BlinkTiming.z)/eye.w;
    float area=smoothstep(.04,.38,x)*(1.-smoothstep(1.22,1.42,x))*
               smoothstep(-.12,.235,y)*(1.-smoothstep(1.12,1.36,y));
    float sideView=smoothstep(.02,.56,side*normalize(ObjSpaceViewDir(position)).x);
    float shell=(side<0.?49.3:59.)-lerp(11.,18.8,sideView)*x+lerp(1.5,-2.,sideView)*y;
    float hair=side<0.?smoothstep(57.,61.,rest.z):smoothstep(65.,68.,rest.z);
    return min(18.,max(0.,rest.z-shell))*area*(1.-hair)*smoothstep(.02,.62,blink);
}

struct TidePortrait
{
    half skin;
    half eye;
    half hair;
    half gleam;
    half covered;
};

// Preserve front locks and pupils at their authored depth. The per-character
// limits are in the same space as valley/src/starSilkFace.ts.
half TideFringe(float3 rest, half3 pigment, float2 e, float2 pupil, float side)
{
    int style = (int)_BlinkTiming.w;
    half depth = smoothstep(_Face.w, _Face.w+.09*_Face.y, rest.z);
    half cool = pigment.b - pigment.g;
    if (style == 1)
    {
        depth = max(depth, smoothstep(38.9, 41.2, rest.z));
        if (side > 0.) depth = max(depth, smoothstep(1.2, 1.73, -e.y));
    }
    if (style == 2)
    {
        half strands = smoothstep(65.7,66.9,rest.z)*smoothstep(.49,.99,e.y);
        half temple = smoothstep(.75,1.04,e.x)*smoothstep(55.8,58.97,rest.z);
        depth = max(depth, smoothstep(.036,.102,cool) * max(max(strands,temple),smoothstep(1.02,1.18,e.x)));
    }
    if (style == 3) depth = max(depth, smoothstep(.965,1.13,e.x)*smoothstep(.079,.144,cool));
    if (style == 5) depth = max(depth, smoothstep(1.15,1.28,length(pupil))*smoothstep(.07,.205,pigment.b-pigment.r));
    if (style == 6) depth = max(depth, smoothstep(.45,.67,e.y)*smoothstep(.011,.065,cool)*smoothstep(.71,.91,pigment.r));
    if (style == 7) depth = max(depth, smoothstep(.89,1.04,e.x)*smoothstep(.64,.784,pigment.r)*(1-smoothstep(.58,.746,pigment.g)));
    // The two sides of the tilted heads have different depth ranges. On Petal,
    // violet highlights in the lower iris are close in hue to the pink locks.
    if (style == 9)
    {
        depth = side > 0 ? smoothstep(65.4,68.,rest.z) : smoothstep(59.5,62.2,rest.z);
        half fringe = smoothstep(.071,.145,cool)*smoothstep(.62,.84,pigment.r);
        depth = max(depth, fringe*smoothstep(.16,.69,e.y)*smoothstep(1.12,1.5,length(pupil))*smoothstep(55.,61.,rest.z));
        // The rose locks pass in front of the temples and brow. Preserve their
        // outline while hiding the dark eyelash texture on the surface below.
        half tuft = smoothstep(.83,1.08,e.x)*smoothstep(.057,.145,cool)*smoothstep(.62,.85,pigment.r);
        depth = max(depth, tuft*smoothstep(side<0 ? 50. : 56.,side<0 ? 53. : 59.,rest.z));
    }
    if (style == 10)
    {
        depth = side > 0 ? smoothstep(61.,63.,rest.z) : smoothstep(61.2,63.6,rest.z);
        half fringe = smoothstep(.023,.088,pigment.g-pigment.r)*smoothstep(.18,.47,pigment.g);
        depth = max(depth,fringe*smoothstep(.48,.99,e.y)*smoothstep(1.24,1.57,length(pupil)));
        half lock = smoothstep(.022,.085,pigment.b-pigment.r)*smoothstep(.014,.052,pigment.g-pigment.r);
        depth = max(depth,lock*max(smoothstep(1.08,1.265,e.x),smoothstep(1.28,1.64,e.y)));
    }
    if (style == 8)
    {
        half gate = smoothstep(.77,1.16,e.x)*smoothstep(.56,.83,pigment.g);
        half tint = smoothstep(.5,.72,pigment.b);
        depth = max(depth,gate*tint*smoothstep(side<0 ? 37.5 : 26.,side<0 ? 40. : 29.,rest.z));
    }
    if (style == 11)
    {
        half lock = smoothstep(.235,.366,pigment.r-pigment.g)*smoothstep(.41,.84,pigment.r);
        depth = max(depth, lock * smoothstep(1.43,1.79,length(pupil)) * smoothstep(.76,1.19,e.x));
    }
    return depth;
}

// These limits apply only to the moving lid. A dark painted crease can
// share a colour with hair, and lashes can stand proud of the face.
half TideLidOcclusion(float3 rest, half3 pigment, float2 e, float side, half depth)
{
    int style = (int)_BlinkTiming.w;
    if (style == 8)
    {
        // The high, pale fringe arcs in front of both brows. The bottom
        // edge of the sclera is almost as bright but sits behind it.
        float front = side < 0 ? smoothstep(45.9,46.9,rest.z) : smoothstep(40.,42.,rest.z);
        float hair = smoothstep(.52,.68,pigment.g)*(1.-smoothstep(.18,.28,pigment.r-pigment.g));
        float lock = smoothstep(.44,.75,e.x)*smoothstep(side < 0 ? 38. : 25.,side < 0 ? 40. : 29.,rest.z);
        return max(front,lock*hair);
    }
    if (style == 9)
    {
        // The pale pink tips cross a violet iris. Separate them by depth
        // over the pupil and by hue at the temples, where the locks turn back.
        half pink = smoothstep(.045,.115,pigment.b-pigment.g)
                  * smoothstep(.48,.62,pigment.b) * smoothstep(.55,.72,pigment.r);
        float forehead = smoothstep(side < 0 ? 58. : 64., side < 0 ? 61. : 66.,rest.z);
        float outer = max(smoothstep(.64,.72,e.y),smoothstep(1.11,1.18,e.x));
        outer = max(outer,1.-smoothstep(-.11,-.03,e.y));
        outer = max(outer,smoothstep(.98,1.055,e.x)*(1.-smoothstep(44.,47.,rest.z)));
        float temple = smoothstep(.63,.8,e.x) * max(outer,max(1.-smoothstep(29.,33.,rest.z),smoothstep(50.,52.,rest.z)));
        float tips = smoothstep(side < 0 ? 61. : 65.,side < 0 ? 63. : 67.,rest.z);
        return max(tips,pink * max(forehead,temple));
    }
    if (style == 10)
    {
        // Teal hair and brow pigment are cooler than the mahogany lashes.
        half teal = smoothstep(.002,.04,pigment.g-pigment.r)
                  * smoothstep(.005,.045,pigment.b-pigment.r);
        float outer = max(smoothstep(.94,1.02,e.x),smoothstep(1.16,1.3,abs(e.y)));
        half tip = smoothstep(-.01,.015,pigment.g-pigment.r)*smoothstep(.79,1.02,-e.y);
        return max(max(teal*outer,tip),smoothstep(62.,64.,rest.z));
    }
    if (style == 11)
    {
        half orange = smoothstep(.32,.45,pigment.r-pigment.g)*smoothstep(.5,.66,pigment.r);
        float tips = max(smoothstep(.76,.89,e.x),smoothstep(.98,1.08,-e.x));
        if (side < 0.)
        {
            // Two individual orange locks end just above the outer lid.
            half shortLock = smoothstep(1.2,1.26,e.y)*(1.-smoothstep(.061,.112,abs(e.x+.214)));
            tips = max(tips,max(shortLock,smoothstep(1.,1.14,e.y)*smoothstep(.75,.82,-e.x)));
        }
        return max(smoothstep(49.,51.,rest.z),orange*tips);
    }
    return depth;
}

// Project the lash onto the local eye plane. In oblique views the raised
// eyeball and recessed outer canthus would otherwise split a single line.
float2 TideLidPosition(float2 e, float z, float side, float2 radius, half3 view)
{
    int style = (int)_BlinkTiming.w;
    if (style == 1 || style == 3 || style == 4) return e;
    float3 ray = normalize(mul((float3x3)unity_WorldToObject,lerp(view,UNITY_MATRIX_V[2].xyz,unity_OrthoParams.w)));
    float2 slope = clamp(ray.xy/max(ray.z,.75),-.65,.65);
    float center = style == 8 ? (side < 0 ? 37. : 27.) :
                   style == 9 ? (side < 0 ? 50. : 59.) : style == 10 ? 49. : 39.;
    float falloff = style == 11 ? 13. : style == 8 && side < 0 ? 4. : 8.;
    if (style < 8)
    {
        // The older faces use several scales. Measure the plane from the
        // same rest-space eye radius that anchors the painted iris.
        center = _Face.w - .35*radius.x;
        falloff = .52*radius.x;
        if (style == 0) center = side < 0 ? 31. : 38.;
        if (style == 7) center = side < 0 ? 111. : 104.;
    }
    float delta = (z-center+falloff*e.x)/(1.-side*slope.x*falloff/radius.x);
    float2 projected = float2(side*slope.x,-slope.y-slope.x*_BlinkTiming.z);
    return e+projected*clamp(delta,-.67*radius.x,.67*radius.x)/radius;
}

// Soft contact at the upper lid and a tapered, darker lash at the rim.
// The original painted iris remains visible below the moving upper lid.
half3 TideEyelid(half3 base, float2 e, float2 orbit, half blink, half depth, out half covered)
{
    float x = e.x;
    float y = e.y;
    float x2 = x*x;
    int style = (int)_BlinkTiming.w;
    if (style == 4) y -= .56*x;
    float closed = -.345 + .246*x2 + .14*smoothstep(.57,1.25,x) + .065*x;
    float upper = lerp(1.184-.62*x2, closed, blink);
    float lower = lerp(-1.16+.51*x2, closed, blink*blink*blink);
    float reach = length(orbit*float2(.90,.91));
    if (style == 4) reach = length(float2(x,y)*(y<0. ? float2(.853,.739) : float2(.90,.91)));
    if (style == 2) reach = length(float2(x*.832, y*(y>0. ? .643 : .985)));
    if (style == 8) reach = length(float2(.87*x,(.88-.16*smoothstep(.17,.64,-x))*y));
    if (style == 9 || style == 10) reach = length(float2(x*.715,y*(y>0. ? .62 : .88)));
    if (style == 11) reach = length(float2(x*.8,y*.74));
    float taper = smoothstep(-1.08,-.40,x)*(1.-smoothstep(.73,1.155,x));
    float feather = clamp(fwidth(y)*.55,.028,.22);
    float cover = max(smoothstep(upper-feather,upper+feather,y), 1.-smoothstep(lower-feather,lower+feather,y));
    if (blink > .97h) cover = 1.;
    float mask = (1.-smoothstep(1.055,1.39,reach))*(1.-depth)*smoothstep(0.,.17,blink);
    // Keep the painted eyebrows at their original height when the eye closes.
    if (style == 5 || style == 6)
        mask *= 1.-smoothstep(1.,1.14,orbit.y+.22*min(orbit.x,0.)*min(orbit.x,0.)-.3*smoothstep(.32,.68,orbit.x));
    if (style == 7) mask *= 1.-smoothstep(1.105,1.23,orbit.y);
    if (style == 8) mask *= 1.-smoothstep(1.16,1.33,y);
    if (style == 9 || style == 10 || style == 11)
        mask *= 1.-smoothstep(1.29,1.52,y+.11*x2);
    covered = mask * cover;
    float lash = y-upper;
    float width = (style == 1 || style == 3 || style == 4 ? .147 : .078)*(.76+.54*smoothstep(-.9,.62,x));
    float edge = 1.-smoothstep(max(.001,width*taper-feather), width*taper+feather, abs(lash));
    float wing = (1.-smoothstep(.006,.065+feather,abs(lash-.78*(x-.714)))) *
                 smoothstep(.68,.80,x)*(1.-smoothstep(.8,1.05,x));
    float fold = exp2(-34.*(lash-.28)*(lash-.28)-3.4*x2);
    float shadow = exp2(-7.*(lash-.21)*(lash-.21)-1.4*x2);
    half3 rose = half3(.016,.041,.028) * smoothstep(-.83,1.15,x);
    rose += half3(.002,.028,.009)*smoothstep(.1,1.34,-y);
    half3 skin = _Complexion.rgb - rose - half3(.015,.038,.032)*shadow;
    if (style == 0) skin += half3(.01,-.007,-.052);
    if (style == 1 || style == 3 || style == 4) skin += half3(.012,-.008,-.034);
    if (style == 8) skin += half3(.002,-.006,-.039);
    if (style == 9) skin += half3(.007,-.017,-.067);
    if (style == 10) skin += half3(.012,-.018,-.052);
    if (style == 11) skin += half3(.025,-.012,-.055);
    half3 lid = lerp(GammaToLinearSpace(skin), GammaToLinearSpace(_Lash.rgb), .082*fold);
    half3 paint = lerp(base, lid, cover);
    paint = lerp(paint, GammaToLinearSpace(_Lash.rgb), max(edge*taper,wing)*smoothstep(.03,.22,blink));
    return lerp(base,paint,mask);
}

TidePortrait TideFace(inout half3 base, float3 rest, half blink, half3 n, half3 view, half3 light)
{
    TidePortrait p = (TidePortrait)0;
    float2 center = (_EyeR.xy+_EyeL.xy)*.5;
    float2 f = (rest.xy-center)/_Face.xy;
    if (f.y < -1.35 || f.y > 2.7 || abs(f.x) > 2.65) return p;
    half3 pigment = LinearToGammaSpace(base);
    half zone = (1.-smoothstep(.94,1.21,length(f))) * smoothstep(_Face.z*.78,_Face.z,rest.z);
    half warm = smoothstep(.008,.086,pigment.r-pigment.g)*smoothstep(.50,.80,pigment.r)
               *(1.-smoothstep(.06,.166,abs(pigment.b-pigment.g)));
    half block = smoothstep(_Face.w,_Face.w+.09*_Face.y,rest.z);
    if (zone > .001h)
    {
        float side = rest.x < center.x ? -1. : 1.;
        float4 eye = side < 0. ? _EyeR : _EyeL;
        float2 d = rest.xy-eye.xy;
        float2 q = float2(d.x*side,d.y-d.x*_BlinkTiming.z);
        float2 e = q/eye.zw;
        float2 pupil = (q-_Iris.xy)/_Iris.zw;
        block = TideFringe(rest, pigment, e, pupil, side);
        p.eye = zone*(1.-smoothstep(.77,1.24,length(e)))*(1.-block);
        // Do not change occlusion formula halfway across a continuous nose.
        half centerSkin = (1.-smoothstep(.09,.34,abs(f.x))) * (1.-smoothstep(.19,.53,f.y));
        p.skin = zone*lerp((.34+.66*warm)*(1.-block),.99*warm,centerSkin);
        if (_BlinkTiming.w == 9.)
        {
            // Use the actual nose tip and the underside normals on the artist's
            // sculpt. The broad cheek wrap should not flatten this short plane.
            float2 nose = (rest.xy-float2(5.,969.))/float2(5.9,4.1);
            nose.y -= .16*nose.x;
            half bridge = exp2(-dot(nose,nose))*smoothstep(65.,69.2,rest.z);
            half lower = 1.-smoothstep(.12,.68,dot(n,light));
            half form = bridge*(.15+.85*lower);
            base *= 1.-half3(.22,.28,.275)*form;
            float2 tip = (rest.xy-float2(4.45,973.1))/float2(2.3,1.75);
            base += half3(.075,.059,.057)*exp2(-dot(tip,tip))*saturate(dot(n,light));
            // In a three-quarter view the raised sclera at the far temple
            // shows a narrow white side wall. Let the lower lid shade that
            // surface. Preserve the original violet iris, catchlight and hair.
            if(e.x>.08 && e.y<.43 && e.y>-1.21)
            {
                float3 look=normalize(mul((float3x3)unity_WorldToObject,lerp(view,UNITY_MATRIX_V[2].xyz,unity_OrthoParams.w)));
                half angle=smoothstep(.28,.64,look.x*side);
                half sclera=smoothstep(.682,.88,min(pigment.g,pigment.r))*(1.-smoothstep(.036,.105,pigment.b-pigment.g));
                half edge=smoothstep(.08,.49,e.x)*(1.-smoothstep(.04,.43,e.y))*smoothstep(-1.21,-.79,e.y);
                half mask=angle*sclera*edge*(1.-block)*smoothstep(.84,1.10,length(pupil));
                base=lerp(base,GammaToLinearSpace(_Complexion.rgb-half3(.01,.039,.058)),mask);
                p.eye*=1.-mask;
                p.skin=max(p.skin,mask);
            }
        }
        if (abs(e.x) < 1.66 && abs(e.y) < 2.15 && (block < .999 || blink > .001h))
        {
            // Retain the authored iris and lashes. Only animate the eyelid and catchlight.
            if (blink > .001h)
            {
                half fringe = TideLidOcclusion(rest,pigment,e,side,block);
                float2 lid = TideLidPosition(e,rest.z,side,eye.zw,view);
                // Raised lash tips can project past the cheek in profile.
                // Their base remains on the skin under the moving eyelid.
                if (_BlinkTiming.w == 9 && fringe < .45h && e.y>.25 && e.y<1.25 && e.x>.23)
                {
                    float farSide=smoothstep(.28,.59,side*normalize(mul((float3x3)unity_WorldToObject,view)).x);
                    float rim=(side>0.?.918:.896)-.17*smoothstep(.5,.81,e.y);
                    clip(lerp(1.87,rim,farSide*smoothstep(.06,.4,blink))-lid.x);
                }
                if ((_BlinkTiming.w == 9 || _BlinkTiming.w == 10) && side > 0.
                    && lid.x-e.x > .065 && e.x > .73 && e.y > .13 && e.y < .86 && fringe < .25h)
                    clip(lerp(2.2,1.055,smoothstep(.05,.41,blink))-lid.x);
                base = TideEyelid(base,lid,e,blink,fringe,p.covered);
            }
            // The secondary catchlight travels with the key and dies under the lid.
            float2 uv = float2(pupil.x*side,pupil.y) - float2(.235+.102*light.x,.228+.12*view.y);
            half spark = exp2(-85.*dot(uv,uv))*(1.-smoothstep(.0,.45,blink))*p.eye;
            base += half3(.20h,.20h,.19h)*spark;
        }
    }
    // A broken, narrow crown highlight follows the lock normals. Avoid tinting
    // the cheeks and iris, or changing the baked color of dark hair into grey.
    half crown = smoothstep(.24,.83,f.y+.22*abs(f.x));
    half sides = smoothstep(.82,1.42,abs(f.x)) * smoothstep(-1.16,-.51,f.y);
    p.hair = max(crown,sides)*(1.-.72*p.skin)*(1.-p.eye);
    half flow = f.y-.87+.18*f.x*f.x + .17*n.x + .15*dot(n,view) - .13*light.y;
    p.gleam = exp2(-49.*flow*flow)*p.hair*saturate(.31+.72*dot(n,light));
    return p;
}
#endif
