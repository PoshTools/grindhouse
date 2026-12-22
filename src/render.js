// ---------- WebGL2 renderer ----------
const GLSL_NOISE = `
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,per),b=mod(i+1.,per);return mix(mix(h12(a),h12(vec2(b.x,a.y)),f.x),mix(h12(vec2(a.x,b.y)),h12(b),f.x),f.y);}
float fbm(vec2 p,float per){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p,per);p=p*2.+17.;per*=2.;a*=.5;}return s;}
vec3 wor(vec2 p,float per){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per),o=h22(c+3.7);float d=length(g+o-f);if(d<a){b=a;a=d;id=h12(c+9.1);}else if(d<b)b=d;}return vec3(a,b,id);}`;

const TEXGEN = [ // each sets c (albedo), r (roughness), h (height), m (metal)
  // 0 concrete
  `float a=fbm(u*4.,4.),b=fbm(u*13.+a,13.),st=fbm(u*3.+7.,3.);vec2 w=u+vec2(fbm(u*6.,6.),fbm(u*6.+3.,6.))*.12;vec3 k=wor(w*3.,3.);float cr=1.-smoothstep(.0,.03,k.y-k.x);cr*=smoothstep(.42,.6,vn(u*5.,5.));
   vec2 j=abs(fract(u+.5)-.5);float jn=1.-smoothstep(.002,.006,min(j.x,j.y));float pit=smoothstep(.72,.9,vn(u*150.,150.))*.5;c=vec3(.25,.245,.235)*(.55+.75*a)*(.75+.5*b);c=mix(c,c*vec3(.42,.36,.33),smoothstep(.45,.75,st));c*=1.-.75*max(cr,jn);r=.88-.25*smoothstep(.4,.8,st);h=.5+.3*b-.6*cr-.5*jn-.12*pit;`,
  // 1 slaughterhouse tile
  `vec2 g=u*16.,i=mod(floor(g),16.),f=fract(g);float id=h12(i+2.);vec2 e=min(f,1.-f);float gr=1.-smoothstep(.02,.055,min(e.x,e.y));float ch=step(.94,id);vec3 k=wor(u*24.,24.);float cr=(1.-smoothstep(.0,.05,k.y-k.x))*step(.8,h12(i+5.));float gm=fbm(u*5.,5.),dr=fbm(vec2(u.x*32.,u.y*2.),32.);
   c=vec3(.56,.56,.48)*(.8+.25*id);c=mix(c,vec3(.24,.17,.09),smoothstep(.42,.8,gm)*.85);c=mix(c,vec3(.2,.13,.07),smoothstep(.55,.75,dr)*.55);c*=1.-.45*cr;c=mix(c,vec3(.09,.075,.06),gr);c=mix(c,vec3(.16,.14,.12)*(.7+gm),ch);r=mix(.2+.45*gm,.95,max(gr,ch));h=.7+(id-.5)*.12-.5*gr-.5*ch-.25*cr+.05*gm;`,
  // 2 ramp ply
  `float g=fbm(vec2(u.x*4.,u.y*64.),4.);float a=fbm(u*5.,5.);vec2 j=abs(fract(u*vec2(1.,2.)+.5)-.5)/vec2(1.,2.);float jn=1.-smoothstep(.0015,.004,min(j.x,j.y));vec2 s=fract(u*vec2(4.,8.))-.5;float sc=1.-smoothstep(.02,.03,length(s*vec2(1.,.5)-vec2(0,.2)));float sk=0.;for(int i=0;i<5;i++){float q=float(i);float w=vn(vec2(u.x*3.+q*7.,q),3.);sk+=smoothstep(.006,.0,abs(fract(u.y+w*.35+q*.21)-.5))*smoothstep(.4,.7,vn(vec2(u.x*6.,q*3.),6.));}
   c=mix(vec3(.22,.15,.1),vec3(.34,.235,.15),g)*(.5+.8*a);c=mix(c,vec3(.05),clamp(sk*.7,0.,1.));c=mix(c,vec3(.035),jn);c=mix(c,vec3(.3),sc*.6);r=.42+.35*a+.1*g;m=sc*.8;h=.6+.12*g-.6*jn-.25*sc-.05*sk;`,
  // 3 rusted metal
  `float a=fbm(u*6.,6.),b=fbm(u*30.+a*3.,30.);float k=smoothstep(.36,.6,a+.25*(b-.5));vec3 ru=mix(vec3(.2,.07,.025),vec3(.42,.17,.055),b);c=mix(vec3(.42,.41,.4)*(.6+.5*b),ru,k);r=mix(.32,.92,k);m=mix(.95,.1,k);h=.5+k*.25*b+.08*b;`,
  // 4 brick
  `vec2 g=u*vec2(16.,48.);float row=floor(g.y);g.x+=.5*mod(row,2.);vec2 i=vec2(mod(floor(g.x),16.),mod(row,48.)),f=fract(g);float id=h12(i),n=fbm(u*40.,40.);vec2 e=min(f,1.-f)*vec2(.25,.083)*4.;float mo=1.-smoothstep(.02,.06,min(e.x,e.y)+(n-.5)*.03);float a=fbm(u*4.,4.);
   c=mix(vec3(.2,.075,.05),vec3(.3,.13,.085),id)*(.6+.7*n);c=mix(c,vec3(.05,.045,.045),smoothstep(.45,.8,a)*.8);c=mix(c,vec3(.15,.14,.125)*(.6+.6*n),mo);r=.92;h=.6+.2*id*.5+.15*n-.5*mo;`,
  // 5 planks
  `float pl=u.x*10.,id=h12(vec2(mod(floor(pl),10.),3.));float f=fract(pl);float gp=1.-smoothstep(.01,.05,min(f,1.-f));float w=fbm(vec2(u.x*30.,u.y*3.+id*11.),30.);float g=fbm(vec2(u.x*90.,u.y*5.),90.);float gr=.5+.5*sin((w*9.+id*5.)*6.28);
   c=mix(vec3(.13,.085,.055),vec3(.28,.19,.12),gr*.5+g*.5)*(.6+.6*id);c*=1.-.85*gp;r=.8;h=.6+.15*g+.08*gr-.6*gp;`,
  // 6 flesh
  `float a=fbm(u*5.,5.),b=fbm(u*vec2(24.,6.)+a*4.,24.);vec3 k=wor(u*9.+a,9.);float fat=smoothstep(.5,.72,b+.25*(a-.5));float v=1.-smoothstep(.0,.05,k.y-k.x);c=mix(vec3(.34,.022,.02),vec3(.56,.4,.3),fat);c=mix(c,vec3(.12,.0,.01),v*.7);c*=.55+.8*a;r=mix(.25,.5,fat);h=.5+.35*b-.2*v;`,
  // 7 bone
  `float a=fbm(u*6.,6.),b=fbm(u*vec2(40.,14.),40.);vec3 k=wor(u*14.+a*2.,14.);float cr=(1.-smoothstep(.0,.04,k.y-k.x))*smoothstep(.45,.65,a);c=mix(vec3(.5,.42,.3),vec3(.66,.6,.47),b);c=mix(c,vec3(.2,.1,.045),smoothstep(.42,.72,a)*.8);c*=1.-.7*cr;r=.55+.2*a;h=.5+.25*b-.5*cr;`,
  // 8 cloth
  `vec2 g=u*160.;float w=sin(g.x*6.283)*.5+.5,q=sin(g.y*6.283)*.5+.5;float t=mix(w,q,step(.5,fract((floor(g.x)+floor(g.y))*.5)));float a=fbm(u*8.,8.);c=vec3(.7+.3*t)*(.55+.6*a);r=.96;h=.5+.12*t+.5*fbm(u*vec2(9.,4.),9.);`,
  // 9 plain
  `float a=fbm(u*12.,12.);c=vec3(.85+.25*(a-.5));r=.5+.2*(a-.5);h=.5+.04*a;`,
  // 10 corrugated sheet
  `float w=.5+.5*sin(u.x*24.*6.283);float a=fbm(u*5.,5.),st=fbm(vec2(u.x*40.,u.y*2.),40.);float k=smoothstep(.42,.68,a*.6+st*.5);c=mix(vec3(.3,.31,.31),mix(vec3(.18,.065,.025),vec3(.34,.14,.05),st),k)*(.6+.6*a);r=mix(.42,.9,k);m=mix(.7,.05,k);h=.25+.5*w;`,
  // 11 blood splatter mask
  `float s=0.;for(int o=0;o<3;o++){float per=o==0?5.:o==1?13.:37.;vec2 p=u*per+float(o)*3.3+(vec2(fbm(u*20.,20.),fbm(u*20.+5.,20.))-.5)*(o==0?.9:.4);vec2 i=floor(p),f=fract(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=mod(i+g,per);vec2 e=h22(q+float(o)*5.);float rd=h12(q+1.3);rd=rd>.62?(rd-.62)*1.05:0.;float d=length(g+e-f);s=max(s,smoothstep(rd,rd*.55,d)*step(.001,rd));}}s*=smoothstep(.38,.56,fbm(u*3.+2.,3.));c=vec3(s);r=.2;h=.5+.3*s;`,
  // 12 blood
  `float a=fbm(u*6.,6.);c=vec3(.075,.001,.001)*(.7+.6*a);r=.05;h=.5+.1*a;`,
];

const MAIN_VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;layout(location=3) in float aM;layout(location=4) in vec4 aT;
uniform mat4 uVP,uM;out vec3 vP,vN;out vec2 vU;flat out float vM;out vec4 vT;
void main(){vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=mat3(uM)*aN;vU=aU;vM=aM;vT=aT;gl_Position=uVP*w;}`;
const NS = 8, NP = 20;
const MAIN_FS = `#version 300 es
precision highp float;precision highp sampler2DArray;precision highp sampler2DShadow;
in vec3 vP,vN;in vec2 vU;flat in float vM;in vec4 vT;out vec4 o;
uniform sampler2DArray tA,tB;uniform sampler2DShadow tS;uniform sampler2D tR,tD;
uniform mat4 uSM[${NS}];uniform vec4 uSP[${NS}],uSD[${NS}],uSC[${NS}];uniform vec4 uPP[${NP}];uniform vec3 uPC[${NP}];uniform int uNP;
uniform vec3 uEye,uAmbU,uAmbD,uFog;uniform vec4 uDyn;uniform float uTime,uPent,uRefl,uWarn;uniform vec2 uRes;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float shadow(int i,vec3 p,float rn){vec4 q=uSM[i]*vec4(p,1.);if(q.w<=0.)return 0.;q.xyz=q.xyz/q.w*.5+.5;vec2 tl=vec2(i%4,i/4);float s=0.,c=cos(rn),n=sin(rn);
 for(int k=0;k<4;k++){vec2 e=vec2(k&1,k>>1)*2.-1.;e*=(k==0||k==3)?.8:1.7;e=vec2(e.x*c-e.y*n,e.x*n+e.y*c)/1024.;vec2 u=clamp(q.xy+e,.002,.998);s+=texture(tS,vec3((tl+u)/vec2(4.,2.),q.z-.00025));}return s*.25;}
vec3 F;float al;
vec3 brdf(vec3 N,vec3 Vw,vec3 L,vec3 alb){float nl=dot(N,L);if(nl<=0.)return vec3(0);vec3 H=normalize(L+Vw);float nh=max(dot(N,H),0.),vh=max(dot(Vw,H),0.),nv=max(dot(N,Vw),.05);float a2=al*al,d=nh*nh*(a2-1.)+1.;float D=a2/(3.1416*d*d);float k=al*.5+.03;float G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);vec3 f=F+(1.-F)*pow(1.-vh,5.);return (alb*(1.-f)*.3183+min(D*G,40.)*f)*nl;}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(12.7,31.1)),dot(i+vec2(1,0),vec2(12.7,31.1)),dot(i+vec2(0,1),vec2(12.7,31.1)),dot(i+1.,vec2(12.7,31.1))))*4358.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
void main(){
 if(uRefl>.5&&vP.y<.03)discard;
 int M=int(vM+.5);vec3 V=uEye-vP;float dist=length(V);V/=dist;vec3 G=normalize(vN);if(!gl_FrontFacing&&M<20)G=-G;
 vec3 fog=uFog;float fa=1.-exp(-dist*.0065);
 if(M==22){vec2 p=vec2(vP.z*.9,vP.y*1.1-uTime*1.7);float n=n2(p*1.5)*.6+n2(p*3.7+uTime)*.4;float g=smoothstep(.2,.9,n)*smoothstep(8.,4.2,vP.y);o=vec4(mix(vec3(.5,.03,.0),vec3(3.,1.1,.2),g)*(.35+2.2*g),1.);return;}
 float alpha=1.;vec3 alb;float rough,metal=0.,hgt=.5;vec3 N=G;vec3 em=vec3(0);
 if(M==21){float a=texture(tD,vU).a;float pl=.55+.45*sin(uTime*2.1);o=vec4(vT.rgb*a*(uPent*(1.2+pl)),a*.9);return;}
 if(M==23){vec2 q=vU*2.-1.;float an=atan(q.y,q.x),l=length(q);float sd=vT.r*40.;float e=.52+.3*n2(vec2(an*2.2+sd,sd))+.2*n2(vec2(an*6.+sd,sd+4.))*step(.0,1.);alpha=smoothstep(e,e-.1,l);vec2 g=q*5.;float dr=n2(g*1.7+sd);alpha=max(alpha,smoothstep(.78,.86,dr)*smoothstep(1.,.7,l));alpha*=vT.a;if(alpha<.02)discard;alb=vec3(.13,.002,.003);rough=.12;}
 else if(M==20){vec4 d=texture(tD,vU);alpha=d.a*.94;if(alpha<.02)discard;alb=d.rgb*d.rgb*vT.rgb;rough=.42;}
 else{
  vec4 A=texture(tA,vec3(vU,vM)),B=texture(tB,vec3(vU,vM));alb=A.rgb*A.rgb*vT.rgb*uDyn.w;rough=A.a;metal=B.w;hgt=B.z;vec3 tn=vec3(B.xy*2.-1.,0.);
  if(M==12){vec2 p=vP.xz*2.2;tn.xy=vec2(n2(p+uTime*.35)-.5,n2(p+9.-uTime*.3)-.5)*.16;}
  float wet=0.;
  if(M<=2||M==4||M==10){vec2 w=abs(G.y)>.6?vP.xz:abs(G.x)>.6?vP.zy:vP.xy;float mac=texture(tB,vec3(w*.023,0.)).z*.5+n2(w*.31)*.5;float spl=texture(tA,vec3(w*.085,11.)).r*(M==4||M==10?.55:1.);if(G.y<.5)spl*=smoothstep(5.5,1.,vP.y);
   if(M==0&&G.y>.6){wet=smoothstep(.5,.6,mac+(hgt-.6)*-.35);float bl=smoothstep(.55,.72,n2(w*.17+4.));alb=mix(alb,alb*mix(vec3(.42),vec3(.5,.06,.05),bl),wet);rough=mix(rough*.9,.045,wet);tn*=1.-wet*.93;}
   alb*=.6+.8*mac;alb=mix(alb,vec3(.1,.003,.003),spl*.93);rough=mix(rough,.16,spl);metal*=1.-spl;
   if(G.y<.5&&vP.y<9.)alb*=.45+.55*smoothstep(-.3,1.4,vP.y);}
  vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 p2=cross(dy,G),p1=cross(G,dx);vec3 T=p2*ux.x+p1*uy.x,Bt=p2*ux.y+p1*uy.y;float im=inversesqrt(max(max(dot(T,T),dot(Bt,Bt)),1e-12));
  tn.z=sqrt(max(1.-dot(tn.xy,tn.xy),.05));N=normalize(T*im*tn.x+Bt*im*tn.y+G*tn.z);
  em=vT.rgb*vT.a*7.;
  if(uRefl<.5&&wet>.01&&abs(vP.y)<.06){vec2 su=gl_FragCoord.xy/uRes+N.xz*vec2(.05,.05);vec3 R=textureLod(tR,su,0.).rgb*.75+textureLod(tR,su+vec2(.004,.006),0.).rgb*.25;float fr=.035+.965*pow(1.-max(dot(N,V),0.),5.);em+=R*fr*wet*1.25;}
 }
 rough=clamp(rough,.045,1.);al=rough*rough;F=mix(vec3(.04),alb,metal);vec3 da=alb*(1.-metal);
 float ao=mix(1.,smoothstep(.1,.6,hgt),.6);vec3 col=da*mix(uAmbD,uAmbU,N.y*.5+.5)*ao;
 float rn=ign(gl_FragCoord.xy)*6.283;vec3 sp=vP+G*.035;
 for(int i=0;i<${NS};i++){vec3 L=uSP[i].xyz-vP;float d2=dot(L,L),d=sqrt(d2);L/=d;float c=dot(-L,uSD[i].xyz);if(c<uSD[i].w||d>uSP[i].w||dot(uSC[i].rgb,vec3(1))<.001)continue;float at=smoothstep(uSD[i].w,uSC[i].w,c);at*=at;float fl=clamp(1.-pow(d/uSP[i].w,4.),0.,1.);at*=fl*fl/(1.+d2*.012);vec3 b=brdf(N,V,L,da);if(b.x+b.y+b.z<=0.)continue;float s=shadow(i,sp,rn);col+=b*uSC[i].rgb*at*s*ao;}
 for(int i=0;i<uNP;i++){vec3 L=uPP[i].xyz-vP;float d2=dot(L,L),r=uPP[i].w;if(d2>r*r)continue;float q=1.-d2/(r*r);col+=brdf(N,V,L*inversesqrt(d2),da)*uPC[i]*q*q/(d2+.12)*ao;}
 col+=uDyn.rgb*pow(1.-max(dot(G,V),0.),3.)*(.35+.65*max(G.y,0.));
 col+=em;col=mix(col,fog,fa);
 o=vec4(col,alpha);}`;

const SH_VS = `#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1.);}`;
const SH_FS = `#version 300 es
precision mediump float;void main(){}`;
const FS_VS = `#version 300 es
out vec2 u;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const VOL_FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec2 u;out vec4 o;uniform sampler2D tZ;uniform sampler2DShadow tS;uniform mat4 uIVP,uSM[${NS}];uniform vec4 uSP[${NS}],uSD[${NS}],uSC[${NS}];uniform vec3 uEye;uniform float uTime,uVolK[${NS}];uniform int uSteps;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float z=texture(tZ,u).r;vec4 w=uIVP*vec4(vec3(u,z)*2.-1.,1.);vec3 p=w.xyz/w.w,d=p-uEye;float L=min(length(d),52.);d=normalize(d);float st=L/float(uSteps),t=st*ign(gl_FragCoord.xy+fract(uTime*7.)*61.);vec3 s=vec3(0);
 for(int k=0;k<uSteps;k++,t+=st){vec3 q=uEye+d*t;float den=.62+.38*sin(q.x*.55+uTime*.22+sin(q.z*.7))*sin(q.y*.9-uTime*.3+sin(q.x*.4))*sin(q.z*.5+uTime*.17);den*=mix(1.5,.75,clamp(q.y/6.,0.,1.));
  for(int i=0;i<${NS};i++){if(uVolK[i]<=0.)continue;vec3 l=uSP[i].xyz-q;float e=dot(l,l),dd=sqrt(e);float c=dot(-l,uSD[i].xyz)/dd;if(c<uSD[i].w||dd>uSP[i].w)continue;vec4 m=uSM[i]*vec4(q,1.);m.xyz=m.xyz/m.w*.5+.5;float v=texture(tS,vec3((vec2(i%4,i/4)+clamp(m.xy,.002,.998))/vec2(4.,2.),m.z));if(v<=0.)continue;float a=smoothstep(uSD[i].w,uSC[i].w,c);float g=dot(l,d)/dd;float ph=.35+1.3*pow(max(g,0.),6.);s+=uSC[i].rgb*(a*v*den*ph*uVolK[i]/(1.+e*.012));}}
 o=vec4(min(s*st*.0021,vec3(2.2)),1.);}`;
const BLUR_FS = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D tX;uniform vec2 uD;void main(){vec3 s=texture(tX,u).rgb*.227;s+=(texture(tX,u+uD*1.385).rgb+texture(tX,u-uD*1.385).rgb)*.316;s+=(texture(tX,u+uD*3.23).rgb+texture(tX,u-uD*3.23).rgb)*.0703;o=vec4(s,1.);}`;
const DOWN_FS = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D tX,tV;uniform vec2 uD;uniform float uFirst;void main(){vec3 s=vec3(0);for(int i=0;i<4;i++){vec2 e=vec2(i&1,i>>1)*2.-1.;vec3 c=texture(tX,u+uD*e).rgb;if(uFirst>.5){c+=texture(tV,u).rgb;c=min(c,vec3(30.));float l=max(c.r,max(c.g,c.b));c*=max(l-.55,0.)/(l+.001);c/=1.+l*.06;}s+=c;}o=vec4(s*.25,1.);}`;
const UP_FS = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D tX;uniform vec2 uD;void main(){vec3 s=texture(tX,u).rgb*4.;for(int i=0;i<4;i++){vec2 e=vec2(i&1,i>>1)*2.-1.;s+=texture(tX,u+uD*e).rgb;vec2 f=i<2?vec2(e.x,0.):vec2(0.,e.x);s+=texture(tX,u+uD*f).rgb*2.;}o=vec4(s/16.,1.);}`;
const COMP_FS = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D tX,tV,tB;uniform vec2 uRes;uniform float uTime,uExpo,uHurt,uFlash,uFade,uPoss,uFilm,uCue,uAb;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){float fr=floor(uTime*24.);vec2 c=u-.5;float asp=uRes.x/uRes.y;vec2 q=u;q+=(vec2(h(vec2(fr,1.)),h(vec2(fr,2.)))-.5)*.0011*uFilm;float r2=dot(c,c);q+=c*r2*-.045;
 float ab=(.0016+.012*uAb)*(.3+r2*3.);vec3 x=vec3(texture(tX,q+c*ab).r,texture(tX,q).g,texture(tX,q-c*ab).b);x=min(x,vec3(40.));x+=texture(tV,q).rgb+texture(tB,q).rgb*.11;
 x*=uExpo;x=mix(x,x*vec3(1.35,.82,.8),uPoss*.5);float l=dot(x,vec3(.25,.65,.1));x=mix(vec3(l),x,.88+.2*uPoss);x*=mix(vec3(.86,1.0,1.06),vec3(1.05,1.,.93),smoothstep(0.,.5,l));
 x=aces(x);x=pow(x,vec3(1./2.2));x=mix(x,x*x*(3.-2.*x),.35);
 float v=1.-smoothstep(.12,.78,length(c*vec2(1.,.92)))*.86;x*=v;x=mix(x,vec3(.55,.0,.0)*(.3+x),clamp(uHurt*(.25+r2*2.6),0.,.95));
 float g=h(floor(u*uRes/1.25)+fr*17.3)-.5;x+=g*(.05*uFilm)*(1.-l*.4);
 if(uFilm>.01){for(int i=0;i<2;i++){float k=float(i),s=h(vec2(floor(fr/5.+k*3.),k+4.));if(s>.72){float px=h(vec2(floor(fr/5.+k*3.),k+8.))+.002*sin(fr+u.y*4.);float w=smoothstep(.0011,.0,abs(u.x-px))*step(.35,h(vec2(floor(u.y*30.+fr),k)));x+=w*.13*uFilm;}}
  vec2 dp=vec2(h(vec2(fr,11.)),h(vec2(fr,12.)));if(h(vec2(fr,13.))>.86){float d=length((u-dp)*vec2(asp,1.));x*=1.-smoothstep(.008,.004,d+.003*h(floor(u*300.)))*.8;}}
 if(uCue>.5){float d=length((u-vec2(.94,.91))*vec2(asp,1.));x=mix(x,vec3(1.,.72,.35),smoothstep(.026,.02,d)*.92);x*=1.-.7*smoothstep(.004,.0,abs(d-.0235));}
 x+=uFlash*vec3(.75,.85,1.)*.18;x*=uFade;o=vec4(x,1.);}`;
const PART_VS = `#version 300 es
layout(location=0) in vec4 iP;layout(location=1) in vec4 iS;layout(location=2) in vec4 iC;uniform mat4 uVP;uniform vec3 uR,uU,uEye;out vec2 q;out vec4 c;flat out float kd;out float sd;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=k;c=iC;kd=iS.w;sd=iP.x*3.1+iP.z*7.7;vec3 p=iP.xyz;float s=iP.w;
 if(kd==3.){vec3 r=normalize(vec3(uR.x,0.,uR.z));p+=r*k.x*s*.42+vec3(0,1,0)*(k.y*.5+.5)*s*1.25;}
 else{float l=length(iS.xyz);if(l>.001){vec3 a=iS.xyz,v=normalize(uEye-p),sd2=normalize(cross(a,v));p+=a*k.y*.5+sd2*k.x*s;}else p+=(uR*k.x+uU*k.y)*s;}
 gl_Position=uVP*vec4(p,1.);}`;
const PART_FS = `#version 300 es
precision highp float;in vec2 q;in vec4 c;flat in float kd;in float sd;out vec4 o;uniform float uTime;
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(12.7,31.1)),dot(i+vec2(1,0),vec2(12.7,31.1)),dot(i+vec2(0,1),vec2(12.7,31.1)),dot(i+1.,vec2(12.7,31.1))))*4358.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
void main(){float l=length(q);
 if(kd==3.){float y=q.y*.5+.5;float n=n2(vec2(q.x*2.+sd,y*2.4-uTime*3.2+sd))-.5;float x=q.x+n*.9*y;float w=mix(.62,.0,pow(y,.9))*smoothstep(0.,.12,y);float f=smoothstep(w,w*.25,abs(x));f*=.8+.4*n2(vec2(uTime*9.,sd));vec3 k=mix(vec3(1.,.2,.02),vec3(1.,.72,.3),f*(1.-y));o=vec4(k*f*5.*c.rgb,0.);return;}
 if(kd==1.){float a=smoothstep(1.,.0,l)*c.a*(.6+.6*n2(q*2.+sd+uTime*.3));o=vec4(c.rgb*a,a);return;}
 if(kd==2.){float a=smoothstep(1.,.7,l)*c.a;o=vec4(c.rgb*a,a);return;}
 float f=smoothstep(1.,0.,l);f*=f;o=vec4(c.rgb*f*c.a,0.);}`;

class Renderer {
  constructor(canvas) {
    this.cv = canvas; const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This GPU cannot render to HDR textures.');
    gl.getExtension('OES_texture_float_linear'); this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.p = { main: this.prog(MAIN_VS, MAIN_FS), sh: this.prog(SH_VS, SH_FS), vol: this.prog(FS_VS, VOL_FS), blur: this.prog(FS_VS, BLUR_FS), down: this.prog(FS_VS, DOWN_FS), up: this.prog(FS_VS, UP_FS), comp: this.prog(FS_VS, COMP_FS), part: this.prog(PART_VS, PART_FS) };
    this.empty = gl.createVertexArray(); this.scale = 1; this.quality = 2; this.fbs = {};
    this.initShadows(); this.initParticles(); this.genTextures(Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192) >= 8192 ? 1024 : 512);
    this.splats = this.dynMesh(128);
  }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) + '\n' + s.slice(0, 200)); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm.replace('[0]', '')] = gl.getUniformLocation(p, nm); } return { p, u };
  }
  attribs() { const gl = this.gl, S4 = STRIDE * 4; [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32], [4, 4, 36]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, S4, o); }); }
  upload(mesh) { const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.v), gl.STATIC_DRAW); this.attribs(); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.i), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: mesh.i.length }; }
  dynMesh(q) { const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, q * 4 * STRIDE * 4, gl.DYNAMIC_DRAW); this.attribs(); const ix = new Uint16Array(q * 6); for (let i = 0; i < q; i++) ix.set([0, 1, 2, 0, 2, 3].map(k => k + i * 4), i * 6); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, vb, q, i: 0, n: 0 }; }
  addSplat(p, n, s) { // blood on the floor, permanent for the run
    const gl = this.gl, d = this.splats, a = Math.random() * TAU; let x = V.cross(n, Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0]); x = V.norm(V.rot(x, n, a)); const y = V.cross(n, x), sd = Math.random(), o = V.mad(p, n, .008 + Math.random() * .012), A = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) A.push(...V.add(o, V.add(V.mul(x, i * s), V.mul(y, j * s))), ...n, i * .5 + .5, j * .5 + .5, 23, sd, 0, 0, .95);
    gl.bindBuffer(gl.ARRAY_BUFFER, d.vb); gl.bufferSubData(gl.ARRAY_BUFFER, d.i * 4 * STRIDE * 4, new Float32Array(A)); d.i = (d.i + 1) % d.q; d.n = Math.min(d.n + 1, d.q);
  }
  clearSplats() { this.splats.i = this.splats.n = 0; }
  genTextures(sz) {
    const gl = this.gl, mk = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(sz) + 1, gl.RGBA8, sz, sz, TEXGEN.length); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
    this.tA = mk(); this.tB = mk(); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, sz, sz); gl.bindVertexArray(this.empty); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    TEXGEN.forEach((body, l) => {
      const pr = this.prog(FS_VS, `#version 300 es\nprecision highp float;in vec2 u;layout(location=0) out vec4 A;layout(location=1) out vec4 B;${GLSL_NOISE}\nvoid sf(vec2 u,out vec3 c,out float r,out float h,out float m){m=0.;${body}}\nvoid main(){vec3 c,k;float r,h,m,h1,h2,q,w;sf(u,c,r,h,m);float e=1./${sz}.;sf(u+vec2(e,0),k,q,h1,w);sf(u+vec2(0,e),k,q,h2,w);vec2 n=vec2(h-h1,h-h2)*5.5;n/=sqrt(1.+dot(n,n));A=vec4(sqrt(clamp(c,0.,1.)),r);B=vec4(n*.5+.5,clamp(h,0.,1.),m);}`);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tA, 0, l); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, this.tB, 0, l); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.useProgram(pr.p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.deleteProgram(pr.p);
    });
    for (const t of [this.tA, this.tB]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } gl.deleteFramebuffer(fb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  setDecals(canvas) { const gl = this.gl, t = this.tD = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  initShadows() { const gl = this.gl; this.shT = []; this.shF = []; for (let i = 0; i < 2; i++) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 4096, 2048); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); this.shT.push(t); this.shF.push(f); } this.shValid = new Array(NS).fill(false); }
  initParticles() { const gl = this.gl; this.pMax = 1800; this.pd = new Float32Array(this.pMax * 12); this.pv = gl.createVertexArray(); gl.bindVertexArray(this.pv); this.pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferData(gl.ARRAY_BUFFER, this.pd.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); }
  tex(w, h, f, filt) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  target(w, h, depth) { const gl = this.gl, f = gl.createFramebuffer(), c = this.tex(w, h, gl.RGBA16F, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); let z = null; if (depth) { z = this.tex(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z, 0); } return { f, c, z, w, h }; }
  kill(t) { if (!t) return; const gl = this.gl; gl.deleteFramebuffer(t.f); if (t.c) gl.deleteTexture(t.c); if (t.z) gl.deleteTexture(t.z); if (t.rb) t.rb.forEach(r => gl.deleteRenderbuffer(r)); }
  resize() {
    const cw = this.cv.clientWidth || innerWidth || 1280, ch = this.cv.clientHeight || innerHeight || 720, dpr = Math.min(devicePixelRatio || 1, 2); let k = dpr * this.scale; k = Math.min(k, Math.sqrt(3.7e6 / (cw * ch)));
    const w = Math.max(64, Math.round(cw * k)), h = Math.max(64, Math.round(ch * k)); if (this.W === w && this.H === h && this.ms === this.quality) return;
    this.W = w; this.H = h; this.ms = this.quality; this.cv.width = w; this.cv.height = h; const gl = this.gl, F = this.fbs; Object.values(F).flat().forEach(t => this.kill(t));
    F.hdr = this.target(w, h, true); F.ref = this.target(w >> 1, h >> 1, true); F.vol = this.target(w >> 1, h >> 1); F.vol2 = this.target(w >> 1, h >> 1); F.bl = []; for (let i = 1, bw = w >> 1, bh = h >> 1; i <= 6 && bh > 6; i++, bw >>= 1, bh >>= 1) F.bl.push(this.target(bw, bh));
    const s = Math.min(this.quality > 1 ? 4 : this.quality > 0 ? 2 : 1, gl.getParameter(gl.MAX_SAMPLES)); this.msaa = s > 1;
    if (this.msaa) { const f = gl.createFramebuffer(), rc = gl.createRenderbuffer(), rz = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc); gl.bindRenderbuffer(gl.RENDERBUFFER, rz); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rz); F.ms = { f, rb: [rc, rz], w, h }; if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { this.kill(F.ms); F.ms = null; this.msaa = false; } } else F.ms = null;
    if (!F.ms) delete F.ms;
  }
  bind(unit, t, target) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target || gl.TEXTURE_2D, t); }
  drawM(m, u, mat, dyn) { const gl = this.gl; gl.uniformMatrix4fv(u.uM, false, mat); if (u.uDyn) gl.uniform4fv(u.uDyn, dyn || [0, 0, 0, 1]); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }

  // f: {view, proj, eye, spots, points, statics:[mesh], decals, dyn:[{m,mat,rim}], parts:[...], time, ...}
  render(f) {
    this.resize(); const gl = this.gl, F = this.fbs, I = M4.id(), P = this.p;
    // --- shadows ---
    const SM = new Float32Array(NS * 16), SP = new Float32Array(NS * 4), SD = new Float32Array(NS * 4), SC = new Float32Array(NS * 4), VK = new Float32Array(NS);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(P.sh.p); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
    f.spots.forEach((s, i) => {
      const d = V.norm(V.sub(s.to, s.p)), vp = M4.mul(M4.persp(Math.min(s.a * 2 + .04, 2.9), 1, s.near || .5, s.r), M4.look(s.p, s.to, Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0]));
      SM.set(vp, i * 16); SP.set([...s.p, s.r], i * 4); SD.set([...d, Math.cos(s.a)], i * 4); SC.set([s.c[0] * s.i, s.c[1] * s.i, s.c[2] * s.i, Math.cos(s.a * (s.soft || .55))], i * 4); VK[i] = s.vol || 0;
      const x = (i % 4) * 1024, y = (i >> 2) * 1024, stat = fb => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(x, y, 1024, 1024); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(P.sh.u.uVP, false, vp); for (const m of f.statics) this.drawM(m, P.sh.u, I); };
      if (s.dynamic) stat(this.shF[1]);
      else { if (!this.shValid[i]) { stat(this.shF[0]); this.shValid[i] = true; } gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.shF[0]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.shF[1]); gl.blitFramebuffer(x, y, x + 1024, y + 1024, x, y, x + 1024, y + 1024, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF[1]); gl.viewport(x, y, 1024, 1024); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, 1024, 1024); gl.uniformMatrix4fv(P.sh.u.uVP, false, vp); }
      if (s.i > 0) for (const o of f.dyn) { if (o.ns) continue; const c = [o.mat[12], o.mat[13], o.mat[14]]; if (V.dist(c, s.p) > s.r + 2) continue; this.drawM(o.m, P.sh.u, o.mat); }
    });
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.POLYGON_OFFSET_FILL);
    // --- main uniforms ---
    const u = P.main.u; gl.useProgram(P.main.p); this.bind(0, this.tA, gl.TEXTURE_2D_ARRAY); this.bind(1, this.tB, gl.TEXTURE_2D_ARRAY); this.bind(2, this.shT[1]); this.bind(4, this.tD); this.bind(3, this.tD);
    gl.uniform1i(u.tA, 0); gl.uniform1i(u.tB, 1); gl.uniform1i(u.tS, 2); gl.uniform1i(u.tR, 3); gl.uniform1i(u.tD, 4);
    gl.uniformMatrix4fv(u.uSM, false, SM); gl.uniform4fv(u.uSP, SP); gl.uniform4fv(u.uSD, SD); gl.uniform4fv(u.uSC, SC);
    const pts = f.points.filter(p => p.i > .01).sort((a, b) => (V.dist(a.p, f.focus) - a.r) - (V.dist(b.p, f.focus) - b.r)).slice(0, NP), PP = new Float32Array(NP * 4), PC = new Float32Array(NP * 3);
    pts.forEach((p, i) => { PP.set([...p.p, p.r], i * 4); PC.set([p.c[0] * p.i, p.c[1] * p.i, p.c[2] * p.i], i * 3); }); gl.uniform4fv(u.uPP, PP); gl.uniform3fv(u.uPC, PC); gl.uniform1i(u.uNP, pts.length);
    gl.uniform3fv(u.uAmbU, f.ambU); gl.uniform3fv(u.uAmbD, f.ambD); gl.uniform3fv(u.uFog, f.fog); gl.uniform1f(u.uTime, f.time); gl.uniform1f(u.uPent, f.pent);
    const vp = M4.mul(f.proj, f.view); let pn = 0; for (const p of f.parts) { if (pn >= this.pMax) break; this.pd.set(p, pn * 12); pn++; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pd, 0, pn * 12);
    const scene = (VP, eye, refl) => {
      gl.useProgram(P.main.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uEye, eye); gl.uniform1f(u.uRefl, refl ? 1 : 0); gl.clearColor(...f.fog, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); gl.frontFace(refl ? gl.CW : gl.CCW);
      for (const o of f.dyn) this.drawM(o.m, u, o.mat, o.rim); for (const m of f.statics) this.drawM(m, u, I);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE); this.drawM(f.decals, u, I);
      if (this.splats.n && !refl) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); gl.uniformMatrix4fv(u.uM, false, I); gl.bindVertexArray(this.splats.vao); gl.drawElements(gl.TRIANGLES, this.splats.n * 6, gl.UNSIGNED_SHORT, 0); gl.disable(gl.POLYGON_OFFSET_FILL); }
      if (pn) { const q = P.part.u; gl.useProgram(P.part.p); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(q.uVP, false, VP); const vw = f.view; gl.uniform3f(q.uR, vw[0], vw[4], vw[8]); gl.uniform3f(q.uU, vw[1], vw[5], vw[9]); gl.uniform3fv(q.uEye, eye); gl.uniform1f(q.uTime, f.time); gl.bindVertexArray(this.pv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pn); }
      gl.disable(gl.BLEND); gl.depthMask(true); gl.frontFace(gl.CCW);
    };
    if (this.quality > 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, F.ref.f); gl.viewport(0, 0, F.ref.w, F.ref.h); const mir = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); scene(M4.mul(vp, mir), [f.eye[0], -f.eye[1], f.eye[2]], true); }
    this.bind(3, F.ref.c); gl.useProgram(P.main.p); gl.uniform2f(u.uRes, this.W, this.H);
    const T = F.ms || F.hdr; gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, this.W, this.H); scene(vp, f.eye, false);
    if (F.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.hdr.f); gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
    // --- fullscreen passes ---
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.empty);
    const pass = (p, t, set) => { gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : this.W, t ? t.h : this.H); set(p.u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    pass(P.vol, F.vol, q => { this.bind(5, F.hdr.z); gl.uniform1i(q.tZ, 5); gl.uniform1i(q.tS, 2); gl.uniformMatrix4fv(q.uIVP, false, M4.inv(vp)); gl.uniformMatrix4fv(q.uSM, false, SM); gl.uniform4fv(q.uSP, SP); gl.uniform4fv(q.uSD, SD); gl.uniform4fv(q.uSC, SC); gl.uniform1fv(q.uVolK, VK); gl.uniform3fv(q.uEye, f.eye); gl.uniform1f(q.uTime, f.time); gl.uniform1i(q.uSteps, [14, 22, 32][this.quality]); });
    const blur = (a, b, dx, dy) => pass(P.blur, b, q => { this.bind(5, a.c); gl.uniform1i(q.tX, 5); gl.uniform2f(q.uD, dx / a.w, dy / a.h); }); blur(F.vol, F.vol2, 1.3, 0); blur(F.vol2, F.vol, 0, 1.3);
    F.bl.forEach((t, i) => { const s = i ? F.bl[i - 1] : F.hdr; pass(P.down, t, q => { this.bind(5, s.c); this.bind(6, F.vol.c); gl.uniform1i(q.tX, 5); gl.uniform1i(q.tV, 6); gl.uniform2f(q.uD, .5 / s.w, .5 / s.h); gl.uniform1f(q.uFirst, i ? 0 : 1); }); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = F.bl.length - 1; i > 0; i--) pass(P.up, F.bl[i - 1], q => { const s = F.bl[i]; this.bind(5, s.c); gl.uniform1i(q.tX, 5); gl.uniform2f(q.uD, 1 / s.w, 1 / s.h); }); gl.disable(gl.BLEND);
    pass(P.comp, null, q => { this.bind(5, F.hdr.c); this.bind(6, F.vol.c); this.bind(7, F.bl[0].c); gl.uniform1i(q.tX, 5); gl.uniform1i(q.tV, 6); gl.uniform1i(q.tB, 7); gl.uniform2f(q.uRes, this.W, this.H); gl.uniform1f(q.uTime, f.time % 1000); for (const k of ['Expo', 'Hurt', 'Flash', 'Fade', 'Poss', 'Film', 'Cue', 'Ab']) gl.uniform1f(q['u' + k], f[k.toLowerCase()] || 0); });
  }
}

// ---------- decal atlas painted on a 2D canvas ----------
function paintDecals() {
  const S0 = 512, c = document.createElement('canvas'); c.width = c.height = S0 * 4; const g = c.getContext('2d'), R = rng(77);
  const bloodText = (cell, lines, size) => { const [x, y, w, h] = cell.map(v => v * S0); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((ln, i) => { g.font = `${size}px Anton, Impact, sans-serif`; let W0 = 0; for (const ch of ln) W0 += g.measureText(ch).width + 6; let px = x + w / 2 - W0 / 2; const yy = y + h * .42 + (i - (lines.length - 1) / 2) * size * 1.06;
      for (const ch of ln) { const cw = g.measureText(ch).width; g.save(); g.translate(px + cw / 2, yy + (R() - .5) * size * .09); g.rotate((R() - .5) * .13); g.scale(1, .92 + R() * .2); for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(${150 + R() * 40 | 0},${R() * 14 | 0},${R() * 12 | 0},.55)`; g.fillText(ch, (R() - .5) * 9, (R() - .5) * 9); } g.restore();
        if (ch !== ' ') for (let k = 0; k < 2 + R() * 3; k++) { const dx = px + R() * cw, l = size * (.2 + R() * 1.1), dw = 2.5 + R() * 6; const gr = g.createLinearGradient(0, yy, 0, yy + size * .35 + l); gr.addColorStop(0, 'rgba(150,6,6,0)'); gr.addColorStop(.3, 'rgba(140,5,5,.9)'); gr.addColorStop(1, 'rgba(95,2,2,.95)'); g.fillStyle = gr; g.fillRect(dx, yy + size * .1, dw, size * .25 + l); g.beginPath(); g.arc(dx + dw / 2, yy + size * .35 + l, dw * .85, 0, 7); g.fill(); } px += cw + 6; } });
    g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(0,0,0,${R() * .7})`; g.fillRect(x + R() * w, y + R() * h, R() * 14, 1 + R() * 3); } g.restore(); };
  bloodText(ATLAS.noexit, ['NO EXIT'], 250); bloodText(ATLAS.sees, ['HE HEARS', 'WHEELS'], 190); bloodText(ATLAS.rot, ['SKATE OR ROT'], 200); bloodText(ATLAS.minutes, ['TWO MINUTES', 'TO LIVE'], 175);
  { const [x, y] = ATLAS.pent.map(v => v * S0), m = S0; g.save(); g.translate(x + m, y + m); g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.lineCap = 'round'; const L = (w, a, f) => { for (let k = 0; k < 3; k++) { g.globalAlpha = a; g.lineWidth = w * (.6 + R() * .6); g.beginPath(); f((R() - .5) * 5); g.stroke(); } }; g.shadowBlur = 26;
    L(13, .7, j => g.arc(j, j, m * .86, 0, TAU)); L(6, .6, j => g.arc(j, j, m * .72, 0, TAU)); L(12, .7, j => { for (let k = 0; k <= 5; k++) { const a = Math.PI / 2 + k * TAU * 2 / 5; g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * m * .72 + j, Math.sin(a) * m * .72 + j); } });
    g.globalAlpha = .85; g.fillStyle = '#fff'; g.font = `${m * .1}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const ru = 'ᚦᛟᚱᚾᛞᛖᚨᛏᚺᛊᚲᚨᛏᛖ'; for (let k = 0; k < ru.length; k++) { g.save(); g.rotate(k / ru.length * TAU); g.fillText(ru[k], 0, -m * .79); g.restore(); } g.restore(); }
  const paper = (cell, f) => { const [x, y] = cell.map(v => v * S0); g.save(); g.translate(x + S0 / 2, y + S0 / 2); g.rotate((R() - .5) * .06); g.fillStyle = '#a39674'; g.beginPath(); g.moveTo(-190, -235); for (let i = 0; i <= 20; i++) g.lineTo(-190 + 19 * i, -235 + R() * 7); for (let i = 0; i <= 20; i++) g.lineTo(190 - R() * 6, -235 + i * 23.5); for (let i = 20; i >= 0; i--) g.lineTo(-190 + 19 * i, 235 - R() * (i < 7 ? 55 : 9)); g.fill(); g.textAlign = 'center'; g.fillStyle = '#1b1410'; f(); for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(50,30,14,${R() * .14})`; g.beginPath(); g.arc((R() - .5) * 380, (R() - .5) * 470, R() * 26, 0, 7); g.fill(); } g.fillStyle = 'rgba(100,4,4,.85)'; for (let k = 0; k < 26; k++) { g.beginPath(); const a = R() * TAU, q = R() * R() * 170; g.arc(90 + Math.cos(a) * q, 120 + Math.sin(a) * q, 1 + R() * 9, 0, 7); g.fill(); } g.restore(); };
  const A = s => g.font = `${s}px Anton, Impact, sans-serif`, E = s => g.font = `${s}px "Special Elite", monospace`;
  paper(ATLAS.p1, () => { A(92); g.fillText('MISSING', 0, -140); g.fillStyle = '#2a211a'; g.fillRect(-105, -115, 210, 190); g.fillStyle = '#7d7055'; g.beginPath(); g.ellipse(0, -38, 44, 56, 0, 0, 7); g.fill(); g.fillRect(-72, 20, 144, 55); g.fillStyle = '#140d0a'; g.beginPath(); g.arc(-17, -42, 11, 0, 7); g.arc(17, -42, 11, 0, 7); g.fill(); g.fillStyle = '#1b1410'; E(27); g.fillText('LAST SEEN SKATING', 0, 118); g.fillText('HERE. ALONE.', 0, 152); E(21); g.fillText('BOARD WAS RETURNED', 0, 190); });
  paper(ATLAS.p2, () => { A(66); g.fillText('SAFETY', 0, -160); g.fillText('RECORD', 0, -90); E(26); g.fillText('THIS PLANT HAS GONE', 0, -40); A(180); g.fillStyle = '#6d0a08'; g.fillText('0', 0, 135); g.fillStyle = '#1b1410'; E(26); g.fillText('DAYS WITHOUT INCIDENT', 0, 185); });
  paper(ATLAS.p3, () => { A(58); g.fillText('NO', 0, -165); A(74); g.fillText('SKATEBOARDING', 0, -85); g.fillRect(-150, -62, 300, 5); E(25); ['VIOLATORS WILL BE', 'PROCESSED WITH', 'THE MORNING HOGS', '', '- MGMT., 1931'].forEach((t, i) => g.fillText(t, 0, -15 + i * 38)); });
  { const [x, y] = ATLAS.hand.map(v => v * S0); g.save(); g.translate(x + S0 / 2, y + 210); g.fillStyle = 'rgba(125,4,4,.9)'; const E2 = (cx, cy, rx, ry, a) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, a, 0, 7); g.fill(); }; E2(0, 30, 62, 66, 0); [[-62, -40, -.35], [-26, -76, -.1], [14, -80, .06], [52, -58, .25]].forEach(([a, b, r]) => { E2(a, b, 16, 46, r); }); E2(80, 20, 16, 40, 1); for (let k = 0; k < 9; k++) { const dx = -55 + k * 14; g.fillRect(dx, 50, 3 + R() * 7, 60 + R() * 170); } g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(0,0,0,${R() * .8})`; g.fillRect((R() - .5) * 260, (R() - .5) * 400, R() * 16, 2); } g.restore(); }
  return c;
}
