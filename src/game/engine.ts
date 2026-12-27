import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundManager } from './audio';
import { PLAYER_SPAWN, PLAYER_WALK_SPEED } from './constants';
import { stepSimulation } from './economy';
import {
  buildCharacterRig,
  buildDecorGroup,
  buildEnvironment,
  buildWorkstationGroup,
  type CharacterRig,
  type DecorVisual,
  type WorkstationVisual,
} from './models';
import { buildWalkableGrid, clampToRoom, findPath } from './pathfinding';
import { saveGameState } from './storage';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import type {
  ActiveModal,
  GamePhase,
  GameState,
  ToastNotice,
  WorldMarkerPoint,
  WorldMarkersSnapshot,
  WorldPoint,
} from './types';

export interface EngineCallbacks {
  onStateSync: (state: GameState) => void;
  onOpenModal: (modal: ActiveModal) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onToast: (notice: Omit<ToastNotice, 'id'>) => void;
  onMarkersUpdate?: (markers: WorldMarkersSnapshot) => void;
}

const PARTICLE_COUNT = 36;
const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class OfficeEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public readonly sound: SoundManager;

  private state: GameState;
  private phase: GamePhase;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private textures: ProceduralTextures;
  private pmremGenerator: THREE.PMREMGenerator;
  private isSoftwareGl: boolean;

  private floorClickMesh: THREE.Mesh;
  private trees: THREE.Group[] = [];
  private workstations = new Map<string, WorkstationVisual>();
  private decorVisuals = new Map<string, DecorVisual>();
  private interactables: THREE.Object3D[] = [];

  private playerRig: CharacterRig;
  private playerPos = { x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z };
  private playerYaw = Math.PI * 0.15;
  private walkPath: WorldPoint[] = [];
  private walkDist = 0;
  private footstepAccum = 0;
  private typingTimer = 0;
  private pendingAction: (() => void) | null = null;
  private playerAtStarterDesk = false;

  private employeeRigs = new Map<string, CharacterRig>();
  private hoveredWorkstationId: string | null = null;

  private targetRing: THREE.Mesh;
  private targetRingLife = 0;

  // Pooled particle system (zero GC in loop)
  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];

  // Camera framing state
  private frustumBase = 11.4;
  private targetZoom = 1.0;
  private currentZoom = 1.0;
  private pointerNdc = new THREE.Vector2(0, 0);
  private titleTime = 0;
  private elapsedTime = 0;

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private mouseNdc = new THREE.Vector2();
  private lastHoverCheck = 0;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastFrameTime = 0;
  private uiSyncAccum = 0;
  private markerSyncAccum = 0;
  private autoSaveAccum = 0;
  private resizeObserver: ResizeObserver;
  private cachedRect: DOMRect;

  // Navigation cache
  private walkableGrid: boolean[][];

  // Bound event listeners
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    initialState: GameState,
    initialPhase: GamePhase,
    callbacks: EngineCallbacks,
    sound: SoundManager,
  ) {
    this.container = container;
    this.state = initialState;
    this.phase = initialPhase;
    this.callbacks = callbacks;
    this.sound = sound;
    this.walkableGrid = buildWalkableGrid(initialState.workstations, initialState.decor);
    this.isSoftwareGl = detectSoftwareGl();

    // Renderer setup (follows threejs skill software-WebGL guard)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.cachedRect = this.container.getBoundingClientRect();
    const w = Math.max(1, this.cachedRect.width || window.innerWidth);
    const h = Math.max(1, this.cachedRect.height || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'office-canvas');
    this.container.appendChild(this.renderer.domElement);

    // Scene & warm sunlit horizon backdrop
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc5dcc0);
    this.scene.fog = new THREE.Fog(0xc5dcc0, 38, 76);

    // Studio environment reflections (every device per threejs skill)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    this.scene.environmentIntensity = 0.48;

    // 2.5D Isometric Orthographic Camera
    const aspect = w / h;
    const f = this.frustumBase;
    this.camera = new THREE.OrthographicCamera(
      (-f * aspect) / 2,
      (f * aspect) / 2,
      f / 2,
      -f / 2,
      0.1,
      100,
    );
    this.camera.position.set(12.5, 10.6, 12.5);
    this.camera.lookAt(-0.4, 0.55, -0.35);

    // Warm/Cool 3-Point Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xf3f9ff, 0x7a6548, 0.62);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe9c2, 1.48);
    this.keyLight.position.set(9.5, 14.0, 6.5);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    const d = 10.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 38;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0xbcd8eb, 0.42);
    rimLight.position.set(-10, 8, -9);
    this.scene.add(rimLight);

    // Procedural PBR textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Build office world & courtyard
    const env = buildEnvironment(this.scene, this.textures);
    this.floorClickMesh = env.floorClickMesh;
    this.trees = env.trees;

    // Build workstations
    const firstUnownedId = initialState.workstations.find((w) => !w.owned && !w.isStarter)?.id;
    for (const ws of initialState.workstations) {
      const visual = buildWorkstationGroup(ws, this.textures);
      visual.slotOutline.visible = !ws.owned && ws.id === firstUnownedId;
      this.workstations.set(ws.id, visual);
      this.scene.add(visual.group);
      this.interactables.push(visual.interactMesh);
    }

    // Build decor items
    for (const item of initialState.decor) {
      const dv = buildDecorGroup(item, this.textures);
      this.decorVisuals.set(item.id, dv);
      this.scene.add(dv.group);
    }

    // Click target ring
    this.targetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.3, 24),
      new THREE.MeshBasicMaterial({
        color: 0x2f6e52,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.position.y = 0.03;
    this.scene.add(this.targetRing);

    // Protagonist rig
    this.playerRig = buildCharacterRig(
      {
        shirtColor: 0x2f6e52, // cozy forest green founder sweater
        hairColor: 0x3b2a20,
        skinColor: 0xebc4a4,
        pantsColor: 0x3c434a,
      },
      this.textures,
    );
    this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);

    // Sync any hired employees from saved game
    this.syncEmployeesVisuals(initialState);

    // Instanced particle pool
    const pGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        color: 0xffffff,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onContextLostBound = (e) => {
      e.preventDefault();
    };
    this.onContextRestoredBound = () => {
      this.renderer.render(this.scene, this.camera);
    };

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    dom.addEventListener('pointermove', this.onPointerMoveBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLostBound);
    dom.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.syncBodyDataset();
    this.lastFrameTime = performance.now();
    this.renderer.render(this.scene, this.camera);
    this.emitWorldMarkers();
    this.scheduleNextFrame();
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state = phase;
    if (phase === 'playing') {
      this.targetZoom = 1.0;
    }
    this.callbacks.onPhaseChange(phase);
  }

  public updateState(nextState: GameState): void {
    const prevWorkstations = this.state.workstations;
    const prevDecor = this.state.decor;
    const prevEmpIds = new Set(this.state.employees.map((e) => e.id));

    this.state = nextState;

    // Update workstations visibility, upgrades & burst particles on purchases
    let navDirty = false;
    const nextUnowned = nextState.workstations.find((w) => !w.owned && !w.isStarter);
    for (const ws of nextState.workstations) {
      const visual = this.workstations.get(ws.id);
      if (!visual) continue;
      const prev = prevWorkstations.find((p) => p.id === ws.id);
      const lvl = ws.upgradeLevel ?? 1;
      const prevLvl = prev?.upgradeLevel ?? 1;
      visual.deskGroup.visible = ws.owned;
      visual.chairGroup.visible = ws.owned;
      visual.computerGroup.visible = ws.owned && ws.hasComputer;
      visual.upgradeLv2Group.visible = ws.owned && ws.hasComputer && lvl >= 2;
      visual.upgradeLv3Group.visible = ws.owned && ws.hasComputer && lvl >= 3;
      visual.slotOutline.visible = !ws.owned && ws.id === nextUnowned?.id;
      visual.interactMesh.visible = ws.owned;

      if (prev && !prev.owned && ws.owned) {
        navDirty = true;
        this.spawnBurst(ws.x, 0.55, ws.z, 0xd8b48a, 14);
      }
      if (prev && !prev.hasComputer && ws.hasComputer) {
        this.spawnBurst(ws.x, 0.95, ws.z, 0x8ecae6, 12);
      }
      if (prev && lvl > prevLvl) {
        this.spawnBurst(ws.x, 1.15, ws.z, 0xf2c14e, 16);
      }
    }

    // Update decor visibility & burst particles
    for (const item of nextState.decor) {
      const dv = this.decorVisuals.get(item.id);
      if (!dv) continue;
      const prev = prevDecor.find((d) => d.id === item.id);
      dv.group.visible = item.owned;
      if (prev && !prev.owned && item.owned) {
        navDirty = true;
        this.spawnBurst(item.x, 0.7, item.z, 0x7da871, 14);
      }
    }

    if (navDirty) {
      this.walkableGrid = buildWalkableGrid(nextState.workstations, nextState.decor);
    }

    // Sync employees
    this.syncEmployeesVisuals(nextState);
    for (const emp of nextState.employees) {
      if (!prevEmpIds.has(emp.id)) {
        const ws = nextState.workstations.find((w) => w.id === emp.workstationId);
        if (ws) {
          this.spawnBurst(ws.seatX, 0.9, ws.seatZ, 0xf2cc8f, 16);
        }
      }
    }

    this.syncBodyDataset();
    this.emitWorldMarkers();
  }

  private projectWorldPoint(wx: number, wy: number, wz: number): WorldMarkerPoint {
    _vec3.set(wx, wy, wz);
    _vec3.project(this.camera);
    const w = this.cachedRect.width || window.innerWidth;
    const h = this.cachedRect.height || window.innerHeight;
    const x = ((_vec3.x + 1) * 0.5) * w;
    const y = ((-_vec3.y + 1) * 0.5) * h;
    const visible = _vec3.z >= -1 && _vec3.z <= 1 && x >= -40 && x <= w + 40 && y >= -40 && y <= h + 40;
    return { x: Math.round(x), y: Math.round(y), visible };
  }

  private emitWorldMarkers(): void {
    if (!this.callbacks.onMarkersUpdate) return;
    const starter = this.state.workstations.find((w) => w.isStarter);
    const starterDesk = starter
      ? this.projectWorldPoint(starter.x, 1.9, starter.z - 0.15)
      : null;

    const employees: Record<string, WorldMarkerPoint> = {};
    for (const emp of this.state.employees) {
      const ws = this.state.workstations.find((w) => w.id === emp.workstationId);
      if (ws) {
        employees[emp.id] = this.projectWorldPoint(ws.seatX, 1.92, ws.seatZ);
      }
    }

    const emptyStations: Record<string, WorldMarkerPoint> = {};
    const nextUnowned = this.state.workstations.find((w) => !w.owned && !w.isStarter);
    for (const ws of this.state.workstations) {
      if (ws.isStarter) continue;
      if (ws.owned && ws.hasComputer && !ws.occupantId) {
        emptyStations[ws.id] = this.projectWorldPoint(ws.x, 1.55, ws.z);
      } else if (!ws.owned && ws.id === nextUnowned?.id) {
        emptyStations[ws.id] = this.projectWorldPoint(ws.x, 0.9, ws.z);
      }
    }

    this.callbacks.onMarkersUpdate({ starterDesk, employees, emptyStations });
  }

  public sendPlayerToStarterDesk(openNotebook = false): void {
    const starter = this.state.workstations.find((w) => w.isStarter);
    if (!starter) return;
    this.navigatePlayerTo(
      starter.seatX,
      starter.seatZ,
      () => {
        this.playerYaw = starter.facingY;
        this.playerAtStarterDesk = true;
        if (openNotebook) {
          this.sound.playOpenPanel();
          this.callbacks.onOpenModal('notebook');
        }
      },
      true,
    );
  }

  public celebrateDelivery(): void {
    const starter = this.state.workstations.find((w) => w.isStarter);
    const x = starter ? starter.x : 0;
    const z = starter ? starter.z : 0;
    this.spawnBurst(x, 1.35, z, 0xe8b949, 18);
    this.spawnBurst(x, 1.25, z, 0x56a37a, 10);
  }

  public celebrateLevelUp(): void {
    this.spawnBurst(0, 1.5, 0, 0xf2c14e, 22);
    this.spawnBurst(-1.2, 1.2, -0.8, 0x56a37a, 12);
    this.spawnBurst(1.2, 1.2, -0.6, 0x8ecae6, 12);
  }

  public resetPlayerPosition(): void {
    this.playerPos.x = PLAYER_SPAWN.x;
    this.playerPos.z = PLAYER_SPAWN.z;
    this.playerYaw = Math.PI * 0.15;
    this.walkPath = [];
    this.pendingAction = null;
    this.playerAtStarterDesk = false;
    this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.syncBodyDataset();
  }

  private syncEmployeesVisuals(state: GameState): void {
    const activeIds = new Set(state.employees.map((e) => e.id));

    // Remove stale employee rigs
    for (const [id, rig] of this.employeeRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        this.employeeRigs.delete(id);
      }
    }

    // Create missing employee rigs seated at their workstation
    for (const emp of state.employees) {
      let rig = this.employeeRigs.get(emp.id);
      if (!rig) {
        rig = buildCharacterRig(
          {
            shirtColor: emp.shirtColor,
            hairColor: emp.hairColor,
            skinColor: emp.skinColor,
            pantsColor: 0x3f434a,
          },
          this.textures,
        );
        this.employeeRigs.set(emp.id, rig);
        this.scene.add(rig.root);
      }
      const ws = state.workstations.find((w) => w.id === emp.workstationId);
      if (ws) {
        rig.root.position.set(ws.seatX, 0, ws.seatZ);
        rig.root.rotation.y = ws.facingY;
      }
    }
  }

  private navigatePlayerTo(
    worldX: number,
    worldZ: number,
    onArrive: (() => void) | null = null,
    keepWorking = false,
  ): void {
    const clamped = clampToRoom(worldX, worldZ, 0.35);
    const path = findPath(this.walkableGrid, this.playerPos, clamped);
    this.pendingAction = onArrive;

    if (!keepWorking) {
      this.playerAtStarterDesk = false;
      if (this.state.playerWorking) {
        this.state = { ...this.state, playerWorking: false };
        this.callbacks.onStateSync(this.state);
      }
    }

    if (path.length === 0) {
      if (onArrive) onArrive();
      return;
    }

    // Check if already essentially at destination
    const dist = Math.hypot(
      this.playerPos.x - clamped.x,
      this.playerPos.z - clamped.z,
    );
    if (dist < 0.35) {
      this.walkPath = [];
      if (onArrive) {
        this.pendingAction = null;
        onArrive();
      }
      return;
    }

    this.walkPath = path;
    const last = path[path.length - 1];
    this.targetRing.position.set(last.x, 0.03, last.z);
    this.targetRingLife = 0.85;
  }

  private updateMouseNdc(clientX: number, clientY: number): void {
    const rect = this.cachedRect;
    this.mouseNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.mouseNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.button !== 0) return; // left click only per PRD
    if (this.phase !== 'playing') return;

    this.cachedRect = this.renderer.domElement.getBoundingClientRect();
    this.updateMouseNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);

    // 1. Check interactive desks/notebook first
    const visibleInteractables = this.interactables.filter((o) => o.visible);
    const deskHits = this.raycaster.intersectObjects(visibleInteractables, false);
    if (deskHits.length > 0) {
      const wsId = deskHits[0].object.userData.workstationId as string;
      const ws = this.state.workstations.find((w) => w.id === wsId);
      if (ws && ws.owned) {
        this.sound.playClick();
        if (ws.isStarter) {
          this.sendPlayerToStarterDesk(true);
        } else {
          this.navigatePlayerTo(ws.seatX, ws.seatZ, () => {
            this.sound.playOpenPanel();
            this.callbacks.onOpenModal('team');
          });
        }
        return;
      }
    }

    // 2. Otherwise walk to clicked floor tile
    const floorHits = this.raycaster.intersectObject(this.floorClickMesh, false);
    if (floorHits.length > 0) {
      const pt = floorHits[0].point;
      this.sound.playClick();
      this.navigatePlayerTo(pt.x, pt.z, null, false);
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    this.cachedRect = this.renderer.domElement.getBoundingClientRect();
    this.updateMouseNdc(e.clientX, e.clientY);
    this.pointerNdc.copy(this.mouseNdc);

    if (this.phase !== 'playing') return;
    const now = performance.now();
    if (now - this.lastHoverCheck < 55) return;
    this.lastHoverCheck = now;

    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    const visibleInteractables = this.interactables.filter((o) => o.visible);
    const hits = this.raycaster.intersectObjects(visibleInteractables, false);
    const nextHover =
      hits.length > 0 ? (hits[0].object.userData.workstationId as string) : null;

    if (nextHover !== this.hoveredWorkstationId) {
      this.hoveredWorkstationId = nextHover;
      this.renderer.domElement.style.cursor = nextHover ? 'pointer' : 'default';
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (this.phase !== 'playing') return;
    const delta = e.deltaY > 0 ? 0.08 : -0.08;
    this.targetZoom = Math.max(0.75, Math.min(1.25, this.targetZoom + delta));
  }

  private handleResize(): void {
    this.cachedRect = this.container.getBoundingClientRect();
    const w = Math.max(1, this.cachedRect.width || window.innerWidth);
    const h = Math.max(1, this.cachedRect.height || window.innerHeight);
    const aspect = w / h;
    const f = this.frustumBase * this.currentZoom;

    this.camera.left = (-f * aspect) / 2;
    this.camera.right = (f * aspect) / 2;
    this.camera.top = f / 2;
    this.camera.bottom = -f / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.emitWorldMarkers();
  }

  private spawnBurst(x: number, y: number, z: number, color: number, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 1.9;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(angle) * spd;
      p.vy = 1.6 + Math.random() * 2.2;
      p.vz = Math.sin(angle) * spd;
      p.life = 0;
      p.maxLife = 0.55 + Math.random() * 0.45;
      p.size = 0.7 + Math.random() * 0.8;
      p.color = color;
      this.particleMesh.setColorAt(i, _color.setHex(color));
      spawned++;
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private syncBodyDataset(): void {
    document.body.dataset.state = this.phase;
    document.body.dataset.day = String(this.state.day);
    document.body.dataset.cash = String(Math.round(this.state.cash));
    document.body.dataset.level = String(this.state.companyLevel);
    document.body.dataset.suspended = String(this.state.operationSuspended);
    document.body.dataset.playerX = this.playerPos.x.toFixed(2);
    document.body.dataset.playerZ = this.playerPos.z.toFixed(2);
  }

  private updateSunTint(): void {
    // Gentle daylight warmth arc across 24h (always cozy and legible)
    const h = this.state.hourOfDay;
    const isAfternoon = h >= 16 && h < 20;
    const isEvening = h >= 20 || h < 6;
    if (isEvening) {
      this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, 1.05, 2, 0.05);
      this.keyLight.color.setHex(0xe8cba0);
      this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, 0.48, 2, 0.05);
    } else if (isAfternoon) {
      this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, 1.38, 2, 0.05);
      this.keyLight.color.setHex(0xffd89e);
      this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, 0.58, 2, 0.05);
    } else {
      this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, 1.48, 2, 0.05);
      this.keyLight.color.setHex(0xffe9c2);
      this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, 0.62, 2, 0.05);
    }
  }

  private updatePlayer(dt: number): void {
    let moving = false;

    if (this.walkPath.length > 0) {
      moving = true;
      const target = this.walkPath[0];
      const dx = target.x - this.playerPos.x;
      const dz = target.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      const step = PLAYER_WALK_SPEED * dt;

      if (dist <= step) {
        this.playerPos.x = target.x;
        this.playerPos.z = target.z;
        this.walkPath.shift();
        this.walkDist += dist;
        if (this.walkPath.length === 0 && this.pendingAction) {
          const action = this.pendingAction;
          this.pendingAction = null;
          action();
        }
      } else {
        this.playerPos.x += (dx / dist) * step;
        this.playerPos.z += (dz / dist) * step;
        this.walkDist += step;
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 12);
      }

      this.footstepAccum += step;
      if (this.footstepAccum > 0.72) {
        this.footstepAccum = 0;
        this.sound.playFootstep();
      }
    }

    this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.playerRig.root.rotation.y = this.playerYaw;

    // Distance-synced walk animation vs typing vs cozy idle breathing
    const rig = this.playerRig;
    if (moving) {
      const swing = Math.sin(this.walkDist * 7.2) * 0.52;
      const bob = Math.abs(Math.sin(this.walkDist * 7.2)) * 0.055;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.7;
      rig.rightArm.rotation.x = swing * 0.7;
      rig.body.position.y = bob;
      rig.head.rotation.x = 0.04;
    } else if (
      this.playerAtStarterDesk &&
      this.state.playerWorking &&
      !this.state.clockPaused &&
      !this.state.operationSuspended
    ) {
      const t = this.elapsedTime * 10;
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
      rig.leftArm.rotation.x = -0.78 + Math.sin(t) * 0.14;
      rig.rightArm.rotation.x = -0.78 + Math.cos(t * 1.15) * 0.14;
      rig.body.position.y = Math.sin(this.elapsedTime * 3.2) * 0.012;
      rig.head.rotation.x = 0.14 + Math.sin(this.elapsedTime * 2.5) * 0.03;

      this.typingTimer += dt;
      if (this.typingTimer > 0.36) {
        this.typingTimer = 0;
        this.sound.playTyping();
      }
    } else {
      const breathe = Math.sin(this.elapsedTime * 2.4);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 8, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 8, dt);
      rig.body.position.y = breathe * 0.014;
      rig.head.rotation.x = breathe * 0.025;
      rig.head.rotation.y = Math.sin(this.elapsedTime * 0.9) * 0.08;
    }
  }

  private updateEmployees(dt: number): void {
    const workingBase = this.elapsedTime * 9;
    for (const emp of this.state.employees) {
      const rig = this.employeeRigs.get(emp.id);
      if (!rig) continue;
      if (emp.status === 'working' && !this.state.clockPaused && !this.state.operationSuspended) {
        rig.leftArm.rotation.x = -0.78 + Math.sin(workingBase + emp.hireCost) * 0.15;
        rig.rightArm.rotation.x = -0.78 + Math.cos(workingBase * 1.1 + emp.dailySalary) * 0.15;
        rig.head.rotation.x = 0.12 + Math.sin(this.elapsedTime * 2 + emp.hireCost) * 0.035;
        rig.body.position.y = Math.sin(this.elapsedTime * 3) * 0.012;
      } else {
        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 8, dt);
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 8, dt);
        rig.head.rotation.x = Math.sin(this.elapsedTime * 2 + emp.hireCost) * 0.03;
        rig.body.position.y = Math.sin(this.elapsedTime * 2.2 + emp.dailySalary) * 0.012;
      }
    }
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 5.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.35;
      }
      const ratio = 1 - p.life / p.maxLife;
      const s = p.size * ratio;
      _vec3.set(p.x, p.y, p.z);
      _euler.set(p.life * 4, p.life * 3, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _mat4.compose(_vec3, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTime += dt;

    // Gentle tree sway
    for (let i = 0; i < this.trees.length; i++) {
      this.trees[i].rotation.z = Math.sin(this.elapsedTime * 0.7 + i * 1.4) * 0.022;
    }

    // Target click ring decay
    if (this.targetRingLife > 0) {
      this.targetRingLife = Math.max(0, this.targetRingLife - dt);
      const t = 1 - this.targetRingLife / 0.85;
      const mat = this.targetRing.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - t) * 0.65;
      this.targetRing.scale.setScalar(0.85 + t * 0.75);
    } else {
      (this.targetRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Workstation hover / active screen glow feedback
    for (const [id, visual] of this.workstations.entries()) {
      const ws = this.state.workstations.find((w) => w.id === id);
      if (!ws || !ws.owned) continue;
      const hovered = this.hoveredWorkstationId === id;
      const haloMat = visual.haloRing.material as THREE.MeshBasicMaterial;
      const targetOp = hovered ? 0.78 : ws.isStarter ? 0.24 : 0.0;
      haloMat.opacity = THREE.MathUtils.damp(haloMat.opacity, targetOp, 10, dt);

      const isActive =
        !this.state.operationSuspended &&
        !this.state.clockPaused &&
        ((ws.isStarter && this.playerAtStarterDesk && this.state.playerWorking) ||
          this.state.employees.some((e) => e.workstationId === id && e.status === 'working'));
      const targetEmissive = isActive ? 0.85 + Math.sin(this.elapsedTime * 6) * 0.14 : 0.35;
      visual.screenMat.emissiveIntensity = THREE.MathUtils.damp(
        visual.screenMat.emissiveIntensity,
        targetEmissive,
        8,
        dt,
      );
    }

    // Camera choreography
    if (this.phase === 'title') {
      this.titleTime += dt;
      const swayX = Math.sin(this.titleTime * 0.22) * 1.35 + this.pointerNdc.x * 0.65;
      const swayZ = Math.cos(this.titleTime * 0.18) * 0.9 - this.pointerNdc.y * 0.45;
      this.camera.position.set(12.2 + swayX, 10.2, 12.2 + swayZ);
      this.camera.lookAt(-0.4, 0.6, -0.35);
    } else {
      this.currentZoom = THREE.MathUtils.damp(this.currentZoom, this.targetZoom, 8, dt);
      const aspect =
        Math.max(1, this.cachedRect.width || window.innerWidth) /
        Math.max(1, this.cachedRect.height || window.innerHeight);
      const f = this.frustumBase * this.currentZoom;
      this.camera.left = (-f * aspect) / 2;
      this.camera.right = (f * aspect) / 2;
      this.camera.top = f / 2;
      this.camera.bottom = -f / 2;
      this.camera.updateProjectionMatrix();

      const camX = THREE.MathUtils.damp(this.camera.position.x, 12.5, 5, dt);
      const camY = THREE.MathUtils.damp(this.camera.position.y, 10.6, 5, dt);
      const camZ = THREE.MathUtils.damp(this.camera.position.z, 12.5, 5, dt);
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(-0.3, 0.5, -0.25);
    }

    // Gameplay simulation updates
    if (this.phase === 'playing') {
      this.updatePlayer(dt);
      this.updateEmployees(dt);
      this.updateSunTint();

      const simResult = stepSimulation(this.state, dt, this.playerAtStarterDesk);
      this.state = simResult.state;

      if (simResult.completedProjects.length > 0) {
        this.sound.playDeliverSuccess();
        for (const title of simResult.completedProjects) {
          this.callbacks.onToast({
            message: `Projeto concluído: "${title}". Clique em "Entregar!" para receber.`,
            tone: 'success',
          });
        }
        this.callbacks.onStateSync(this.state);
        saveGameState(this.state);
      }

      if (simResult.generatedLeads.length > 0) {
        this.sound.playAcceptProject();
        for (const lead of simResult.generatedLeads) {
          this.callbacks.onToast({
            message: `Nova oportunidade · ${lead}`,
            tone: 'info',
          });
        }
        this.callbacks.onStateSync(this.state);
      }

      if (simResult.unlockedAchievements.length > 0) {
        this.sound.playLevelUp();
        this.celebrateLevelUp();
        for (const ach of simResult.unlockedAchievements) {
          this.callbacks.onToast({
            message: `Conquista desbloqueada: "${ach.title}" (+R$ ${ach.rewardCash})!`,
            tone: 'success',
          });
        }
        this.callbacks.onStateSync(this.state);
      }

      if (simResult.dayAdvanced) {
        if (simResult.chargedAmount > 0) {
          this.callbacks.onToast({
            message: `Dia ${this.state.day}: salários e manutenção debitados (R$ ${simResult.chargedAmount.toLocaleString('pt-BR')}).`,
            tone: this.state.cash < 0 ? 'warning' : 'info',
          });
        }
        if (simResult.rentEvent === 'due_soon') {
          this.callbacks.onToast({
            message: `Aviso: aluguel (R$ ${this.state.rentAmount.toLocaleString('pt-BR')}) vence em 2 dias!`,
            tone: 'warning',
          });
        } else if (simResult.rentEvent === 'due_today') {
          this.sound.playWarning();
          this.callbacks.onToast({
            message: `Aluguel vence HOJE (R$ ${this.state.rentAmount.toLocaleString('pt-BR')})!`,
            tone: 'warning',
          });
        } else if (simResult.rentEvent === 'warning') {
          this.sound.playWarning();
          this.callbacks.onToast({
            message: `Advertência financeira: aluguel atrasado! Multa aplicada e -5 reputação.`,
            tone: 'warning',
          });
        } else if (simResult.rentEvent === 'pressure') {
          this.sound.playWarning();
          this.callbacks.onToast({
            message: `Atraso grave no aluguel! -8 reputação e equipe trabalhando mais devagar.`,
            tone: 'warning',
          });
        } else if (simResult.rentEvent === 'suspended') {
          this.sound.playWarning();
          this.callbacks.onToast({
            message: `Operação suspensa por atraso prolongado! Pague o aluguel para reabrir.`,
            tone: 'warning',
          });
        }
        for (const title of simResult.expiredProjects) {
          this.sound.playWarning();
          this.callbacks.onToast({
            message: `Prazo perdido: "${title}" expirou e reduziu a reputação.`,
            tone: 'warning',
          });
        }
        if (simResult.bankrupt) {
          this.sound.playWarning();
          this.setPhase('gameover');
        }
        this.callbacks.onStateSync(this.state);
        this.syncBodyDataset();
        saveGameState(this.state);
      }

      // Throttled HUD sync (~3Hz for smooth progress bars & clock without 60Hz React churn)
      this.uiSyncAccum += dt;
      if (this.uiSyncAccum >= 0.35) {
        this.uiSyncAccum = 0;
        this.callbacks.onStateSync(this.state);
        this.syncBodyDataset();
      }

      // World-space marker projection (~12Hz so bubbles follow zoom/pan cleanly)
      this.markerSyncAccum += dt;
      if (this.markerSyncAccum >= 0.085) {
        this.markerSyncAccum = 0;
        this.emitWorldMarkers();
      }

      // Periodic autosave
      this.autoSaveAccum += dt;
      if (this.autoSaveAccum >= 10) {
        this.autoSaveAccum = 0;
        saveGameState(this.state);
      }
    }

    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      // Pace software WebGL using WebGL2 fenceSync + 80ms pause per threejs skill
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            this.frameId = window.setTimeout(() => this.tick(), 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
      } else {
        this.frameId = window.setTimeout(() => this.tick(), 95);
      }
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    dom.removeEventListener('pointermove', this.onPointerMoveBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    dom.removeEventListener('webglcontextlost', this.onContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.textures.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
