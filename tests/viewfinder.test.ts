import * as THREE from 'three';
import { expect, it } from 'vitest';
import { lookThrough } from '../src/scene/viewfinder';

it('自拍從前面看回來拍到自己，拍照是看面前', () => {
  const camera = new THREE.PerspectiveCamera();
  const head = new THREE.Vector3(10, 8, 20);
  lookThrough(camera, 'selfie', { head, heading: 0 });
  const toHead = head.clone().sub(camera.position).normalize();
  expect(camera.position.z).toBeGreaterThan(head.z);
  expect(camera.getWorldDirection(new THREE.Vector3()).dot(toHead)).toBeGreaterThan(0.95);
  lookThrough(camera, 'photo', { head, heading: 0 });
  expect(camera.getWorldDirection(new THREE.Vector3()).z).toBeGreaterThan(0.95);
});
