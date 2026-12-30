import { LAMPS } from './lamps';

/** 雨天傍晚用的著色器片段：天色暗下來、路燈亮、地濕 */
export const DUSK_UNIFORMS = `
uniform float dusk;
uniform vec3 lamps[${LAMPS.length}];
uniform vec3 beamAt;
uniform vec3 beamTo;
const vec3 LAMPLIGHT = vec3(1.0, 0.63, 0.3) * 3.4;

/** 每盞路燈照到這裡多少；燈罩只讓光往下 */
vec3 lampsOn(vec3 at, vec3 facing) {
  float sum = 0.0;
  for (int i = 0; i < ${LAMPS.length}; i++) {
    vec3 to = lamps[i] - at;
    float far = length(to);
    to /= far;
    // 燈泡就在旁邊的時候不要亮到全白
    // 掛得低的小燈泡照不遠，路燈才照得到對面
    float reach = mix(260.0, 1500.0, smoothstep(16.0, 40.0, lamps[i].y));
    float glare = mix(0.3, 1.0, smoothstep(6.0, 34.0, far));
    sum += glare * max(dot(facing, to), 0.0) * smoothstep(0.05, 0.45, to.y) / (1.0 + far * far / reach);
  }
  vec3 back = beamAt - at;
  float way = length(back);
  back /= way;
  float cone = smoothstep(0.82, 0.99, dot(-back, beamTo));
  float lit = cone * (max(dot(facing, back), 0.0) + 0.04) / (1.0 + way * way / 5000.0);
  return LAMPLIGHT * sum + vec3(1.0, 0.95, 0.82) * lit * 5.0;
}

/** 白天算好的光裡，扣掉太陽，剩下看得到多少天空 */
float openSky(vec3 lit) {
  return clamp(lit.b * 1.75 - lit.r * 0.945, 0.08, 1.1);
}

const vec3 GLOOM = vec3(0.105, 0.14, 0.215);
`;

/** 屋裡有沒有開燈、燈是什麼顏色：同一片窗戶要一樣 */
export const WINDOWS = `
  float who = fract(sin(dot(floor(vRoom.xz * 0.31) + vRoom.y * 0.07, vec2(12.9898, 78.233))) * 43758.5453);
  float home = step(0.52, who) * dusk;
  vec3 bulb = mix(vec3(1.0, 0.62, 0.28), vec3(0.8, 0.95, 1.0), step(0.86, who));
  // 燈在天花板，越往下越暗；窗簾一塊一塊的
  float high = smoothstep(-6.0, 22.0, abs(vWorld.y - vRoom.y));
  float cloth = 0.65 + 0.35 * smoothstep(-0.4, 0.4, sin((vWorld.x + vWorld.z) * 0.55 + who * 40.0));
  color.rgb += bulb * home * pane * cloth * (0.16 + high * 0.3) * (0.6 + who * 0.7);`;

/** 地上的水：漣漪、水窪、倒影 */
export const WET_UNIFORMS = `
uniform sampler2D mirror;
uniform mat4 mirrorMatrix;
uniform float mirrored;
uniform float time;

float grainy(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f *= f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(cell, vec2(1.0, 57.0))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}

/** 一格一個雨滴，打下來散開一圈 */
vec2 ring(vec2 p, float shift) {
  vec2 cell = floor(p);
  float luck = fract(sin(dot(cell, vec2(127.1, 311.7)) + shift) * 43758.5453);
  float age = fract(time * 1.3 + luck);
  vec2 off = fract(p) - 0.5 - (vec2(luck, fract(luck * 7.3)) - 0.5) * 0.4;
  float far = length(off);
  float wave = sin((far - age * 0.45) * 60.0) * smoothstep(0.07, 0.0, abs(far - age * 0.45));
  return off / max(far, 0.01) * wave * (1.0 - age);
}

/** 畫不動倒影的裝置：路燈在濕地上拉長的光 */
vec3 streaks(vec3 at, vec3 bounce) {
  float sum = 0.0;
  for (int i = 0; i < ${LAMPS.length}; i++) {
    vec3 to = lamps[i] - at;
    float far = length(to);
    float line = max(dot(normalize(bounce.xz), normalize(to.xz)), 0.0);
    float level = abs(bounce.y - to.y / far);
    sum += pow(line, 500.0) * smoothstep(0.3, 0.0, level) / (1.0 + far / 160.0);
  }
  return LAMPLIGHT * sum;
}

vec3 mirroredAt(vec2 at, float blur) {
  vec3 seen = textureLod(mirror, at, blur).rgb * 0.36;
  seen += textureLod(mirror, at + vec2(0.0, 0.012) * blur, blur).rgb * 0.22;
  seen += textureLod(mirror, at - vec2(0.0, 0.012) * blur, blur).rgb * 0.22;
  seen += textureLod(mirror, at + vec2(0.0, 0.03) * blur, blur + 0.6).rgb * 0.1;
  seen += textureLod(mirror, at - vec2(0.0, 0.03) * blur, blur + 0.6).rgb * 0.1;
  return seen;
}
`;

export const WET = `
  float pool = smoothstep(0.46, 0.62, grainy(vWorld.xz * 0.028) * 0.72 + grainy(vWorld.xz * 0.11) * 0.28);
  pool *= dusk;
  float close = smoothstep(260.0, 40.0, distance(cameraPosition, vWorld));
  vec2 drops = (ring(vWorld.xz * 0.23, 0.0) + ring(vWorld.xz * 0.31 + 7.3, 4.0)) * close * (0.25 + pool);
  vec3 seer = normalize(cameraPosition - vWorld);
  float slant = 0.03 + 0.97 * pow(1.0 - clamp(seer.y, 0.0, 1.0), 4.0);
  color.rgb *= mix(1.0, mix(0.62, 0.42, pool), dusk);
  vec4 spot = mirrorMatrix * vec4(vWorld, 1.0);
  float rough = mix(2.6, 0.6, pool);
  float bumpy = (grainy(vWorld.xz * 1.7) - 0.5) * (1.0 - pool) * 0.02;
  vec3 seen = mirrored > 0.5
    ? mirroredAt(spot.xy / spot.w + drops * 0.02 + bumpy, rough)
    : GLOOM * 0.45 + streaks(vWorld, reflect(-seer, normalize(vec3(drops.x * 0.05, 1.0, drops.y * 0.05))));
  color.rgb += seen * slant * mix(0.42, 0.95, pool) * dusk;`;
