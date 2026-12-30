/* Offline only: render our Z-up, Y-forward degree-zero SPZ v3 files to
 * perspective colour + first opaque surface. No runtime splat dependency. */
// No SDK required. The caller owns buffers and exponential tables.
extern "C" int _fltused=0;
extern "C" float sqrtf(float);
#pragma intrinsic(sqrtf)
typedef unsigned int uint32_t;
typedef signed char int8_t;
template<typename T> T min(T a,T b) { return a>b?b:a; }
template<typename T> T max(T a,T b) { return a>b?a:b; }
float clamp(float a, float lo, float hi) { return min(hi,max(lo,a)); }
struct Point { float x, y, z; int i; };
static int signed24(const unsigned char* p) {
    return p[0] + (p[1]<<8) + int(int8_t(p[2]))*65536;
}
static void unpackRotation(uint32_t packed, float axes[3][3]) {
    float q[4], norm=0;
    int maxi = packed>>30;
    for (int j=3; j>=0; --j) if (j!=maxi) {
        float x = (packed & 511) * (0.7071067812f / 511.f);
        q[j] = packed&512 ? -x : x;
        packed >>= 10;
        norm += x*x;
    }
    q[maxi]=sqrtf(max(0.f,1.f-norm));
    float x=q[0],y=q[1],z=q[2],w=q[3];
    axes[0][0]=1-2*(y*y+z*z); axes[0][1]=2*(x*y+z*w); axes[0][2]=2*(x*z-y*w);
    axes[1][0]=2*(x*y-z*w); axes[1][1]=1-2*(x*x+z*z); axes[1][2]=2*(y*z+x*w);
    axes[2][0]=2*(x*z+y*w); axes[2][1]=2*(y*z-x*w); axes[2][2]=1-2*(x*x+y*y);
}
static float dot(const float *a, const float *b) {
    return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
}
extern "C" __declspec(dllexport)
int expose(const unsigned char *entries, int n, int frac, const float *camera, int w, int h, float f, float* image, Point* src, Point* scratch, const float* var, int* count) {
    const unsigned char *alpha = entries+9*n, *rgb=alpha+n, *scale=rgb+3*n, *rotation=scale+3*n;
    const float *right=camera, *down=camera+3, *front=camera+6, *eye=camera+9;
    float step=1.f/(1<<frac);
    int len=0;
    for (int i=0;i<n;++i) {
        if(alpha[i]<3) continue;
        float pos[3];
        for (int k=0;k<3;k++) pos[k]=signed24(entries+i*9+k*3)*step-eye[k];
        float z=dot(pos,front);
        if(z<.05f) continue;
        float x=dot(pos,right)*f/z + .5f*(w-1), y=dot(pos,down)*f/z + .5f*(h-1);
        if(x<-32||x>w+32||y<-32||y>h+32) continue;
        if(len>=n/2) return -1;
        src[len++]={x,y,z,i};
    }
    // Stable radix sort on the IEEE bits of positive depth.
    for(int shift=0;shift<32;shift+=8) {
        for(int j=0;j<256;j++) count[j]=0;
        for(int j=0;j<len;j++) count[(*reinterpret_cast<unsigned*>(&src[j].z)>>shift)&255]++;
        int next=0;
        for(int k=0;k<256;k++) {
            int tmp=count[k]; count[k]=next; next+=tmp;
        }
        for(int j=0;j<len;j++) scratch[count[(*reinterpret_cast<unsigned*>(&src[j].z)>>shift)&255]++]=src[j];
        Point* tmp=src; src=scratch; scratch=tmp;
    }
    const float *lut=var+256;
    for(int j0=0;j0<len;j0++) {
        Point& s=src[j0];
        int i=s.i;
        float axes[3][3],fov=f/s.z;
        uint32_t packed;
        packed=*reinterpret_cast<const unsigned*>(rotation+4*i);
        unpackRotation(packed,axes);
        float xx=.3f, yy=.3f, xy=0;
        for(int j=0;j<3;j++) {
            float dx=dot(axes[j],right)-(s.x-.5f*(w-1))/f*dot(axes[j],front);
            float dy=dot(axes[j],down)-(s.y-.5f*(h-1))/f*dot(axes[j],front);
            float a=var[scale[3*i+j]]*fov*fov;
            xx+=dx*dx*a; xy+=dx*dy*a; yy+=dy*dy*a;
        }
        float det=xx*yy-xy*xy;
        if(det<1.e-6f) continue;
        float xxInv=yy/det, xyInv=-xy/det, yyInv=xx/det;
        float rx=min(40.f,2.82f*sqrtf(xx)), ry=min(40.f,2.82f*sqrtf(yy));
        int l=max(0,int(s.x-rx)),r=min(w-1,int(s.x+rx));
        int t=max(0,int(s.y-ry)),b=min(h-1,int(s.y+ry));
        float color[3];
        for(int k=0;k<3;k++) color[k]=clamp((rgb[3*i+k]-127.5f)*(0.2820947918f/.15f)+127.5f,0.f,255.f);
        for(int y=t;y<=b;y++) {
            float dy=y-s.y;
            for(int x=l;x<=r;x++) {
                float *p=image+(y*w+x)*5;
                if(p[3]>.997f) continue;
                float dx=x-s.x;
                float d=xxInv*dx*dx+2*xyInv*dx*dy+yyInv*dy*dy;
                if(d>=8.f||d<0.f) continue;
                float a=alpha[i]*(1.f/255.f)*lut[int(128*d)]*(1-p[3]);
                for(int k=0;k<3;k++) p[k]+=a*color[k];
                p[3]+=a;
                if(!p[4] && p[3]>.45f) p[4]=s.z;
            }
        }
    }
    return len;
}
extern "C" __declspec(dllexport)
void inspect(const float* vertices, const unsigned short* tri, int n,
             const unsigned char* tex, int tw, int th,
             unsigned char *dst, float* buf, int w,int h){
    for(int j=0;j<n;j++){
        const float* a=vertices+tri[3*j]*9,*b=vertices+tri[3*j+1]*9,*c=vertices+tri[3*j+2]*9;
        float det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        if(det<.00001f) continue;
        int x0=max(0,int(min(a[0],min(b[0],c[0])))),x1=min(w-1,int(max(a[0],max(b[0],c[0]))));
        int y0=max(0,int(min(a[1],min(b[1],c[1])))),y1=min(h-1,int(max(a[1],max(b[1],c[1]))));
        for(int y=y0;y<=y1;y++) for(int x=x0;x<=x1;x++){
            float k=((x-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/det;
            float l=((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/det;
            float m=1-k-l;
            if(min(k,min(l,m))<-.00002f) continue;
            m*=a[2]; k*=b[2]; l*=c[2];
            float z=m+k+l;
            int id=y*w+x;
            if(z<=buf[id]) continue;
            m/=z; k/=z; l/=z;
            float u=m*a[3]+k*b[3]+l*c[3],v=1-(m*a[4]+k*b[4]+l*c[4]);
            int tx=clamp(u*tw,0.f,float(tw-1)),ty=clamp(v*th,0.f,float(th-1));
            const unsigned char* rgb=tex+(ty*tw+tx)*4;
            if(a[8]>0 && rgb[3]<117) continue;
            for(int ch=0;ch<3;ch++){
                float color=m*a[5+ch]+k*b[5+ch]+l*c[5+ch];
                dst[id*3+ch]=static_cast<unsigned char>(min(255.f,a[8]>0?color*rgb[ch]/255:color));
            }
            buf[id]=z;
        }
    }
}
