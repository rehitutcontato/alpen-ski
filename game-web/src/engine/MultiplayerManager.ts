import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import Peer, { DataConnection } from 'peerjs';
import { RemoteRivalSnapshot, RunConfig } from '../types/game';
import { ProceduralWorld } from './ProceduralWorld';

interface GhostEntity {
  snapshot: RemoteRivalSnapshot;
  mesh: THREE.Group;
  bodyTilt: THREE.Group;
  disposables: Array<{ dispose(): void }>;
  lastSeenMs: number;
  baseSpeedMs: number;
  lateralSeed: number;
  absZ: number;
  pushOffsetX: number;
  pushVelX: number;
  pushSlowTimer: number;
}

interface SharedRivalGeos {
  jacketGeo: THREE.BufferGeometry;
  darkGearGeo: THREE.BufferGeometry;
  skiMetalGeo: THREE.BufferGeometry;
  visorGeo: THREE.BufferGeometry;
}

let cachedRivalGeos: SharedRivalGeos | null = null;

function prepPart(
  geo: THREE.BufferGeometry,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1]
): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    new THREE.Vector3(scale[0], scale[1], scale[2])
  );
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(m);
  g.deleteAttribute('uv');
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  geo.dispose();
  return g;
}

function getSharedRivalGeometries(): SharedRivalGeos {
  if (cachedRivalGeos) return cachedRivalGeos;

  const jacketGeo = mergeGeometries([
    prepPart(new THREE.CapsuleGeometry(0.18, 0.34, 6, 10), [0, 1.12, 0.02], [0, 0, 0], [1.2, 1.0, 0.74]),
    prepPart(new THREE.CapsuleGeometry(0.115, 0.32, 5, 8), [0, 1.3, 0.01], [0, 0, Math.PI / 2]),
    prepPart(new THREE.CapsuleGeometry(0.052, 0.4, 4, 8), [-0.26, 1.15, -0.18], [Math.PI / 2.6, 0, 0]),
    prepPart(new THREE.CapsuleGeometry(0.052, 0.4, 4, 8), [0.26, 1.15, -0.18], [Math.PI / 2.6, 0, 0]),
  ]);

  const darkGearGeo = mergeGeometries([
    prepPart(new THREE.BoxGeometry(0.11, 0.16, 0.29), [-0.14, 0.1, -0.04]),
    prepPart(new THREE.BoxGeometry(0.11, 0.16, 0.29), [0.14, 0.1, -0.04]),
    prepPart(new THREE.CapsuleGeometry(0.072, 0.62, 5, 8), [-0.14, 0.48, 0.02], [0.08, 0, 0]),
    prepPart(new THREE.CapsuleGeometry(0.072, 0.62, 5, 8), [0.14, 0.48, 0.02], [0.08, 0, 0]),
    prepPart(new THREE.SphereGeometry(0.145, 14, 12), [0, 1.56, -0.02]),
  ]);

  const skiMetalGeo = mergeGeometries([
    prepPart(new THREE.BoxGeometry(0.11, 0.024, 1.76), [-0.14, 0.02, 0]),
    prepPart(new THREE.BoxGeometry(0.11, 0.024, 1.76), [0.14, 0.02, 0]),
    prepPart(new THREE.CylinderGeometry(0.01, 0.008, 1.18, 6), [-0.34, 0.72, 0.18], [-0.58, 0, 0]),
    prepPart(new THREE.CylinderGeometry(0.01, 0.008, 1.18, 6), [0.34, 0.72, 0.18], [-0.58, 0, 0]),
  ]);

  const visorGeo = prepPart(new THREE.BoxGeometry(0.22, 0.075, 0.12), [0, 1.56, -0.11]);

  cachedRivalGeos = { jacketGeo, darkGearGeo, skiMetalGeo, visorGeo };
  return cachedRivalGeos;
}

function createNameBadge(name: string, color: string): { sprite: THREE.Sprite; tex: THREE.CanvasTexture; mat: THREE.SpriteMaterial } {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(7, 9, 13, 0.78)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(8, 12, 240, 40, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 22px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 18), 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.8, 0.7, 1);
  sprite.position.y = 2.35;
  return { sprite, tex, mat };
}

function createGhostMesh(name: string, colorHex: string): {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  disposables: Array<{ dispose(): void }>;
} {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const geos = getSharedRivalGeometries();

  const jacketMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.16,
    roughness: 0.62,
    metalness: 0.12,
  });
  const darkGearMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.42,
    metalness: 0.35,
  });
  const skiMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.75,
    roughness: 0.25,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.88,
    roughness: 0.08,
  });

  bodyTilt.add(
    new THREE.Mesh(geos.jacketGeo, jacketMat),
    new THREE.Mesh(geos.darkGearGeo, darkGearMat),
    new THREE.Mesh(geos.skiMetalGeo, skiMat),
    new THREE.Mesh(geos.visorGeo, visorMat)
  );

  const badge = createNameBadge(name, colorHex);
  root.add(badge.sprite);
  return {
    root,
    bodyTilt,
    disposables: [jacketMat, darkGearMat, skiMat, visorMat, badge.tex, badge.mat],
  };
}

export class MultiplayerManager {
  private scene: THREE.Scene;
  private world: ProceduralWorld;
  private runConfig: RunConfig;
  private selfId = `alpen-${Math.random().toString(36).slice(2, 8)}`;

  private ghosts = new Map<string, GhostEntity>();
  private broadcast: BroadcastChannel | null = null;
  private peer: Peer | null = null;
  private connections: DataConnection[] = [];
  private lastSendMs = 0;

  private tmpSlopeNorm = new THREE.Vector3();
  private tmpFwd = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();
  private tmpNegFwd = new THREE.Vector3();
  private tmpMat = new THREE.Matrix4();
  private tmpTargetPos = new THREE.Vector3();

  constructor(scene: THREE.Scene, world: ProceduralWorld, runConfig: RunConfig) {
    this.scene = scene;
    this.world = world;
    this.runConfig = runConfig;

    if (runConfig.mode === 'competition') {
      this.spawnAIRivals();
      this.initLocalTabSync();
      if (runConfig.roomCode && runConfig.roomCode.trim().length > 0) {
        this.initPeerRoom(runConfig.roomCode.trim().toUpperCase());
      }
    }
  }

  private spawnAIRivals(): void {
    const rivals = [
      { id: 'ai-lukas', name: 'Lukas Vonn', color: '#38BDF8', speedMs: 24.5, seed: 0.7 },
      { id: 'ai-sora', name: 'Sora Takahashi', color: '#F59E0B', speedMs: 26.2, seed: 1.9 },
      { id: 'ai-elena', name: 'Elena Lindqvist', color: '#34D399', speedMs: 22.8, seed: 3.1 },
    ];

    for (const r of rivals) {
      const built = createGhostMesh(r.name, r.color);
      this.scene.add(built.root);
      this.ghosts.set(r.id, {
        snapshot: {
          id: r.id,
          name: r.name,
          isAI: true,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          lean: 0,
          speedKmh: r.speedMs * 3.6,
          score: 0,
          color: r.color,
        },
        mesh: built.root,
        bodyTilt: built.bodyTilt,
        disposables: built.disposables,
        lastSeenMs: performance.now(),
        baseSpeedMs: r.speedMs,
        lateralSeed: r.seed,
        absZ: -14,
        pushOffsetX: 0,
        pushVelX: 0,
        pushSlowTimer: 0,
      });
    }
  }

  private initLocalTabSync(): void {
    if (typeof BroadcastChannel === 'undefined') return;
    const room = this.runConfig.roomCode?.trim().toUpperCase() || 'GLOBAL';
    this.broadcast = new BroadcastChannel(`alpen_sync_${room}`);
    this.broadcast.onmessage = (ev) => {
      const msg = ev.data as RemoteRivalSnapshot | undefined;
      if (!msg || msg.id === this.selfId) return;
      this.upsertRemoteGhost(msg);
    };
  }

  private initPeerRoom(roomCode: string): void {
    try {
      const hostPeerId = `alpen-room-${roomCode}`;
      const peer = new Peer(hostPeerId);
      this.peer = peer;

      peer.on('open', () => {
        // Hosted room successfully
      });

      peer.on('connection', (conn) => {
        this.attachConnection(conn);
      });

      peer.on('error', () => {
        peer.destroy();
        const client = new Peer();
        this.peer = client;
        client.on('open', () => {
          const conn = client.connect(hostPeerId, { reliable: false });
          this.attachConnection(conn);
        });
      });
    } catch {
      // fallback
    }
  }

  private attachConnection(conn: DataConnection): void {
    this.connections.push(conn);
    conn.on('data', (data) => {
      const snap = data as RemoteRivalSnapshot;
      if (snap && snap.id && snap.id !== this.selfId) {
        this.upsertRemoteGhost(snap);
      }
    });
    conn.on('close', () => {
      this.connections = this.connections.filter((c) => c !== conn);
    });
  }

  private upsertRemoteGhost(snap: RemoteRivalSnapshot): void {
    let entity = this.ghosts.get(snap.id);
    if (!entity) {
      const built = createGhostMesh(snap.name, snap.color || '#F43F5E');
      this.scene.add(built.root);
      entity = {
        snapshot: snap,
        mesh: built.root,
        bodyTilt: built.bodyTilt,
        disposables: built.disposables,
        lastSeenMs: performance.now(),
        baseSpeedMs: 0,
        lateralSeed: 0,
        absZ: snap.z,
        pushOffsetX: 0,
        pushVelX: 0,
        pushSlowTimer: 0,
      };
      this.ghosts.set(snap.id, entity);
    } else {
      entity.snapshot = snap;
      entity.lastSeenMs = performance.now();
    }
  }

  private alignRivalToSlope(
    entity: GhostEntity,
    wx: number,
    localZ: number,
    yaw: number,
    lean: number
  ): void {
    this.world.getSlopeNormal(wx, localZ, this.tmpSlopeNorm);
    this.tmpFwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    this.tmpFwd.addScaledVector(this.tmpSlopeNorm, -this.tmpFwd.dot(this.tmpSlopeNorm)).normalize();
    this.tmpRight.crossVectors(this.tmpFwd, this.tmpSlopeNorm).normalize();
    this.tmpNegFwd.copy(this.tmpFwd).negate();
    this.tmpMat.makeBasis(this.tmpRight, this.tmpSlopeNorm, this.tmpNegFwd);
    entity.mesh.quaternion.setFromRotationMatrix(this.tmpMat);
    entity.bodyTilt.rotation.z = lean;
  }

  update(
    dt: number,
    elapsedSec: number,
    selfState: {
      name: string;
      localX: number;
      localY: number;
      localZ: number;
      yaw: number;
      lean: number;
      speedKmh: number;
      score: number;
    }
  ): void {
    const originZ = this.world.getOriginZ();
    const originY = this.world.getOriginY();
    const now = performance.now();

    for (const [id, g] of this.ghosts.entries()) {
      if (g.snapshot.isAI) {
        if (g.pushSlowTimer > 0) g.pushSlowTimer = Math.max(0, g.pushSlowTimer - dt);
        g.pushOffsetX += g.pushVelX * dt;
        g.pushVelX *= Math.exp(-dt * 4.5);
        g.pushOffsetX *= Math.exp(-dt * 1.1);

        const paceMod = 1 + Math.sin(elapsedSec * 0.45 + g.lateralSeed) * 0.14;
        const speedMs = g.baseSpeedMs * paceMod * (g.pushSlowTimer > 0 ? 0.55 : 1);
        g.absZ -= speedMs * dt;
        const cx = this.world.getPisteCenterX(g.absZ);
        const weave = Math.sin(g.absZ * 0.04 + g.lateralSeed) * 8.5;
        const dWeaveDz = Math.cos(g.absZ * 0.04 + g.lateralSeed) * 8.5 * 0.04;
        const yaw = -Math.atan2(dWeaveDz, 1);
        const lean = Math.cos(g.absZ * 0.04 + g.lateralSeed) * 0.34;
        const wx = cx + weave + g.pushOffsetX;
        const rawY = this.world.getRawHeight(wx, g.absZ);
        const localZ = g.absZ - originZ;

        g.snapshot.x = wx;
        g.snapshot.y = rawY;
        g.snapshot.z = g.absZ;
        g.snapshot.speedKmh = speedMs * 3.6;
        g.snapshot.score = Math.round(Math.max(0, -g.absZ) * 4.6 + Math.abs(weave) * 35);

        g.mesh.position.set(wx, rawY - originY, localZ);
        this.alignRivalToSlope(g, wx, localZ, yaw, lean);
      } else {
        if (now - g.lastSeenMs > 12000) {
          this.scene.remove(g.mesh);
          for (const d of g.disposables) d.dispose();
          this.ghosts.delete(id);
          continue;
        }
        const localZ = g.snapshot.z - originZ;
        this.tmpTargetPos.set(g.snapshot.x, g.snapshot.y - originY, localZ);
        g.mesh.position.lerp(this.tmpTargetPos, 0.35);
        this.alignRivalToSlope(g, g.snapshot.x, localZ, g.snapshot.yaw, g.snapshot.lean);
      }
    }

    // Broadcast own state at ~15 Hz
    if (this.runConfig.mode === 'competition' && now - this.lastSendMs > 65) {
      this.lastSendMs = now;
      const payload: RemoteRivalSnapshot = {
        id: this.selfId,
        name: selfState.name,
        isAI: false,
        x: selfState.localX,
        y: selfState.localY + originY,
        z: selfState.localZ + originZ,
        yaw: selfState.yaw,
        lean: selfState.lean,
        speedKmh: selfState.speedKmh,
        score: selfState.score,
        color: '#F43F5E',
      };
      this.broadcast?.postMessage(payload);
      for (const conn of this.connections) {
        if (conn.open) {
          conn.send(payload);
        }
      }
    }
  }

  pushNearbyRivals(
    playerX: number,
    playerLocalZ: number,
    pushDirX: number,
    radiusM = 5.8
  ): number {
    const originZ = this.world.getOriginZ();
    let pushed = 0;
    for (const g of this.ghosts.values()) {
      if (!g.snapshot.isAI) continue;
      const dx = g.snapshot.x - playerX;
      const dz = g.absZ - originZ - playerLocalZ;
      if (Math.hypot(dx, dz) < radiusM) {
        const shoveSign = pushDirX !== 0 ? Math.sign(pushDirX) : dx >= 0 ? 1 : -1;
        g.pushVelX += shoveSign * 14.0;
        g.pushSlowTimer = 1.6;
        pushed++;
      }
    }
    return pushed;
  }

  getLiveRankings(selfName: string, selfScore: number, selfSpeedKmh: number) {
    const list = [
      { name: selfName, score: Math.round(selfScore), speedKmh: Math.round(selfSpeedKmh), isSelf: true, isAI: false },
    ];
    for (const g of this.ghosts.values()) {
      list.push({
        name: g.snapshot.name,
        score: Math.round(g.snapshot.score),
        speedKmh: Math.round(g.snapshot.speedKmh),
        isSelf: false,
        isAI: g.snapshot.isAI,
      });
    }
    return list.sort((a, b) => b.score - a.score);
  }

  getConnectedPeerCount(): number {
    let count = 0;
    for (const g of this.ghosts.values()) {
      if (!g.snapshot.isAI) count++;
    }
    return count;
  }

  dispose(): void {
    for (const g of this.ghosts.values()) {
      this.scene.remove(g.mesh);
      for (const d of g.disposables) d.dispose();
    }
    this.ghosts.clear();
    this.broadcast?.close();
    for (const c of this.connections) {
      c.close();
    }
    this.peer?.destroy();
  }
}
