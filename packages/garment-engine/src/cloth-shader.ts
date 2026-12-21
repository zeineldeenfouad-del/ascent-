import * as THREE from 'three';
import type { GarmentTypeId } from './types.ts';

export interface ClothSwayUniforms {
  uTime: { value: number };
  uClothSway: { value: number };
  uClothPitch: { value: number };
  uClothShake: { value: number };
  uClothFlex: { value: number };
  uWindStrength: { value: number };
  uWindPhase: { value: number };
  uFabricStiffness: { value: number };
  uFuzzStrength: { value: number };
  uFuzzColor: { value: THREE.Color };
}

export function createClothSwayUniforms(): ClothSwayUniforms {
  return {
    uTime: { value: 0 },
    uClothSway: { value: 0 },
    uClothPitch: { value: 0 },
    uClothShake: { value: 0 },
    uClothFlex: { value: 1.0 },
    uWindStrength: { value: 0.42 },
    uWindPhase: { value: 0 },
    uFabricStiffness: { value: 0.4 },
    uFuzzStrength: { value: 0.5 },
    uFuzzColor: { value: new THREE.Color('#D8DAE2') },
  };
}

export function getFabricStiffness(garment: GarmentTypeId): number {
  switch (garment) {
    case 'tshirt':
      return 0.34;
    case 'polo':
    case 'longsleeve':
      return 0.38;
    case 'shirt':
      return 0.48;
    case 'hoodie':
      return 0.56;
    case 'jacket':
      return 0.68;
    case 'cap':
    case 'tote':
    case 'mug':
      return 0.92;
  }
}

export function attachClothSwayShader(
  material: THREE.Material,
  uniforms: ClothSwayUniforms,
): void {
  material.customProgramCacheKey = () => 'ascent-cloth-realism-v8';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uClothSway = uniforms.uClothSway;
    shader.uniforms.uClothPitch = uniforms.uClothPitch;
    shader.uniforms.uClothShake = uniforms.uClothShake;
    shader.uniforms.uClothFlex = uniforms.uClothFlex;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uWindPhase = uniforms.uWindPhase;
    shader.uniforms.uFabricStiffness = uniforms.uFabricStiffness;
    shader.uniforms.uFuzzStrength = uniforms.uFuzzStrength;
    shader.uniforms.uFuzzColor = uniforms.uFuzzColor;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
uniform float uTime;
uniform float uClothSway;
uniform float uClothPitch;
uniform float uClothShake;
uniform float uClothFlex;
uniform float uWindStrength;
uniform float uWindPhase;
uniform float uFabricStiffness;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
float hemW = smoothstep(0.56, -0.96, transformed.y) * uClothFlex;
float sleeveW = smoothstep(0.36, 0.90, abs(transformed.x)) * uClothFlex;
float flexMask = max(hemW, sleeveW * 0.88);
float stiffDamp = mix(1.1, 0.55, clamp(uFabricStiffness, 0.0, 1.0));
float breeze = sin(transformed.x * 3.8 + transformed.y * 2.6 - uWindPhase) * uWindStrength;
float fold = sin(transformed.y * 5.2 + transformed.x * 4.2 - uTime * 2.4) * 0.012;
float motion = (uClothSway * 0.06 + uClothShake * 0.04 + breeze * 0.025 + fold) * flexMask * stiffDamp;
transformed.z += motion;
transformed.x += uClothSway * 0.025 * hemW * stiffDamp;`,
    );
  };
}
