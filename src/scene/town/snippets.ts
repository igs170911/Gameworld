/** 同一個樣子畫很多份：樹、稻子 */
export const COPIES = `
#ifdef USE_INSTANCING
  vWorld = (instanceMatrix * vec4(position, 1.0)).xyz;
#endif
#ifdef USE_INSTANCING_COLOR
  vTint *= instanceColor;
#endif`;

/** 同一張圖重複鋪會看得出格子：混一層放大的自己，遠看就有深有淺 */
export const VARIED = `
  vec3 average = textureLod(picture, vPicture, 12.0).rgb;
  vec3 broad = texture2D(picture, vPicture * 0.137 + 0.31).rgb / max(average, 0.01);
  color.rgb *= mix(vec3(1.0), broad, 0.5);`;

export const CUTOUT = `
  float width = max(fwidth(color.a), 0.0001);
  color.a = clamp((color.a - 0.42) / width + 0.5, 0.0, 1.0);
  if (color.a < 0.03) discard;`;
