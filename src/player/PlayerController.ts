import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import type { InputManager } from '../core/Input';
import { CollisionWorld } from '../world/Collision';
import { LAYOUT } from '../world/Layout';
import { Character } from './Character';

export interface WorkSession {
  type: 'study' | 'code' | 'freelance' | 'class';
  label: string;
  remaining: number;
  total: number;
  reward: number;
  anchor?: THREE.Vector3;
}

export class PlayerController {
  readonly position = new THREE.Vector3(LAYOUT.playerStart.x, 0, LAYOUT.playerStart.z);
  readonly velocity = new THREE.Vector3();
  facing = Math.PI / 2;
  speed = 3.4;
  runSpeed = 6.4;
  sleeping = false;
  sitting = false;
  sessionAnchor: THREE.Vector3 | null = null;
  session: WorkSession | null = null;
  readonly character: Character;
  private cameraForward = new THREE.Vector3(0, 0, -1);

  constructor(
    private readonly engine: Engine,
    input: InputManager,
    collision: CollisionWorld,
    palette?: ConstructorParameters<typeof Character>[0],
  ) {
    this.character = new Character(palette);
    this.character.group.position.copy(this.position);
    this.character.group.rotation.y = this.facing;
    this.character.group.position.y = 0;
    this.character.group.name = 'player-character';
    this.character.group.userData.isPlayer = true;
    this.collision = collision;
    this.input = input;
  }

  private input: InputManager;
  private collision: CollisionWorld;

  get radius() {
    return LAYOUT.playerRadius;
  }

  update(dt: number) {
    if (this.sleeping) {
      this.velocity.set(0, 0, 0);
      this.character.update(dt, 0, false);
      return;
    }
    const move = this.input.movementVector;
    const running = this.input.isDown('run') && move.x * move.x + move.y * move.y > 0;
    const targetSpeed = running ? this.runSpeed : this.speed;
    const desiredX = this.sitting ? 0 : move.x * targetSpeed;
    const desiredZ = this.sitting ? 0 : move.y * targetSpeed;
    const accel = running ? 14 : 9;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, desiredX, accel, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, desiredZ, accel, dt);
    if (this.sitting) {
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 12, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 12, dt);
    }
    const dx = this.velocity.x * dt;
    const dz = this.velocity.z * dt;
    if (dx !== 0 || dz !== 0) {
      const next = this.collision.moveCircle(this.position.x, this.position.z, this.radius, dx, dz);
      const blocked = Math.abs(next.x - (this.position.x + dx)) > 1e-4 || Math.abs(next.z - (this.position.z + dz)) > 1e-4;
      this.position.set(next.x, 0, next.z);
      if (blocked) {
        this.velocity.multiplyScalar(0.4);
      }
      const dir = new THREE.Vector3(this.velocity.x, 0, this.velocity.z);
      if (dir.lengthSq() > 0.01) {
        const targetFacing = Math.atan2(dir.x, dir.z);
        this.facing = rotateToward(this.facing, targetFacing, dt * 12);
        this.character.group.rotation.y = this.facing;
      }
    }
    this.character.group.position.set(this.position.x, this.character.poseOffsetY, this.position.z);
    const speed = this.velocity.length();
    this.character.update(dt, speed, speed > 0.2);
    this.updateCameraFocus();
  }

  updateCameraFocus() {
    this.engine.setFocus(this.position.x, this.position.z);
    const cam = this.engine.camera;
    const dx = this.position.x - cam.position.x;
    const dz = this.position.z - cam.position.z;
    const len = Math.hypot(dx, dz) || 1;
    this.cameraForward.set(dx / len, 0, dz / len);
  }

  moveTo(x: number, z: number) {
    this.position.set(x, 0, z);
    this.character.group.position.set(x, this.character.poseOffsetY, z);
  }

  stopMovement() {
    this.velocity.set(0, 0, 0);
  }

  get isMoving() {
    return this.velocity.length() > 0.2;
  }

  dispose() {
    this.engine.scene.remove(this.character.group);
  }
}

export function rotateToward(current: number, target: number, maxStep: number) {
  let delta = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (delta < -Math.PI) delta += Math.PI * 2;
  if (Math.abs(delta) <= maxStep) return target;
  return current + Math.sign(delta) * maxStep;
}
