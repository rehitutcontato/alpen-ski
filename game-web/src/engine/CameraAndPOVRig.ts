import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRAPHICS_PRESETS } from '../data/catalog';
import {
  ApparelItem,
  CameraMode,
  EquipmentItem,
  GraphicsPreset,
  TimeOfDay,
} from '../types/game';
import { sharedModelLoader, tintEquipmentInstance } from './ModelLoader';
import { PhysicsState } from './PhysicsEngine';

function bakePart(
  geo: THREE.BufferGeometry,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1]
): THREE.BufferGeometry {
  const mat = new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    new THREE.Vector3(scale[0], scale[1], scale[2])
  );
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(mat);
  g.deleteAttribute('uv');
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  geo.dispose();
  return g;
}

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
  private leftPoleHolder = new THREE.Group();
  private rightPoleHolder = new THREE.Group();

  // Headlamp SpotLight + foreground ski fill + volumetric POV beam cone
  private helmetSpot: THREE.SpotLight;
  private helmetTarget = new THREE.Object3D();
  private headlampFillLight: THREE.PointLight;
  private headlampBeamMesh: THREE.Mesh;
  private headlampBeamMat: THREE.ShaderMaterial;
  private beamAlpha = 0;

  private currentFov = 84;
  private smoothCamPos = new THREE.Vector3();
  private smoothLookAt = new THREE.Vector3();
  private snapCameraNextFrame = true;
  private slopeQuat = new THREE.Quaternion();
  private vorRoll = 0;
  private shakeClock = 0;
  private pushCycle = 0;
  private gearToken = 0;

  private suitPrimaryMat: THREE.MeshStandardMaterial;
  private suitSecondaryMat: THREE.MeshStandardMaterial;
  private suitAccentMat: THREE.MeshStandardMaterial;
  private ownedGeometries: THREE.BufferGeometry[] = [];
  private ownedMaterials: THREE.Material[] = [];
  private shadowMeshes: THREE.Mesh[] = [];
  private nightChaserDist: number | null = null;
  private currentTimeOfDay: TimeOfDay;
  private currentEquipment: EquipmentItem;
  private currentApparel: ApparelItem;
  private enableExtraLights = true;
  private enableFrostShader = true;

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeometries.push(g);
    return g;
  }

  setNightChaserDistance(dist: number | null): void {
    this.nightChaserDist = dist;
  }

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
    timeOfDay: TimeOfDay,
    preset: GraphicsPreset = 'alto'
  ) {
    this.scene = scene;
    this.camera = camera;
    this.currentTimeOfDay = timeOfDay;
    this.currentEquipment = equipment;
    this.currentApparel = apparel;
    const cfg = GRAPHICS_PRESETS[preset];
    this.enableExtraLights = cfg.enableExtraNightLights;
    this.enableFrostShader = cfg.enableFrostShader;

    this.suitPrimaryMat = new THREE.MeshStandardMaterial({
      color: apparel.primaryColor,
      roughness: 0.68,
      metalness: 0.1,
      envMapIntensity: 0.35,
    });
    this.suitSecondaryMat = new THREE.MeshStandardMaterial({
      color: apparel.secondaryColor,
      roughness: 0.78,
      metalness: 0.06,
      envMapIntensity: 0.3,
    });
    this.suitAccentMat = new THREE.MeshStandardMaterial({
      color: apparel.accentColor,
      roughness: 0.28,
      metalness: 0.55,
      envMapIntensity: 1.2,
    });

    this.riderRoot.add(this.bodyGroup);
    this.riderRoot.add(this.gearSlot);
    this.scene.add(this.riderRoot);

    this.helmetSpot = new THREE.SpotLight(0xeef6ff, 0, 230, Math.PI / 4.2, 0.84, 0.72);
    this.helmetSpot.target = this.helmetTarget;
    this.helmetSpot.visible = false;
    this.headlampFillLight = new THREE.PointLight(0xdbeafe, 0, 10, 1.4);
    this.headlampFillLight.visible = false;

    // Subtle volumetric fog-cone for night headlamp beams (apex at head, opening along +Z for Mesh.lookAt)
    const beamGeo = new THREE.ConeGeometry(7.2, 40, 16, 1, true);
    beamGeo.translate(0, -20, 0);
    beamGeo.rotateX(-Math.PI / 2);
    this.headlampBeamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color(0xcce6ff) },
      },
      vertexShader: /* glsl */ `
        varying float vAxial;
        varying vec3 vNormView;
        varying vec3 vViewPos;
        void main() {
          vAxial = clamp(position.z / 40.0, 0.0, 1.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          vNormView = normalize(normalMatrix * normal + vec3(1e-5));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying float vAxial;
        varying vec3 vNormView;
        varying vec3 vViewPos;
        void main() {
          vec3 N = normalize(vNormView + vec3(1e-5));
          vec3 V = normalize(vViewPos + vec3(1e-5));
          float softEdge = pow(max(0.0001, abs(dot(N, V))), 1.5);
          float axialFade = smoothstep(0.02, 0.16, vAxial) * pow(max(0.0001, 1.0 - vAxial), 1.6);
          float a = softEdge * axialFade * uOpacity;
          if (a < 0.002) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });
    this.headlampBeamMesh = new THREE.Mesh(beamGeo, this.headlampBeamMat);
    this.headlampBeamMesh.frustumCulled = false;
    this.headlampBeamMesh.visible = false;

    this.scene.add(this.helmetSpot, this.helmetTarget, this.headlampFillLight, this.headlampBeamMesh);

    this.buildRiderBody(cfg.shadows);
    // Attach arms to riderRoot so hard body leaning doesn't swing POV poles across the camera center
    this.riderRoot.add(this.leftArmGroup, this.rightArmGroup);
    this.setEquipmentAndApparel(equipment, apparel);
    this.setTimeOfDay(timeOfDay);
    this.setCameraMode('pov');
  }

  private buildRiderBody(castShadows: boolean): void {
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
    const helmetShellMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      metalness: 0.62,
      roughness: 0.18,
      envMapIntensity: 1.35,
    });
    const goggleVisorMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      metalness: 0.9,
      roughness: 0.08,
      envMapIntensity: 1.5,
    });
    this.ownedMaterials.push(bootMat, gloveMat, helmetShellMat, goggleVisorMat);

    const legGeo = this.trackGeo(
      mergeGeometries([
        bakePart(new THREE.CapsuleGeometry(0.085, 0.34, 6, 10), [0, 0.68, 0.03], [0.24, 0, 0]),
        bakePart(new THREE.CapsuleGeometry(0.072, 0.34, 6, 10), [0, 0.32, 0.02], [-0.22, 0, 0]),
      ])
    );
    const bootGeo = this.trackGeo(
      mergeGeometries([
        bakePart(new THREE.BoxGeometry(0.115, 0.16, 0.31), [0, 0.09, -0.04]),
        bakePart(new THREE.BoxGeometry(0.122, 0.035, 0.12), [0, 0.13, -0.02]),
      ])
    );

    const buildLeg = (side: number, legGroup: THREE.Group) => {
      const legMesh = new THREE.Mesh(legGeo, this.suitSecondaryMat);
      legMesh.castShadow = castShadows;
      this.shadowMeshes.push(legMesh);

      const boot = new THREE.Mesh(bootGeo, bootMat);
      boot.castShadow = castShadows;
      this.shadowMeshes.push(boot);

      legGroup.position.set(side * 0.14, 0, 0);
      legGroup.add(legMesh, boot);
    };
    buildLeg(-1, this.leftLeg);
    buildLeg(1, this.rightLeg);

    const torsoPrimaryGeo = this.trackGeo(
      mergeGeometries([
        bakePart(new THREE.CapsuleGeometry(0.185, 0.34, 6, 12), [0, 1.15, 0.02], [0, 0, 0], [1.22, 1.0, 0.72]),
        bakePart(new THREE.CapsuleGeometry(0.12, 0.32, 6, 10), [0, 1.33, 0.01], [0, 0, Math.PI / 2]),
        bakePart(new THREE.CylinderGeometry(0.085, 0.105, 0.1, 12), [0, 1.43, 0]),
      ])
    );
    const torsoPrimaryMesh = new THREE.Mesh(torsoPrimaryGeo, this.suitPrimaryMat);
    torsoPrimaryMesh.castShadow = castShadows;
    this.shadowMeshes.push(torsoPrimaryMesh);

    const torsoAccentGeo = this.trackGeo(
      mergeGeometries([
        bakePart(new THREE.BoxGeometry(0.42, 0.065, 0.27), [0, 1.19, 0.02]),
        bakePart(new THREE.CylinderGeometry(0.149, 0.149, 0.04, 16), [0, 1.6, -0.02]),
      ])
    );
    const torsoAccentMesh = new THREE.Mesh(torsoAccentGeo, this.suitAccentMat);

    this.torsoGroup.add(torsoPrimaryMesh, torsoAccentMesh);

    const helmetShell = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.145, 14, 12)),
      helmetShellMat
    );
    helmetShell.scale.set(0.95, 1.04, 1.08);
    helmetShell.castShadow = castShadows;
    this.shadowMeshes.push(helmetShell);

    const visor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.225, 0.082, 0.125)),
      goggleVisorMat
    );
    visor.position.set(0, 0.01, -0.1);

    this.helmetGroup.position.set(0, 1.59, -0.02);
    this.helmetGroup.add(helmetShell, visor);

    const sleeveGeo = this.trackGeo(
      mergeGeometries([
        bakePart(new THREE.CapsuleGeometry(0.056, 0.44, 6, 8), [0, -0.08, -0.18], [Math.PI / 2.6, 0, 0]),
        bakePart(new THREE.CylinderGeometry(0.042, 0.045, 0.036, 8), [0, -0.155, -0.33], [Math.PI / 2, 0, 0]),
      ])
    );
    const gloveGeo = this.trackGeo(new THREE.CapsuleGeometry(0.038, 0.06, 5, 8));

    const buildArm = (
      side: number,
      armGroup: THREE.Group,
      poleHolder: THREE.Group,
      assignParts: (sleeve: THREE.Mesh, glove: THREE.Mesh) => void
    ) => {
      const sleeve = new THREE.Mesh(sleeveGeo, this.suitPrimaryMat);
      sleeve.castShadow = castShadows;
      this.shadowMeshes.push(sleeve);

      const glove = new THREE.Mesh(gloveGeo, gloveMat);
      glove.rotation.x = Math.PI / 2;
      glove.position.set(0, -0.16, -0.4);
      assignParts(sleeve, glove);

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
      armGroup.add(sleeve, glove, poleHolder);
    };

    buildArm(-1, this.leftArmGroup, this.leftPoleHolder, (sleeve, glove) => {
      this.leftSleeveMesh = sleeve;
      this.leftGloveMesh = glove;
    });
    buildArm(1, this.rightArmGroup, this.rightPoleHolder, (sleeve, glove) => {
      this.rightSleeveMesh = sleeve;
      this.rightGloveMesh = glove;
    });

    this.bodyGroup.add(
      this.leftLeg,
      this.rightLeg,
      this.torsoGroup,
      this.helmetGroup
    );
  }

  applyGraphics(preset: GraphicsPreset): void {
    const cfg = GRAPHICS_PRESETS[preset];
    this.enableExtraLights = cfg.enableExtraNightLights;
    const prevFrost = this.enableFrostShader;
    this.enableFrostShader = cfg.enableFrostShader;

    for (const m of this.shadowMeshes) {
      m.castShadow = cfg.shadows;
    }

    const isNight =
      this.currentTimeOfDay === 'noite-tenebrosa' || this.currentTimeOfDay === 'noite-iluminada';
    this.headlampFillLight.visible = isNight && this.enableExtraLights;

    if (prevFrost !== this.enableFrostShader) {
      this.setEquipmentAndApparel(this.currentEquipment, this.currentApparel);
    }
  }

  setEquipmentAndApparel(equipment: EquipmentItem, apparel: ApparelItem): void {
    this.currentEquipment = equipment;
    this.currentApparel = apparel;
    this.suitPrimaryMat.color.set(apparel.primaryColor);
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
    tintEquipmentInstance(fb, equipment.accentColor, equipment.category, this.enableFrostShader);
    fb.position.y = 0.025;
    this.gearSlot.add(fb);

    void sharedModelLoader.getInstance(equipment.modelFile).then((loaded) => {
      if (token !== this.gearToken) return;
      this.gearSlot.remove(fb);
      tintEquipmentInstance(
        loaded,
        equipment.accentColor,
        equipment.category,
        this.enableFrostShader
      );
      loaded.position.y = 0.025;
      this.gearSlot.add(loaded);
    });
  }

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    this.currentTimeOfDay = timeOfDay;
    if (timeOfDay === 'noite-tenebrosa') {
      this.helmetSpot.visible = true;
      this.helmetSpot.intensity = 38;
      this.helmetSpot.distance = 230;
      this.helmetSpot.angle = Math.PI / 4.2;
      this.helmetSpot.penumbra = 0.84;
      this.helmetSpot.decay = 0.72;
      this.headlampFillLight.visible = this.enableExtraLights;
      this.headlampFillLight.intensity = 1.1;
      this.beamAlpha = 0.14;
    } else if (timeOfDay === 'noite-iluminada') {
      this.helmetSpot.visible = true;
      this.helmetSpot.intensity = 24;
      this.helmetSpot.distance = 135;
      this.helmetSpot.angle = Math.PI / 3.8;
      this.helmetSpot.penumbra = 0.84;
      this.helmetSpot.decay = 0.78;
      this.headlampFillLight.visible = this.enableExtraLights;
      this.headlampFillLight.intensity = 0.85;
      this.beamAlpha = 0.04;
    } else {
      this.helmetSpot.visible = false;
      this.helmetSpot.intensity = 0;
      this.headlampFillLight.visible = false;
      this.headlampFillLight.intensity = 0;
      this.beamAlpha = 0;
    }
    this.headlampBeamMat.uniforms.uOpacity.value = this.beamAlpha;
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

    this.snapCameraNextFrame = true;

    if (isPov) {
      // Elevate and advance skis cleanly inside lower GoPro frame without snow clipping
      this.gearSlot.position.set(0, 0.19, -0.66);
      this.leftArmGroup.position.set(-0.68, 0.58, -0.14);
      this.rightArmGroup.position.set(0.68, 0.58, -0.14);
    } else {
      this.gearSlot.position.set(0, 0, 0);
      this.gearSlot.rotation.z = 0;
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

    // Ski-tips pitch, edge-roll carving angle in POV, and snow chatter vibration
    const snowplowFlare = phys.braking && !phys.airborne ? 0.16 : 0;
    const tipLift = phys.activeGrab !== 'none' ? 0.24 : phys.justLandedImpact * 0.08;
    const microChatter = phys.airborne ? 0 : Math.sin(this.shakeClock * 0.55) * (speedNorm * 0.015);
    this.gearSlot.rotation.x = THREE.MathUtils.lerp(
      this.gearSlot.rotation.x,
      tipLift - snowplowFlare * 0.15 + microChatter,
      0.22
    );
    const targetEdgeRoll = phys.leanAngle * (this.mode === 'pov' ? 0.24 : 0.35);
    this.gearSlot.rotation.z = THREE.MathUtils.lerp(this.gearSlot.rotation.z, targetEdgeRoll, 0.22);

    // 3. Arms & poles animation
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

    // Vestibular VOR horizon smoothing
    const targetVorRoll = this.mode === 'pov' ? phys.leanAngle * 0.28 : phys.leanAngle * 0.14;
    this.vorRoll = THREE.MathUtils.lerp(this.vorRoll, targetVorRoll, 1 - Math.exp(-dt * 8));

    if (this.mode === 'pov') {
      const eyeHeight = (phys.tucking ? 0.92 : 1.1) - phys.justLandedImpact * 0.22;
      this.tmpEyeLocal.set(
        -Math.sin(phys.leanAngle) * 0.26 + shakeX,
        eyeHeight + shakeY,
        phys.tucking ? -0.16 : -0.05
      );
      this.tmpDesiredPos.copy(this.tmpEyeLocal).applyQuaternion(this.slopeQuat).add(phys.pos);

      this.tmpLookTarget
        .copy(this.tmpDesiredPos)
        .addScaledVector(this.tmpHorizFwd, 24 * 0.34)
        .addScaledVector(this.tmpTanFwd, 24 * 0.66)
        .addScaledVector(this.tmpTanRight, -phys.leanAngle * 2.0);
      this.tmpLookTarget.y -= 2.55;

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
      const bearClose =
        this.nightChaserDist !== null && this.nightChaserDist < 20
          ? THREE.MathUtils.clamp((20 - this.nightChaserDist) / 14, 0, 1)
          : 0;
      const chaseBack = 5.4 + speedNorm * 1.4 + bearClose * 3.8;
      const chaseUp = 2.55 + (phys.airborne ? 0.45 : 0) + bearClose * 0.85;
      this.tmpDesiredPos
        .copy(phys.pos)
        .addScaledVector(this.tmpTanFwd, -chaseBack)
        .addScaledVector(this.tmpUp, chaseUp + shakeY)
        .addScaledVector(this.tmpTanRight, shakeX);

      this.tmpLookTarget
        .copy(phys.pos)
        .addScaledVector(this.tmpTanFwd, 10 - bearClose * 4.0)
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

    // Far-reaching canyon headlamp + crisp foreground ski fill + volumetric POV beam cone
    if (this.helmetSpot.visible && this.helmetSpot.intensity > 0.1) {
      this.helmetSpot.position
        .copy(phys.pos)
        .addScaledVector(this.tmpUp, 1.58)
        .addScaledVector(this.tmpTanFwd, 0.18);

      this.helmetTarget.position
        .copy(phys.pos)
        .addScaledVector(this.tmpTanFwd, 58)
        .addScaledVector(this.tmpUp, -0.5);
      this.helmetTarget.updateMatrixWorld();

      if (this.headlampFillLight.visible) {
        this.headlampFillLight.position
          .copy(phys.pos)
          .addScaledVector(this.tmpUp, 0.85)
          .addScaledVector(this.tmpTanFwd, 0.5);
      }

      const showBeam = this.beamAlpha > 0.01 && this.mode === 'pov';
      this.headlampBeamMesh.visible = showBeam;
      if (showBeam) {
        this.headlampBeamMesh.position
          .copy(phys.pos)
          .addScaledVector(this.tmpUp, 1.38)
          .addScaledVector(this.tmpTanFwd, 0.45);
        this.headlampBeamMesh.lookAt(this.helmetTarget.position);
      }
    } else {
      this.headlampBeamMesh.visible = false;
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
    for (const g of this.ownedGeometries) g.dispose();
    for (const m of this.ownedMaterials) m.dispose();
    this.ownedGeometries = [];
    this.ownedMaterials = [];
    this.headlampBeamMesh.geometry.dispose();
    this.headlampBeamMat.dispose();
    this.scene.remove(
      this.riderRoot,
      this.helmetSpot,
      this.helmetTarget,
      this.headlampFillLight,
      this.headlampBeamMesh
    );
  }
}
