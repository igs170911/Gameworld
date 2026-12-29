import { EYES } from './eyes';

/** 臉上會動的地方，順序跟 shader 裡的一樣 */
export const MOODS = [
  'blink',
  'laugh',
  'surprise',
  'worry',
  'angry',
  'smile',
  'aa',
  'oh',
  'ee',
] as const;

const TOOLS = `
#define BLINK mood[0]
#define LAUGH mood[1]
#define SURPRISE mood[2]
#define WORRY mood[3]
#define ANGRY mood[4]
#define SMILE mood[5]
#define AA mood[6]
#define OH mood[7]
#define EE mood[8]
uniform float mood[9];
uniform vec2 gaze;
float cov(float d){return clamp(0.5-d/max(fwidth(d),1.0e-5),0.0,1.0);
}
float oval(vec2 p,vec2 s){float k=length(p/s);
	return k<0.01?-min(s.x,s.y):k*(k-1.0)/length(p/(s*s));
}
vec3 rgb(vec3 c){return pow(c,vec3(2.2));
}`;

const MOUTH = `
vec3 mouth(vec3 c,vec2 p){
	float talk=clamp(AA+OH+EE+LAUGH+SURPRISE*0.6,0.0,1.0);
	float w=0.125+0.045*SMILE+0.075*LAUGH+0.05*EE-0.045*OH-0.02*SURPRISE-0.02*WORRY;
	vec2 q=vec2(p.x/w,p.y-0.335);
	float x2=q.x*q.x;
	float bend=0.012+0.045*SMILE+0.055*LAUGH-0.035*ANGRY-0.03*WORRY;
	float line=bend*(x2-0.35)+0.006*cos(q.x*5.0);
	float o=0.15*AA+0.12*OH+0.06*EE+0.17*LAUGH+0.06*SURPRISE,r=sqrt(max(0.0,1.0-x2));
	float top=line+o*0.22*r*(1.0-LAUGH),bot=line-o*0.80*r;
	float hole=max(max(q.y-top,bot-q.y),(abs(q.x)-1.0)*w);
	vec3 in1=rgb(vec3(0.48,0.15,0.16));
	in1=mix(in1,rgb(vec3(0.90,0.47,0.45)),cov(oval(vec2(p.x,q.y-bot),vec2(w*0.62,o*0.34+0.001))));
	in1=mix(in1,vec3(0.95),cov(top-o*0.20-q.y)*step(0.05,o)*step(abs(q.x),0.86));
	c=mix(c,in1,cov(hole)*smoothstep(0.0,0.03,o));
	float ink=max(min(abs(q.y-top),mix(1.0,abs(q.y-bot),step(0.01,o)))-0.0085*(1.0-0.5*x2),(abs(q.x)-1.0)*w);
	return mix(c,rgb(vec3(0.45,0.20,0.18)),cov(ink)*0.95);
}`;

const FACE = `
vec3 face(vec3 c,vec2 uv){
	if(uv.y>3.0)return c;
	vec2 p=vec2(abs(uv.x),uv.y);
	float side=sign(uv.x);
	c=mix(c,rgb(vec3(0.98,0.62,0.55)),0.34*exp(-pow(length((p-vec2(0.475,0.60))/vec2(0.17,0.085)),2.0)*1.3)*(1.0+0.8*LAUGH));
	c=eye(c,p,side);
	c=mix(c,rgb(vec3(0.86,0.50,0.43)),cov(oval(uv-vec2(-0.012,0.605),vec2(0.030,0.016)))*0.75);
	return mouth(c,uv);
}`;

/** 五官用算的，不用貼圖：`face(膚色, uv)` 傳回畫好的顏色，uv 是從正面看過去的位置，下巴是 0 */
export const FEATURES = `${TOOLS}\n${EYES}\n${MOUTH}\n${FACE}`;
