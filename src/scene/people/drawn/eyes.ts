/** 眼睛和眉毛：睫毛、眼皮都是一條線，靠再近也不會糊，也能慢慢閉起來 */
export const EYES = `
vec3 eye(vec3 skin,vec2 p,float side){
	vec2 q=(p-vec2(0.375,0.925))/0.215;
	float t=(q.x+1.0)*0.5,k=clamp(t,0.0,1.0),line=mix(-0.22,0.10,t);
	float shut=clamp(max(BLINK,LAUGH),0.0,1.0);
	float seam=mix(-0.42+0.10*q.x*q.x+0.10*q.x,0.10-0.42*q.x*q.x,LAUGH);
	float arch=1.78*pow(k,0.52)*pow(1.0-k,0.60);
	float up=line+arch*(1.0+0.16*SURPRISE)-0.22*ANGRY*(1.0-k)-0.16*WORRY*k;
	float low=line-1.44*pow(k,0.60)*pow(1.0-k,0.48)+0.30*SMILE*(1.0-q.x*q.x)*0.6;
	up=mix(up,seam,shut);
	low=mix(low,seam,shut);
	float open=max(max(q.y-up,low-q.y),abs(q.x)-1.0);
	vec2 g=vec2(gaze.x*side,gaze.y),e=q-vec2(-0.03,0.0)-g*vec2(0.55,0.5);
	float size=1.0-0.14*SURPRISE;
	vec2 R=vec2(0.60,0.78)*size;
	vec3 ball=rgb(vec3(0.985,0.985,0.99));
	float rim=oval(e,R);
	float h=e.y/R.y;
	vec3 iris=mix(rgb(vec3(0.93,0.62,0.27)),rgb(vec3(0.60,0.31,0.15)),smoothstep(-0.75,0.15,h));
	iris=mix(iris,rgb(vec3(0.28,0.13,0.09)),smoothstep(0.05,0.75,h));
	iris=mix(iris,rgb(vec3(1.0,0.80,0.45)),cov(oval(e-vec2(0.0,-0.40)*size,vec2(0.34,0.17)*size))*0.55);
	iris=mix(iris,rgb(vec3(0.17,0.07,0.06)),smoothstep(-0.085,-0.055,rim));
	iris=mix(iris,rgb(vec3(0.14,0.055,0.05)),cov(oval(e-vec2(0.0,0.03),vec2(0.20,0.27)*size)));
	ball=mix(ball,iris,cov(rim));
	ball*=mix(vec3(1.0),vec3(0.62,0.55,0.66),1.0-smoothstep(0.20,0.24,up-q.y));
	vec2 f=vec2(e.x*side,e.y);
	float glint=max(cov(oval(f-vec2(-0.20,0.27),vec2(0.150,0.175))),cov(length(f-vec2(0.22,-0.34))-0.075));
	ball=mix(ball,vec3(1.15),glint);
	vec3 c=mix(skin,ball,cov(open)*smoothstep(0.98,0.80,shut));
	float under=cov(abs(q.y-low)-0.022)*step(abs(q.x),1.0)*smoothstep(-0.5,0.8,q.x);
	c=mix(c,rgb(vec3(0.42,0.22,0.20)),under*(1.0-shut)*0.85);
	float wing=0.10+(q.x-1.0)*0.55,top=q.x>1.0?mix(wing,seam-(q.x-1.0)*0.5,shut):up;
	float thick=(0.06+0.29*smoothstep(-1.0,0.65,q.x))*(1.0-smoothstep(0.95,1.32,q.x))*mix(1.0,0.55,shut);
	float base=q.x>1.0?top-0.16*(1.32-q.x)/0.32*(1.0-shut):top-0.02;
	float lash=max(max(q.y-top-thick,base-q.y),max(-1.04-q.x,q.x-1.32));
	float tuft=max(max(q.y-(top+thick+0.17*smoothstep(0.55,0.95,q.x)*(1.0-smoothstep(0.95,1.05,q.x))),top-q.y),max(0.5-q.x,q.x-1.05));
	c=mix(c,rgb(vec3(0.19,0.09,0.09)),max(cov(lash),cov(tuft)*(1.0-shut)));
	float crease=up+0.40-0.10*q.x*q.x;
	c=mix(c,rgb(vec3(0.72,0.42,0.36)),cov(abs(q.y-crease)-0.016)*smoothstep(-0.80,-0.3,q.x)*smoothstep(1.0,0.75,q.x)*(1.0-shut)*0.8);
	vec2 b=(p-vec2(0.385,1.30+0.05*SURPRISE+0.03*LAUGH-0.03*ANGRY))/0.205;
	float s=clamp((b.x+1.1)/2.2,0.0,1.0),brow=0.22*sin(s*2.4+0.35)-0.10+ANGRY*(s-0.7)*0.55+WORRY*(0.55-s)*0.62;
	float wide=(0.085*smoothstep(0.0,0.12,s)*(1.0-0.75*s));
	c=mix(c,rgb(vec3(0.36,0.20,0.15)),cov(max(abs(b.y-brow)-wide,abs(b.x)-1.1)));
	return c;
}
`;
