import * as THREE from 'three';
import { ROOM_DEPTH, ROOM_MAX_X, ROOM_MAX_Z, ROOM_MIN_X, ROOM_MIN_Z, ROOM_WIDTH } from './constants';
import type { ProceduralTextures } from './textures';
import type { DecorItem, Workstation } from './types';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shadow: THREE.Mesh;
}

export interface WorkstationVisual {
  id: string;
  group: THREE.Group;
  deskGroup: THREE.Group;
  chairGroup: THREE.Group;
  computerGroup: THREE.Group;
  upgradeLv2Group: THREE.Group;
  upgradeLv3Group: THREE.Group;
  slotOutline: THREE.Mesh;
  interactMesh: THREE.Mesh;
  screenMat: THREE.MeshStandardMaterial;
  haloRing: THREE.Mesh;
}

export interface DecorVisual {
  id: string;
  group: THREE.Group;
}

function makeMat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    roughness: 0.72,
    metalness: 0.05,
    ...params,
  });
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export function buildEnvironment(
  scene: THREE.Scene,
  textures: ProceduralTextures,
): { floorClickMesh: THREE.Mesh; trees: THREE.Group[] } {
  const envGroup = new THREE.Group();
  const trees: THREE.Group[] = [];

  // Extended sunlit meadow ground so the diorama never floats in empty void
  const grassGeo = new THREE.PlaneGeometry(80, 80);
  const grassMat = makeMat({
    map: textures.grassGround,
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0,
  });
  const grass = new THREE.Mesh(grassGeo, grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.32;
  grass.receiveShadow = true;
  envGroup.add(grass);

  // Subtle stone foundation plinth beneath the office room (top strictly below y=0 floor!)
  const plinthMat = makeMat({ color: 0xa49987, roughness: 0.9, metalness: 0.02 });
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM_WIDTH + 0.65, 0.32, ROOM_DEPTH + 0.65),
    plinthMat,
  );
  plinth.position.set(0, -0.21, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  envGroup.add(plinth);

  // Stepping stone path leading up outside the office front-east edge
  const stoneMat = makeMat({ color: 0xcbc2b2, roughness: 0.88, metalness: 0 });
  const stones = [
    { x: 5.9, z: 1.5, r: 0.45 },
    { x: 6.7, z: 1.85, r: 0.38 },
    { x: 7.4, z: 1.65, r: 0.42 },
    { x: 2.0, z: 4.85, r: 0.48 },
    { x: 2.15, z: 5.75, r: 0.42 },
    { x: 2.0, z: 6.6, r: 0.45 },
  ];
  for (const s of stones) {
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(s.r, s.r * 1.06, 0.07, 9),
      stoneMat,
    );
    stone.position.set(s.x, -0.29, s.z);
    stone.scale.set(1.15, 1, 0.85);
    stone.receiveShadow = true;
    envGroup.add(stone);
  }

  // Stylized courtyard trees framing the outer meadow (Spirit Valley vibe)
  const trunkMat = makeMat({ color: 0x6e4f37, roughness: 0.92, metalness: 0 });
  const leafColors = [0x4c7c48, 0x5d8d54, 0x426e41, 0x6c9a5e];
  const treeCoords = [
    { x: -7.5, z: -5.2, s: 1.15 },
    { x: -3.2, z: -7.4, s: 1.35 },
    { x: 3.4, z: -7.0, s: 1.1 },
    { x: 7.4, z: -4.4, s: 1.28 },
    { x: 8.8, z: -0.2, s: 0.95 },
    { x: -8.1, z: 1.8, s: 1.05 },
    { x: -6.8, z: 6.2, s: 0.9 },
    { x: 9.8, z: 4.3, s: 0.95 },
  ];
  treeCoords.forEach((tc, idx) => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.5, 8), trunkMat);
    trunk.position.y = 0.75;
    tree.add(trunk);

    const canopyMat = makeMat({
      color: leafColors[idx % leafColors.length],
      roughness: 0.86,
      metalness: 0,
    });
    const puff1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), canopyMat);
    puff1.position.set(0, 1.9, 0);
    puff1.scale.set(1.05, 0.88, 1.02);
    tree.add(puff1);

    const puff2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 1), canopyMat);
    puff2.position.set(0.55, 1.58, 0.28);
    tree.add(puff2);

    const puff3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), canopyMat);
    puff3.position.set(-0.52, 1.66, -0.22);
    tree.add(puff3);

    tree.position.set(tc.x, -0.32, tc.z);
    tree.scale.setScalar(tc.s);
    enableShadows(tree, true, true);
    envGroup.add(tree);
    trees.push(tree);
  });

  // Main oak hardwood floor
  const floorMat = makeMat({
    map: textures.woodFloor,
    bumpMap: textures.woodFloorBump,
    bumpScale: 0.015,
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.04,
  });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  envGroup.add(floorMesh);

  // Invisible raycast plane exclusively for floor movement clicks
  const floorClickMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  floorClickMesh.rotation.x = -Math.PI / 2;
  floorClickMesh.position.y = 0.01;
  floorClickMesh.name = 'floor-proxy';
  envGroup.add(floorClickMesh);

  // Warm chamfered wood trim borders on front and right open diorama edges
  const trimMat = makeMat({ color: 0x765235, roughness: 0.55, metalness: 0.05 });
  const southTrim = new THREE.Mesh(new THREE.BoxGeometry(ROOM_WIDTH + 0.36, 0.16, 0.18), trimMat);
  southTrim.position.set(0, -0.04, ROOM_MAX_Z + 0.09);
  envGroup.add(southTrim);
  const eastTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, ROOM_DEPTH + 0.36), trimMat);
  eastTrim.position.set(ROOM_MAX_X + 0.09, -0.04, 0);
  envGroup.add(eastTrim);

  // Welcome mat inside the wooden door
  const welcomeMat = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.02, 1.1),
    makeMat({ color: 0x8f6b47, roughness: 0.94, metalness: 0 }),
  );
  welcomeMat.position.set(ROOM_MIN_X + 0.5, 0.015, 0.45);
  welcomeMat.receiveShadow = true;
  envGroup.add(welcomeMat);

  // Soft woven center studio rug (offset on Y to prevent Z-fighting)
  const rugMat = makeMat({
    map: textures.rugWeave,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0,
  });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.025, 3.0), rugMat);
  rug.position.set(-0.25, 0.022, -0.1);
  rug.receiveShadow = true;
  envGroup.add(rug);

  // Cutaway back walls (north z = -4, west x = -5)
  const wallHeight = 3.2;
  const wallThick = 0.28;
  const wallMat = makeMat({
    map: textures.wallPlaster,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0,
  });
  const baseboardMat = makeMat({ color: 0x8d6746, roughness: 0.58, metalness: 0.04 });
  const capMat = makeMat({ color: 0x6f5036, roughness: 0.52, metalness: 0.04 });

  // North wall (with two tall sunlit windows)
  const northWallBase = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM_WIDTH + wallThick, 1.0, wallThick),
    wallMat,
  );
  northWallBase.position.set(-wallThick / 2, 0.5, ROOM_MIN_Z - wallThick / 2);
  envGroup.add(northWallBase);

  const northTopHeader = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM_WIDTH + wallThick, 0.45, wallThick),
    wallMat,
  );
  northTopHeader.position.set(-wallThick / 2, wallHeight - 0.225, ROOM_MIN_Z - wallThick / 2);
  envGroup.add(northTopHeader);

  // Pillars between windows
  const pillarDefs = [
    { x: -4.15, w: 1.98 },
    { x: -0.25, w: 1.2 },
    { x: 3.45, w: 3.1 },
  ];
  for (const p of pillarDefs) {
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(p.w, wallHeight - 1.45, wallThick),
      wallMat,
    );
    pillar.position.set(p.x, 1.0 + (wallHeight - 1.45) / 2, ROOM_MIN_Z - wallThick / 2);
    envGroup.add(pillar);
  }

  // Two sunlit panoramic window frames + subtle tinted glass
  const frameMat = makeMat({ color: 0x7c5838, roughness: 0.55, metalness: 0.05 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff1f7,
    emissive: 0xcbe8f2,
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const windowPositions = [
    { x: -2.0, w: 2.32 },
    { x: 1.15, w: 1.62 },
  ];
  for (const wp of windowPositions) {
    const winGroup = new THREE.Group();
    const wH = 1.75;
    // Outer frame
    const sill = new THREE.Mesh(new THREE.BoxGeometry(wp.w + 0.18, 0.09, wallThick + 0.16), frameMat);
    sill.position.set(0, -wH / 2, 0.04);
    winGroup.add(sill);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(wp.w + 0.1, 0.08, wallThick + 0.06), frameMat);
    topBar.position.set(0, wH / 2, 0);
    winGroup.add(topBar);

    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, wH, 0.08), frameMat);
    winGroup.add(mullionV);

    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(wp.w, 0.06, 0.08), frameMat);
    mullionH.position.y = 0.22;
    winGroup.add(mullionH);

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(wp.w - 0.04, wH - 0.06), glassMat);
    winGroup.add(pane);

    winGroup.position.set(wp.x, 1.88, ROOM_MIN_Z - wallThick / 2);
    envGroup.add(winGroup);
  }

  // North baseboard & top cutaway cap
  const northBaseboard = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM_WIDTH + 0.04, 0.16, 0.06),
    baseboardMat,
  );
  northBaseboard.position.set(0, 0.08, ROOM_MIN_Z + 0.03);
  envGroup.add(northBaseboard);

  const northCap = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM_WIDTH + wallThick + 0.06, 0.08, wallThick + 0.08),
    capMat,
  );
  northCap.position.set(-wallThick / 2, wallHeight + 0.04, ROOM_MIN_Z - wallThick / 2);
  envGroup.add(northCap);

  // West wall (x = -5)
  const westWall = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick, wallHeight, ROOM_DEPTH),
    wallMat,
  );
  westWall.position.set(ROOM_MIN_X - wallThick / 2, wallHeight / 2, 0);
  envGroup.add(westWall);

  const westBaseboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.16, ROOM_DEPTH + 0.04),
    baseboardMat,
  );
  westBaseboard.position.set(ROOM_MIN_X + 0.03, 0.08, 0);
  envGroup.add(westBaseboard);

  const westCap = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick + 0.08, 0.08, ROOM_DEPTH + 0.08),
    capMat,
  );
  westCap.position.set(ROOM_MIN_X - wallThick / 2, wallHeight + 0.04, 0);
  envGroup.add(westCap);

  // Framed corkboard on west wall
  const corkFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 1.65), frameMat);
  corkFrame.position.set(ROOM_MIN_X + 0.05, 1.85, -1.65);
  envGroup.add(corkFrame);

  const corkSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.9),
    makeMat({ map: textures.corkBoard, color: 0xffffff, roughness: 0.92 }),
  );
  corkSurface.rotation.y = Math.PI / 2;
  corkSurface.position.set(ROOM_MIN_X + 0.095, 1.85, -1.65);
  envGroup.add(corkSurface);

  // Wooden office entrance door framed in jambs on the west wall (south side)
  const doorFrameMat = makeMat({ color: 0x6f4e34, roughness: 0.52, metalness: 0.05 });
  const doorLeafMat = makeMat({ color: 0x9c724d, roughness: 0.6, metalness: 0.04 });
  const brassMat = makeMat({ color: 0xd4ab59, roughness: 0.28, metalness: 0.85 });

  const doorGroup = new THREE.Group();
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 1.05), doorLeafMat);
  doorLeaf.position.set(0.03, 1.05, 0);
  doorGroup.add(doorLeaf);
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.22, 0.1), doorFrameMat);
  jambL.position.set(0.03, 1.11, -0.57);
  doorGroup.add(jambL);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.22, 0.1), doorFrameMat);
  jambR.position.set(0.03, 1.11, 0.57);
  doorGroup.add(jambR);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.24), doorFrameMat);
  lintel.position.set(0.03, 2.18, 0);
  doorGroup.add(lintel);
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), brassMat);
  handle.position.set(0.1, 0.98, -0.36);
  doorGroup.add(handle);
  doorGroup.position.set(ROOM_MIN_X + 0.01, 0, 0.45);
  envGroup.add(doorGroup);

  // Floating decorative oak shelf on north wall right side
  const shelfBoard = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.28), frameMat);
  shelfBoard.position.set(3.4, 2.0, ROOM_MIN_Z + 0.16);
  envGroup.add(shelfBoard);
  const bookColors = [0x4f7c6c, 0xc86d51, 0x3b6078, 0xd8a855, 0x8a6d56];
  bookColors.forEach((col, i) => {
    const h = 0.26 + (i % 3) * 0.04;
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, h, 0.18),
      makeMat({ color: col, roughness: 0.78 }),
    );
    book.position.set(2.9 + i * 0.095, 2.03 + h / 2, ROOM_MIN_Z + 0.16);
    envGroup.add(book);
  });
  // Small potted trailing plant on shelf
  const miniPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.065, 0.14, 10),
    makeMat({ color: 0xc27756, roughness: 0.8 }),
  );
  miniPot.position.set(3.9, 2.1, ROOM_MIN_Z + 0.16);
  envGroup.add(miniPot);
  const miniLeaf = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.13, 0),
    makeMat({ color: 0x5c8b5c, roughness: 0.8 }),
  );
  miniLeaf.position.set(3.9, 2.25, ROOM_MIN_Z + 0.16);
  envGroup.add(miniLeaf);

  // Framed minimalist studio poster on north wall pillar
  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.05), frameMat);
  artFrame.position.set(3.45, 1.35, ROOM_MIN_Z + 0.03);
  envGroup.add(artFrame);
  const artCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(0.63, 0.83),
    makeMat({ color: 0xf4efe4, roughness: 0.88 }),
  );
  artCanvas.position.set(3.45, 1.35, ROOM_MIN_Z + 0.06);
  envGroup.add(artCanvas);
  const artSun = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 20),
    makeMat({ color: 0xd99b52, roughness: 0.85 }),
  );
  artSun.position.set(3.45, 1.48, ROOM_MIN_Z + 0.065);
  envGroup.add(artSun);
  const artHill = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 16, 0, Math.PI),
    makeMat({ color: 0x5e8a6e, roughness: 0.85 }),
  );
  artHill.position.set(3.45, 1.02, ROOM_MIN_Z + 0.066);
  envGroup.add(artHill);

  // Subtle floor zone corner signifiers for expansion desks are handled per workstation
  enableShadows(envGroup, true, true);
  // Floors & invisible proxy shouldn't cast shadow
  floorMesh.castShadow = false;
  floorClickMesh.castShadow = false;
  rug.castShadow = false;

  scene.add(envGroup);
  return { floorClickMesh, trees };
}

export function buildWorkstationGroup(
  ws: Workstation,
  textures: ProceduralTextures,
): WorkstationVisual {
  const group = new THREE.Group();
  group.position.set(ws.x, 0, ws.z);

  const deskGroup = new THREE.Group();
  const chairGroup = new THREE.Group();
  const computerGroup = new THREE.Group();
  const upgradeLv2Group = new THREE.Group();
  const upgradeLv3Group = new THREE.Group();

  const oakMat = makeMat({
    map: textures.oakDesk,
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.03,
  });
  const legMat = makeMat({ color: 0x3b3530, roughness: 0.45, metalness: 0.45 });
  const drawerMat = makeMat({ color: 0xe6dfd2, roughness: 0.65, metalness: 0.02 });
  const brassMat = makeMat({ color: 0xd4aa5a, roughness: 0.28, metalness: 0.82 });
  const padMat = makeMat({ color: 0x4b6359, roughness: 0.9, metalness: 0 });
  const mugMat = makeMat({ color: 0xf4eee2, roughness: 0.35, metalness: 0.05 });

  // Desk tabletop (bottom-pivot flush on y=0 via legs)
  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.82), oakMat);
  tabletop.position.y = 0.72;
  deskGroup.add(tabletop);

  // Tapered angled metal legs
  const legGeo = new THREE.CylinderGeometry(0.032, 0.024, 0.7, 8);
  const legPos = [
    [-0.71, 0.35, -0.32],
    [0.71, 0.35, -0.32],
    [-0.71, 0.35, 0.32],
    [0.71, 0.35, 0.32],
  ];
  for (const [lx, ly, lz] of legPos) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, ly, lz);
    deskGroup.add(leg);
  }

  // Side drawer pedestal
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.68), drawerMat);
  cabinet.position.set(0.5, 0.42, 0);
  deskGroup.add(cabinet);
  const pullTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.035), brassMat);
  pullTop.position.set(0.5, 0.52, -0.36);
  deskGroup.add(pullTop);
  const pullBot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.035), brassMat);
  pullBot.position.set(0.5, 0.34, -0.36);
  deskGroup.add(pullBot);

  // Desk mat & mug
  const deskPad = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.012, 0.42), padMat);
  deskPad.position.set(-0.18, 0.765, -0.02);
  deskGroup.add(deskPad);

  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.04, 0.1, 10), mugMat);
  mug.position.set(-0.62, 0.81, 0.14);
  deskGroup.add(mug);

  // Cozy brass desk lamp
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.03, 12), brassMat);
  lampBase.position.set(0.58, 0.775, 0.22);
  deskGroup.add(lampBase);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8), brassMat);
  lampStem.position.set(0.58, 0.94, 0.22);
  lampStem.rotation.z = 0.22;
  deskGroup.add(lampStem);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.11, 12),
    makeMat({ color: 0x3b6e57, roughness: 0.42, metalness: 0.15 }),
  );
  lampShade.position.set(0.5, 1.07, 0.22);
  lampShade.rotation.z = 0.35;
  deskGroup.add(lampShade);

  // Soft floor contact shadow under desk
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.35),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.012;
  deskGroup.add(shadowPlane);

  // Computer setup (Notebook for starter, dual-monitor desktop PC for hired stations)
  const aluMat = makeMat({ color: 0xc8ccd0, roughness: 0.28, metalness: 0.78 });
  const darkMetal = makeMat({ color: 0x2a2f35, roughness: 0.35, metalness: 0.55 });
  const screenMat = new THREE.MeshStandardMaterial({
    map: textures.codeScreen,
    color: 0xffffff,
    emissive: 0x5c8fa3,
    emissiveMap: textures.codeScreen,
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.1,
  });

  if (ws.isStarter) {
    // Sleek open Notebook facing the seated player (-Z side)
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.024, 0.32), aluMat);
    base.position.set(-0.18, 0.782, -0.02);
    computerGroup.add(base);

    const kb = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.008, 0.18),
      makeMat({ color: 0x2e3338, roughness: 0.55 }),
    );
    kb.position.set(-0.18, 0.796, -0.06);
    computerGroup.add(kb);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(-0.18, 0.792, 0.13);
    lidPivot.rotation.x = 0.32;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.022), aluMat);
    lid.position.set(0, 0.15, 0);
    lidPivot.add(lid);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.25), screenMat);
    screen.position.set(0, 0.15, -0.013);
    screen.rotation.y = Math.PI;
    lidPivot.add(screen);
    // Subtle glowing emblem on back of laptop lid facing camera
    const lidLogo = new THREE.Mesh(
      new THREE.CircleGeometry(0.032, 16),
      new THREE.MeshBasicMaterial({ color: 0xf6ebd4 }),
    );
    lidLogo.position.set(0, 0.155, 0.013);
    lidPivot.add(lidLogo);
    computerGroup.add(lidPivot);
  } else {
    // Monitor + compact PC tower for programmer desks
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.18), darkMetal);
    standBase.position.set(-0.18, 0.77, 0.18);
    computerGroup.add(standBase);
    const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.04), darkMetal);
    standNeck.position.set(-0.18, 0.87, 0.22);
    computerGroup.add(standNeck);
    const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.38, 0.035), darkMetal);
    monitorFrame.position.set(-0.18, 1.03, 0.19);
    computerGroup.add(monitorFrame);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.33), screenMat);
    screen.position.set(-0.18, 1.03, 0.17);
    screen.rotation.y = Math.PI;
    computerGroup.add(screen);
    const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.15), aluMat);
    keyboard.position.set(-0.18, 0.775, -0.1);
    computerGroup.add(keyboard);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.42), darkMetal);
    tower.position.set(-0.62, 0.97, 0.12);
    computerGroup.add(tower);
    const powerLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.02, 0.01),
      new THREE.MeshBasicMaterial({ color: 0x6ec295 }),
    );
    powerLed.position.set(-0.62, 1.12, -0.095);
    computerGroup.add(powerLed);
  }

  // Ergonomic cozy office chair positioned on -Z seat side facing +Z
  const fabricColor = ws.isStarter ? 0x3b6e57 : 0x5c6e7c;
  const fabricMat = makeMat({ color: fabricColor, roughness: 0.88, metalness: 0 });
  const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), legMat);
  chairBase.position.y = 0.25;
  chairGroup.add(chairBase);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.28), legMat);
    arm.position.set(Math.sin(angle) * 0.14, 0.08, Math.cos(angle) * 0.14);
    arm.rotation.y = angle;
    chairGroup.add(arm);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.48), fabricMat);
  seat.position.y = 0.44;
  chairGroup.add(seat);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.08), fabricMat);
  backrest.position.set(0, 0.72, -0.2);
  backrest.rotation.x = -0.1;
  chairGroup.add(backrest);
  chairGroup.position.set(0, 0, -0.86);

  // Subtle floor interaction highlight ring (shown on hover or starter beacon)
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.08, 32),
    new THREE.MeshBasicMaterial({
      color: ws.isStarter ? 0x2f6e52 : 0xc4954a,
      transparent: true,
      opacity: ws.isStarter ? 0.32 : 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.025;
  group.add(haloRing);

  // Invisible generous raycast box covering desk + laptop + chair for crisp clicks
  const interactMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.5, 1.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  interactMesh.position.set(0, 0.75, -0.18);
  interactMesh.userData = { interactType: 'workstation', workstationId: ws.id };
  group.add(interactMesh);

  // Upgrade Level 2: Secondary vertical/angled monitor + cozy mini succulent pot
  const mon2Stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.12), darkMetal);
  mon2Stand.position.set(0.32, 0.77, 0.16);
  upgradeLv2Group.add(mon2Stand);
  const mon2Neck = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.03), darkMetal);
  mon2Neck.position.set(0.32, 0.86, 0.18);
  upgradeLv2Group.add(mon2Neck);
  const mon2Pivot = new THREE.Group();
  mon2Pivot.position.set(0.32, 1.0, 0.15);
  mon2Pivot.rotation.y = -0.28;
  const mon2Frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.03), darkMetal);
  mon2Pivot.add(mon2Frame);
  const mon2Screen = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.25), screenMat);
  mon2Screen.position.z = -0.017;
  mon2Screen.rotation.y = Math.PI;
  mon2Pivot.add(mon2Screen);
  upgradeLv2Group.add(mon2Pivot);
  // Mini desk plant
  const deskPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.048, 0.09, 8),
    makeMat({ color: 0xc27756, roughness: 0.8 }),
  );
  deskPot.position.set(-0.62, 0.805, -0.22);
  upgradeLv2Group.add(deskPot);
  const deskSucculent = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.075, 0),
    makeMat({ color: 0x5c8f62, roughness: 0.72 }),
  );
  deskSucculent.position.set(-0.62, 0.88, -0.22);
  upgradeLv2Group.add(deskSucculent);

  // Upgrade Level 3: Pro Studio (accent gold trim bar, warm desk speaker pair, pro LED strip)
  const speakerMat = makeMat({ color: 0x26292e, roughness: 0.42, metalness: 0.35 });
  const coneMat = makeMat({ color: 0xd4aa5a, roughness: 0.35, metalness: 0.6 });
  for (const sx of [-0.66, 0.66]) {
    const spk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.16), speakerMat);
    spk.position.set(sx, 0.88, 0.2);
    upgradeLv3Group.add(spk);
    const cone = new THREE.Mesh(new THREE.CircleGeometry(0.042, 12), coneMat);
    cone.position.set(sx, 0.89, 0.118);
    cone.rotation.y = Math.PI;
    upgradeLv3Group.add(cone);
  }
  const proStrip = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.025, 0.025),
    new THREE.MeshBasicMaterial({ color: 0x6fd1a2 }),
  );
  proStrip.position.set(0, 0.74, 0.415);
  upgradeLv3Group.add(proStrip);

  const proMatTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.01, 0.02),
    brassMat,
  );
  proMatTrim.position.set(-0.18, 0.768, -0.24);
  upgradeLv3Group.add(proMatTrim);

  // Subtle floor outline for unowned expansion slot
  const slotOutline = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.86, 4),
    new THREE.MeshBasicMaterial({
      color: 0x2f6e52,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  slotOutline.rotation.x = -Math.PI / 2;
  slotOutline.rotation.z = Math.PI / 4;
  slotOutline.position.set(0, 0.02, 0);
  slotOutline.visible = false;
  group.add(slotOutline);

  group.add(deskGroup);
  group.add(chairGroup);
  group.add(computerGroup);
  group.add(upgradeLv2Group);
  group.add(upgradeLv3Group);

  enableShadows(deskGroup, true, true);
  enableShadows(chairGroup, true, true);
  enableShadows(computerGroup, true, true);
  enableShadows(upgradeLv2Group, true, true);
  enableShadows(upgradeLv3Group, true, true);
  shadowPlane.castShadow = false;
  haloRing.castShadow = false;
  slotOutline.castShadow = false;

  const level = ws.upgradeLevel ?? 1;
  deskGroup.visible = ws.owned;
  chairGroup.visible = ws.owned;
  computerGroup.visible = ws.owned && ws.hasComputer;
  upgradeLv2Group.visible = ws.owned && ws.hasComputer && level >= 2;
  upgradeLv3Group.visible = ws.owned && ws.hasComputer && level >= 3;
  interactMesh.visible = ws.owned;

  return {
    id: ws.id,
    group,
    deskGroup,
    chairGroup,
    computerGroup,
    upgradeLv2Group,
    upgradeLv3Group,
    slotOutline,
    interactMesh,
    screenMat,
    haloRing,
  };
}

export function buildDecorGroup(
  item: DecorItem,
  textures: ProceduralTextures,
): DecorVisual {
  const group = new THREE.Group();
  group.position.set(item.x, 0, item.z);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(item.kind === 'bookshelf' ? 0.75 : 0.48, 20),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.4,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  if (item.kind === 'coffee') {
    const woodMat = makeMat({ map: textures.oakDesk, color: 0xffffff, roughness: 0.56 });
    const darkMat = makeMat({ color: 0x3b332c, roughness: 0.42, metalness: 0.25 });
    const steelMat = makeMat({ color: 0xd0d4d8, roughness: 0.22, metalness: 0.88 });
    const counter = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.82, 1.05), woodMat);
    counter.position.y = 0.41;
    group.add(counter);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 1.12), darkMat);
    top.position.y = 0.84;
    group.add(top);
    const machine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.36), steelMat);
    machine.position.set(-0.04, 1.04, -0.18);
    group.add(machine);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.045, 0.1, 10),
      makeMat({ color: 0xf6f0e4, roughness: 0.3 }),
    );
    cup.position.set(0.14, 0.92, 0.24);
    group.add(cup);
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.16, 10),
      makeMat({ color: 0x5d3d28, roughness: 0.5 }),
    );
    jar.position.set(-0.14, 0.95, 0.26);
    group.add(jar);
  } else if (item.kind === 'plant_monstera' || item.kind === 'plant_fig') {
    const isMonstera = item.kind === 'plant_monstera';
    const potMat = makeMat({
      color: isMonstera ? 0xc27a57 : 0xe9e1d2,
      roughness: 0.78,
      metalness: 0,
    });
    const soilMat = makeMat({ color: 0x4b3828, roughness: 0.96 });
    const leafMat = makeMat({
      color: isMonstera ? 0x4c7e52 : 0x5e8d58,
      roughness: 0.62,
    });

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.2, 0.42, 12), potMat);
    pot.position.y = 0.21;
    group.add(pot);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 8, 16), potMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.41;
    group.add(rim);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.24, 12), soilMat);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.4;
    group.add(soil);

    if (isMonstera) {
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.52, 6), leafMat);
        stem.position.set(Math.cos(angle) * 0.14, 0.6, Math.sin(angle) * 0.14);
        stem.rotation.z = -Math.cos(angle) * 0.48;
        stem.rotation.x = Math.sin(angle) * 0.48;
        group.add(stem);

        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), leafMat);
        leaf.scale.set(1.2, 0.22, 0.92);
        leaf.position.set(Math.cos(angle) * 0.3, 0.84 + (i % 2) * 0.12, Math.sin(angle) * 0.3);
        leaf.rotation.y = -angle;
        group.add(leaf);
      }
    } else {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.055, 0.95, 8),
        makeMat({ color: 0x73563c, roughness: 0.9 }),
      );
      trunk.position.y = 0.82;
      group.add(trunk);
      for (let i = 0; i < 4; i++) {
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 + (i === 0 ? 0.08 : 0), 1), leafMat);
        const angle = (i / 3) * Math.PI * 2;
        crown.position.set(
          i === 0 ? 0 : Math.cos(angle) * 0.22,
          i === 0 ? 1.52 : 1.24 + (i % 2) * 0.14,
          i === 0 ? 0 : Math.sin(angle) * 0.22,
        );
        group.add(crown);
      }
    }
  } else if (item.kind === 'meeting_table') {
    const woodMat = makeMat({ map: textures.oakDesk, color: 0xffffff, roughness: 0.52 });
    const legMat = makeMat({ color: 0x3b3530, roughness: 0.48, metalness: 0.4 });
    const chairMat = makeMat({ color: 0x4c7c69, roughness: 0.85 });

    // Cozy oval-styled oak meeting table
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.92), woodMat);
    top.position.y = 0.72;
    group.add(top);
    for (const [lx, lz] of [[-0.6, -0.34], [0.6, -0.34], [-0.6, 0.34], [0.6, 0.34]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.7, 8), legMat);
      leg.position.set(lx, 0.35, lz);
      group.add(leg);
    }
    // Blueprint / laptop props on table
    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.015, 0.28),
      makeMat({ color: 0xfbf7ef, roughness: 0.9 }),
    );
    sheet.position.set(-0.22, 0.77, 0.02);
    sheet.rotation.y = 0.14;
    group.add(sheet);
    const vase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.045, 0.13, 10),
      makeMat({ color: 0xc27756, roughness: 0.75 }),
    );
    vase.position.set(0.28, 0.825, -0.04);
    group.add(vase);
    const leaf = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.085, 0),
      makeMat({ color: 0x5c8f62, roughness: 0.72 }),
    );
    leaf.position.set(0.28, 0.94, -0.04);
    group.add(leaf);
    // 2 cozy chairs flanking the meeting table
    for (const sx of [-0.98, 0.98]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), chairMat);
      seat.position.set(sx, 0.44, 0);
      group.add(seat);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 8), legMat);
      base.position.set(sx, 0.2, 0);
      group.add(base);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.42), chairMat);
      back.position.set(sx + (sx > 0 ? 0.18 : -0.18), 0.68, 0);
      group.add(back);
    }
  } else if (item.kind === 'server_rack') {
    const bodyMat = makeMat({ color: 0x2a2f36, roughness: 0.42, metalness: 0.55 });
    const trimMat = makeMat({ color: 0x454d58, roughness: 0.45, metalness: 0.5 });
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.55, 0.54), bodyMat);
    cabinet.position.y = 0.775;
    group.add(cabinet);
    for (let i = 0; i < 4; i++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.04), trimMat);
      slot.position.set(0, 0.35 + i * 0.28, 0.27);
      group.add(slot);
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.025, 0.02),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x56d194 : 0x5cb3e8 }),
      );
      led.position.set(0.18, 0.35 + i * 0.28, 0.295);
      group.add(led);
    }
  } else if (item.kind === 'printer') {
    const woodMat = makeMat({ map: textures.oakDesk, color: 0xffffff, roughness: 0.56 });
    const bodyMat = makeMat({ color: 0xe6e2d8, roughness: 0.45, metalness: 0.08 });
    const darkMat = makeMat({ color: 0x3b4046, roughness: 0.42, metalness: 0.25 });
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.62, 0.56), woodMat);
    stand.position.y = 0.31;
    group.add(stand);
    const printerBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.32, 0.44), bodyMat);
    printerBody.position.y = 0.78;
    group.add(printerBody);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.22), darkMat);
    tray.position.set(-0.22, 0.74, 0);
    group.add(tray);
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.02, 0.22),
      makeMat({ color: 0xffffff, roughness: 0.9 }),
    );
    paper.position.set(-0.24, 0.77, 0);
    group.add(paper);
  } else if (item.kind === 'sofa') {
    const cushionMat = makeMat({ color: 0x587a6a, roughness: 0.9 });
    const pillowMat = makeMat({ color: 0xd9a85a, roughness: 0.88 });
    const woodMat = makeMat({ color: 0x6f4e34, roughness: 0.6 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 1.48), cushionMat);
    base.position.y = 0.28;
    group.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 1.48), cushionMat);
    back.position.set(0.26, 0.58, 0);
    group.add(back);
    for (const sz of [-0.66, 0.66]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.16), cushionMat);
      arm.position.set(0, 0.42, sz);
      group.add(arm);
    }
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.34), pillowMat);
    pillow.position.set(0.08, 0.52, -0.34);
    pillow.rotation.z = 0.25;
    group.add(pillow);
    for (const [lx, lz] of [[-0.28, -0.62], [0.28, -0.62], [-0.28, 0.62], [0.28, 0.62]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.14, 8), woodMat);
      leg.position.set(lx, 0.07, lz);
      group.add(leg);
    }
  } else if (item.kind === 'lamp') {
    const brassMat = makeMat({ color: 0xd4aa5a, roughness: 0.28, metalness: 0.82 });
    const shadeMat = makeMat({
      color: 0xf7e7be,
      emissive: 0xffd584,
      emissiveIntensity: 0.42,
      roughness: 0.72,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 14), brassMat);
    base.position.y = 0.02;
    group.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.55, 8), brassMat);
    pole.position.y = 0.78;
    group.add(pole);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.34, 14), shadeMat);
    shade.position.y = 1.62;
    group.add(shade);
  } else if (item.kind === 'painting') {
    const frameMat = makeMat({ color: 0x6f4e34, roughness: 0.55 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 0.06), frameMat);
    frame.position.set(0, 1.88, 0);
    group.add(frame);
    const canvas = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 0.67),
      makeMat({ color: 0xf6efe0, roughness: 0.88 }),
    );
    canvas.position.set(0, 1.88, 0.036);
    group.add(canvas);
    const m1 = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 18),
      makeMat({ color: 0xc26c4f, roughness: 0.85 }),
    );
    m1.position.set(-0.2, 1.88, 0.04);
    group.add(m1);
    const m2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.26, 0.01),
      makeMat({ color: 0x4c7c69, roughness: 0.85 }),
    );
    m2.position.set(0.22, 1.8, 0.04);
    group.add(m2);
    shadow.visible = false;
  } else {
    // Bookshelf
    const woodMat = makeMat({ map: textures.oakDesk, color: 0xffffff, roughness: 0.58 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, 1.45), woodMat);
    back.position.set(0.22, 0.925, 0);
    group.add(back);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.85, 0.06), woodMat);
    sideL.position.set(0.04, 0.925, -0.7);
    group.add(sideL);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.85, 0.06), woodMat);
    sideR.position.set(0.04, 0.925, 0.7);
    group.add(sideR);
    for (let s = 0; s < 5; s++) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 1.4), woodMat);
      shelf.position.set(0.04, 0.12 + s * 0.42, 0);
      group.add(shelf);
    }
    const colors = [0x4c7a69, 0xc97353, 0x45657d, 0xd8a855, 0x8a6d56, 0x6c8a65];
    for (let row = 1; row < 4; row++) {
      for (let b = 0; b < 5; b++) {
        const bh = 0.24 + ((row + b) % 3) * 0.04;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, bh, 0.09),
          makeMat({ color: colors[(row * 5 + b) % colors.length], roughness: 0.76 }),
        );
        book.position.set(0.02, 0.145 + row * 0.42 + bh / 2, -0.46 + b * 0.14);
        group.add(book);
      }
    }
  }

  enableShadows(group, true, true);
  shadow.castShadow = false;
  group.visible = item.owned;

  return { id: item.id, group };
}

export function buildCharacterRig(
  opts: {
    shirtColor: number;
    hairColor: number;
    skinColor: number;
    pantsColor?: number;
  },
  textures: ProceduralTextures,
): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();

  const skinMat = makeMat({ color: opts.skinColor, roughness: 0.65, metalness: 0 });
  const shirtMat = makeMat({ color: opts.shirtColor, roughness: 0.82, metalness: 0 });
  const collarMat = makeMat({ color: 0xf4efe4, roughness: 0.78, metalness: 0 });
  const pantsMat = makeMat({ color: opts.pantsColor ?? 0x3b444f, roughness: 0.88, metalness: 0 });
  const shoeMat = makeMat({ color: 0x3b2c22, roughness: 0.55, metalness: 0.05 });
  const hairMat = makeMat({ color: opts.hairColor, roughness: 0.7, metalness: 0.04 });
  const eyeMat = makeMat({ color: 0x1d1b19, roughness: 0.18, metalness: 0.1 });
  const cheekMat = makeMat({ color: 0xe89b8d, roughness: 0.85, metalness: 0 });

  // Soft grounded contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Legs (pivot at hip y = 0.36)
  leftLeg.position.set(-0.1, 0.36, 0);
  rightLeg.position.set(0.1, 0.36, 0);
  for (const leg of [leftLeg, rightLeg]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.18, 6, 10), pantsMat);
    thigh.position.y = -0.15;
    leg.add(thigh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.2), shoeMat);
    shoe.position.set(0, -0.31, 0.035);
    leg.add(shoe);
    root.add(leg);
  }

  // Torso (cozy sweater silhouette)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.22, 8, 12), shirtMat);
  torso.scale.set(1.08, 1.0, 0.82);
  torso.position.y = 0.62;
  body.add(torso);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.026, 8, 16), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.84;
  body.add(collar);

  // Arms (pivot at shoulder y = 0.78)
  leftArm.position.set(-0.24, 0.76, 0);
  rightArm.position.set(0.24, 0.76, 0);
  for (const arm of [leftArm, rightArm]) {
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.19, 6, 10), shirtMat);
    sleeve.position.y = -0.14;
    arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), skinMat);
    hand.position.y = -0.27;
    arm.add(hand);
    body.add(arm);
  }

  // Head (charming Spirit Valley proportion)
  head.position.set(0, 0.88, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 16), skinMat);
  skull.scale.set(1.02, 0.96, 0.98);
  skull.position.y = 0.21;
  head.add(skull);

  // Sculpted hair cap + fringe
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
  hairCap.position.set(0, 0.24, -0.015);
  hairCap.rotation.x = -0.22;
  head.add(hairCap);
  const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.14), hairMat);
  fringe.position.set(0, 0.34, 0.15);
  fringe.rotation.x = 0.32;
  head.add(fringe);

  // Expressive eyes & rosy cheeks (facing +Z)
  const eyeGeo = new THREE.SphereGeometry(0.028, 10, 10);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.08, 0.2, 0.2);
  head.add(eyeL);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.08, 0.2, 0.2);
  head.add(eyeR);

  const cheekGeo = new THREE.CircleGeometry(0.036, 10);
  const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
  cheekL.position.set(-0.135, 0.15, 0.19);
  cheekL.rotation.y = -0.45;
  head.add(cheekL);
  const cheekR = new THREE.Mesh(cheekGeo, cheekMat);
  cheekR.position.set(0.135, 0.15, 0.19);
  cheekR.rotation.y = 0.45;
  head.add(cheekR);

  body.add(head);
  root.add(body);

  enableShadows(root, true, true);
  shadow.castShadow = false;

  return { root, body, head, leftLeg, rightLeg, leftArm, rightArm, shadow };
}
