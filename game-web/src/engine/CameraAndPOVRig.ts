import * as THREE from 'three';
import {
  ApparelItem,
  CameraMode,
  EquipmentItem,
  TimeOfDay,
} from '../types/game';
import { sharedModelLoader } from './ModelLoader';
import { PhysicsState } from './PhysicsEngine';

export class CameraAndPOVRig {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mode: CameraMode = 'pov';

  // Skier root follows world pos & yaw
  private riderRoot = new THREE.Group();
  private bodyGroup = new THREE.Group();
  private gearSlot = new THREE.Group();

  // First-person / 3rd-person visible limbs
  private leftLeg = new THREE.Mesh();
  private rightLeg = new THREE.Mesh();
  private torso = new THREE.Mesh();
  private helmet = new THREE.Mesh();
  private leftArmGroup = new THREE.Group();
  private rightArmGroup = new THREE.Group();
  private leftPoleHolder = new THREE.Group();
  private rightPoleHolder = new THREE.Group();

  private helmetSpot: THREE.SpotLight;
  private helmetTarget = new THREE.Object3D();

  private currentFov = 74;
  private smoothCamPos = new THREE.Vector3();
  private smoothLookAt = new THREE.Vector3();
  private vorRoll = 0;
  private shakeClock = 0;
  private gearToken = 0;

  private suitPrimaryMat: THREE.MeshStandardMaterial;
  private suitSecondaryMat: THREE.MeshStandardMaterial;
  private suitAccentMat: THREE.MeshStandardMaterial;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    equipment: EquipmentItem,
    apparel: ApparelItem,
    timeOfDay: TimeOfDay
  ) {
    this.scene = scene;
    this.camera = camera;

    this.suitPrimaryMat = new THREE.MeshStandardMaterial({
      color: apparel.primaryColor,
      roughness: 0.55,
      metalness: 0.15,
    });
    this.suitSecondaryMat = new THREE.MeshStandardMaterial({
      color: apparel.secondaryColor,
      roughness: 0.65,
      metalness: 0.1,
    });
    this.suitAccentMat = new THREE.MeshStandardMaterial({
      color: apparel.accentColor,
      roughness: 0.3,
      metalness: 0.6,
    });

    this.riderRoot.add(this.bodyGroup);
    this.bodyGroup.add(this.gearSlot);
    this.scene.add(this.riderRoot);

    this.helmetSpot = new THREE.SpotLight(0xe0f2fe, 0, 95, Math.PI / 5.2, 0.55, 1.15);
    this.scene.add(this.helmetSpot, this.helmetTarget);

    this.buildRiderBody();
    this.setEquipmentAndApparel(equipment, apparel);
    this.setTimeOfDay(timeOfDay);
    this.setCameraMode('pov');
  }

  private buildRiderBody(): void {
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.35 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

    // Legs (visible looking down in POV + full body in Chase cam)
    const legGeo = new THREE.CylinderGeometry(0.105, 0.088, 0.84, 10);
    this.leftLeg = new THREE.Mesh(legGeo, this.suitSecondaryMat);
    this.leftLeg.position.set(-0.14, 0.48, 0);
    this.rightLeg = new THREE.Mesh(legGeo, this.suitSecondaryMat);
    this.rightLeg.position.set(0.14, 0.48, 0);

    // Boots
    const bootGeo = new THREE.BoxGeometry(0.13, 0.18, 0.31);
    const bootL = new THREE.Mesh(bootGeo, bootMat);
    bootL.position.set(0, -0.37, -0.04);
    const bootR = new THREE.Mesh(bootGeo, bootMat);
    bootR.position.set(0, -0.37, -0.04);
    this.leftLeg.add(bootL);
    this.rightLeg.add(bootR);

    // Torso & Helmet (hidden in POV so it never blocks camera, visible in Chase Cam)
    this.torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.26), this.suitPrimaryMat);
    this.torso.position.set(0, 1.16, 0.02);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.27), this.suitAccentMat);
    stripe.position.y = 0.08;
    this.torso.add(stripe);

    this.helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.22 })
    );
    this.helmet.position.set(0, 1.56, -0.02);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.08, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.9, roughness: 0.1 })
    );
    visor.position.set(0, 0.01, -0.1);
    this.helmet.add(visor);

    // Arms + Gloves + Ski Poles
    const buildArm = (side: number, armGroup: THREE.Group, poleHolder: THREE.Group) => {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.054, 0.52, 8), this.suitPrimaryMat);
      sleeve.rotation.x = Math.PI / 2.6;
      sleeve.position.set(0, -0.06, -0.18);
      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.085, 0.12), gloveMat);
      glove.position.set(0, -0.15, -0.4);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.04), this.suitAccentMat);
      cuff.position.set(0, -0.14, -0.32);

      poleHolder.position.set(0, -0.15, -0.42);
      poleHolder.rotation.x = -Math.PI * 0.35;
      const poleFb = sharedModelLoader.getImmediateFallback('ski-pole.glb');
      poleFb.position.y = -0.95;
      poleHolder.add(poleFb);
      void sharedModelLoader.getInstance('ski-pole.glb').then((loaded) => {
        poleHolder.remove(poleFb);
        loaded.position.y = -0.95;
        poleHolder.add(loaded);
      });

      armGroup.position.set(side * 0.27, 1.32, -0.02);
      armGroup.add(sleeve, glove, cuff, poleHolder);
    };

    buildArm(-1, this.leftArmGroup, this.leftPoleHolder);
    buildArm(1, this.rightArmGroup, this.rightPoleHolder);

    this.bodyGroup.add(
      this.leftLeg,
      this.rightLeg,
      this.torso,
      this.helmet,
      this.leftArmGroup,
      this.rightArmGroup
    );
  }

  setEquipmentAndApparel(equipment: EquipmentItem, apparel: ApparelItem): void {
    this.suitPrimaryMat.color.set(apparel.primaryColor);
    this.suitSecondaryMat.color.set(apparel.secondaryColor);
    this.suitAccentMat.color.set(apparel.accentColor);

    const showPoles = equipment.category === 'ski' || equipment.category === 'splitboard';
    this.leftPoleHolder.visible = showPoles;
    this.rightPoleHolder.visible = showPoles;

    // Stance adjustment: skis forward parallel, snowboard/hover angled sideways
    const isBoard = equipment.category === 'snowboard' || equipment.category === 'hover';
    if (isBoard) {
      this.leftLeg.position.set(-0.04, 0.48, -0.24);
      this.rightLeg.position.set(0.04, 0.48, 0.24);
      this.leftLeg.rotation.y = 0.25;
      this.rightLeg.rotation.y = 0.25;
    } else {
      this.leftLeg.position.set(-0.14, 0.48, 0);
      this.rightLeg.position.set(0.14, 0.48, 0);
      this.leftLeg.rotation.y = 0;
      this.rightLeg.rotation.y = 0;
    }

    const token = ++this.gearToken;
    while (this.gearSlot.children.length > 0) {
      this.gearSlot.remove(this.gearSlot.children[0]);
    }
    const fb = sharedModelLoader.getImmediateFallback(equipment.modelFile);
    fb.position.y = 0.02;
    this.gearSlot.add(fb);

    void sharedModelLoader.getInstance(equipment.modelFile).then((loaded) => {
      if (token !== this.gearToken) return;
      this.gearSlot.remove(fb);
      loaded.position.y = 0.02;
      this.gearSlot.add(loaded);
    });
  }

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    if (timeOfDay === 'noite-tenebrosa') {
      this.helmetSpot.intensity = 65;
      this.helmetSpot.distance = 115;
    } else if (timeOfDay === 'noite-iluminada') {
      this.helmetSpot.intensity = 18;
      this.helmetSpot.distance = 65;
    } else {
      this.helmetSpot.intensity = 0;
    }
  }

  setCameraMode(mode: CameraMode): void {
    this.mode = mode;
    const isPov = mode === 'pov';
    this.torso.visible = !isPov;
    this.helmet.visible = !isPov;
  }

  getCameraMode(): CameraMode {
    return this.mode;
  }

  toggleCameraMode(): CameraMode {
    const next: CameraMode = this.mode === 'pov' ? 'chase' : 'pov';
    this.setCameraMode(next);
    return next;
  }

  update(dt: number, phys: PhysicsState): void {
    this.shakeClock += dt * 36;

    // Rider root transform
    this.riderRoot.position.copy(phys.pos);
    this.riderRoot.rotation.set(0, phys.headingYaw + phys.airBodyYawOffset, 0);

    // Body banking lean + crash tumble
    if (phys.crashed) {
      this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, 1.35, 0.16);
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, -0.65, 0.16);
    } else {
      this.bodyGroup.rotation.z = phys.leanAngle;
      const tuckPitch = phys.tucking ? -0.35 : phys.braking ? 0.18 : 0;
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, tuckPitch, 0.18);
    }

    // Arms & poles tuck / grab animation
    const speedNorm = Math.min(1, phys.speedKmh / 120);
    const armSway = Math.sin(this.shakeClock * 0.14) * 0.05 * (0.3 + speedNorm);
    if (phys.activeGrab !== 'none') {
      // Reach down toward skis/board for Grab
      this.leftArmGroup.rotation.x = THREE.MathUtils.lerp(this.leftArmGroup.rotation.x, -0.9, 0.25);
      this.rightArmGroup.rotation.x = THREE.MathUtils.lerp(this.rightArmGroup.rotation.x, -0.85, 0.25);
    } else if (phys.tucking) {
      this.leftArmGroup.rotation.x = THREE.MathUtils.lerp(this.leftArmGroup.rotation.x, -0.45, 0.2);
      this.rightArmGroup.rotation.x = THREE.MathUtils.lerp(this.rightArmGroup.rotation.x, -0.45, 0.2);
    } else {
      this.leftArmGroup.rotation.x = THREE.MathUtils.lerp(this.leftArmGroup.rotation.x, armSway, 0.2);
      this.rightArmGroup.rotation.x = THREE.MathUtils.lerp(this.rightArmGroup.rotation.x, -armSway, 0.2);
    }

    // Dynamic FOV (72° -> 104°) scaled by speed & tuck
    const targetFov = 72 + speedNorm * 28 + (phys.tucking ? 4 : 0);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, 1 - Math.exp(-dt * 5.5));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Forward direction (world space)
    const lookYaw = phys.headingYaw + phys.airBodyYawOffset * 0.25;
    const fwd = new THREE.Vector3(-Math.sin(lookYaw), 0, -Math.cos(lookYaw)).normalize();
    const right = new THREE.Vector3(Math.cos(lookYaw), 0, -Math.sin(lookYaw)).normalize();

    // Speed chatter + crash trauma shake
    const chatterAmp = phys.airborne ? 0 : Math.max(0, (phys.speedKmh - 55) / 110) * 0.022;
    const traumaAmp = phys.trauma * phys.trauma * 0.42;
    const shakeX = Math.sin(this.shakeClock * 1.1) * (chatterAmp + traumaAmp);
    const shakeY = Math.cos(this.shakeClock * 1.47) * (chatterAmp + traumaAmp);

    // Vestibular VOR horizon smoothing (partial lean roll in POV)
    const targetVorRoll = this.mode === 'pov' ? phys.leanAngle * 0.34 : phys.leanAngle * 0.14;
    this.vorRoll = THREE.MathUtils.lerp(this.vorRoll, targetVorRoll, 1 - Math.exp(-dt * 8));

    if (this.mode === 'pov') {
      const eyeHeight = phys.tucking ? 1.18 : 1.56;
      const headOffset = new THREE.Vector3(
        -Math.sin(phys.leanAngle) * 0.35 + shakeX,
        eyeHeight + shakeY,
        phys.tucking ? -0.18 : -0.05
      );
      const desiredEye = phys.pos.clone().add(headOffset);
      if (this.smoothCamPos.lengthSq() === 0) this.smoothCamPos.copy(desiredEye);
      this.smoothCamPos.lerp(desiredEye, 1 - Math.exp(-dt * 26));

      // Look ahead down the slope + subtle pitch down so gear/boots sit naturally at bottom of frame
      const lookDist = 18;
      const lookAhead = phys.pos
        .clone()
        .addScaledVector(fwd, lookDist)
        .addScaledVector(right, -phys.leanAngle * 2.2)
        .add(new THREE.Vector3(0, -4.6, 0));
      if (this.smoothLookAt.lengthSq() === 0) this.smoothLookAt.copy(lookAhead);
      this.smoothLookAt.lerp(lookAhead, 1 - Math.exp(-dt * 14));

      this.camera.position.copy(this.smoothCamPos);
      this.camera.lookAt(this.smoothLookAt);
      this.camera.rotateZ(this.vorRoll);
    } else {
      // 3rd-person Chase Cam
      const chaseBack = 5.4 + speedNorm * 1.4;
      const chaseUp = 2.65 + (phys.airborne ? 0.5 : 0);
      const desiredPos = phys.pos
        .clone()
        .addScaledVector(fwd, -chaseBack)
        .add(new THREE.Vector3(shakeX, chaseUp + shakeY, 0));
      if (this.smoothCamPos.lengthSq() === 0) this.smoothCamPos.copy(desiredPos);
      this.smoothCamPos.lerp(desiredPos, 1 - Math.exp(-dt * 11));

      const targetLook = phys.pos
        .clone()
        .addScaledVector(fwd, 9)
        .add(new THREE.Vector3(0, 0.85, 0));
      if (this.smoothLookAt.lengthSq() === 0) this.smoothLookAt.copy(targetLook);
      this.smoothLookAt.lerp(targetLook, 1 - Math.exp(-dt * 12));

      this.camera.position.copy(this.smoothCamPos);
      this.camera.lookAt(this.smoothLookAt);
      this.camera.rotateZ(this.vorRoll);
    }

    // Update Helmet SpotLight in Noite Tenebrosa
    if (this.helmetSpot.intensity > 0.1) {
      this.helmetSpot.position.set(phys.pos.x, phys.pos.y + 1.68, phys.pos.z);
      this.helmetTarget.position
        .copy(phys.pos)
        .addScaledVector(fwd, 32)
        .add(new THREE.Vector3(0, -7.5, 0));
      this.helmetTarget.updateMatrixWorld();
    }
  }

  onRebase(deltaZ: number, deltaY: number): void {
    this.smoothCamPos.z += deltaZ;
    this.smoothCamPos.y += deltaY;
    this.smoothLookAt.z += deltaZ;
    this.smoothLookAt.y += deltaY;
  }

  dispose(): void {
    this.scene.remove(this.riderRoot, this.helmetSpot, this.helmetTarget);
  }
}
