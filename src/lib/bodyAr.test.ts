import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { canWearInAr, solveBodyPose, trackingConfidence, type Landmark } from '../three/bodyAr';

/** Someone facing the camera, in a 1000 x 1000 picture that has not been mirrored yet. */
function person(change: Record<number, Partial<Landmark>> = {}): Landmark[] {
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.2, z: 0, visibility: 1 }));
  const pairs: [number, number, number][] = [
    [11, 0.1, 0.35],
    [13, 0.13, 0.5],
    [15, 0.14, 0.64],
    [23, 0.065, 0.65],
    [25, 0.065, 0.8],
    [27, 0.065, 0.95],
  ];
  for (const [left, x, y] of pairs) {
    landmarks[left] = { x: 0.5 + x, y, z: 0, visibility: 1 };
    landmarks[left + 1] = { x: 0.5 - x, y, z: 0, visibility: 1 };
  }
  for (const [index, values] of Object.entries(change)) Object.assign(landmarks[Number(index)], values);
  return landmarks;
}

const at = (matrix: THREE.Matrix4, x: number, y: number) => new THREE.Vector3(x, y, 0).applyMatrix4(matrix);

test('live AR puts the garment shoulders on the shoulders in the mirrored picture', () => {
  const pose = solveBodyPose(person(), 1000, 1000);
  const left = at(pose.torso, -0.4, 0.55);
  const right = at(pose.torso, 0.4, 0.55);
  assert.ok(Math.abs((left.x + right.x) / 2) < 1, 'centred on the body');
  assert.ok(right.x - left.x > 180 && right.x - left.x < 260, `as wide as the shoulders: ${right.x - left.x}`);
  assert.ok(Math.abs(left.y - 150) < 30, `at shoulder height: ${left.y}`);
});

test('live AR lifts a sleeve with the arm and leaves the other one alone', () => {
  const still = solveBodyPose(person(), 1000, 1000);
  const raised = solveBodyPose(person({ 13: { x: 0.68, y: 0.2 }, 15: { x: 0.68, y: 0.05 } }), 1000, 1000);
  const cuff = (pose: typeof still, side: number) =>
    at(side < 0 ? pose.upperArmLeft : pose.upperArmRight, side * 0.6, -0.05).y;
  assert.ok(cuff(raised, -1) > cuff(still, -1) + 80);
  assert.ok(Math.abs(cuff(raised, 1) - cuff(still, 1)) < 1);
});

test('live AR waits for the parts of the body a garment needs', () => {
  const noHips = person({ 23: { visibility: 0.1 }, 24: { visibility: 0.1 } });
  assert.equal(trackingConfidence(noHips, 'tshirt'), 1);
  assert.ok(trackingConfidence(noHips, 'jeans') < 0.5);
  assert.equal(canWearInAr('tshirt'), true);
  assert.equal(canWearInAr('backpack'), false);
});
