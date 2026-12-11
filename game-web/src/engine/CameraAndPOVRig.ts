import * as THREE from 'three';
import {
  ApparelItem,
  CameraMode,
  EquipmentItem,
  TimeOfDay,
} from '../types/game';
import { sharedModelLoader, tintEquipmentInstance } from './ModelLoader';
import { PhysicsState } from './PhysicsEngine';

export class CameraAndPOVRig {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mode: CameraMode = 'pov';

  // Skier root follows world pos, slope surface normal, and heading yaw
  private riderRoot = new THREE.Group();
  private bodyGroup = new THREE.Group();
  private gearSlot = new THREE.Group();

  // Articulated limbs & body (sculpted athletic chase rig + sleek peripheral POV hands)
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private helmetGroup = new THREE.Group();
  private leftArmGroup = new THREE.Group();
  private rightArmGroup = new THREE.Group();
  private leftSleeveMesh = new THREE.Mesh();
  private rightSleeveMesh = new THREE.Mesh();
  private leftGloveMesh = new THREE.Mesh();
  private rightGloveMesh = new THREE.Mesh();
  private leftCuffMesh = new THREE.Mesh();
  private rightCuffMesh = new THREE.Mesh();
  private leftPoleHolder = new THREE.Group();
  private rightPoleHolder = new THREE.Group();

  // Headlamp SpotLight + close-range foreground snow fill light for Noite Tenebrosa
  private helmetSpot: THREE.SpotLight;
  private helmetTarget = new THREE.Object3D();
  private headlampFillLight: THREE.PointLight;

  private currentFov = 84;
  private smoothCamPos = new THREE.Vector3();
  private smoothLookAt = new THREE.Vector3();
  private snapCameraNextFrame = true;
  private slopeQuat = new THREE.Quaternion();
  private vorRoll = 0;
  private shakeClock = 0;
  private pushCycle = 0;
  private gearToken = 0;

  private suitPrimaryMat: THREE.MeshPhysicalMaterial;
  private suitSecondaryMat: THREE.MeshStandardMaterial;
  private suitAccentMat: THREE.MeshStandardMaterial;

  // Scratch vectors/matrices to stay zero-alloc in update()
  private tmpHorizFwd = new THREE.Vector3();
  private tmpNegFwd = new THREE.Vector3();
  private tmpUp = new THREE.Vector3();
  private tmpTanFwd = new THREE.Vector3();
  private tmpTanRight = new THREE.Vector3();
  private tmpBasisMat = new THREE.Matrix4();
  private tmpTargetQuat = new THREE.Quaternion();
  private tmpAirQuat = new THREE.Quaternion();
  private tmpEyeLocal = new THREE.Vector3();
  private tmpDesiredPos = new THREE.Vector3();
  private tmpLookTarget = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    equipment: EquipmentItem,
    apparel: ApparelItem,
    timeOfDay: TimeOfDay
  ) {
    this.scene = scene;
    this.camera = camera;

    this.suitPrimaryMat = new THREE.MeshPhysicalMaterial({
      color: apparel.primaryColor,
      roughness: 0.72,
      metalness: 0.08,
      sheen: 0.75,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(apparel.accentColor),
      envMapIntensity: 0.85,
    });
    this.suitSecondaryMat = new THREE.MeshStandardMaterial({
      color: apparel.secondaryColor,
      roughness: 0.78,
      metalness: 0.06,
      envMapIntensity: 0.75,
    });
    this.suitAccentMat = new THREE.MeshStandardMaterial({
      color: apparel.accentColor,
      roughness: 0.28,
      metalness: 0.55,
      envMapIntensity: 1.2,
    });

    this.riderRoot.add(this.bodyGroup);
    this.bodyGroup.add(this.gearSlot);
    this.scene.add(this.riderRoot);

    this.helmetSpot = new THREE.SpotLight(0xf0f9ff, 0, 185, Math.PI / 4.8, 0.72, 1.05);
    this.helmetSpot.target = this.helmetTarget;
    this.headlampFillLight = new THREE.PointLight(0xdbeafe, 0, 16, 1.4);
    this.scene.add(this.helmetSpot, this.helmetTarget, this.headlampFillLight);

    this.buildRiderBody();
    this.setEquipmentAndApparel(equipment, apparel);
    this.setTimeOfDay(timeOfDay);
    this.setCameraMode('pov');
  }

  private buildRiderBody(): void {
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.34,
      metalness: 0.45,
      envMapIntensity: 1.1,
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.55,
      metalness: 0.15,
      envMapIntensity: 0.9,
    });
    const helmetShellMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b1220,
      metalness: 0.55,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.4,
    });
    const goggleVisorMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      metalness: 0.88,
      roughness: 0.06,
      clearcoat: 1.0,
      envMapIntensity: 1.6,
    });

    // Articulated athletic legs (thigh + shin + sculpted ski boot)
    const buildLeg = (side: number, legGroup: THREE.Group) => {
      const thigh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.085, 0.34, 6, 10),
        this.suitSecondaryMat
      );
      thigh.position.set(0, 0.68, 0.03);
      thigh.rotation.x = 0.24; // slight forward ski crouch flex
      thigh.castShadow = true;

      const shin = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.072, 0.34, 6, 10),
        this.suitSecondaryMat
      );
      shin.position.set(0, 0.32, 0.02);
      shin.rotation.x = -0.22; // shins pressing into boot tongues
      shin.castShadow = true;

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.16, 0.31), bootMat);
      boot.position.set(0, 0.09, -0.04);
      boot.castShadow = true;

      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.035, 0.12), this.suitAccentMat);
      buckle.position.set(0, 0.13, -0.02);

      legGroup.position.set(side * 0.14, 0, 0);
      legGroup.add(thigh, shin, boot, buckle);
    };
    buildLeg(-1, this.leftLeg);
    buildLeg(1, this.rightLeg);

    // Sculpted athletic jacket torso
    const chest = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.185, 0.34, 6, 12),
      this.suitPrimaryMat
    );
    chest.scale.set(1.22, 1.0, 0.72);
    chest.position.set(0, 1.15, 0.02);
    chest.castShadow = true;

    const shoulders = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.12, 0.32, 6, 10),
      this.suitPrimaryMat
    );
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.set(0, 1.33, 0.01);
    shoulders.castShadow = true;

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.105, 0.1, 12),
      this.suitSecondaryMat
    );
    collar.position.set(0, 1.43, 0.0);

    const chestStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.065, 0.27),
      this.suitAccentMat
    );
    chestStripe.position.set(0, 1.19, 0.02);

    this.torsoGroup.add(chest, shoulders, collar, chestStripe);

    // Aerodynamic ski helmet + panoramic mirrored goggles
    const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), helmetShellMat);
    helmetShell.scale.set(0.95, 1.04, 1.08);
    helmetShell.castShadow = true;

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.082, 0.125), goggleVisorMat);
    visor.position.set(0, 0.01, -0.1);

    const goggleStrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.149, 0.149, 0.04, 16),
      this.suitAccentMat
    );
    goggleStrap.position.y = 0.01;

    this.helmetGroup.position.set(0, 1.59, -0.02);
    this.helmetGroup.add(helmetShell, visor, goggleStrap);

    // Arms + Gloves + Correctly-Oriented Carbon Ski Poles (tip trails backward/downward)
    const buildArm = (
      side: number,
      armGroup: THREE.Group,
      poleHolder: THREE.Group,
      assignParts: (sleeve: THREE.Mesh, glove: THREE.Mesh, cuff: THREE.Mesh) => void
    ) => {
      const sleeve = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.056, 0.44, 6, 8),
        this.suitPrimaryMat
      );
      sleeve.rotation.x = Math.PI / 2.6;
      sleeve.position.set(0, -0.08, -0.18);
      sleeve.castShadow = true;

      const glove = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.038, 0.06, 5, 8),
        gloveMat
      );
      glove.rotation.x = Math.PI / 2;
      glove.position.set(0, -0.16, -0.4);
      const cuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.045, 0.036, 8),
        this.suitAccentMat
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.155, -0.33);
      assignParts(sleeve, glove, cuff);

      // Grip sits at y=0 in poleHolder; tip/basket hangs down to y=-1.16 and tilts BACKWARD (+Z) & OUTWARD
      poleHolder.position.set(0, -0.16, -0.41);
      poleHolder.rotation.set(-0.62, 0, side * 0.22);

      const poleFb = sharedModelLoader.getImmediateFallback('ski-pole.glb');
      poleFb.position.y = -1.16;
      poleHolder.add(poleFb);
      void sharedModelLoader.getInstance('ski-pole.glb').then((loaded) => {
        poleHolder.remove(poleFb);
        loaded.position.y = -1.16;
        poleHolder.add(loaded);
      });

      armGroup.position.set(side * 0.28, 1.31, -0.02);
      armGroup.add(sleeve, glove, cuff, poleHolder);
    };

    buildArm(-1, this.leftArmGroup, this.leftPoleHolder, (sleeve, glove, cuff) => {
      this.leftSleeveMesh = sleeve;
      this.leftGloveMesh = glove;
      this.leftCuffMesh = cuff;
    });
    buildArm(1, this.rightArmGroup, this.rightPoleHolder, (sleeve, glove, cuff) => {
      this.rightSleeveMesh = sleeve;
      this.rightGloveMesh = glove;
      this.rightCuffMesh = cuff;
    });

    this.bodyGroup.add(
      this.leftLeg,
      this.rightLeg,
      this.torsoGroup,
      this.helmetGroup,
      this.leftArmGroup,
      this.rightArmGroup
    );
  }

  setEquipmentAndApparel(equipment: EquipmentItem, apparel: ApparelItem): void {
    this.suitPrimaryMat.color.set(apparel.primaryColor);
    this.suitPrimaryMat.sheenColor.set(apparel.accentColor);
    this.suitSecondaryMat.color.set(apparel.secondaryColor);
    this.suitAccentMat.color.set(apparel.accentColor);

    const showPoles = equipment.category === 'ski' || equipment.category === 'splitboard';
    this.leftPoleHolder.visible = showPoles;
    this.rightPoleHolder.visible = showPoles;

    // Stance adjustment: skis forward parallel, snowboard/hover angled sideways
    const isBoard = equipment.category === 'snowboard' || equipment.category === 'hover';
    if (isBoard) {
      this.leftLeg.position.set(-0.04, 0, -0.24);
      this.rightLeg.position.set(0.04, 0, 0.24);
      this.leftLeg.rotation.y = 0.26;
      this.rightLeg.rotation.y = 0.26;
    } else {
      this.leftLeg.position.set(-0.14, 0, 0);
      this.rightLeg.position.set(0.14, 0, 0);
      this.leftLeg.rotation.y = 0;
      this.rightLeg.rotation.y = 0;
    }

    const token = ++this.gearToken;
    while (this.gearSlot.children.length > 0) {
      this.gearSlot.remove(this.gearSlot.children[0]);
    }

    const fb = sharedModelLoader.getImmediateFallback(equipment.modelFile);
    tintEquipmentInstance(fb, equipment.accentColor, equipment.category);
    fb.position.y = 0.025;
    this.gearSlot.add(fb);

    void sharedModelLoader.getInstance(equipment.modelFile).then((loaded) => {
      if (token !== this.gearToken) return;
      this.gearSlot.remove(fb);
      tintEquipmentInstance(loaded, equipment.accentColor, equipment.category);
      loaded.position.y = 0.025;
      this.gearSlot.add(loaded);
    });
  }

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    if (timeOfDay === 'noite-tenebrosa') {
      this.helmetSpot.intensity = 115;
      this.helmetSpot.distance = 195;
      this.helmetSpot.angle = Math.PI / 4.8;
      this.headlampFillLight.intensity = 1.8;
    } else if (timeOfDay === 'noite-iluminada') {
      this.helmetSpot.intensity = 42;
      this.helmetSpot.distance = 95;
      this.helmetSpot.angle = Math.PI / 4.0;
      this.headlampFillLight.intensity = 1.0;
    } else {
      this.helmetSpot.intensity = 0;
      this.headlampFillLight.intensity = 0;
    }
  }

  setCameraMode(mode: CameraMode): void {
    this.mode = mode;
    const isPov = mode === 'pov';
    this.torsoGroup.visible = !isPov;
    this.helmetGroup.visible = !isPov;
    this.leftLeg.visible = !isPov;
    this.rightLeg.visible = !isPov;
    this.leftSleeveMesh.visible = !isPov;
    this.rightSleeveMesh.visible = !isPov;
    this.leftGloveMesh.visible = !isPov;
    this.rightGloveMesh.visible = !isPov;
    this.leftCuffMesh.visible = !isPov;
    this.rightCuffMesh.visible = !isPov;

    // Force immediate camera snap on next update() so POV <-> Chase transitions deterministically
    this.snapCameraNextFrame = true;

    if (isPov) {
      // Push gear forward in POV so ski/board tips and bindings sit cleanly in the lower foreground
      this.gearSlot.position.set(0, 0.02, -0.78);
      // Tuck poles cleanly at extreme outer lower corners without floating glove blocks
      this.leftArmGroup.position.set(-0.56, 0.72, -0.18);
      this.rightArmGroup.position.set(0.56, 0.72, -0.18);
    } else {
      this.gearSlot.position.set(0, 0, 0);
      this.leftArmGroup.position.set(-0.28, 1.31, -0.02);
      this.rightArmGroup.position.set(0.28, 1.31, -0.02);
    }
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
    const speedNorm = Math.min(1, phys.speedKmh / 120);

    // 1. Align riderRoot to true terrain slope normal + heading yaw + airborne spin
    this.tmpHorizFwd.set(-Math.sin(phys.headingYaw), 0, -Math.cos(phys.headingYaw)).normalize();
    if (phys.airborne) {
      // Smoothly level toward sky up while pitching gently along velocity arc
      this.tmpUp.set(0, 1, 0);
      const flightPitch = THREE.MathUtils.clamp(phys.vel.y * 0.032, -0.35, 0.35);
      this.tmpTanFwd.copy(this.tmpHorizFwd);
      this.tmpTanFwd.y = flightPitch;
      this.tmpTanFwd.normalize();
      this.tmpUp.addScaledVector(this.tmpTanFwd, -this.tmpUp.dot(this.tmpTanFwd)).normalize();
    } else {
      this.tmpUp.copy(phys.slopeNormal).normalize();
      this.tmpTanFwd
        .copy(this.tmpHorizFwd)
        .addScaledVector(this.tmpUp, -this.tmpHorizFwd.dot(this.tmpUp))
        .normalize();
    }
    this.tmpTanRight.crossVectors(this.tmpTanFwd, this.tmpUp).normalize();
    // Local basis: +X = right, +Y = surfaceUp, +Z = -forward
    this.tmpNegFwd.copy(this.tmpTanFwd).negate();
    this.tmpBasisMat.makeBasis(this.tmpTanRight, this.tmpUp, this.tmpNegFwd);
    this.tmpTargetQuat.setFromRotationMatrix(this.tmpBasisMat);

    if (Math.abs(phys.airBodyYawOffset) > 0.001) {
      this.tmpAirQuat.setFromAxisAngle(this.tmpUp, phys.airBodyYawOffset);
      this.tmpTargetQuat.premultiply(this.tmpAirQuat);
    }

    if (this.slopeQuat.lengthSq() === 0) {
      this.slopeQuat.copy(this.tmpTargetQuat);
    } else {
      this.slopeQuat.slerp(this.tmpTargetQuat, 1 - Math.exp(-dt * 15));
    }

    this.riderRoot.position.copy(phys.pos);
    this.riderRoot.quaternion.copy(this.slopeQuat);

    // 2. Body banking lean, aerial grabs, and crash tumble
    if (phys.crashed) {
      this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, 1.35, 0.16);
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, -0.65, 0.16);
    } else {
      this.bodyGroup.rotation.z = phys.leanAngle;
      const grabPitch = phys.activeGrab !== 'none' ? 0.32 : 0;
      const tuckPitch = phys.tucking ? -0.32 : phys.braking ? 0.14 : grabPitch;
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, tuckPitch, 0.18);
    }

    // Ski-tips / board chatter & snowplow flare in POV
    const snowplowFlare = phys.braking && !phys.airborne ? 0.16 : 0;
    const tipLift = phys.activeGrab !== 'none' ? 0.24 : phys.justLandedImpact * 0.08;
    this.gearSlot.rotation.x = THREE.MathUtils.lerp(
      this.gearSlot.rotation.x,
      tipLift - snowplowFlare * 0.15,
      0.22
    );

    // 3. Arms & poles animation (pushing vs tucking vs carving vs grabs)
    const pushing = !phys.airborne && !phys.tucking && !phys.braking && phys.speedKmh < 54;
    if (pushing) {
      this.pushCycle += dt * 5.2;
    }
    const pushSwingL = pushing ? Math.sin(this.pushCycle) * 0.28 : 0;
    const pushSwingR = pushing ? -Math.sin(this.pushCycle) * 0.28 : 0;
    const armSway = Math.sin(this.shakeClock * 0.12) * 0.045 * (0.25 + speedNorm);

    if (phys.activeGrab !== 'none') {
      this.leftArmGroup.rotation.x = THREE.MathUtils.lerp(this.leftArmGroup.rotation.x, -0.65, 0.25);
      this.rightArmGroup.rotation.x = THREE.MathUtils.lerp(this.rightArmGroup.rotation.x, -0.6, 0.25);
    } else if (phys.tucking) {
      this.leftArmGroup.rotation.x = THREE.MathUtils.lerp(this.leftArmGroup.rotation.x, -0.38, 0.22);
      this.rightArmGroup.rotation.x = THREE.MathUtils.lerp(this.rightArmGroup.rotation.x, -0.38, 0.22);
    } else {
      this.leftArmGroup.rotation.x = THREE.MathUtils.lerp(
        this.leftArmGroup.rotation.x,
        armSway + pushSwingL,
        0.2
      );
      this.rightArmGroup.rotation.x = THREE.MathUtils.lerp(
        this.rightArmGroup.rotation.x,
        -armSway + pushSwingR,
        0.2
      );
    }

    // 4. Dynamic Action-Cam FOV (84° -> 104°) scaled by speed & tuck
    const baseFov = this.mode === 'pov' ? 84 : 74;
    const targetFov = baseFov + speedNorm * 16 + (phys.tucking ? 4 : 0);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, 1 - Math.exp(-dt * 5.5));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Speed chatter + crash trauma shake
    const chatterAmp = phys.airborne ? 0 : Math.max(0, (phys.speedKmh - 55) / 110) * 0.022;
    const traumaAmp = phys.trauma * phys.trauma * 0.42;
    const shakeX = Math.sin(this.shakeClock * 1.1) * (chatterAmp + traumaAmp);
    const shakeY = Math.cos(this.shakeClock * 1.47) * (chatterAmp + traumaAmp);

    // Vestibular VOR horizon smoothing (partial lean roll in POV)
    const targetVorRoll = this.mode === 'pov' ? phys.leanAngle * 0.3 : phys.leanAngle * 0.14;
    this.vorRoll = THREE.MathUtils.lerp(this.vorRoll, targetVorRoll, 1 - Math.exp(-dt * 8));

    if (this.mode === 'pov') {
      // Slope-local eye position with crouch, carving lateral lean & landing knee compression
      const eyeHeight =
        (phys.tucking ? 0.88 : 1.06) - phys.justLandedImpact * 0.22;
      this.tmpEyeLocal.set(
        -Math.sin(phys.leanAngle) * 0.34 + shakeX,
        eyeHeight + shakeY,
        phys.tucking ? -0.16 : -0.05
      );
      this.tmpDesiredPos.copy(this.tmpEyeLocal).applyQuaternion(this.slopeQuat).add(phys.pos);

      this.tmpLookTarget
        .copy(this.tmpDesiredPos)
        .addScaledVector(this.tmpHorizFwd, 24 * 0.38)
        .addScaledVector(this.tmpTanFwd, 24 * 0.62)
        .addScaledVector(this.tmpTanRight, -phys.leanAngle * 2.2)
        .add(new THREE.Vector3(0, -2.15, 0));

      if (this.snapCameraNextFrame) {
        this.smoothCamPos.copy(this.tmpDesiredPos);
        this.smoothLookAt.copy(this.tmpLookTarget);
        this.snapCameraNextFrame = false;
      } else {
        this.smoothCamPos.lerp(this.tmpDesiredPos, 1 - Math.exp(-dt * 28));
        this.smoothLookAt.lerp(this.tmpLookTarget, 1 - Math.exp(-dt * 16));
      }

      this.camera.position.copy(this.smoothCamPos);
      this.camera.lookAt(this.smoothLookAt);
      this.camera.rotateZ(this.vorRoll);
    } else {
      // 3rd-person Chase Cam
      const chaseBack = 5.4 + speedNorm * 1.4;
      const chaseUp = 2.55 + (phys.airborne ? 0.45 : 0);
      this.tmpDesiredPos
        .copy(phys.pos)
        .addScaledVector(this.tmpTanFwd, -chaseBack)
        .addScaledVector(this.tmpUp, chaseUp + shakeY)
        .addScaledVector(this.tmpTanRight, shakeX);

      this.tmpLookTarget
        .copy(phys.pos)
        .addScaledVector(this.tmpTanFwd, 10)
        .addScaledVector(this.tmpUp, 0.75);

      if (this.snapCameraNextFrame) {
        this.smoothCamPos.copy(this.tmpDesiredPos);
        this.smoothLookAt.copy(this.tmpLookTarget);
        this.snapCameraNextFrame = false;
      } else {
        this.smoothCamPos.lerp(this.tmpDesiredPos, 1 - Math.exp(-dt * 12));
        this.smoothLookAt.lerp(this.tmpLookTarget, 1 - Math.exp(-dt * 13));
      }

      this.camera.position.copy(this.smoothCamPos);
      this.camera.lookAt(this.smoothLookAt);
      this.camera.rotateZ(this.vorRoll);
    }

    // Update Helmet Headlamp SpotLight + close-range fill light
    if (this.helmetSpot.intensity > 0.1) {
      this.helmetSpot.position
        .copy(phys.pos)
        .addScaledVector(this.tmpUp, 1.55)
        .addScaledVector(this.tmpTanFwd, 0.1);

      this.helmetTarget.position
        .copy(phys.pos)
        .addScaledVector(this.tmpTanFwd, 36)
        .addScaledVector(this.tmpUp, -1.8);
      this.helmetTarget.updateMatrixWorld();

      this.headlampFillLight.position
        .copy(phys.pos)
        .addScaledVector(this.tmpUp, 1.35)
        .addScaledVector(this.tmpTanFwd, 1.6);
    }
  }

  onRebase(deltaZ: number, deltaY: number): void {
    this.smoothCamPos.z += deltaZ;
    this.smoothCamPos.y += deltaY;
    this.smoothLookAt.z += deltaZ;
    this.smoothLookAt.y += deltaY;
  }

  dispose(): void {
    this.suitPrimaryMat.dispose();
    this.suitSecondaryMat.dispose();
    this.suitAccentMat.dispose();
    this.scene.remove(this.riderRoot, this.helmetSpot, this.helmetTarget, this.headlampFillLight);
  }
}
