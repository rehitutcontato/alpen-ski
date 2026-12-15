import * as THREE from 'three';
import {
  ApparelItem,
  EquipmentItem,
  GrabType,
  InputState,
  RunConfig,
} from '../types/game';
import { ProceduralWorld, SurfaceType, WorldJibFeature } from './ProceduralWorld';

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
  airFlipAccumRad: number;
  airBodyPitchOffset: number;
  activeGrab: GrabType;
  grabsInJump: Set<GrabType>;
  grinding: boolean;
  activeJibId: number | null;
  grindLabel: string;
  grindTimeSec: number;
  grindStyleDeg: number;
  justLockedGrind: boolean;
  justExitedGrind: { label: string; points: number; honor: number } | null;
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
  abilityActive: boolean; // habilidade ativa neste frame
  abilityHeat: number; // 0..1 (Afterburner)
  abilityOverheated: boolean;
  abilityEnergy: number; // 0..1 (lateral-dash)
  abilityCooldownRatio: number; // 0..1 (1 = pronto)
  gliding: boolean; // levitation / wind-wings no ar
  glideRemainingRatio: number; // 0..1
  dashTriggered: boolean; // edge 1 frame
  dashPulseDirX: number; // -1, 0, +1
  justSmashedObstacle: boolean; // edge 1 frame (snow-tank)
}

export class PhysicsEngine {
  state: PhysicsState;
  private equipment: EquipmentItem;
  private apparel: ApparelItem;
  private runConfig: RunConfig;
  private activeJib: WorldJibFeature | null = null;
  private grindCooldown = 0;
  private abilityCooldown = 0;
  private prevAbilityHeld = false;
  private startBoostUsed = false;
  private glideTimeSec = 0;
  private dashActiveTimer = 0;

  private get abilityId(): string | undefined {
    return this.equipment.ability?.id;
  }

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
    const startAbsZ = world.getOriginZ();
    const startX = world.getPisteCenterX(startAbsZ);
    const startY = world.getLocalHeight(startX, 0);
    const lookAheadX = world.getPisteCenterX(startAbsZ - 14);
    const startYaw = THREE.MathUtils.clamp(Math.atan2(-(lookAheadX - startX), 14), -0.65, 0.65);
    const startNormal = world.getSlopeNormal(startX, 0, new THREE.Vector3());
    const startSlopeDeg = THREE.MathUtils.radToDeg(
      Math.acos(THREE.MathUtils.clamp(startNormal.y, 0.2, 1))
    );

    this.state = {
      pos: new THREE.Vector3(startX, startY, 0),
      vel: new THREE.Vector3(-Math.sin(startYaw) * 5.5, 0, -Math.cos(startYaw) * 5.5),
      headingYaw: startYaw,
      leanAngle: 0,
      gForce: 1.0,
      slopeDeg: startSlopeDeg,
      speedMs: 5.5,
      speedKmh: 19.8,
      airborne: false,
      airtimeSec: 0,
      airSpinAccumRad: 0,
      airBodyYawOffset: 0,
      airFlipAccumRad: 0,
      airBodyPitchOffset: 0,
      activeGrab: 'none',
      grabsInJump: new Set(),
      grinding: false,
      activeJibId: null,
      grindLabel: '',
      grindTimeSec: 0,
      grindStyleDeg: 0,
      justLockedGrind: false,
      justExitedGrind: null,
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
      abilityActive: false,
      abilityHeat: 0,
      abilityOverheated: false,
      abilityEnergy: 1,
      abilityCooldownRatio: 1,
      gliding: false,
      glideRemainingRatio: 1,
      dashTriggered: false,
      dashPulseDirX: 0,
      justSmashedObstacle: false,
    };
  }

  setGear(equipment: EquipmentItem, apparel: ApparelItem): void {
    this.equipment = equipment;
    this.apparel = apparel;
  }

  reset(world: ProceduralWorld): void {
    const startAbsZ = world.getOriginZ();
    const startX = world.getPisteCenterX(startAbsZ);
    const startY = world.getLocalHeight(startX, 0);
    const lookAheadX = world.getPisteCenterX(startAbsZ - 14);
    const startYaw = THREE.MathUtils.clamp(Math.atan2(-(lookAheadX - startX), 14), -0.65, 0.65);
    world.getSlopeNormal(startX, 0, this.state.slopeNormal);
    this.activeJib = null;
    this.grindCooldown = 0;
    this.abilityCooldown = 0;
    this.prevAbilityHeld = false;
    this.startBoostUsed = false;
    this.glideTimeSec = 0;
    this.dashActiveTimer = 0;
    this.state.abilityActive = false;
    this.state.abilityHeat = 0;
    this.state.abilityOverheated = false;
    this.state.abilityEnergy = 1;
    this.state.abilityCooldownRatio = 1;
    this.state.gliding = false;
    this.state.glideRemainingRatio = 1;
    this.state.dashTriggered = false;
    this.state.dashPulseDirX = 0;
    this.state.justSmashedObstacle = false;

    this.state.pos.set(startX, startY, 0);
    this.state.vel.set(-Math.sin(startYaw) * 5.5, 0, -Math.cos(startYaw) * 5.5);
    this.state.headingYaw = startYaw;
    this.state.leanAngle = 0;
    this.state.gForce = 1.0;
    this.state.airborne = false;
    this.state.airtimeSec = 0;
    this.state.airSpinAccumRad = 0;
    this.state.airBodyYawOffset = 0;
    this.state.airFlipAccumRad = 0;
    this.state.airBodyPitchOffset = 0;
    this.state.activeGrab = 'none';
    this.state.grabsInJump.clear();
    this.state.grinding = false;
    this.state.activeJibId = null;
    this.state.grindLabel = '';
    this.state.grindTimeSec = 0;
    this.state.grindStyleDeg = 0;
    this.state.justLockedGrind = false;
    this.state.justExitedGrind = null;
    this.state.justLandedImpact = 0;
    this.state.distanceM = 0;
    this.state.crashed = false;
    this.state.crashReason = null;
    this.state.trauma = 0;
    this.state.lastLandedTrick = null;
  }

  triggerCrash(reason: string): void {
    if (this.state.crashed) return;
    this.state.crashed = true;
    this.state.grinding = false;
    this.activeJib = null;
    this.state.crashReason = reason;
    this.state.trauma = 1.0;
    this.state.vel.multiplyScalar(0.18);
  }

  private trySnapOntoJib(world: ProceduralWorld): boolean {
    if (this.grindCooldown > 0) return false;
    const s = this.state;
    const absZ = s.pos.z + world.getOriginZ();
    const jibs = world.getJibFeatures();

    for (let i = 0; i < jibs.length; i++) {
      const jib = jibs[i];
      if (absZ > jib.startAbsZ + 0.35 || absZ < jib.endAbsZ + 0.45) continue;
      const sample = world.sampleJibCenterAndHeight(jib, absZ);
      const dx = Math.abs(s.pos.x - sample.x);
      if (dx > jib.halfWidth + 0.65) continue;

      const dy = s.pos.y - sample.localY;
      if (dy >= -0.6 && dy <= 1.25 && s.vel.y <= 4.2) {
        // Check if mid-flip is wildly inverted onto a rail
        const wrappedPitch = Math.abs(
          THREE.MathUtils.radToDeg(
            Math.atan2(Math.sin(s.airBodyPitchOffset), Math.cos(s.airBodyPitchOffset))
          )
        );
        if (s.airborne && wrappedPitch > 105) {
          this.triggerCrash('Bateu invertido no rail durante o flip!');
          return false;
        }

        // Lock onto jib!
        this.activeJib = jib;
        s.grinding = true;
        s.activeJibId = jib.id;
        s.grindTimeSec = 0;
        s.grindStyleDeg = 0;
        s.grindLabel = `${jib.label} · 50-50`;
        s.justLockedGrind = true;
        s.airborne = false;
        s.airtimeSec = 0;
        s.airBodyYawOffset = 0;
        s.airBodyPitchOffset = 0;
        s.activeGrab = 'none';
        s.pos.y = sample.localY + 0.04;
        s.vel.y = 0;
        return true;
      }
    }
    return false;
  }

  private finishGrind(popOllie: boolean): void {
    const s = this.state;
    const jib = this.activeJib;
    const dur = s.grindTimeSec;
    const styleBonus = Math.abs(s.grindStyleDeg) > 40 ? 'BOARDSLIDE' : s.tucking ? 'NOSEPRESS' : '50-50';
    const jibName = jib ? jib.label : 'RAIL';

    if (dur >= 0.14) {
      const pts = Math.round((180 + dur * 420) * (1 + (this.apparel.perk.trickScoreBonus ?? 0)));
      const honor = Math.max(30, Math.round(pts * 0.2));
      s.justExitedGrind = {
        label: `${jibName} ${styleBonus}`,
        points: pts,
        honor,
      };
    }

    this.activeJib = null;
    this.grindCooldown = 0.25;
    s.grinding = false;
    s.activeJibId = null;
    s.grindLabel = '';
    s.grindTimeSec = 0;
    s.grindStyleDeg = 0;

    if (popOllie) {
      s.vel.y = 7.4 * this.equipment.stats.ollieBoost;
      s.airborne = true;
      s.airtimeSec = 0.01;
      s.airSpinAccumRad = 0;
      s.airFlipAccumRad = 0;
      s.airBodyYawOffset = 0;
      s.airBodyPitchOffset = 0;
      s.grabsInJump.clear();
    } else {
      s.vel.y = Math.max(s.vel.y, 2.6);
      s.airborne = true;
      s.airtimeSec = 0.01;
    }
  }

  step(dt: number, input: InputState, world: ProceduralWorld): void {
    const s = this.state;
    s.lastLandedTrick = null;
    s.justLockedGrind = false;
    s.justExitedGrind = null;
    s.dashTriggered = false;
    s.dashPulseDirX = 0;
    s.justSmashedObstacle = false;
    s.trauma = Math.max(0, s.trauma - dt * 1.45);
    s.justLandedImpact = Math.max(0, s.justLandedImpact - dt * 3.8);
    if (this.grindCooldown > 0) this.grindCooldown = Math.max(0, this.grindCooldown - dt);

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

    // 0. Active Rail / Box / Rainbow / Log Grinding state
    if (s.grinding && this.activeJib) {
      const jib = this.activeJib;
      s.grindTimeSec += clampedDt;
      s.tucking = input.tuck;
      s.braking = false;

      const targetSpeed = Math.max(15.0, Math.hypot(s.vel.x, s.vel.z));
      const jibDx = jib.endX - jib.startX;
      const jibDz = jib.endAbsZ - jib.startAbsZ;
      const jibDy = jib.endRawY - jib.startRawY;
      const jibLen3D = Math.hypot(jibDx, jibDy, jibDz) || 1;
      s.vel.set(
        (jibDx / jibLen3D) * targetSpeed,
        (jibDy / jibLen3D) * targetSpeed,
        (jibDz / jibLen3D) * targetSpeed
      );
      s.headingYaw = Math.atan2(-jibDx, -jibDz);
      s.pos.addScaledVector(s.vel, clampedDt);

      const nextAbsZ = s.pos.z + world.getOriginZ();
      if (nextAbsZ < jib.endAbsZ) {
        this.finishGrind(false);
      } else if (input.jumpPressed) {
        this.finishGrind(true);
      } else {
        const sample = world.sampleJibCenterAndHeight(jib, nextAbsZ);
        s.pos.x = THREE.MathUtils.lerp(
          s.pos.x,
          sample.x + input.steer * (jib.halfWidth * 0.45),
          1 - Math.exp(-clampedDt * 14)
        );
        s.pos.y = sample.localY + 0.04;

        let targetStyleDeg = 0;
        if (Math.abs(input.steer) > 0.25 || Math.abs(input.spin) > 0.25) {
          targetStyleDeg = (input.steer !== 0 ? -Math.sign(input.steer) : Math.sign(input.spin)) * 78;
        }
        s.grindStyleDeg = THREE.MathUtils.lerp(
          s.grindStyleDeg,
          targetStyleDeg,
          1 - Math.exp(-clampedDt * 12)
        );
        const styleName =
          Math.abs(s.grindStyleDeg) > 40
            ? 'BOARDSLIDE'
            : s.tucking
              ? 'NOSEPRESS'
              : '50-50';
        s.grindLabel = `${jib.label} · ${styleName}`;
        s.leanAngle = THREE.MathUtils.lerp(s.leanAngle, input.steer * 0.25, 0.2);
      }

      s.speedMs = Math.hypot(s.vel.x, s.vel.z);
      s.speedKmh = s.speedMs * 3.6;
      const curAbsZ = s.pos.z + world.getOriginZ();
      s.distanceM = Math.max(s.distanceM, Math.max(0, world.getStartAbsZ() - curAbsZ));
      return;
    }

    const groundY = world.getLocalHeight(s.pos.x, s.pos.z);
    const normal = world.getSlopeNormal(s.pos.x, s.pos.z, this.tmpNormal);
    s.slopeNormal.copy(normal);
    s.surface = world.getSurfaceAt(s.pos.x, s.pos.z);

    const cosSlope = Math.min(1, Math.max(0.2, normal.y));
    const slopeRad = Math.acos(cosSlope);
    s.slopeDeg = THREE.MathUtils.radToDeg(slopeRad);

    const heightAboveGround = s.pos.y - groundY;
    const wasAirborne = s.airborne;
    if (!s.airborne && heightAboveGround > 0.35 && s.vel.y > 0.5) {
      s.airborne = true;
    } else if (s.airborne && heightAboveGround <= 0.08 && s.vel.y <= 0) {
      s.airborne = false;
      this.handleLanding(world);
    }

    const isHover = this.equipment.category === 'hover';
    const abId = this.abilityId;
    const abHeld = Boolean(input.ability);
    const abEdge = abHeld && !this.prevAbilityHeld;
    this.prevAbilityHeld = abHeld;
    if (this.abilityCooldown > 0) this.abilityCooldown = Math.max(0, this.abilityCooldown - clampedDt);
    s.abilityActive = false;
    s.abilityCooldownRatio =
      this.abilityCooldown > 0 ? Math.max(0, 1 - this.abilityCooldown / 0.45) : 1;

    // Afterburner: aquece enquanto ativo, esfria quando solto; trava ao superaquecer.
    if (abId === 'afterburner') {
      if (s.abilityOverheated && s.abilityHeat < 0.4) s.abilityOverheated = false;
      if (abHeld && !s.abilityOverheated && !s.crashed) {
        s.abilityActive = true;
        s.abilityHeat = Math.min(1, s.abilityHeat + clampedDt / 5);
        if (s.abilityHeat >= 1) s.abilityOverheated = true;
      } else {
        s.abilityHeat = Math.max(0, s.abilityHeat - clampedDt / 3.5);
      }
    }

    // Zigue-Zague Rápido: desvio lateral instantâneo + impulso de bastões na largada.
    if (abId === 'quick-zigzag' && abEdge && !s.crashed) {
      if (!this.startBoostUsed && s.distanceM < 12 && !s.airborne) {
        this.startBoostUsed = true;
        s.vel.x += -Math.sin(s.headingYaw) * 4.5;
        s.vel.z += -Math.cos(s.headingYaw) * 4.5;
        s.abilityActive = true;
      } else if (this.abilityCooldown <= 0 && Math.abs(input.steer) > 0.1) {
        const dir = Math.sign(input.steer);
        s.pos.x += dir * 1.3;
        s.vel.x += dir * 3.2;
        this.abilityCooldown = 0.45;
        s.abilityActive = true;
      }
    }

    // Dash Lateral (Roller-Jet Skis): consome energia para arrancada frontal ou lateral.
    if (abId === 'lateral-dash') {
      s.abilityEnergy = Math.min(1, s.abilityEnergy + clampedDt * 0.22);
      if (this.dashActiveTimer > 0) {
        this.dashActiveTimer = Math.max(0, this.dashActiveTimer - clampedDt);
        s.abilityActive = true;
      }
      if (abEdge && !s.crashed && this.abilityCooldown <= 0 && s.abilityEnergy >= 0.32) {
        s.abilityEnergy = Math.max(0, s.abilityEnergy - 0.34);
        this.abilityCooldown = 0.35;
        this.dashActiveTimer = 0.28;
        s.abilityActive = true;
        s.dashTriggered = true;
        if (Math.abs(input.steer) > 0.15) {
          const dir = Math.sign(input.steer);
          s.dashPulseDirX = dir;
          s.vel.x += dir * 11.5;
          s.pos.x += dir * 0.85;
          s.vel.z += -Math.cos(s.headingYaw) * 3.5;
        } else {
          s.dashPulseDirX = 0;
          s.vel.x += -Math.sin(s.headingYaw) * 11.5;
          s.vel.z += -Math.cos(s.headingYaw) * 11.5;
        }
      }
    }

    if (!s.airborne) {
      s.airtimeSec = 0;
      s.activeGrab = 'none';
      this.glideTimeSec = 0;
      s.gliding = false;
      s.glideRemainingRatio = 1;
      s.tucking = input.tuck && !input.brake;
      s.braking = input.brake;

      const maxLeanRad = THREE.MathUtils.degToRad(52);
      const targetLean = -input.steer * maxLeanRad * (input.brake ? 0.68 : 1.0);
      s.leanAngle = THREE.MathUtils.lerp(
        s.leanAngle,
        targetLean,
        1 - Math.exp(-clampedDt * (abId === 'perfect-balance' ? 15.0 : 10.0))
      );

      const horizSpeed = Math.hypot(s.vel.x, s.vel.z);
      const phi = Math.min(1.12, Math.abs(s.leanAngle));
      const rSc = this.equipment.stats.carveRadiusM;
      const carveRadius =
        abId === 'absolute-traction'
          ? Math.max(2.1, rSc * Math.cos(phi) * 0.52)
          : Math.max(4.4, rSc * Math.cos(phi));

      let gripMult = this.equipment.stats.edgeGrip;
      if (s.surface === 'ice') {
        gripMult *=
          abId === 'absolute-traction'
            ? 1.45
            : abId === 'levitation'
              ? 1.0
              : abId === 'plasma-cut'
                ? 1.1
                : 0.62;
      }
      if (s.surface === 'powder' && abId !== 'absolute-traction' && abId !== 'levitation') {
        gripMult *= 0.78 * Math.min(1.2, this.equipment.stats.powderFloat);
      }
      if (abId === 'absolute-traction' && s.slopeDeg > 20) gripMult *= 1.2;
      if (s.braking || input.drift) gripMult *= 0.74;

      const maxGripSteer = abId === 'absolute-traction' ? 2.1 : 1.32;
      const steerRate =
        Math.abs(input.steer) > 0.025 && horizSpeed > 1.2
          ? -input.steer * (horizSpeed / carveRadius) * Math.min(maxGripSteer, gripMult)
          : 0;

      s.headingYaw += steerRate * clampedDt;
      const maxYaw = abId === 'absolute-traction' ? 1.57 : 1.5;
      s.headingYaw = THREE.MathUtils.clamp(s.headingYaw, -maxYaw, maxYaw);
      if (
        abId === 'absolute-traction' &&
        (Math.abs(input.steer) > 0.3 || s.surface === 'ice' || s.slopeDeg > 22)
      ) {
        s.abilityActive = true;
      }

      const latAccel = Math.abs(input.steer) > 0.05 ? (horizSpeed * horizSpeed) / carveRadius : 0;
      const gLat = (latAccel / GRAVITY) * Math.min(1, gripMult);
      s.gForce = THREE.MathUtils.lerp(s.gForce, Math.sqrt(1 + gLat * gLat), 0.25);

      this.tmpForward.set(-Math.sin(s.headingYaw), 0, -Math.cos(s.headingYaw)).normalize();
      const tangentForward = this.tmpTanFwd
        .copy(this.tmpForward)
        .addScaledVector(normal, -this.tmpForward.dot(normal))
        .normalize();

      this.tmpGravVec.set(0, -GRAVITY, 0);
      const gravTangent = this.tmpGravTan
        .copy(this.tmpGravVec)
        .addScaledVector(normal, -this.tmpGravVec.dot(normal));
      let gravAlongHeading = gravTangent.dot(tangentForward);
      // Afterburner ignora a inclinação do terreno (sobe morros pequenos).
      if (s.abilityActive && abId === 'afterburner' && gravAlongHeading < 0) gravAlongHeading = 0;

      const fn = RIDER_MASS * GRAVITY * cosSlope;

      let mu = 0.021;
      if (s.surface === 'ice') mu = 0.011;
      if (s.surface === 'powder') {
        mu = isHover ? 0.016 : 0.062 / Math.max(0.7, this.equipment.stats.powderFloat);
      }
      if (this.runConfig.weather === 'nevasca') mu += 0.008;
      // Equilíbrio Perfeito: curvas fechadas não custam velocidade na neve fofa.
      if (abId === 'perfect-balance' && s.surface === 'powder') mu *= 0.45;
      // Corte de Plasma: voa no gelo, afunda na neve fofa.
      if (abId === 'plasma-cut') {
        if (s.surface === 'ice') mu *= 0.4;
        else if (s.surface === 'powder') mu *= 2.4;
      }
      // Flutuação (Hoverboard Magnético): ignora completamente o atrito do terreno.
      if (abId === 'levitation') {
        mu = 0.004;
      }
      if (s.braking) {
        mu += 0.28 + Math.abs(input.steer) * 0.22;
      }

      const areaTuck = s.tucking ? 0.31 : 0.62;
      const aeroMod =
        this.equipment.stats.aeroDragFactor * (1 - (this.apparel.perk.aeroBonus ?? 0));
      const dragForce = 0.5 * 1.225 * 0.72 * areaTuck * aeroMod * horizSpeed * horizSpeed;

      let abilityTopMult = 1;
      if (s.abilityActive && abId === 'afterburner') abilityTopMult = 1.5;
      if (abId === 'plasma-cut') {
        if (s.surface === 'ice') abilityTopMult = 1.35;
        else if (s.surface === 'powder') abilityTopMult = 0.6;
      }
      const topSpeedMs =
        (this.equipment.stats.topSpeed / 3.6) * (s.tucking ? 1.12 : 1.0) * abilityTopMult;
      const speedCapDrag =
        horizSpeed > topSpeedMs ? (horizSpeed - topSpeedMs) * 1.8 * RIDER_MASS : 0;

      const frictionForce = mu * fn;
      // Extra skating / pole-push thrust on uphill climbs (gravAlongHeading < 0) so climbs never stall!
      const uphillAssist = gravAlongHeading < -0.15;
      const pushCap = uphillAssist ? 19.0 : 14.5;
      const pushAccel =
        (input.push && horizSpeed < pushCap ? (uphillAssist ? 10.6 : 6.6) : 0) +
        (s.abilityActive && abId === 'afterburner' ? 15 : 0);

      let forwardSpeed = s.vel.dot(tangentForward);
      const netAccel =
        gravAlongHeading +
        pushAccel -
        (frictionForce + dragForce + speedCapDrag) / RIDER_MASS;

      forwardSpeed = Math.max(0, forwardSpeed + netAccel * clampedDt);

      const trackLock =
        abId === 'absolute-traction' && !s.braking
          ? 34.0
          : s.braking || input.drift || s.surface === 'ice'
            ? 4.6
            : 11.2 * Math.min(1.35, gripMult);
      const targetVel = this.tmpTargetVel.copy(tangentForward).multiplyScalar(forwardSpeed);
      s.vel.lerp(targetVel, 1 - Math.exp(-clampedDt * trackLock));

      if (input.jumpPressed) {
        const kickerBonus = s.vel.y > 1.5 ? s.vel.y * 0.45 : 0;
        s.vel.y = Math.max(s.vel.y, 0) + (6.6 + kickerBonus) * this.equipment.stats.ollieBoost;
        if (abId === 'wind-wings' && kickerBonus > 0) s.vel.y *= 1.1;
        s.airborne = true;
        s.airtimeSec = 0.01;
        s.airSpinAccumRad = 0;
        s.airFlipAccumRad = 0;
        s.airBodyYawOffset = 0;
        s.airBodyPitchOffset = 0;
        s.grabsInJump.clear();
      }

      s.pos.addScaledVector(s.vel, clampedDt);
      if (!this.trySnapOntoJib(world)) {
        const nextGroundY = world.getLocalHeight(s.pos.x, s.pos.z);

        if (!s.airborne && s.pos.y - nextGroundY > 0.42 && s.vel.y > 2.1) {
          if (abId === 'wind-wings') s.vel.y *= 1.14;
          s.airborne = true;
          s.airtimeSec = 0.01;
          s.airSpinAccumRad = 0;
          s.airFlipAccumRad = 0;
          s.airBodyYawOffset = 0;
          s.airBodyPitchOffset = 0;
          s.grabsInJump.clear();
        } else if (!s.airborne) {
          s.pos.y = nextGroundY + (abId === 'levitation' ? 0.16 : isHover ? 0.14 : 0);
        }
      }
    } else {
      // AIRBORNE PHYSICS & TRICKS (Spin Q/E + Front/Backflip W/S + Grabs 1/2/3)
      s.airtimeSec += clampedDt;
      s.tucking = false;
      s.braking = false;
      s.gForce = THREE.MathUtils.lerp(s.gForce, 0.15, 0.2);

      if (abId === 'levitation' && s.vel.y < 0.2 && this.glideTimeSec < 2.0) {
        // Flutuação (Hoverboard Magnético): plana por até 2s no ar após rampas.
        this.glideTimeSec = Math.min(2.0, this.glideTimeSec + clampedDt);
        s.gliding = true;
        s.abilityActive = true;
        s.glideRemainingRatio = Math.max(0, 1 - this.glideTimeSec / 2.0);
        s.vel.y -= GRAVITY * 0.15 * clampedDt;
        s.vel.y = Math.max(s.vel.y, -1.6);
        s.vel.x *= 1 - clampedDt * 0.02;
        s.vel.z *= 1 - clampedDt * 0.02;
      } else if (abId === 'wind-wings' && s.airtimeSec > 0.15 && s.vel.y < 1.5) {
        // Asas de Vento (Skis de Salto Olímpico): plana por longas distâncias com sustentação frontal.
        s.gliding = true;
        s.abilityActive = true;
        s.glideRemainingRatio = 1;
        s.vel.y -= GRAVITY * 0.24 * clampedDt;
        s.vel.y = Math.max(s.vel.y, -2.5);
        s.vel.x *= 1 - clampedDt * 0.008;
        s.vel.z *= 1 - clampedDt * 0.008;
        const glideLift = 1.6 * clampedDt;
        s.vel.x += -Math.sin(s.headingYaw) * glideLift;
        s.vel.z += -Math.cos(s.headingYaw) * glideLift;
      } else {
        s.gliding = false;
        if (abId === 'levitation') {
          s.glideRemainingRatio = Math.max(0, 1 - this.glideTimeSec / 2.0);
        }
        s.vel.y -= GRAVITY * clampedDt;
        s.vel.x *= 1 - clampedDt * 0.05;
        s.vel.z *= 1 - clampedDt * 0.05;
      }

      // Spin control Q/E
      if (Math.abs(input.spin) > 0.05) {
        const spinDelta = input.spin * 5.0 * this.equipment.stats.airSpinRate * (abId === 'aerial-flip' ? 1.25 : 1) * clampedDt;
        s.airSpinAccumRad += Math.abs(spinDelta);
        s.airBodyYawOffset += spinDelta;
      } else if (Math.abs(input.steer) > 0.05) {
        const steerAlign = -input.steer * 1.45 * clampedDt;
        s.airBodyYawOffset += steerAlign;
      }

      // Flip control (W/Up = Frontflip +1 -> pitch forward/negative X; S/Down = Backflip -1 -> pitch back/positive X)
      if (Math.abs(input.flip) > 0.05) {
        const flipDelta = -input.flip * 5.35 * this.equipment.stats.airSpinRate * (abId === 'aerial-flip' ? 1.25 : 1) * clampedDt;
        s.airFlipAccumRad += Math.abs(flipDelta);
        s.airBodyPitchOffset += flipDelta;
      } else {
        // Gentle auto-level assist when close to upright
        const wrappedPitch = Math.atan2(
          Math.sin(s.airBodyPitchOffset),
          Math.cos(s.airBodyPitchOffset)
        );
        if (Math.abs(wrappedPitch) < THREE.MathUtils.degToRad(36)) {
          s.airBodyPitchOffset -= wrappedPitch * Math.min(1, clampedDt * 4.5);
        }
      }

      s.activeGrab = input.grab;
      if (input.grab !== 'none') {
        s.grabsInJump.add(input.grab);
      }

      s.pos.addScaledVector(s.vel, clampedDt);
      if (!this.trySnapOntoJib(world)) {
        const nextGroundY = world.getLocalHeight(s.pos.x, s.pos.z);
        if (s.pos.y <= nextGroundY + 0.06 && s.vel.y <= 0) {
          s.pos.y = nextGroundY;
          s.airborne = false;
          s.gliding = false;
          this.glideTimeSec = 0;
          s.glideRemainingRatio = 1;
          this.handleLanding(world);
        }
      }
    }

    // Keep rider inside mountain valley walls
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
    s.distanceM = Math.max(s.distanceM, Math.max(0, world.getStartAbsZ() - absZ));

    // Check Crevasse ("Vala Enorme")
    if (!s.airborne && !s.grinding && s.surface === 'crevasse') {
      if (s.speedKmh < 58 && !isHover) {
        this.triggerCrash('Caiu na Vala Enorme (Glacier Crevasse) sem velocidade ou salto!');
      } else {
        s.vel.y = Math.max(s.vel.y, 4.8);
        s.airborne = true;
      }
    }

    void wasAirborne;
  }

  private handleLanding(world: ProceduralWorld): void {
    const s = this.state;
    const normal = world.getSlopeNormal(s.pos.x, s.pos.z, this.tmpNormal);
    const intoGround = s.vel.dot(normal);
    if (intoGround < 0) {
      s.vel.addScaledVector(normal, -intoGround);
    }

    const wrappedYaw = Math.atan2(Math.sin(s.airBodyYawOffset), Math.cos(s.airBodyYawOffset));
    const misalignYawDeg = Math.abs(THREE.MathUtils.radToDeg(wrappedYaw));

    const wrappedPitch = Math.atan2(Math.sin(s.airBodyPitchOffset), Math.cos(s.airBodyPitchOffset));
    const misalignPitchDeg = Math.abs(THREE.MathUtils.radToDeg(wrappedPitch));

    if (s.airtimeSec > 0.35 && (misalignYawDeg > (this.abilityId === 'perfect-balance' ? 78 : 60) || misalignPitchDeg > (this.abilityId === 'perfect-balance' ? 80 : 64))) {
      const reason =
        misalignPitchDeg > 64
          ? `Pouso de cabeça no flip (${Math.round(misalignPitchDeg)}°) — Wipeout!`
          : `Pouso desalinhado (${Math.round(misalignYawDeg)}°) — Wipeout no impacto!`;
      this.triggerCrash(reason);
      s.airBodyYawOffset = 0;
      s.airBodyPitchOffset = 0;
      s.airSpinAccumRad = 0;
      s.airFlipAccumRad = 0;
      s.activeGrab = 'none';
      return;
    }

    const spinDeg = THREE.MathUtils.radToDeg(s.airSpinAccumRad);
    const fullSpins = Math.floor((spinDeg + 45) / 180) * 180;
    const flipDeg = THREE.MathUtils.radToDeg(s.airFlipAccumRad);
    const fullFlips = Math.floor((flipDeg + 55) / 360);
    const grabs = Array.from(s.grabsInJump).filter((g) => g !== 'none');

    s.justLandedImpact = Math.min(1, 0.28 + s.airtimeSec * 0.55);

    if (fullSpins >= 180 || fullFlips >= 1 || grabs.length > 0 || s.airtimeSec > 0.85) {
      const grabNames = grabs.map((g) => g.toUpperCase()).join('+');
      const flipName =
        fullFlips >= 2
          ? `${fullFlips}x FLIP`
          : fullFlips === 1
            ? s.airBodyPitchOffset < 0
              ? 'FRONTFLIP'
              : 'BACKFLIP'
            : '';
      const spinLabel = fullSpins >= 180 ? `${fullSpins}°` : '';
      const parts = [grabNames, flipName, spinLabel].filter(Boolean);
      const label = parts.length > 0 ? parts.join(' ') : 'BIG AIR';

      const basePts =
        140 +
        fullSpins * 1.45 +
        fullFlips * 360 +
        grabs.length * 220 +
        Math.round(s.airtimeSec * 90);
      let bonus = 1 + (this.apparel.perk.trickScoreBonus ?? 0);
      // Flip Aéreo (Snowskate): kickflips multiplicam o combo e dão impulso ao pousar.
      if (this.abilityId === 'aerial-flip' && (fullFlips >= 1 || fullSpins >= 180)) {
        const n = fullFlips + Math.floor(fullSpins / 180);
        bonus *= 1 + 0.35 * n;
        s.vel.x += -Math.sin(s.headingYaw) * 1.6 * Math.min(3, n);
        s.vel.z += -Math.cos(s.headingYaw) * 1.6 * Math.min(3, n);
      }
      const points = Math.round(basePts * bonus);
      const honor = Math.max(25, Math.round(points * 0.18));

      s.lastLandedTrick = { label, points, honor };
      s.trauma = Math.min(0.32, s.airtimeSec * 0.12);
    }

    s.airBodyYawOffset = 0;
    s.airBodyPitchOffset = 0;
    s.airSpinAccumRad = 0;
    s.airFlipAccumRad = 0;
    s.activeGrab = 'none';
    s.grabsInJump.clear();
  }
}
