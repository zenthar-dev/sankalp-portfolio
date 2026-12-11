// WebGL2 GLSL 300 es shaders for textured/instanced 3-band cel shading + rim light,
// inverted-hull outlines, reflective headlight road, wireframe debug, and grayscale billboards.

export const TOON_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat3 uNormalMat;

out vec3 vWorldNormal;
out vec3 vWorldPos;
out vec2 vUv;

void main() {
  vec4 worldPos = uModel * vec4(aPos, 1.0);
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(uNormalMat * aNormal);
  vUv = aUv;
  gl_Position = uViewProj * worldPos;
}
`;

export const TOON_INSTANCED_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 4) in vec4 aInst0;
layout(location = 5) in vec4 aInst1;
layout(location = 6) in vec4 aInst2;
layout(location = 7) in vec4 aInst3;

uniform mat4 uViewProj;

out vec3 vWorldNormal;
out vec3 vWorldPos;
out vec2 vUv;

void main() {
  mat4 instModel = mat4(aInst0, aInst1, aInst2, aInst3);
  vec4 worldPos = instModel * vec4(aPos, 1.0);
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(instModel) * aNormal);
  vUv = aUv;
  gl_Position = uViewProj * worldPos;
}
`;

export const TOON_FRAG = `#version 300 es
precision mediump float;

in vec3 vWorldNormal;
in vec3 vWorldPos;
in vec2 vUv;

uniform vec3 uKeyLightDir;
uniform vec3 uCameraPos;
uniform vec3 uTint;
uniform vec3 uBandHigh;
uniform vec3 uBandMid;
uniform vec3 uBandLow;
uniform vec3 uRimColor;
uniform float uEmissive;
uniform float uUseTexture;
uniform sampler2D uTexture;

out vec4 fragColor;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(uKeyLightDir);
  vec3 V = normalize(uCameraPos - vWorldPos);

  float ndotl = dot(N, L);
  float lit = max(ndotl, 0.0);

  // 3 discrete cel bands normalized relative to WHITE so textured art retains contrast.
  float bandFactor = 0.50;
  if (lit >= 0.60) {
    bandFactor = 1.00;
  } else if (lit >= 0.25) {
    bandFactor = 0.78;
  }

  vec3 tintBase = uBandHigh * uTint;
  vec4 texel = texture(uTexture, vUv);
  vec3 textured = mix(tintBase, texel.rgb, texel.a);
  vec3 baseColor = uUseTexture > 0.5 ? textured : tintBase;
  vec3 color = baseColor * bandFactor;

  // Crisp white rim light on silhouette edges facing away from the key light
  // so DARK tires/chassis/glass separate cleanly from #000000.
  float fresnel = clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0);
  float backFacing = smoothstep(0.22, -0.25, ndotl);
  float rimMask = step(0.32, pow(fresnel, 2.2) * backFacing);
  color = mix(color, uRimColor, rimMask);

  color = mix(color, uBandHigh, clamp(uEmissive, 0.0, 1.0));
  fragColor = vec4(color, 1.0);
}
`;

export const OUTLINE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 3) in vec3 aSmoothNormal;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat3 uNormalMat;
uniform vec2 uViewport;
uniform float uOutlinePx;

void main() {
  vec4 worldPos = uModel * vec4(aPos, 1.0);
  vec4 clipPos = uViewProj * worldPos;

  vec3 worldNormal = normalize(uNormalMat * aSmoothNormal);
  vec4 clipNormal = uViewProj * vec4(worldNormal, 0.0);

  float xyLen = length(clipNormal.xy);
  vec2 screenDir = xyLen > 1e-5 ? (clipNormal.xy / xyLen) : vec2(0.0);

  float scaledPx = uOutlinePx * (uViewport.y / 1080.0);
  clipPos.xy += screenDir * (scaledPx * 2.0 / uViewport) * clipPos.w;

  gl_Position = clipPos;
}
`;

export const OUTLINE_INSTANCED_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 3) in vec3 aSmoothNormal;
layout(location = 4) in vec4 aInst0;
layout(location = 5) in vec4 aInst1;
layout(location = 6) in vec4 aInst2;
layout(location = 7) in vec4 aInst3;

uniform mat4 uViewProj;
uniform vec2 uViewport;
uniform float uOutlinePx;

void main() {
  mat4 instModel = mat4(aInst0, aInst1, aInst2, aInst3);
  vec4 worldPos = instModel * vec4(aPos, 1.0);
  vec4 clipPos = uViewProj * worldPos;

  vec3 worldNormal = normalize(mat3(instModel) * aSmoothNormal);
  vec4 clipNormal = uViewProj * vec4(worldNormal, 0.0);

  float xyLen = length(clipNormal.xy);
  vec2 screenDir = xyLen > 1e-5 ? (clipNormal.xy / xyLen) : vec2(0.0);

  float scaledPx = uOutlinePx * (uViewport.y / 1080.0);
  clipPos.xy += screenDir * (scaledPx * 2.0 / uViewport) * clipPos.w;

  gl_Position = clipPos;
}
`;

export const OUTLINE_FRAG = `#version 300 es
precision mediump float;

uniform vec3 uOutlineColor;
out vec4 fragColor;

void main() {
  fragColor = vec4(uOutlineColor, 1.0);
}
`;

export const WIRE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;

uniform mat4 uViewProj;
uniform mat4 uModel;

void main() {
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}
`;

export const WIRE_INSTANCED_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 4) in vec4 aInst0;
layout(location = 5) in vec4 aInst1;
layout(location = 6) in vec4 aInst2;
layout(location = 7) in vec4 aInst3;

uniform mat4 uViewProj;

void main() {
  mat4 instModel = mat4(aInst0, aInst1, aInst2, aInst3);
  gl_Position = uViewProj * instModel * vec4(aPos, 1.0);
}
`;

export const ROAD_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;

uniform mat4 uViewProj;
uniform mat4 uModel;

out vec3 vWorldPos;

void main() {
  vec4 worldPos = uModel * vec4(aPos, 1.0);
  vWorldPos = worldPos.xyz;
  gl_Position = uViewProj * worldPos;
}
`;

export const ROAD_FRAG = `#version 300 es
precision mediump float;

in vec3 vWorldPos;

uniform vec3 uCameraPos;
uniform float uHeadlightX;
uniform float uHeadlightIntensity;
uniform float uCenterSpotIntensity;
uniform vec3 uColorDark;
uniform vec3 uColorMid;
uniform vec3 uColorLight;
uniform vec3 uWheelFront;   // (x, liftY, halfTrackZ)
uniform vec3 uWheelRear;    // (x, liftY, halfTrackZ)
uniform float uTruckCenterX;
uniform vec3 uParcelShadow; // (x, z, heightAboveRoad)
uniform float uTruckShadowActive;

out vec4 fragColor;

float contactBlob(vec2 p, vec2 c, vec2 invRadii) {
  vec2 d = (p - c) * invRadii;
  return exp(-dot(d, d) * 1.45);
}

void main() {
  float dx = vWorldPos.x - uHeadlightX;
  float dz = vWorldPos.z;

  // Fixed-width level road corridor (parallel along X, never widens/slants diagonally).
  float acrossMask = smoothstep(3.35, 2.25, abs(dz));

  // Pool of headlight illumination reaching ahead & beneath the truck, fading softly to #000000.
  float forwardFade = smoothstep(13.0, 0.5, dx);
  float behindFade = smoothstep(-10.5, -1.0, dx);
  float alongMask = dx >= 0.0 ? forwardFade : behindFade;
  float pool = alongMask * acrossMask * clamp(uHeadlightIntensity, 0.0, 1.0);

  // Illuminated road pool around world (0, 0) for hero parcel landing, push-in, and hold.
  float centerDist = length(vec2(vWorldPos.x * 0.56, dz));
  float centerPool = smoothstep(6.2, 0.8, centerDist) * acrossMask * clamp(uCenterSpotIntensity, 0.0, 1.0) * 0.66;
  float totalPool = max(pool, centerPool);

  // Subtle surface cues: faint dashed centerline & parallel lane shoulder rules so road stays strictly level.
  float dash = smoothstep(0.02, 0.08, fract(vWorldPos.x * 0.25)) *
               (1.0 - smoothstep(0.46, 0.52, fract(vWorldPos.x * 0.25)));
  float centerDash = smoothstep(0.085, 0.025, abs(dz)) * dash * 0.46;
  float shoulderLine = smoothstep(0.06, 0.018, abs(abs(dz) - 2.65)) * 0.24;
  float trackLeft = smoothstep(0.42, 0.0, abs(dz - 0.96));
  float trackRight = smoothstep(0.42, 0.0, abs(dz + 0.96));
  float tracks = max(trackLeft, trackRight) * 0.28;

  // Soft contact shadows under all wheels and under the falling/resting hero parcel (fading with height).
  float frontLiftFade = smoothstep(0.0, 0.44, max(uWheelFront.y, 0.0));
  vec2 frontInvR = mix(vec2(1.18, 2.25), vec2(0.85, 1.55), frontLiftFade);
  float frontShL = contactBlob(vWorldPos.xz, vec2(uWheelFront.x, uWheelFront.z), frontInvR);
  float frontShR = contactBlob(vWorldPos.xz, vec2(uWheelFront.x, -uWheelFront.z), frontInvR);
  float frontSh = max(frontShL, frontShR) * mix(0.88, 0.14, frontLiftFade) * uTruckShadowActive;

  float rearLiftFade = smoothstep(0.0, 0.44, max(uWheelRear.y, 0.0));
  vec2 rearInvR = mix(vec2(1.08, 1.48), vec2(0.78, 1.10), rearLiftFade);
  float rearShL = contactBlob(vWorldPos.xz, vec2(uWheelRear.x, uWheelRear.z), rearInvR);
  float rearShR = contactBlob(vWorldPos.xz, vec2(uWheelRear.x, -uWheelRear.z), rearInvR);
  float rearSh = max(rearShL, rearShR) * mix(0.88, 0.14, rearLiftFade) * uTruckShadowActive;

  float bodyShadowAlong = smoothstep(4.2, 3.1, abs(vWorldPos.x - uTruckCenterX));
  float bodyShadowAcross = smoothstep(1.38, 0.72, abs(dz));
  float bodySh = bodyShadowAlong * bodyShadowAcross * 0.48 * uTruckShadowActive;

  float parcelLiftFade = smoothstep(0.0, 2.4, max(uParcelShadow.z, 0.0));
  float parcelRadius = mix(0.84, 1.32, parcelLiftFade);
  float parcelSh = contactBlob(vWorldPos.xz, uParcelShadow.xy, vec2(1.0 / parcelRadius)) *
                   mix(0.86, 0.12, parcelLiftFade);

  float shadowFactor = clamp(max(max(frontSh, rearSh), max(bodySh, parcelSh)), 0.0, 0.90);

  vec3 roadColor = mix(vec3(0.0), uColorDark * 0.92, totalPool);
  roadColor = mix(roadColor, uColorMid * 0.78, totalPool * (0.22 + tracks + shoulderLine));
  roadColor = mix(roadColor, uColorLight * 0.85, totalPool * centerDash);
  roadColor *= (1.0 - shadowFactor);

  fragColor = vec4(roadColor, 1.0);
}
`;

export const BILLBOARD_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;      // (-1..1) quad corner
layout(location = 1) in vec4 aWorldSize;   // (x, y, z, radius)
layout(location = 2) in float aAlpha;      // 0..1 opacity

uniform mat4 uViewProj;
uniform vec3 uCamRight;
uniform vec3 uCamUp;

out vec2 vLocal;
out float vAlpha;

void main() {
  vec3 worldPos =
    aWorldSize.xyz +
    uCamRight * (aCorner.x * aWorldSize.w) +
    uCamUp * (aCorner.y * aWorldSize.w);
  vLocal = aCorner;
  vAlpha = aAlpha;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

export const BILLBOARD_FRAG = `#version 300 es
precision mediump float;

in vec2 vLocal;
in float vAlpha;

uniform vec3 uColor;
out vec4 fragColor;

void main() {
  float r = length(vLocal);
  if (r > 1.0) discard;
  float radial = smoothstep(1.0, 0.15, r);
  float alpha = radial * radial * vAlpha;
  if (alpha < 0.004) discard;
  fragColor = vec4(uColor, alpha);
}
`;
