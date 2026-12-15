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

  // Articulated limbs (hip + knee flex + torso counter-rotation + alpine pack)
  private leftHip = new THREE.Group();
  private rightHip = new THREE.Group();
  private leftKnee = new THREE.Group();
  private rightKnee = new THREE.Group();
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
  private currentPreset: GraphicsPreset;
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
  private tmpPitchQuat = new THREE.Quaternion();
  private tmpRightAxis = new THREE.Vector3(1, 0, 0);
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
    this.currentPreset = preset;
    const cfg = GRAPHICS_PRESETS[preset];
    this.enableExtraLights = cfg.enableExtraNightLights;
    this.enableFrostShader = cfg.enableFrostShader;

    this.suitPrimaryMat = new THREE.MeshStandardMaterial({
      color: apparel.primaryColor,
      roughness: 0.65,
      metalness: 0.1,
      envMapIntensity: 0.45,
    });
    this.suitSecondaryMat = new THREE.MeshStandardMaterial({
      color: apparel.secondaryColor,
      roughness: 0.76,
      metalness: 0.06,
      envMapIntensity: 0.38,
    });
    this.suitAccentMat = new THREE.MeshStandardMaterial({
      color: apparel.accentColor,
      roughness: 0.24,
      metalness: 0.62,
      envMapIntensity: 1.25,
    });

    this.riderRoot.add(this.bodyGroup);
    this.riderRoot.add(this.gearSlot);
    this.scene.add(this.riderRoot);

    this.helmetSpot = new THREE.SpotLight(0xeef6ff, 0, 230, Math.PI / 4.2, 0.84, 0.72);
    this.helmetSpot.target = this.helmetTarget;
    this.helmetSpot.visible = false;
    this.headlampFillLight = new THREE.PointLight(0xdbeafe, 0, 10, 1.4);
    this.headlampFillLight.visible = false;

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
    const goggleVisorMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      metalness: 0.85,
      roughness: 0.06,
      clearcoat: 1.0,
      envMapIntensity: 1.6,
    });
    const packMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.15,
    });
    this.ownedMaterials.push(bootMat, gloveMat, helmetShellMat, goggleVisorMat, packMat);

    const thighGeo = this.trackGeo(
      bakePart(new THREE.CapsuleGeometry(0.085, 0.32, 6, 10), [0, -0.2, 0])
    );
    const shinGeo = this.trackGeo(
      bakePart(new THREE.CapsuleGeometry(0.072, 0.32, 6, 10), [0, -0.22, 0])
    );
    const bootGeo = this.trackGeo(
      mergeGeometries([
        bakePart(new THREE.BoxGeometry(0.115, 0.15, 0.31), [0, -0.39, -0.04]),
        bakePart(new THREE.BoxGeometry(0.122, 0.035, 0.12), [0, -0.35, -0.02]),
      ])
    );

    const buildLeg = (side: number, hipGroup: THREE.Group, kneeGroup: THREE.Group) => {
      const thigh = new THREE.Mesh(thighGeo, this.suitSecondaryMat);
      thigh.castShadow = castShadows;
      this.shadowMeshes.push(thigh);

      const shin = new THREE.Mesh(shinGeo, this.suitSecondaryMat);
      shin.castShadow = castShadows;
      this.shadowMeshes.push(shin);

      const boot = new THREE.Mesh(bootGeo, bootMat);
      boot.castShadow = castShadows;
      this.shadowMeshes.push(boot);

      kneeGroup.position.set(0, -0.4, 0);
      kneeGroup.add(shin, boot);

      hipGroup.position.set(side * 0.14, 0.86, 0.02);
      hipGroup.add(thigh, kneeGroup);
    };
    buildLeg(-1, this.leftHip, this.leftKnee);
    buildLeg(1, this.rightHip, this.rightKnee);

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

    // Alpine backcountry hydration backpack
    const packGeo = this.trackGeo(
      mergeGeometries([
        bakePart(new THREE.BoxGeometry(0.28, 0.38, 0.14), [0, 1.2, 0.19]),
        bakePart(new THREE.BoxGeometry(0.22, 0.12, 0.16), [0, 1.34, 0.19]),
      ])
    );
    const packMesh = new THREE.Mesh(packGeo, packMat);
    packMesh.castShadow = castShadows;
    this.shadowMeshes.push(packMesh);

    this.torsoGroup.add(torsoPrimaryMesh, torsoAccentMesh, packMesh);

    const helmetShell = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.145, 14, 12)),
      helmetShellMat
    );
    helmetShell.scale.set(0.95, 1.04, 1.08);
    helmetShell.castShadow = castShadows;
    this.shadowMeshes.push(helmetShell);

    // Curved goggle visor + strap around helmet
    const visor = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.148, 0.148, 0.075, 14, 1, false, -0.9, 1.8)),
      goggleVisorMat
    );
    visor.position.set(0, 0.01, -0.02);
    visor.rotation.y = Math.PI;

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
      this.leftHip,
      this.rightHip,
      this.torsoGroup,
      this.helmetGroup
    );
  }

  applyGraphics(preset: GraphicsPreset): void {
    this.currentPreset = preset;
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

    if (prevFrost !== this.enableFrostShader || cfg.textureSize >= 512) {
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

    const isBoard = ['snowboard', 'hover', 'jetboard', 'sawboard', 'snowskate'].includes(equipment.category);
    if (isBoard) {
      this.leftHip.position.set(-0.04, 0.86, -0.22);
      this.rightHip.position.set(0.04, 0.86, 0.22);
      this.leftHip.rotation.y = 0.26;
      this.rightHip.rotation.y = 0.26;
    } else {
      this.leftHip.position.set(-0.14, 0.86, 0.02);
      this.rightHip.position.set(0.14, 0.86, 0.02);
      this.leftHip.rotation.y = 0;
      this.rightHip.rotation.y = 0;
    }

    const cfg = GRAPHICS_PRESETS[this.currentPreset];
    const highResTop = cfg.textureSize >= 512;

    const token = ++this.gearToken;
    while (this.gearSlot.children.length > 0) {
      this.gearSlot.remove(this.gearSlot.children[0]);
    }

    const fb = sharedModelLoader.getImmediateFallback(equipment.modelFile);
    tintEquipmentInstance(
      fb,
      equipment,
      equipment.category,
      this.enableFrostShader,
      highResTop,
      cfg.anisotropy
    );
    fb.position.y = 0.025;
    this.gearSlot.add(fb);

    void sharedModelLoader.getInstance(equipment.modelFile).then((loaded) => {
      if (token !== this.gearToken) return;
      this.gearSlot.remove(fb);
      tintEquipmentInstance(
        loaded,
        equipment,
        equipment.category,
        this.enableFrostShader,
        highResTop,
        cfg.anisotropy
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

  setHeadlampBeamVisible(visible: boolean): void {
    this.headlampBeamMesh.visible = visible && this.beamAlpha > 0.01 && this.mode === 'pov';
  }

  setCameraMode(mode: CameraMode): void {
    this.mode = mode;
    const isPov = mode === 'pov';
    this.torsoGroup.visible = !isPov;
    this.helmetGroup.visible = !isPov;
    this.leftHip.visible = !isPov;
    this.rightHip.visible = !isPov;
    this.leftSleeveMesh.visible = !isPov;
    this.rightSleeveMesh.visible = !isPov;
    this.leftGloveMesh.visible = !isPov;
    this.rightGloveMesh.visible = !isPov;

    this.snapCameraNextFrame = true;

    if (isPov) {
      this.riderRoot.add(this.leftArmGroup, this.rightArmGroup);
      this.gearSlot.position.set(0, 0.19, -0.66);
      this.leftArmGroup.position.set(-0.68, 0.58, -0.14);
      this.rightArmGroup.position.set(0.68, 0.58, -0.14);
    } else {
      this.torsoGroup.add(this.leftArmGroup, this.rightArmGroup);
      this.gearSlot.position.set(0, 0, 0);
      this.gearSlot.rotation.z = 0;
      this.gearSlot.rotation.y = 0;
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

    // 1. Align riderRoot to true terrain slope normal + heading yaw + airborne spin & flip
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

    // Apply pitch flip cleanly to bodyGroup & gearSlot in Chase mode
    if (Math.abs(phys.airBodyPitchOffset) > 0.001 && this.mode === 'chase') {
      this.tmpPitchQuat.setFromAxisAngle(this.tmpRightAxis, phys.airBodyPitchOffset);
      this.riderRoot.quaternion.multiply(this.tmpPitchQuat);
    }

    // 2. Articulated knee compression, torso counter-rotation, grind stance & crash tumble
    const kneeBend = phys.crashed
      ? 0.25
      : phys.tucking
        ? 0.72
        : phys.grinding
          ? 0.56
          : phys.activeGrab !== 'none'
            ? 0.85
            : 0.28 + phys.justLandedImpact * 0.65;
    this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, kneeBend * 0.52, 0.22);
    this.rightHip.rotation.x = THREE.MathUtils.lerp(
      this.rightHip.rotation.x,
      kneeBend * 0.52,
      0.22
    );
    this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, -kneeBend, 0.22);
    this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, -kneeBend, 0.22);

    const dropOffset = -Math.max(0, kneeBend - 0.28) * 0.22;
    this.torsoGroup.position.y = THREE.MathUtils.lerp(this.torsoGroup.position.y, dropOffset, 0.22);
    this.helmetGroup.position.y = 1.59 + this.torsoGroup.position.y;
    this.torsoGroup.rotation.y = THREE.MathUtils.lerp(
      this.torsoGroup.rotation.y,
      phys.grinding ? THREE.MathUtils.degToRad(phys.grindStyleDeg * 0.65) : -phys.leanAngle * 0.28,
      0.18
    );

    if (phys.crashed) {
      this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, 1.35, 0.16);
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, -0.65, 0.16);
    } else {
      this.bodyGroup.rotation.z = phys.leanAngle;
      const grabPitch = phys.activeGrab !== 'none' ? -0.34 : 0;
      const tuckPitch = phys.tucking ? -0.34 : phys.braking ? 0.14 : grabPitch;
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, tuckPitch, 0.18);
    }

    // Ski-tips pitch, grind boardslide yaw, edge-roll carving angle & snow chatter vibration
    const snowplowFlare = phys.braking && !phys.airborne ? 0.16 : 0;
    const tipLift = phys.activeGrab !== 'none' ? 0.24 : phys.justLandedImpact * 0.08;
    const microChatter =
      phys.airborne || phys.grinding
        ? 0
        : Math.sin(this.shakeClock * 0.55) * (speedNorm * 0.015);
    this.gearSlot.rotation.x = THREE.MathUtils.lerp(
      this.gearSlot.rotation.x,
      tipLift - snowplowFlare * 0.15 + microChatter,
      0.22
    );
    const targetEdgeRoll = phys.grinding
      ? 0
      : phys.leanAngle * (this.mode === 'pov' ? 0.24 : 0.35);
    this.gearSlot.rotation.z = THREE.MathUtils.lerp(this.gearSlot.rotation.z, targetEdgeRoll, 0.22);
    const targetGrindYaw = phys.grinding ? THREE.MathUtils.degToRad(phys.grindStyleDeg) : 0;
    this.gearSlot.rotation.y = THREE.MathUtils.lerp(this.gearSlot.rotation.y, targetGrindYaw, 0.24);

    // 3. Arms & poles animation (grab / tuck / grind balance / push)
    const pushing =
      !phys.airborne && !phys.grinding && !phys.tucking && !phys.braking && phys.speedKmh < 54;
    if (pushing) {
      this.pushCycle += dt * 5.2;
    }
    const pushSwingL = pushing ? Math.sin(this.pushCycle) * 0.28 : 0;
    const pushSwingR = pushing ? -Math.sin(this.pushCycle) * 0.28 : 0;
    const armSway = Math.sin(this.shakeClock * 0.12) * 0.045 * (0.25 + speedNorm);

    if (phys.activeGrab !== 'none') {
      this.leftArmGroup.rotation.x = THREE.MathUtils.lerp(this.leftArmGroup.rotation.x, -0.78, 0.25);
      this.rightArmGroup.rotation.x = THREE.MathUtils.lerp(
        this.rightArmGroup.rotation.x,
        -0.72,
        0.25
      );
      this.leftArmGroup.rotation.z = THREE.MathUtils.lerp(this.leftArmGroup.rotation.z, 0.25, 0.2);
      this.rightArmGroup.rotation.z = THREE.MathUtils.lerp(
        this.rightArmGroup.rotation.z,
        -0.25,
        0.2
      );
    } else if (phys.gliding && phys.airborne) {
      // Asas de Vento / Flutuação: braços abertos para planar
      this.leftArmGroup.rotation.x = THREE.MathUtils.lerp(this.leftArmGroup.rotation.x, -0.22, 0.22);
      this.rightArmGroup.rotation.x = THREE.MathUtils.lerp(this.rightArmGroup.rotation.x, -0.22, 0.22);
      this.leftArmGroup.rotation.z = THREE.MathUtils.lerp(this.leftArmGroup.rotation.z, 1.28, 0.22);
      this.rightArmGroup.rotation.z = THREE.MathUtils.lerp(this.rightArmGroup.rotation.z, -1.28, 0.22);
    } else if (phys.grinding) {
      this.leftArmGroup.rotation.x = THREE.MathUtils.lerp(this.leftArmGroup.rotation.x, 0.05, 0.2);
      this.rightArmGroup.rotation.x = THREE.MathUtils.lerp(
        this.rightArmGroup.rotation.x,
        0.05,
        0.2
      );
      this.leftArmGroup.rotation.z = THREE.MathUtils.lerp(this.leftArmGroup.rotation.z, 0.62, 0.22);
      this.rightArmGroup.rotation.z = THREE.MathUtils.lerp(
        this.rightArmGroup.rotation.z,
        -0.62,
        0.22
      );
    } else if (phys.tucking) {
      this.leftArmGroup.rotation.x = THREE.MathUtils.lerp(this.leftArmGroup.rotation.x, -0.38, 0.22);
      this.rightArmGroup.rotation.x = THREE.MathUtils.lerp(
        this.rightArmGroup.rotation.x,
        -0.38,
        0.22
      );
      this.leftArmGroup.rotation.z = THREE.MathUtils.lerp(this.leftArmGroup.rotation.z, 0, 0.2);
      this.rightArmGroup.rotation.z = THREE.MathUtils.lerp(this.rightArmGroup.rotation.z, 0, 0.2);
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
      this.leftArmGroup.rotation.z = THREE.MathUtils.lerp(this.leftArmGroup.rotation.z, 0, 0.2);
      this.rightArmGroup.rotation.z = THREE.MathUtils.lerp(this.rightArmGroup.rotation.z, 0, 0.2);
    }

    // 4. Dynamic Action-Cam FOV (84° -> 104° + portrait boost) scaled by speed & tuck
    const baseFov = this.mode === 'pov' ? 84 : 74;
    const aspect = this.camera.aspect || 1;
    const portraitFovBoost =
      aspect < 1.0 ? THREE.MathUtils.clamp((1.0 - aspect) * 24, 0, 14) : 0;
    const targetFov =
      baseFov +
      portraitFovBoost +
      speedNorm * 16 +
      (phys.tucking ? 4 : 0) +
      (phys.grinding ? 3 : 0);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, 1 - Math.exp(-dt * 5.5));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const chatterAmp =
      phys.airborne || phys.grinding ? 0 : Math.max(0, (phys.speedKmh - 55) / 110) * 0.022;
    const grindHum = phys.grinding ? 0.018 : 0;
    const traumaAmp = phys.trauma * phys.trauma * 0.42;
    const shakeX = Math.sin(this.shakeClock * 1.1) * (chatterAmp + traumaAmp + grindHum);
    const shakeY = Math.cos(this.shakeClock * 1.47) * (chatterAmp + traumaAmp + grindHum);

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
      if (Math.abs(phys.airBodyPitchOffset) > 0.001) {
        this.camera.rotateX(phys.airBodyPitchOffset);
      }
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

    // Far-reaching canyon headlamp + foreground fill + volumetric POV beam cone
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
