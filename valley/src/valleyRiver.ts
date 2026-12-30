// The main channel, pools and tributaries share the same shallow-water paint.
// All coordinates here are in Babylon world space (+z points downstream).
export const shallows = `
// Distance to the rim of the closest hexagonal cell in a warped triangular
// lattice. Light appears on a few moving arcs, leaving the sand stationary.
float riverLens(vec2 p,vec2 bend,float t){
    vec2 q=p*vec2(1.42,1.19)+bend*.35;
    q+=sin(q.yx*3.2+vec2(t*.87,-t*.56)+q*.91)*.093;
    vec2 tile=vec2(1.,1.73205);
    vec2 a=mod(q+tile*.5,tile)-tile*.5;
    vec2 b=mod(q,tile)-tile*.5;
    vec2 cell=abs(dot(a,a)<dot(b,b)?a:b);
    float rim=max(cell.x,dot(cell,vec2(.5,.866025)));
    return smoothstep(.431,.499,rim)*smoothstep(-.29,.32,bend.x-bend.y*.65);
}

vec3 riverBed(float depth,float patchiness,float grain,float lens){
    vec3 sand=mix(vec3(.547,.621,.468),vec3(.88,.793,.553),patchiness);
    sand+=grain*vec3(.51,.45,.34);
    vec3 jade=mix(vec3(.146,.667,.61),vec3(.46,.868,.73),patchiness);
    vec3 blue=mix(vec3(.036,.348,.562),vec3(.072,.649,.745),patchiness);
    vec3 water=mix(jade,blue,smoothstep(.28,1.12,depth));
    water+=grain*vec3(.29,.26,.18)*(1.-smoothstep(.21,.91,depth));
    vec3 bed=mix(sand,water,smoothstep(-.035,.308,depth));
    return bed+vec3(.18,.179,.11)*lens*smoothstep(.02,.15,depth)*(1.-smoothstep(.52,1.24,depth)*.8);
}

float riverFoam(float depth,float drift,float run,float t){
    float lap=depth+.028*sin(run*2.8-t*1.86)+.07*(drift-.5);
    float rim=1.-smoothstep(.009,.047,abs(lap-.073));
    float lace=1.-smoothstep(.002,.021,abs(lap-.137));
    return rim*smoothstep(.22,.64,drift)*.72+lace*smoothstep(.57,.83,drift)*.52;
}

// wake.xy = horizontal velocity, z = motion envelope, w = active seconds.
// Compress the upstream half of each ring and let the trailing arcs spread.
float riverWake(vec3 pos,vec3 foot,vec4 motion,float drift){
    vec2 offset=pos.xz-foot.xz;
    float lift=foot.y-pos.y;
    if(dot(offset,offset)>12.25||lift>.096||lift< -1.2||motion.z<=.001)return 0.;
    vec2 heading=motion.xy/max(length(motion.xy),.25);
    float r=length(offset);
    float front=dot(offset,heading);
    float radius=r+.43*front+.069*(drift-.5);
    float ring=sin(radius*13.6-motion.w*9.7);
    float bow=1.-smoothstep(.012,.092,abs(radius-.494));
    float wash=smoothstep(.54,.985,ring)*(1.-smoothstep(.46,1.88,radius));
    float wet=(1.-smoothstep(-.01,.096,lift))*smoothstep(-1.2,-.86,lift);
    return wet*motion.z*smoothstep(.16,.36,r)*(.65*bow+.64*wash)*(.67+.32*drift);
}
`;

export const riverLibrary = shallows + `
// Each cell has an independent fall time and landing spot. Concentric
// rings expand and die before reaching its boundary.
vec3 rainRing(vec2 p,float t){
    vec2 cell=floor(p);
    float seed=hash(cell),age=fract(.92*t+seed*9.63);
    vec2 offset=fract(p)-.5+.16*(vec2(hash(cell+3.7),hash(8.2-cell))-.5);
    float radius=length(offset);
    float d=radius-(.041+.373*age);
    float wave=sin(d*101.)*exp(-abs(d)*38.);
    float pulse=smoothstep(.0,.067,age)*(1.-smoothstep(.23,.93,age));
    float glow=exp(-abs(d+.016)*96.)+.42*exp(-abs(d+.083)*97.);
    return vec3(offset/max(.013,radius)*wave,glow)*pulse;
}
uniform sampler2D bankMirror;
uniform vec4 mirrorScreen;
// The clouds come from the sky material. Approximate the valley wall with
// a soft angular silhouette so the reflection follows the view, not the camera.
vec3 riverMirror(vec3 ray,float t,float evening){
    vec3 sky=skyReflection(ray,t,evening);
    vec2 horizon=ray.xz/max(.01,length(ray.xz));
    float face=noise2(horizon*6.4);
    float ridge=.061+.17*face+.046*sin(horizon.x*18.+horizon.y*13.);
    vec3 mountain=mix(vec3(.192,.484,.567),vec3(.277,.239,.479),evening);
    mountain+=vec3(.128,.137,.132)*face;
    return mix(mountain,sky,smoothstep(ridge-.052,ridge+.054,ray.y));
}
`;

// Inserted in the river material after the early return for shore plants.
export const riverFragment = `
    vec3 view=eye-vPos;
    float dist=length(view);
    view/=max(.001,dist);
    float detail=1.-smoothstep(11.,39.,dist);
    vec2 flow=vec2(vColor.g,p.y-time*.615);
    float swell=noise2(flow*vec2(.62,.313));
    float eddy=noise2(flow*vec2(2.19,1.24)+swell*1.37+time*.116);
    float drift=noise2(p*vec2(1.42,4.67)+vec2(time*.17,-time*1.23)+swell*.76+eddy*.51);
    vec2 bend=vec2(eddy,drift)-.5;
    float depth=max(0.,vColor.r+dot(bend,vec2(.053,.033)));
    float wet=smoothstep(.006,.192,depth);
    float trail=riverWake(vPos,walker,wake,drift);
    float level=smoothstep(.196,.997,vColor.a);
    float shoal=(1.-smoothstep(.024,.368,depth))*(.63+.37*detail);
    float shelf=1.-level*(1.-shoal*.74);

    // Displace the sampled bed a few centimetres, without moving its outlines
    // or altering water levels at the ford. Reuse the path's mipmapped stones.
    vec2 bedUV=p+(.067*bend+.039*trail)*wet;
    float grain=texture2D(brush,bedUV/11.2).g-.5;
    grain+=(texture2D(brush,vec2(bedUV.y,-bedUV.x)/5.86).g-.5)*.64;
    float lens=riverLens(p,bend,time)*detail;
    vec3 c=riverBed(depth,.77*swell+.23*eddy,grain,lens);
    if(shelf>.003){
        // Wet gravel caught against the lip, seen through the last few
        // centimetres of running water. Keep its grain fixed in world space.
        vec2 shingle=bedUV*vec2(1.69,2.45);
        vec2 rim=texture2D(brush,shingle/7.95).rg;
        float lichen=smoothstep(.39,.74,rim.g+.39*grain);
        vec3 sand=mix(vec3(.459,.506,.454),vec3(.864,.803,.574),.17+.43*lichen+.31*swell);
        sand+=(rim.g-.5)*.266+(rim.r-.5)*.139;
        vec3 pebble=mix(sand,vec3(.226,.666,.604)+.21*(rim.g-.5),smoothstep(.009,.495,depth)*.82);
        c=mix(c,pebble,.71*shelf);
    }

    vec2 bridge=abs(p-crossing.xz-vec2(.66,-.34)*(crossing.y-vPos.y));
    float covered=(1.-smoothstep(1.04,1.68,bridge.y))*(1.-smoothstep(6.96,7.47,bridge.x))*deck;
    shadow*=1.-covered*.88;
    vec3 normal=normalize(vec3(.112*bend.x,1.,.196*bend.y+.077*(swell-.5)));
    float drops=weatherBand.x*wet*(1.-covered)*(1.-smoothstep(11.,23.,dist));
    vec3 patter=vec3(0.);
    if(drops>.002){
      patter=rainRing(p*1.41,time)+.76*rainRing(mat2(.8,.6,-.6,.8)*p*1.96+7.7,time*1.17);
      normal.xz+=.146*drops*patter.xy;
      normal=normalize(normal);
    }
    vec3 reflected=reflect(-view,normal);
    float grazing=1.-smoothstep(.019,.816,dot(view,normal));
    float stillWater=level*(1.-.41*shoal);
    float mirror=(.044+.447*grazing)*wet*(.62+.38*smoothstep(.23,.8,depth));
    vec3 image=riverMirror(reflected,time,dusk);
    if(mirrorScreen.z>.001&&dist<47.){
      vec2 screen=gl_FragCoord.xy*mirrorScreen.xy;
      vec2 ripple=(bend*vec2(.021,.045)+vec2(.002,.006)*trail)*(.41+.59*grazing)*stillWater;
      ripple+=patter.xy*vec2(.0043,.007)*drops;
      vec4 bank=texture2D(bankMirror,screen+ripple);
      float range=(1.-smoothstep(19.,47.,dist))*mirrorScreen.z;
      float ink=bank.a*range;
      image=image*(1.-ink)+bank.rgb*range;
      mirror+=.155*ink*wet;
    }
    mirror*=.058+.942*stillWater;
    c=mix(twilight(c,shadow),image,mirror);
    c*=mix(vec3(.447,.627,.781),vec3(1.),shadow);

    // Broken strokes follow the current. Long waves remain visible in the
    // distance, while the small crests and reflected sun flecks fade first.
    float crest=sin(flow.y*8.8+time*2.6+swell*6.5+flow.x*.77+eddy*2.86);
    float stroke=smoothstep(.69,.993,crest)*smoothstep(.56,.852,drift)*detail;
    vec3 sun=weatherSun(mix(vec3(-.66,1.-.86*dusk,.34),vec3(.773,.49,-.414),starlit),dusk);
    float alignment=dot(reflected,sun);
    float sunPath=smoothstep(.879,.998,alignment);
    c+=mix(mix(vec3(.178,.137,.071),vec3(.597,.311,.123),dusk),vec3(.212,.447,.716),starlit)
        *sunPath*shadow*wet*(.42+.56*drift+stroke*.72)*(.34+.66*stillWater)*(1.-.747*weatherBand.x);
    float glint=smoothstep(.992,.9997,alignment)*smoothstep(.57,.88,eddy)*detail;
    float foam=riverFoam(depth,drift,p.y+p.x*.41,time);
    foam+=shelf*smoothstep(.729,.947,drift+.15*eddy)*wet*.35;
    if(p.y>78.&&dot(mailHull.zw,mailHull.zw)>.6){
      vec2 offset=p-mailHull.xy;
      vec2 axis=vec2(dot(offset,mailHull.zw),dot(offset,vec2(-mailHull.w,mailHull.z)));
      float hull=length(axis*vec2(.294,.839));
      c*=mix(vec3(.41,.532,.647),vec3(1.),smoothstep(.89,1.68,hull));
      float bow=1.-smoothstep(.033,.175,abs(hull-1.+.053*sin(time*1.26+p.y*2.71)));
      float rings=sin(32.*hull-4.*time+drift*3.);
      foam+=bow*(.36+.41*drift)+.12*smoothstep(.69,1.,rings)*(1.-smoothstep(1.25,2.43,hull));
    }
    float white=foam+trail+wet*(stroke*.48+glint*.82)*(.18+.82*shadow);
    vec3 milk=mix(vec3(.899,.997,.96),vec3(1.,.829,.698),dusk);
    c=mix(c,milk,clamp(white*(.52+.48*shadow),0.,.94));
    if(vColor.b>3.1)c*=mix(riverShade(p),vec3(1.),smoothstep(66.,73.,p.y));
    c=lampWash(c,vPos,normal,time,dusk,starlit);
    c+=drops*patter.z*mix(vec3(.293,.414,.49),vec3(.19,.265,.386),dusk);
    gl_FragColor=vec4(air(c,vPos-eye),1.);
`;
