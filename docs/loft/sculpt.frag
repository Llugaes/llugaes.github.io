#version 300 es
precision highp float;
uniform vec3 j[34],axis[3];
uniform vec4 expression;
uniform vec4 camera;
uniform vec2 origin;
out vec4 pixel;
const vec3 fur=vec3(.846,.832,.838);
const vec3 milk=vec3(1.,.975,.919);
const vec3 stripe=vec3(.355,.339,.381);
const vec3 ink=vec3(.109,.076,.121);
const vec3 shell=vec3(1.,.534,.52);
float sq(float a){return a*a;}
float sat(float a){return clamp(a,0.,1.);}
float inside(float d){return 1.-smoothstep(-.006,.006,d);}
float line(vec3 a,vec3 b,vec3 p){return sat(dot(p-a,b-a)/max(.000001,dot(b-a,b-a)));}
float cap(vec3 p,vec3 a,vec3 b,float ra,float rb) {
  float t=line(a,b,p);return length(p-mix(a,b,t))-mix(ra,rb,t);
}
float oval(vec3 p,vec3 r){return (length(p/r)-1.)*min(r.x,min(r.y,r.z));}
float join(float a,float b,float k){float v=max(0.,k-abs(a-b));return min(a,b)-v*v*.25/k;}
vec3 headSpace(vec3 p) {vec3 a=p-j[0];return vec3(dot(a,axis[0]),dot(a,axis[1]),dot(a,axis[2]));}
vec3 earSpace(vec3 q) {
  q.x=abs(q.x);
  q.x-=.284+.333*q.y+.088*expression.z;
  q.z+=.043+.058*q.y-.113*q.x;
  q.y+=.068*expression.z;
  return q;
}
float skull(vec3 q) {
  // Full cheeks, a compact muzzle and two tapered triangular ears.
  float d=oval(q,vec3(.578,.476,.494));
  q.x=abs(q.x);
  d=join(d,oval(q-vec3(.252,-.117,.098),vec3(.333,.309,.382)),.105);
  d=join(d,oval(q-vec3(.07,-.156,.366),vec3(.19,.182,.178)),.059);
  vec3 e=earSpace(q);
  float height=clamp(e.y,.182,.649);
  float size=.046+.525*(.649-height);
  float ears=(length(vec3(e.x,e.y-height,e.z*1.52))-size)*.68;
  return join(d,ears,.043);
}
float limb(vec3 p, int k, bool hind) {
  float l=cap(p,j[k],j[k+1],hind?.233:.169,hind?.19:.125);
  l=join(l,cap(p,j[k+1],j[k+2],hind?.148:.123,.103),.054);
  l=join(l,cap(p,j[k+2],j[k+3],.102,.112),.038);
  return join(l,length(p-j[k+3])-(hind?.135:.149),.021);
}
float torso(vec3 p){
  float c=cap(p,j[1],j[2],.334,.327);
  c=join(c,cap(p,j[2],j[3],.329,.363),.075);
  return join(c,cap(p,j[0],j[1],.292,.29),.105);
}
vec2 tail(vec3 p) {
  vec2 v=vec2(10.,0.);
  for(int q=20;q<31;q++) {
    float s=line(j[q],j[q+1],p), t=(float(q-20)+s)/11.;
    float d=length(p-mix(j[q],j[q+1],s))-(.099-.030*t+.014*sin(3.14*t));
    if(d<v.x)v=vec2(d,t);
  }
  return v;
}
float sdf(vec3 p){
  float b=torso(p);
  for(int l=4;l<20;l+=4) b=join(b,limb(p,l,l>=12),.066);
  b=join(b,tail(p).x,.025);
  return join(b,skull(headSpace(p)),.018);
}
float streak(float l,float w) {return 1.-smoothstep(w-.012,w+.012,abs(l));}
vec3 kitten(vec3 q) {
  float side=sign(q.x);
  q.x=abs(q.x);
  float fringe=smoothstep(.095,.385,q.y);
  float cap=smoothstep(.225,.47,q.y+.39*q.x-.145*q.z);
  vec3 base=mix(milk,fur,cap);
  base=mix(base,fur,smoothstep(.31,.53,q.x-.03*q.y)*.86);
  base=mix(base,fur,1.-smoothstep(-.09,.07,q.z));
  float brow=q.y-.13+.34*min(.0,q.z);
  float mainMark=streak(q.x,.006+.083*smoothstep(0.,.265,brow))*smoothstep(-.019,.03,brow);
  float mark=streak(q.x-.103-.23*(q.y-.16),.003+.068*smoothstep(.15,.39,q.y))*smoothstep(.13,.205,q.y);
  float third=streak(q.x-.253-.285*(q.y-.207),.045)*smoothstep(.192,.341,q.y);
  float cheek1=streak(q.y+.081-.284*(q.x-.325),.039)*smoothstep(.346,.55,q.x);
  float cheek2=streak(q.y+.189+.062*(q.x-.32),.037)*smoothstep(.34,.59,q.x);
  float cheek3=streak(q.y+.251+.216*(q.x-.32),.023)*smoothstep(.396,.518,q.x);
  float marks=max(max(mainMark,max(mark,third)),max(cheek1,max(cheek2,cheek3))*smoothstep(-.28,.175,q.z));
  base=mix(base,stripe,marks*.956);
  vec3 e=earSpace(q);
  float ear=smoothstep(.31,.438,e.y);
  if(ear>.0){
    float bowl=inside(length(vec2(e.x*.971,e.y-clamp(e.y,.31,.601)))-.023-.473*(.602-clamp(e.y,.31,.601)));
    bowl*=smoothstep(-.013,.044,e.z);
    vec3 ec=mix(stripe,fur,.59);
    ec=mix(ec,milk,smoothstep(-.04,.1,e.z));
    ec=mix(ec,mix(vec3(.714,.278,.352),shell,smoothstep(.3,.63,e.y)),bowl);
    base=mix(base,ec,ear);
  }
  if(q.z<.185)return base;
  float lid=expression.x;
  float blink=1.-lid;
  vec2 eye=vec2(q.x-.244,q.y+.025);
  vec2 pos=eye/vec2(.143,.158*max(.017,blink));
  base=mix(base,vec3(1.,.55,.515),.43*exp(-125.*sq((q.x-.344)*.78)-350.*sq(q.y+.168)));
  if(lid<.91){
    float len=length(pos);
    float lit=sat(.54-.59*pos.y);
    vec3 iris=mix(vec3(.317,.151,.134),vec3(1.,.734,.261),lit*lit);
    iris=mix(iris,ink,smoothstep(.75,.896,len));
    iris=mix(iris,vec3(.089,.064,.088),inside(length((pos-vec2(-.08,.197)) * vec2(1.13,1.))-.695));
    iris=mix(iris,vec3(1.),inside(length(pos-vec2(-.302*side,.399))-.207));
    iris=mix(iris,vec3(1.,.875,.6),inside(length(pos-vec2(.225*side,-.579))-.11)*.84);
    base=mix(base,iris,1.-smoothstep(.96,1.025,len));
  }
  float closed=inside(abs(eye.y+.024-.027*cos(24.*eye.x))-.017)*inside(abs(eye.x)-.109);
  base=mix(base,ink,closed*smoothstep(.79,.937,lid));
  if(q.z>.4) {
    vec2 s=vec2(q.x,q.y+.129);
    float nose=length(vec2(s.x*(1.-5.*s.y),s.y*1.56));
    base=mix(base,ink,inside(nose-.061));
    base=mix(base,vec3(.922,.36,.365),inside(nose-.049));
    float lip=abs(length(vec2(q.x-.059,q.y+.157))-.059);
    base=mix(base,ink,inside(lip-.013)*inside(q.y+.176));
    base=mix(base,ink,inside(abs(q.y+.161)-.037)*inside(q.x-.011));
    if(expression.y>.05) {
      float o=length(vec2(q.x/.071,(q.y+.203)/(.126*expression.y)));
      base=mix(base,mix(vec3(.955,.405,.435),vec3(.3,.059,.126),smoothstep(-.284,-.228,q.y)),
         (1.-smoothstep(.92,1.,o))*inside(q.y+.201));
    }
  }
  return base;
}
vec3 pelt(vec3 p) {
  vec3 q=headSpace(p);
  float h=skull(q);
  if(h<.0028)return kitten(q);
  vec2 u=tail(p);
  if(u.x<.003) {
    float band=1.-smoothstep(.16,.255,abs(fract(3.85*u.y+.11)-.5));
    return mix(fur,stripe,max(band,smoothstep(.898,.928,u.y)));
  }
  float d=torso(p);
  for(int k=4;k<20;k+=4) {
    if(limb(p,k,k>=12)<min(.008,d)) {
      float v=distance(p,j[k+3]);
      vec3 col=mix(milk,fur,smoothstep(.232,.438,v));
      if(k<=8 && j[k+3].y>.86 && v<.155){
        vec3 q=p-j[k+3];
        vec3 f=normalize(j[k+3]-j[k+2]);
        vec3 u=normalize(cross(f,vec3(0,1,0)));
        vec2 tip=vec2(dot(q,u),dot(q,cross(u,f)));
        float pad=inside(length((tip+vec2(0,.026))*vec2(.78,1.))-.048);
        pad=max(pad,inside(length(vec2(abs(tip.x)-.061,tip.y-.042))-.022));
        pad=max(pad,inside(length(tip-vec2(0,.071))-.021));
        return mix(col,shell,pad*smoothstep(.061,.105,dot(q,f)));
      }
      float hoop=max(streak(v-.324,.028),streak(v-.465,.026));
      return mix(col,stripe,hoop*.72);
    }
  }
  float s=line(j[1],j[3],p);
  vec3 mid=mix(j[1],j[3],s);
  float up=smoothstep(-.135,.256,p.y-mid.y);
  vec3 body=mix(milk,fur,smoothstep(-.244,.096,p.y-mid.y));
  float band=1.-smoothstep(.065+.125*up,.113+.125*up,abs(fract(3.57*s+.39*up)-.5));
  return mix(body,stripe,.93*band*smoothstep(-.098,.059,p.y-mid.y));
}
vec3 normal(vec3 p) {
  const vec2 s=vec2(.004,-.004);
  return normalize(s.xyy*sdf(p+s.xyy)+s.yyx*sdf(p+s.yyx)+s.yxy*sdf(p+s.yxy)+s.xxx*sdf(p+s.xxx));
}
void main(){
  vec2 uv=(gl_FragCoord.xy-origin)/camera.w-.5;
  vec3 dir=vec3(0.,-sin(camera.y),-cos(camera.y));
  vec3 ro=vec3(uv.x*camera.x,camera.z,0.)+vec3(0.,cos(camera.y),-sin(camera.y))*uv.y*camera.x-dir*3.1;
  float t=1.08;
  vec3 p;
  for(int i=0;i<64;i++) {
    p=ro+t*dir;
    float dist=sdf(p);
    if(dist<.0011||t>5.37)break;
    t+=dist*.976;
  }
  if(t>5.37||sdf(p)>.003){pixel=vec4(0);return;}
  vec3 n=normal(p);
  float sun=dot(n,vec3(-.482,.718,.489));
  float ao=1.-.35*sat(1.-sdf(p+n*.115)/.115)-.24*sat(1.-sdf(p+n*.38)/.38);
  vec3 lighting=mix(vec3(.712,.692,.776),vec3(1.068,1.033,1.020),smoothstep(-.53,.93,sun));
  float rim=pow(1.-sat(dot(n,-dir)),3.);
  vec3 coat=pelt(p);
  vec3 light=coat*lighting*ao+vec3(.16,.143,.18)*rim*ao;
  pixel=vec4(light,.145+.825*sat((5.4-t)/4.43));
}
