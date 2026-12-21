import { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ClothSwayUniforms } from '../three/clothShader';
import type { BodyPoseMode, GarmentType, WindMode } from '../types/studio';

interface SpringAxis {
  value: number;
  velocity: number;
  target: number;
}

export interface ClothPhysicsOptions {
  garment: GarmentType;
  enabled?: boolean;
  windMode?: WindMode;
}

export interface ClothPhysicsStepParams {
  dt: number;
  elapsedTime: number;
  azimuth?: number;
  polar?: number;
  poseMode?: BodyPoseMode;
  clothUniforms?: ClothSwayUniforms | null;
  targetGroup?: THREE.Object3D | null;
}

export interface ClothPhysicsController {
  enabled: boolean;
  windMode: WindMode;
  flexibility: number;
  triggerShake: (strength?: number, direction?: number) => void;
  triggerSettle: () => void;
  reset: () => void;
  step: (params: ClothPhysicsStepParams) => void;
}

function createAxis(initial = 0): SpringAxis {
  return { value: initial, velocity: 0, target: initial };
}

function stepSpringAxis(
  axis: SpringAxis,
  dt: number,
  stiffness: number,
  damping: number,
  mass: number,
): void {
  const displacement = axis.value - axis.target;
  const springForce = -stiffness * displacement;
  const dampingForce = -damping * axis.velocity;
  const accel = (springForce + dampingForce) / mass;
  axis.velocity += accel * dt;
  axis.value += axis.velocity * dt;
}

export function getGarmentFlexibility(garment: GarmentType): number {
  switch (garment) {
    case 'dress':
      return 1.04;
    case 'skirt':
      return 1.02;
    case 'tshirt':
    case 'tank_top':
      return 1.0;
    case 'football_jersey':
    case 'basketball_jersey':
      return 0.98;
    case 'polo':
      return 0.95;
    case 'longsleeve':
      return 0.94;
    case 'hoodie':
    case 'zip_hoodie':
    case 'sweatshirt':
      return 0.84;
    case 'sweater':
    case 'fleece':
    case 'cardigan':
    case 'joggers':
    case 'sweatpants':
      return 0.82;
    case 'shirt':
      return 0.78;
    case 'pant':
    case 'shorts':
      return 0.78;
    case 'cargo_pants':
      return 0.74;
    case 'jacket':
    case 'varsity_jacket':
    case 'overcoat':
    case 'jeans':
      return 0.68;
    case 'puffer_jacket':
      return 0.62;
    default:
      return 0.8;
  }
}

export function getFabricStiffness(garment: GarmentType): number {
  switch (garment) {
    case 'dress':
      return 0.28;
    case 'skirt':
      return 0.30;
    case 'tshirt':
    case 'football_jersey':
    case 'basketball_jersey':
      return 0.34;
    case 'tank_top':
      return 0.36;
    case 'polo':
    case 'longsleeve':
      return 0.38;
    case 'joggers':
    case 'sweatpants':
      return 0.45;
    case 'hoodie':
    case 'zip_hoodie':
    case 'sweatshirt':
      return 0.48;
    case 'pant':
    case 'shorts':
      return 0.52;
    case 'cardigan':
      return 0.52;
    case 'sweater':
    case 'fleece':
      return 0.54;
    case 'cargo_pants':
      return 0.58;
    case 'shirt':
      return 0.62;
    case 'jacket':
    case 'varsity_jacket':
    case 'overcoat':
    case 'jeans':
      return 0.68;
    case 'puffer_jacket':
      return 0.74;
    default:
      return 0.5;
  }
}

function getWindTargetStrength(mode: WindMode): number {
  switch (mode) {
    case 'still':
      return 0.0;
    case 'breeze':
      return 0.48;
    case 'runway':
      return 1.05;
    default:
      return 0.48;
  }
}

/**
 * Three.js second-order spring-damper cloth physics hook with Live Wind Breeze & Runway Stride coupling.
 * Tracks orbital rotation velocity & angular acceleration + continuous wind gusts + walking cadence
 * to drive organic garment pendulum sway, torso twist lag, hanger bounce, and vertex-shader fabric ripples
 * with zero per-frame React re-renders or GC allocations.
 */
export function useClothPhysics({
  garment,
  enabled = true,
  windMode = 'breeze',
}: ClothPhysicsOptions): ClothPhysicsController {
  const flexibility = getGarmentFlexibility(garment);
  const stiffness = getFabricStiffness(garment);

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const windModeRef = useRef<WindMode>(windMode);
  windModeRef.current = windMode;

  const flexRef = useRef(flexibility);
  flexRef.current = flexibility;

  const stiffRef = useRef(stiffness);
  stiffRef.current = stiffness;

  const simRef = useRef({
    initialized: false,
    prevAzimuth: 0,
    prevPolar: Math.PI * 0.47,
    velAzimuth: 0,
    velPolar: 0,
    shakeEnergy: 0,
    windStrength: getWindTargetStrength(windMode),
    windPhase: 0,
    strideAmp: 0,
    rollZ: createAxis(0),
    twistY: createAxis(0),
    pitchX: createAxis(0),
    liftY: createAxis(0),
    shakeOsc: createAxis(0),
    tempEuler: new THREE.Euler(0, 0, 0, 'XYZ'),
  });

  const triggerShake = useCallback((strength = 1.15, direction = 1) => {
    if (!enabledRef.current) return;
    const s = THREE.MathUtils.clamp(strength, 0.2, 2.2);
    const flex = flexRef.current;
    const dir = direction >= 0 ? 1 : -1;
    const sim = simRef.current;

    sim.shakeEnergy = Math.min(2.0, sim.shakeEnergy + 1.05 * s * (0.35 + 0.65 * flex));
    sim.rollZ.velocity += dir * 1.45 * s * (0.3 + 0.7 * flex);
    sim.twistY.velocity -= dir * 1.15 * s * (0.3 + 0.7 * flex);
    sim.pitchX.velocity += 0.85 * s * (0.3 + 0.7 * flex);
    sim.liftY.velocity += 0.34 * s * (0.4 + 0.6 * flex);
    sim.shakeOsc.velocity += dir * 8.5 * s * (0.35 + 0.65 * flex);
  }, []);

  const triggerSettle = useCallback(() => {
    if (!enabledRef.current) return;
    const flex = flexRef.current;
    const sim = simRef.current;
    sim.shakeEnergy = Math.min(1.4, sim.shakeEnergy + 0.45 * flex);
    sim.pitchX.value = -0.022 * flex;
    sim.twistY.value = 0.08 * flex;
    sim.rollZ.value = 0.032 * flex;
    sim.liftY.value = -0.022 * flex;
    sim.pitchX.velocity = 0.14 * flex;
    sim.twistY.velocity = -0.35 * flex;
    sim.rollZ.velocity = -0.18 * flex;
    sim.liftY.velocity = 0.18 * flex;
  }, []);

  const reset = useCallback(() => {
    const sim = simRef.current;
    sim.velAzimuth = 0;
    sim.velPolar = 0;
    sim.shakeEnergy = 0;
    sim.strideAmp = 0;
    sim.rollZ.value = 0;
    sim.rollZ.velocity = 0;
    sim.rollZ.target = 0;
    sim.twistY.value = 0;
    sim.twistY.velocity = 0;
    sim.twistY.target = 0;
    sim.pitchX.value = 0;
    sim.pitchX.velocity = 0;
    sim.pitchX.target = 0;
    sim.liftY.value = 0;
    sim.liftY.velocity = 0;
    sim.liftY.target = 0;
    sim.shakeOsc.value = 0;
    sim.shakeOsc.velocity = 0;
    sim.shakeOsc.target = 0;
  }, []);

  // Mobile accelerometer shake detection wired directly to the spring physics rig
  useEffect(() => {
    let lastAccelAt = 0;
    const onDeviceMotion = (ev: DeviceMotionEvent) => {
      if (!enabledRef.current) return;
      const acc = ev.acceleration ?? ev.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      const now = performance.now();
      if (mag > 16 && now - lastAccelAt > 250) {
        lastAccelAt = now;
        const dir = (acc.x ?? 0) >= 0 ? 1 : -1;
        triggerShake(Math.min(1.5, (mag - 12) / 13), dir);
      }
    };
    window.addEventListener('devicemotion', onDeviceMotion);
    return () => window.removeEventListener('devicemotion', onDeviceMotion);
  }, [triggerShake]);

  const step = useCallback(
    ({
      dt: rawDt,
      elapsedTime,
      azimuth,
      polar,
      poseMode = 'stand',
      clothUniforms,
      targetGroup,
    }: ClothPhysicsStepParams) => {
      const sim = simRef.current;
      const dt = THREE.MathUtils.clamp(rawDt, 0.001, 0.04);
      const flex = flexRef.current;
      const stiff = stiffRef.current;
      const isEnabled = enabledRef.current;

      // Live wind breeze smoothly ramps via exponential damping
      const baseWindTarget = isEnabled ? getWindTargetStrength(windModeRef.current) : 0;
      const gustEnvelope =
        0.82 +
        0.24 * Math.sin(elapsedTime * 1.15) +
        0.14 * Math.cos(elapsedTime * 2.45);
      sim.windStrength = THREE.MathUtils.damp(
        sim.windStrength,
        baseWindTarget * gustEnvelope,
        4.5,
        dt,
      );
      const phaseRate = windModeRef.current === 'runway' ? 5.6 : 3.1;
      sim.windPhase += dt * phaseRate;

      const strideTarget = isEnabled && poseMode === 'runway' ? 1.0 : 0.0;
      sim.strideAmp = THREE.MathUtils.damp(sim.strideAmp, strideTarget, 5.2, dt);

      const stridePulse = sim.strideAmp * Math.sin(elapsedTime * 5.2);
      const strideBob = sim.strideAmp * Math.abs(Math.sin(elapsedTime * 5.2));

      const windRollTarget =
        sim.windStrength * 0.018 * flex * Math.sin(elapsedTime * 1.45) +
        stridePulse * 0.016 * flex;
      const windTwistTarget =
        sim.windStrength * 0.024 * flex * Math.cos(elapsedTime * 1.12) +
        stridePulse * 0.012 * flex;
      const windPitchTarget =
        sim.windStrength * 0.012 * flex * Math.sin(elapsedTime * 1.9) +
        sim.strideAmp * 0.014 * flex * Math.cos(elapsedTime * 10.4);

      if (!isEnabled) {
        sim.velAzimuth = THREE.MathUtils.damp(sim.velAzimuth, 0, 14, dt);
        sim.velPolar = THREE.MathUtils.damp(sim.velPolar, 0, 14, dt);
        sim.shakeEnergy = THREE.MathUtils.damp(sim.shakeEnergy, 0, 12, dt);
        sim.rollZ.target = 0;
        sim.twistY.target = 0;
        sim.pitchX.target = 0;
        sim.liftY.target = 0;
        sim.shakeOsc.target = 0;
      } else if (typeof azimuth === 'number' && typeof polar === 'number') {
        if (!sim.initialized) {
          sim.initialized = true;
          sim.prevAzimuth = azimuth;
          sim.prevPolar = polar;
        } else {
          let dAz = azimuth - sim.prevAzimuth;
          while (dAz > Math.PI) dAz -= Math.PI * 2;
          while (dAz < -Math.PI) dAz += Math.PI * 2;
          const dPol = polar - sim.prevPolar;
          sim.prevAzimuth = azimuth;
          sim.prevPolar = polar;

          const instVelAz = THREE.MathUtils.clamp(dAz / dt, -10, 10);
          const instVelPol = THREE.MathUtils.clamp(dPol / dt, -7, 7);
          const accelAz = Math.abs(instVelAz - sim.velAzimuth);
          const accelPol = Math.abs(instVelPol - sim.velPolar);

          sim.velAzimuth = THREE.MathUtils.damp(sim.velAzimuth, instVelAz, 14, dt);
          sim.velPolar = THREE.MathUtils.damp(sim.velPolar, instVelPol, 14, dt);

          // Angular whip / sudden direction reversal injects crisp spring impulse into cloth
          if (accelAz > 0.75 || accelPol > 0.75 || Math.abs(instVelAz) > 1.15) {
            const impulse =
              (accelAz * 0.14 + accelPol * 0.09 + Math.abs(instVelAz) * 0.045) *
              dt *
              12;
            sim.shakeEnergy = Math.min(
              1.85,
              sim.shakeEnergy + impulse * (0.35 + 0.65 * flex),
            );
            if (accelAz > 2.2) {
              const spinDir = instVelAz >= 0 ? 1 : -1;
              sim.shakeOsc.velocity +=
                spinDir * Math.min(4.2, accelAz * 0.38) * flex;
            }
          }
          sim.shakeEnergy = THREE.MathUtils.damp(sim.shakeEnergy, 0, 3.2, dt);

          const pivotScale = 0.28 + 0.72 * flex;
          sim.rollZ.target =
            THREE.MathUtils.clamp(
              sim.velAzimuth * 0.046 * pivotScale,
              -0.19,
              0.19,
            ) + windRollTarget;
          sim.twistY.target =
            THREE.MathUtils.clamp(
              -sim.velAzimuth * 0.04 * pivotScale,
              -0.16,
              0.16,
            ) + windTwistTarget;
          sim.pitchX.target =
            THREE.MathUtils.clamp(
              sim.velPolar * 0.042 * pivotScale,
              -0.13,
              0.13,
            ) + windPitchTarget;
          sim.liftY.target =
            Math.min(
              0.042,
              (Math.abs(sim.velAzimuth) * 0.0085 + sim.shakeEnergy * 0.013) *
                pivotScale,
            ) +
            strideBob * 0.012 * flex;
        }
      } else {
        sim.shakeEnergy = THREE.MathUtils.damp(sim.shakeEnergy, 0, 3.2, dt);
        sim.rollZ.target = windRollTarget;
        sim.twistY.target = windTwistTarget;
        sim.pitchX.target = windPitchTarget;
        sim.liftY.target = strideBob * 0.012 * flex;
      }

      // Two sub-steps per frame for unconditionally smooth second-order spring physics
      const subDt = dt * 0.5;
      for (let i = 0; i < 2; i++) {
        stepSpringAxis(sim.rollZ, subDt, 165, 9.2, 1.0);
        stepSpringAxis(sim.twistY, subDt, 150, 9.8, 1.05);
        stepSpringAxis(sim.pitchX, subDt, 175, 10.2, 1.0);
        stepSpringAxis(sim.liftY, subDt, 190, 11.4, 0.95);
        stepSpringAxis(sim.shakeOsc, subDt, 240, 7.2, 0.85);
      }

      // Apply spring transform cleanly to the 3D garment group (zero allocations)
      if (targetGroup) {
        const clampedRoll = THREE.MathUtils.clamp(sim.rollZ.value, -0.24, 0.24);
        const clampedTwist = THREE.MathUtils.clamp(sim.twistY.value, -0.22, 0.22);
        const clampedPitch = THREE.MathUtils.clamp(sim.pitchX.value, -0.18, 0.18);
        const clampedLift = THREE.MathUtils.clamp(sim.liftY.value, -0.05, 0.06);

        sim.tempEuler.set(clampedPitch, clampedTwist, clampedRoll, 'XYZ');
        targetGroup.rotation.copy(sim.tempEuler);
        targetGroup.position.set(0, clampedLift, 0);
      }

      // Feed dynamic spring velocities + live wind breeze wave + fabric stiffness into the vertex cloth shader
      if (clothUniforms) {
        const springShakeWave =
          Math.sin(elapsedTime * 16.5) * sim.shakeEnergy * 0.48 +
          sim.shakeOsc.value * 0.36;
        const activeSway = isEnabled
          ? sim.rollZ.value * 2.1 + sim.rollZ.velocity * 0.14 + springShakeWave * 0.2
          : 0;
        const activePitch = isEnabled
          ? sim.pitchX.value * 1.95 + sim.pitchX.velocity * 0.12
          : 0;

        clothUniforms.uTime.value = elapsedTime;
        clothUniforms.uClothSway.value = activeSway;
        clothUniforms.uClothPitch.value = activePitch;
        clothUniforms.uClothShake.value = isEnabled ? springShakeWave : 0;
        clothUniforms.uWindStrength.value = isEnabled ? sim.windStrength : 0;
        clothUniforms.uWindPhase.value = sim.windPhase;
        clothUniforms.uFabricStiffness.value = stiff;
        clothUniforms.uStridePhase.value = isEnabled ? stridePulse : 0;
      }
    },
    [],
  );

  return useMemo(
    () => ({
      enabled,
      windMode,
      flexibility,
      triggerShake,
      triggerSettle,
      reset,
      step,
    }),
    [enabled, flexibility, reset, step, triggerSettle, triggerShake, windMode],
  );
}
