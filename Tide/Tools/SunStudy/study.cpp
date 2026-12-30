// Offline light transport over the static, vertex-coloured scenery. No Unity or device plugin.
extern "C" float sqrtf(float);
#pragma intrinsic(sqrtf)
extern "C" int _fltused=0;
struct V {float x,y,z;
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(float b)const{return {x*b,y*b,z*b};}
 V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
 float operator[](int i)const{return i==0?x:i==1?y:z;}
};
static float maxf(float a,float b){return a>b?a:b;}
static float minf(float a,float b){return a<b?a:b;}
static float ab(float x){return maxf(x,-x);}
static float sat(float x){return minf(1,maxf(0,x));}
static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static float inv(float x){return 1.0f/(ab(x)<1e-12f?(x<0?-1e-12f:1e-12f):x);}
static V norm(V x){return x*(1.f/sqrtf(maxf(1e-18f,dot(x,x))));}
static V cross(V a,V b){return {a.y*b.z-b.y*a.z,a.z*b.x-b.z*a.x,a.x*b.y-a.y*b.x};}
static V vmax(V a,V b){return {maxf(a.x,b.x),maxf(a.y,b.y),maxf(a.z,b.z)};}
static V vmin(V a,V b){return {minf(a.x,b.x),minf(a.y,b.y),minf(a.z,b.z)};}
struct T{V a,u,v,c;};
struct N{V lo,hi;int first,last,left,right;};
struct Lamp{V p,colour;float power;};
struct Result{float ao;V glow;};
static_assert(sizeof(T)==48 && sizeof(N)==40 && sizeof(Lamp)==28 && sizeof(Result)==16);
static int split(T *t,N *tree,int &used,int s,int e,int depth){
 int idx=used++;N &node=tree[idx];node.first=s;node.last=e;node.left=node.right=-1;
 V lo={1e20f,1e20f,1e20f},hi=lo*-1,ca=lo,cb=hi;
 for(int i=s;i<e;i++){
   T tri=t[i];lo=vmin(lo,vmin(tri.a,vmin(tri.a+tri.u,tri.a+tri.v)));hi=vmax(hi,vmax(tri.a,vmax(tri.a+tri.u,tri.a+tri.v)));
   ca=vmin(ca,tri.c);cb=vmax(cb,tri.c);
 }
 V guard={1.e-5f,1.e-5f,1.e-5f};
 node.lo=lo-guard;node.hi=hi+guard;
 if(e-s<=6 || depth==45)return idx;
 V d=cb-ca;int ax=(d.y>d.x)?1:0;if(d.z>d[ax])ax=2;
 float pivot=(ca[ax]+cb[ax])*.5f;
 int m=s,r=e-1;
 while(m<=r){
    if(t[m].c[ax]<pivot){m++;continue;}
    T tmp=t[m];t[m]=t[r];t[r--]=tmp;
 }
 if(m<=s||m>=e)m=s+(e-s)/2;
 node.left=split(t,tree,used,s,m,depth+1);node.right=split(t,tree,used,m,e,depth+1);
 return idx;
}
#define API extern "C" __declspec(dllexport)
API int Build(const V *v,const int *ix,int count,T *tri,N *tree,V *av){
 int used=0;
 for(int i=0;i<count;i++){
    int a=ix[3*i],b=ix[3*i+1],c=ix[3*i+2];
    V p=v[a],q=v[b],r=v[c],mid=(p+q+r)*(1.f/3);
    tri[i]={p,q-p,r-p,mid};
    av[a]=av[a]+norm(mid-p);av[b]=av[b]+norm(mid-q);av[c]=av[c]+norm(mid-r);
 }
 split(tri,tree,used,0,count,0);
 return used;
}
static float hitbox(const N &n,V o,V id,float far){
 V l=(n.lo-o)*id,h=(n.hi-o)*id;
 V a=vmin(l,h),b=vmax(l,h);
 float mn=maxf(maxf(a.x,a.y),maxf(a.z,0)),mx=minf(minf(b.x,b.y),minf(b.z,far));
 return mn<=mx?mn:1.e10f;
}
static float trace(T *tri,N *tree,V o,V d,float far){
 V idir={inv(d.x),inv(d.y),inv(d.z)};
 int stack[50];int at=0,j=0;
 while(true){
  N &n=tree[j];
  if(n.left>=0){
    float l=hitbox(tree[n.left],o,idir,far),r=hitbox(tree[n.right],o,idir,far);
    if(l<=far||r<=far){
      j=l<r?n.left:n.right;
      if(l<=far&&r<=far)stack[at++]=l<r?n.right:n.left;
      continue;
    }
  }else{
    for(int i=n.first;i<n.last;i++){
      T &tr=tri[i];V h=cross(d,tr.v);float det=dot(tr.u,h);
      if(ab(det)<1.e-10f)continue;
      float invD=1.f/det;V s=o-tr.a;float u=dot(s,h)*invD;
      if(u<0||u>1)continue;
      V q=cross(s,tr.u);float v=dot(d,q)*invD;
      if(v<0||u+v>1)continue;
      float z=dot(tr.v,q)*invD;
      if(z>.0012f&&z<far)far=z;
    }
  }
  if(!at)break;
  j=stack[--at];
 }
 return far;
}
API void Bake(T *tri,N *tree,const V *pos,const V *normal,const V *av,
 int lo,int hi,const V *samples,int per,const Lamp *lamp,int nl,Result *out){
 for(int j=lo;j<hi;j++){
    V n=norm(normal[j]);
    V axis=ab(n.y)>.90f?V{0,0,1}:V{0,1,0};
    V u=norm(cross(axis,n)),v=cross(n,u);
    V d=av[j]-n*dot(av[j],n);
    V p=pos[j]+n*.0048f+norm(d)*.0060f;
    float total=0.f;
    for(int i=0;i<per;i++){
      V xi=samples[i],dir=u*xi.x+v*xi.y+n*xi.z;
      float t=trace(tri,tree,p,dir,2.75f);
      float falloff=sat(1-t/2.75f);
      total+=falloff*(.38f+.62f/(1+5.2f*t));
    }
    V light={0,0,0};
    for(int k=0;k<nl;k++){
      V l=lamp[k].p-p;float r2=dot(l,l);
      if(r2>10.24f||r2<.00001f)continue;
      float r=sqrtf(r2);
      float w=dot(n,l)/r;
      if(w<=-.16f)continue;
      float fade=1-r/3.2f;
      float power=lamp[k].power*(.19f+.81f*maxf(w,0))*fade*fade/(1+r2*.66f);
      if(power<.003f)continue;
      if(r>.37f&&trace(tri,tree,p,l*(1.f/r),r-.31f)<r-.32f)power*=.11f;
      light=light+lamp[k].colour*power;
    }
    out[j]={total/per,light};
 }
}
