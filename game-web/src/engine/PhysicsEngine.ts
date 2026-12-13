import * as THREE from 'three';
import {
  ApparelItem,
  EquipmentItem,
  GrabType,
  InputState,
  RunConfig,
} from '../types/game';
import { ProceduralWorld, SurfaceType } from './ProceduralWorld';

const GRAVITY = 9.81;
const RIDER_MASS = 76;

export interface PhysicsState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  headingYaw: number; // 0 = -Z downhill; + = left (-X), - = right (+X)
  leanAngle: number; // rad, + = leaning left, - = leaning right
  gForce: number;
  slopeDeg: number;
  speedMs: number;
  speedKmh: number;
  airborne: boolean;
  airtimeSec: number;
  airSpinAccumRad: number;
  airBodyYawOffset: number;
  activeGrab: GrabType;
  grabsInJump: Set<GrabType>;
  braking: boolean;
  tucking: boolean;
  surface: SurfaceType;
  slopeNormal: THREE.Vector3;
  justLandedImpact: number; // 0..1 landing knee-compression impulse
  distanceM: number;
  crashed: boolean;
  crashReason: string | null;
  trauma: number; // 0..1 spring-damper shake
  lastLandedTrick: { label: string; points: number; honor: number } | null;
}

export class PhysicsEngine {
  state: PhysicsState;
  private equipment: EquipmentItem;
  private apparel: ApparelItem;
  private runConfig: RunConfig;
  private tmpNormal = new THREE.Vector3();
  private tmpForward = new THREE.Vector3();
  private tmpTanFwd = new THREE.Vector3();
  private tmpGravVec = new THREE.Vector3(0, -GRAVITY, 0);
  private tmpGravTan = new THREE.Vector3();
  private tmpTargetVel = new THREE.Vector3();

  constructor(
    world: ProceduralWorld,
    equipment: EquipmentItem,
    apparel: ApparelItem,
    runConfig: RunConfig
  ) {
    this.equipment = equipment;
    this.apparel = apparel;
    this.runConfig = runConfig;
    const startX = world.getPisteCenterX(0);
    const startY = world.getLocalHeight(startX, 0);
    const startNormal = world.getSlopeNormal(startX, 0, new THREE.Vector3());
    const startSlopeDeg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(startNormal.y, 0.2, 1)));

    this.state = {
      pos: new THREE.Vector3(startX, startY, 0),
      vel: new THREE.Vector3(0, 0, -5.5),
      headingYaw: 0,
      leanAngle: 0,
      gForce: 1.0,
      slopeDeg: startSlopeDeg,
      speedMs: 5.5,
      speedKmh: 19.8,
      airborne: false,
      airtimeSec: 0,
      airSpinAccumRad: 0,
      airBodyYawOffset: 0,
      activeGrab: 'none',
      grabsInJump: new Set(),
      braking: false,
      tucking: false,
      surface: 'groomed',
      slopeNormal: startNormal,
      justLandedImpact: 0,
      distanceM: 0,
      crashed: false,
      crashReason: null,
      trauma: 0,
      lastLandedTrick: null,
    };
  }

  setGear(equipment: EquipmentItem, apparel: ApparelItem): void {
    this.equipment = equipment;
    this.apparel = apparel;
  }

  reset(world: ProceduralWorld): void {
    const startX = world.getPisteCenterX(-world.getOriginZ());
    const startY = world.getLocalHeight(startX, 0);
    world.getSlopeNormal(startX, 0, this.state.slopeNormal);
    this.state.pos.set(startX, startY, 0);
    this.state.vel.set(0, 0, -5.5);
    this.state.headingYaw = 0;
    this.state.leanAngle = 0;
    this.state.gForce = 1.0;
    this.state.airborne = false;
    this.state.airtimeSec = 0;
    this.state.airSpinAccumRad = 0;
    this.state.airBodyYawOffset = 0;
    this.state.activeGrab = 'none';
    this.state.grabsInJump.clear();
    this.state.justLandedImpact = 0;
    this.state.crashed = false;
    this.state.crashReason = null;
    this.state.trauma = 0;
    this.state.lastLandedTrick = null;
  }

  triggerCrash(reason: string): void {
    if (this.state.crashed) return;
    this.state.crashed = true;
    this.state.crashReason = reason;
    this.state.trauma = 1.0;
    this.state.vel.multiplyScalar(0.18);
  }

  step(dt: number, input: InputState, world: ProceduralWorld): void {
    const s = this.state;
    s.lastLandedTrick = null;
    s.trauma = Math.max(0, s.trauma - dt * 1.45);
    s.justLandedImpact = Math.max(0, s.justLandedImpact - dt * 3.8);

    if (s.crashed) {
      s.vel.multiplyScalar(Math.max(0, 1 - dt * 4.5));
      const gh = world.getLocalHeight(s.pos.x, s.pos.z);
      if (s.pos.y > gh) {
        s.vel.y -= GRAVITY * dt;
        s.pos.addScaledVector(s.vel, dt);
        if (s.pos.y <= gh) {
          s.pos.y = gh;
          s.vel.y = 0;
        }
      }
      s.speedMs = s.vel.length();
      s.speedKmh = s.speedMs * 3.6;
      return;
    }

    const clampedDt = Math.min(dt, 0.04);
    const groundY = world.getLocalHeight(s.pos.x, s.pos.z);
    const normal = world.getSlopeNormal(s.pos.x, s.pos.z, this.tmpNormal);
    s.slopeNormal.copy(normal);
    s.surface = world.getSurfaceAt(s.pos.x, s.pos.z);

    // Slope steepness angle
    const cosSlope = Math.min(1, Math.max(0.2, normal.y));
    const slopeRad = Math.acos(cosSlope);
    s.slopeDeg = THREE.MathUtils.radToDeg(slopeRad);

    // Check airborne status
    const heightAboveGround = s.pos.y - groundY;
    const wasAirborne = s.airborne;
    if (!s.airborne && heightAboveGround > 0.35 && s.vel.y > 0.5) {
      s.airborne = true;
    } else if (s.airborne && heightAboveGround <= 0.08 && s.vel.y <= 0) {
      s.airborne = false;
      this.handleLanding(world);
    }

    // Hoverboard cushion hover height offset
    const isHover = this.equipment.category === 'hover';

    if (!s.airborne) {
      // GROUNDED ALPINE CARVING PHYSICS
      s.airtimeSec = 0;
      s.activeGrab = 'none';
      s.tucking = input.tuck && !input.brake;
      s.braking = input.brake;

      // Target lean angle (phi) from steering input
      const maxLeanRad = THREE.MathUtils.degToRad(50);
      const targetLean = -input.steer * maxLeanRad * (input.brake ? 0.65 : 1.0);
      s.leanAngle = THREE.MathUtils.lerp(s.leanAngle, targetLean, 1 - Math.exp(-clampedDt * 9.5));

      // Horizontal speed along heading
      const horizSpeed = Math.hypot(s.vel.x, s.vel.z);

      // Ideal Carving Radius: R = R_sc * cos(phi)
      const phi = Math.min(1.1, Math.abs(s.leanAngle));
      const rSc = this.equipment.stats.carveRadiusM;
      const carveRadius = Math.max(4.6, rSc * Math.cos(phi));

      let gripMult = this.equipment.stats.edgeGrip;
      if (s.surface === 'ice') gripMult *= 0.62;
      if (s.surface === 'powder') gripMult *= 0.78 * Math.min(1.2, this.equipment.stats.powderFloat);
      if (s.braking) gripMult *= 0.72;

      const steerRate =
        Math.abs(input.steer) > 0.03 && horizSpeed > 1.2
          ? (-input.steer * (horizSpeed / carveRadius) * Math.min(1.25, gripMult))
          : 0;

      s.headingYaw += steerRate * clampedDt;
      // Keep rider facing predominantly downhill (-82 deg .. +82 deg)
      s.headingYaw = THREE.MathUtils.clamp(s.headingYaw, -1.42, 1.42);

      // Centripetal lateral G-force: F_c / m = v^2 / R
      const latAccel = Math.abs(input.steer) > 0.05 ? (horizSpeed * horizSpeed) / carveRadius : 0;
      const gLat = (latAccel / GRAVITY) * Math.min(1, gripMult);
      s.gForce = THREE.MathUtils.lerp(s.gForce, Math.sqrt(1 + gLat * gLat), 0.25);

      // Forward unit vector in world XZ
      this.tmpForward.set(-Math.sin(s.headingYaw), 0, -Math.cos(s.headingYaw)).normalize();
      // Project forward vector onto terrain slope tangent
      const tangentForward = this.tmpTanFwd
        .copy(this.tmpForward)
        .addScaledVector(normal, -this.tmpForward.dot(normal))
        .normalize();

      // Gravity along slope tangent
      this.tmpGravVec.set(0, -GRAVITY, 0);
      const gravTangent = this.tmpGravTan
        .copy(this.tmpGravVec)
        .addScaledVector(normal, -this.tmpGravVec.dot(normal));
      const gravAlongHeading = gravTangent.dot(tangentForward);

      // Normal force magnitude
      const fn = RIDER_MASS * GRAVITY * cosSlope;

      // Snow friction coefficient mu(v, edge, surface)
      let mu = 0.022;
      if (s.surface === 'ice') mu = 0.011;
      if (s.surface === 'powder') {
        mu = isHover ? 0.016 : 0.062 / Math.max(0.7, this.equipment.stats.powderFloat);
      }
      if (this.runConfig.weather === 'nevasca') mu += 0.008;
      if (s.braking) {
        // Snowplow / Hockey-Stop high dynamic braking
        mu += 0.28 + Math.abs(input.steer) * 0.22;
      }

      // Aerodynamic drag: 0.5 * rho * Cd * A * v^2
      const areaTuck = s.tucking ? 0.31 : 0.62;
      const aeroMod =
        this.equipment.stats.aeroDragFactor * (1 - (this.apparel.perk.aeroBonus ?? 0));
      const dragForce = 0.5 * 1.225 * 0.72 * areaTuck * aeroMod * horizSpeed * horizSpeed;

      // Top speed soft governor matching gear tier
      const topSpeedMs = (this.equipment.stats.topSpeed / 3.6) * (s.tucking ? 1.12 : 1.0);
      const speedCapDrag = horizSpeed > topSpeedMs ? (horizSpeed - topSpeedMs) * 1.8 * RIDER_MASS : 0;

      const frictionForce = mu * fn;
      const pushAccel = input.push && horizSpeed < 13.5 ? 6.2 : 0;

      let forwardSpeed = s.vel.dot(tangentForward);
      const netAccel =
        gravAlongHeading +
        pushAccel -
        (frictionForce + dragForce + speedCapDrag) / RIDER_MASS;

      forwardSpeed = Math.max(0, forwardSpeed + netAccel * clampedDt);

      // Blend velocity smoothly onto ski/board track (carving rails vs drift on ice/brake)
      const trackLock = s.braking || s.surface === 'ice' ? 4.5 : 10.5 * Math.min(1.3, gripMult);
      const targetVel = this.tmpTargetVel.copy(tangentForward).multiplyScalar(forwardSpeed);
      s.vel.lerp(targetVel, 1 - Math.exp(-clampedDt * trackLock));

      // Ollie / Jump impulse
      if (input.jumpPressed) {
        const kickerBonus = s.vel.y > 1.5 ? s.vel.y * 0.45 : 0;
        s.vel.y = Math.max(s.vel.y, 0) + (6.4 + kickerBonus) * this.equipment.stats.ollieBoost;
        s.airborne = true;
        s.airtimeSec = 0.01;
        s.airSpinAccumRad = 0;
        s.airBodyYawOffset = 0;
        s.grabsInJump.clear();
      }

      // Advance position and snap/launch from ground
      s.pos.addScaledVector(s.vel, clampedDt);
      const nextGroundY = world.getLocalHeight(s.pos.x, s.pos.z);

      // Launch naturally off steep kicker lips if going fast
      if (!s.airborne && s.pos.y - nextGroundY > 0.42 && s.vel.y > 2.2) {
        s.airborne = true;
        s.airtimeSec = 0.01;
        s.airSpinAccumRad = 0;
        s.airBodyYawOffset = 0;
        s.grabsInJump.clear();
      } else if (!s.airborne) {
        s.pos.y = nextGroundY + (isHover ? 0.14 : 0);
      }
    } else {
      // AIRBORNE PHYSICS & TRICKS
      s.airtimeSec += clampedDt;
      s.tucking = false;
      s.braking = false;
      s.gForce = THREE.MathUtils.lerp(s.gForce, 0.15, 0.2);

      // Gravity + mild air drag
      s.vel.y -= GRAVITY * clampedDt;
      s.vel.x *= 1 - clampedDt * 0.05;
      s.vel.z *= 1 - clampedDt * 0.05;

      // Spin control Q/E
      if (Math.abs(input.spin) > 0.05) {
        const spinDelta = input.spin * 4.9 * this.equipment.stats.airSpinRate * clampedDt;
        s.airSpinAccumRad += Math.abs(spinDelta);
        s.airBodyYawOffset += spinDelta;
      } else if (Math.abs(input.steer) > 0.05) {
        // Subtle air-steer alignment
        const steerAlign = -input.steer * 1.4 * clampedDt;
        s.airBodyYawOffset += steerAlign;
      }

      // Grab state (1/2/3)
      s.activeGrab = input.grab;
      if (input.grab !== 'none') {
        s.grabsInJump.add(input.grab);
      }

      s.pos.addScaledVector(s.vel, clampedDt);
      const nextGroundY = world.getLocalHeight(s.pos.x, s.pos.z);
      if (s.pos.y <= nextGroundY + 0.06 && s.vel.y <= 0) {
        s.pos.y = nextGroundY;
        s.airborne = false;
        this.handleLanding(world);
      }
    }

    // Keep rider inside mountain valley walls (-110m .. +110m from piste center)
    const absZ = s.pos.z + world.getOriginZ();
    const pisteCenter = world.getPisteCenterX(absZ);
    const maxOffset = 95;
    if (s.pos.x < pisteCenter - maxOffset) {
      s.pos.x = pisteCenter - maxOffset;
      s.vel.x = Math.max(0, s.vel.x);
    } else if (s.pos.x > pisteCenter + maxOffset) {
      s.pos.x = pisteCenter + maxOffset;
      s.vel.x = Math.min(0, s.vel.x);
    }

    s.speedMs = Math.hypot(s.vel.x, s.vel.z);
    s.speedKmh = s.speedMs * 3.6;
    s.distanceM = Math.max(s.distanceM, -absZ);

    // Check Crevasse ("Vala Enorme")
    if (!s.airborne && s.surface === 'crevasse') {
      if (s.speedKmh < 58 && !isHover) {
        this.triggerCrash('Caiu na Vala Enorme (Glacier Crevasse) sem velocidade ou salto!');
      } else {
        // High-speed / Hover launches cleanly across!
        s.vel.y = Math.max(s.vel.y, 4.8);
        s.airborne = true;
      }
    }

    void wasAirborne;
  }

  private handleLanding(world: ProceduralWorld): void {
    const s = this.state;
    const normal = world.getSlopeNormal(s.pos.x, s.pos.z, this.tmpNormal);
    // Project velocity onto landing slope so downhill speed carries smoothly
    const intoGround = s.vel.dot(normal);
    if (intoGround < 0) {
      s.vel.addScaledVector(normal, -intoGround);
    }

    // Check landing yaw alignment (mod 2*PI)
    const wrapped = Math.atan2(Math.sin(s.airBodyYawOffset), Math.cos(s.airBodyYawOffset));
    const misalignDeg = Math.abs(THREE.MathUtils.radToDeg(wrapped));

    if (s.airtimeSec > 0.35 && misalignDeg > 58) {
      this.triggerCrash(`Pouso desalinhado (${Math.round(misalignDeg)}°) — Wipeout no impacto!`);
      s.airBodyYawOffset = 0;
      s.airSpinAccumRad = 0;
      s.activeGrab = 'none';
      return;
    }

    // Score clean tricks!
    const spinDeg = THREE.MathUtils.radToDeg(s.airSpinAccumRad);
    const fullSpins = Math.floor((spinDeg + 45) / 180) * 180;
    const grabs = Array.from(s.grabsInJump).filter((g) => g !== 'none');

    s.justLandedImpact = Math.min(1, 0.28 + s.airtimeSec * 0.55);

    if (fullSpins >= 180 || grabs.length > 0 || s.airtimeSec > 0.85) {
      const grabNames = grabs.map((g) => g.toUpperCase()).join('+');
      const spinLabel = fullSpins >= 180 ? `${fullSpins}°` : 'BIG AIR';
      const label = grabNames ? `${grabNames} ${spinLabel}` : spinLabel;

      const basePts = 140 + fullSpins * 1.4 + grabs.length * 220 + Math.round(s.airtimeSec * 90);
      const bonus = 1 + (this.apparel.perk.trickScoreBonus ?? 0);
      const points = Math.round(basePts * bonus);
      const honor = Math.max(25, Math.round(points * 0.18));

      s.lastLandedTrick = { label, points, honor };
      s.trauma = Math.min(0.32, s.airtimeSec * 0.12);
    }

    s.airBodyYawOffset = 0;
    s.airSpinAccumRad = 0;
    s.activeGrab = 'none';
    s.grabsInJump.clear();
  }
}
