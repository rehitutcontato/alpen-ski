import * as THREE from 'three';
import Peer, { DataConnection } from 'peerjs';
import { RemoteRivalSnapshot, RunConfig } from '../types/game';
import { ProceduralWorld } from './ProceduralWorld';

interface GhostEntity {
  snapshot: RemoteRivalSnapshot;
  mesh: THREE.Group;
  lastSeenMs: number;
  baseSpeedMs: number;
  lateralSeed: number;
  absZ: number;
}

function createNameBadge(name: string, color: string): THREE.Sprite {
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
  return sprite;
}

function createGhostMesh(name: string, colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.65,
    roughness: 0.25,
    metalness: 0.5,
  });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.9, 4, 8), mat);
  body.position.y = 1.05;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), mat);
  head.position.y = 1.78;
  const skis = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 1.75), mat);
  skis.position.y = 0.03;

  group.add(body, head, skis, createNameBadge(name, colorHex));
  return group;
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
      const mesh = createGhostMesh(r.name, r.color);
      this.scene.add(mesh);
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
        mesh,
        lastSeenMs: performance.now(),
        baseSpeedMs: r.speedMs,
        lateralSeed: r.seed,
        absZ: -8,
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
        // Hosted room successfully; wait for incoming challengers
      });

      peer.on('connection', (conn) => {
        this.attachConnection(conn);
      });

      peer.on('error', () => {
        // Room host ID already taken -> connect as client
        peer.destroy();
        const client = new Peer();
        this.peer = client;
        client.on('open', () => {
          const conn = client.connect(hostPeerId, { reliable: false });
          this.attachConnection(conn);
        });
      });
    } catch {
      // PeerJS fallback: BroadcastChannel & AI rivals continue seamlessly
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
      const mesh = createGhostMesh(snap.name, snap.color || '#F43F5E');
      this.scene.add(mesh);
      entity = {
        snapshot: snap,
        mesh,
        lastSeenMs: performance.now(),
        baseSpeedMs: 0,
        lateralSeed: 0,
        absZ: snap.z,
      };
      this.ghosts.set(snap.id, entity);
    } else {
      entity.snapshot = snap;
      entity.lastSeenMs = performance.now();
    }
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

    // Update AI Rivals along the mountain
    for (const [id, g] of this.ghosts.entries()) {
      if (g.snapshot.isAI) {
        const paceMod = 1 + Math.sin(elapsedSec * 0.45 + g.lateralSeed) * 0.14;
        const speedMs = g.baseSpeedMs * paceMod;
        g.absZ -= speedMs * dt;
        const cx = this.world.getPisteCenterX(g.absZ);
        const weave = Math.sin(g.absZ * 0.04 + g.lateralSeed) * 8.5;
        const wx = cx + weave;
        const rawY = this.world.getRawHeight(wx, g.absZ);

        g.snapshot.x = wx;
        g.snapshot.y = rawY;
        g.snapshot.z = g.absZ;
        g.snapshot.speedKmh = speedMs * 3.6;
        g.snapshot.score = Math.round(Math.max(0, -g.absZ) * 4.6 + Math.abs(weave) * 35);

        g.mesh.position.set(wx, rawY - originY, g.absZ - originZ);
        g.mesh.rotation.y = Math.cos(g.absZ * 0.04 + g.lateralSeed) * 0.25;
      } else {
        // Stale remote player cleanup (>12s)
        if (now - g.lastSeenMs > 12000) {
          this.scene.remove(g.mesh);
          this.ghosts.delete(id);
          continue;
        }
        g.mesh.position.lerp(
          new THREE.Vector3(
            g.snapshot.x,
            g.snapshot.y - originY,
            g.snapshot.z - originZ
          ),
          0.35
        );
        g.mesh.rotation.y = g.snapshot.yaw;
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
    }
    this.ghosts.clear();
    this.broadcast?.close();
    for (const c of this.connections) {
      c.close();
    }
    this.peer?.destroy();
  }
}
