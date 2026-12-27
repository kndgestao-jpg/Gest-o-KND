import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export interface ProceduralTextures {
  woodFloor: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  wallPlaster: THREE.CanvasTexture;
  rugWeave: THREE.CanvasTexture;
  oakDesk: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  codeScreen: THREE.CanvasTexture;
  grassGround: THREE.CanvasTexture;
  corkBoard: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const all: THREE.Texture[] = [];

  const finalizeColor = (tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    all.push(tex);
    return tex;
  };

  const finalizeData = (tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    all.push(tex);
    return tex;
  };

  // 1. Warm honey-oak hardwood plank floor
  const [floorCanvas, fCtx] = createCanvas(512, 512);
  const [floorBumpCanvas, fbCtx] = createCanvas(512, 512);
  // Pre-fill completely so seam/edge rounding never exposes black pixels
  fCtx.fillStyle = '#a37245';
  fCtx.fillRect(0, 0, 512, 512);
  fbCtx.fillStyle = '#c0c0c0';
  fbCtx.fillRect(0, 0, 512, 512);

  const plankCount = 8;
  const plankH = 512 / plankCount;
  const plankW = 256;
  const woodPalette = ['#ae7d4f', '#a37245', '#b68557', '#9b6b40', '#b28154'];

  for (let row = 0; row < plankCount; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128 + ((row * 37) % 64);
    for (let c = -2; c <= 3; c++) {
      const px = c * plankW + offset;
      if (px + plankW < 0 || px > 512) continue;
      const base = woodPalette[(row * 3 + c + 12) % woodPalette.length];
      fCtx.fillStyle = base;
      fCtx.fillRect(px, y, plankW, plankH);

      // Soft plank grain streaks
      fCtx.strokeStyle = 'rgba(72, 44, 22, 0.22)';
      fCtx.lineWidth = 1.6;
      for (let g = 0; g < 6; g++) {
        const gy = y + 8 + g * (plankH / 7);
        fCtx.beginPath();
        fCtx.moveTo(px, gy);
        fCtx.bezierCurveTo(px + 85, gy + ((g % 2) * 2 - 1) * 2, px + 175, gy - 1.5, px + plankW, gy);
        fCtx.stroke();
      }

      // Seam borders
      fCtx.strokeStyle = 'rgba(62, 38, 18, 0.42)';
      fCtx.lineWidth = 2;
      fCtx.strokeRect(px, y, plankW, plankH);

      // Bump map corresponding groove
      fbCtx.fillStyle = '#c8c8c8';
      fbCtx.fillRect(px + 2, y + 2, plankW - 4, plankH - 4);
      fbCtx.strokeStyle = '#484848';
      fbCtx.lineWidth = 2.5;
      fbCtx.strokeRect(px, y, plankW, plankH);
    }
  }
  const woodFloor = finalizeColor(new THREE.CanvasTexture(floorCanvas), 2.5, 2);
  const woodFloorBump = finalizeData(new THREE.CanvasTexture(floorBumpCanvas), 2.5, 2);

  // 2. Warm cream plaster wall
  const [wallCanvas, wCtx] = createCanvas(256, 256);
  wCtx.fillStyle = '#e5d4b7';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    wCtx.fillStyle = i % 2 === 0 ? 'rgba(155, 130, 96, 0.12)' : 'rgba(255, 248, 232, 0.12)';
    wCtx.fillRect(x, y, 4 + (i % 6), 3 + (i % 4));
  }
  const wallPlaster = finalizeColor(new THREE.CanvasTexture(wallCanvas), 2, 1);

  // 3. Woven sage-cream studio rug
  const [rugCanvas, rCtx] = createCanvas(256, 256);
  rCtx.fillStyle = '#c7d2be';
  rCtx.fillRect(0, 0, 256, 256);
  // Subtle geometric border
  rCtx.strokeStyle = '#5e7e61';
  rCtx.lineWidth = 12;
  rCtx.strokeRect(18, 18, 220, 220);
  rCtx.strokeStyle = '#b48a5b';
  rCtx.lineWidth = 4;
  rCtx.strokeRect(34, 34, 188, 188);
  // Soft cross-weave grain
  rCtx.strokeStyle = 'rgba(72, 92, 66, 0.16)';
  rCtx.lineWidth = 1;
  for (let i = 0; i < 256; i += 6) {
    rCtx.beginPath();
    rCtx.moveTo(i, 0);
    rCtx.lineTo(i, 256);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, i);
    rCtx.lineTo(256, i);
    rCtx.stroke();
  }
  const rugWeave = finalizeColor(new THREE.CanvasTexture(rugCanvas), 1, 1);

  // 4. Smooth warm oak desk wood
  const [deskCanvas, dCtx] = createCanvas(256, 256);
  dCtx.fillStyle = '#c79a6b';
  dCtx.fillRect(0, 0, 256, 256);
  dCtx.strokeStyle = 'rgba(102, 66, 36, 0.22)';
  dCtx.lineWidth = 1.6;
  for (let y = 0; y < 256; y += 8) {
    dCtx.beginPath();
    dCtx.moveTo(0, y);
    dCtx.bezierCurveTo(85, y + Math.sin(y) * 3, 170, y - Math.cos(y) * 2, 256, y);
    dCtx.stroke();
  }
  const oakDesk = finalizeColor(new THREE.CanvasTexture(deskCanvas), 1, 1);

  // 5. Soft radial contact shadow disc
  const [shadowCanvas, sCtx] = createCanvas(128, 128);
  const grad = sCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(38, 28, 18, 0.45)');
  grad.addColorStop(0.55, 'rgba(38, 28, 18, 0.18)');
  grad.addColorStop(1, 'rgba(38, 28, 18, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  all.push(contactShadow);

  // 6. Stylized code editor screen texture
  const [codeCanvas, cCtx] = createCanvas(256, 160);
  cCtx.fillStyle = '#1f2c34';
  cCtx.fillRect(0, 0, 256, 160);
  // Top window bar
  cCtx.fillStyle = '#2d3f4a';
  cCtx.fillRect(0, 0, 256, 18);
  cCtx.fillStyle = '#e07a5f';
  cCtx.beginPath();
  cCtx.arc(12, 9, 3.5, 0, Math.PI * 2);
  cCtx.fill();
  cCtx.fillStyle = '#f2cc8f';
  cCtx.beginPath();
  cCtx.arc(24, 9, 3.5, 0, Math.PI * 2);
  cCtx.fill();
  cCtx.fillStyle = '#81b29a';
  cCtx.beginPath();
  cCtx.arc(36, 9, 3.5, 0, Math.PI * 2);
  cCtx.fill();
  // Sidebar
  cCtx.fillStyle = '#182329';
  cCtx.fillRect(0, 18, 46, 142);
  // Code lines
  const lineColors = ['#81b29a', '#f2cc8f', '#8ecae6', '#e07a5f', '#d8dee9'];
  for (let i = 0; i < 11; i++) {
    const y = 30 + i * 11;
    const indent = (i % 3) * 12;
    const width = 40 + ((i * 37) % 105);
    cCtx.fillStyle = lineColors[i % lineColors.length];
    cCtx.fillRect(58 + indent, y, width, 5);
    if (i % 2 === 0) {
      cCtx.fillStyle = '#8ecae6';
      cCtx.fillRect(58 + indent + width + 8, y, 28, 5);
    }
  }
  const codeScreen = finalizeColor(new THREE.CanvasTexture(codeCanvas), 1, 1);

  // 7. Soft sunlit meadow/courtyard grass (seeded organic scatter, zero diagonal banding)
  const [grassCanvas, gCtx] = createCanvas(256, 256);
  gCtx.fillStyle = '#84a875';
  gCtx.fillRect(0, 0, 256, 256);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 280; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    gCtx.fillStyle = i % 3 === 0 ? 'rgba(98, 134, 84, 0.34)' : 'rgba(154, 188, 134, 0.28)';
    gCtx.beginPath();
    gCtx.ellipse(x, y, 4 + rand() * 8, 2.5 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
    gCtx.fill();
  }
  const grassGround = finalizeColor(new THREE.CanvasTexture(grassCanvas), 8, 8);

  // 8. Wall corkboard with pinned notes
  const [corkCanvas, ckCtx] = createCanvas(256, 160);
  ckCtx.fillStyle = '#c49a6c';
  ckCtx.fillRect(0, 0, 256, 160);
  for (let i = 0; i < 380; i++) {
    ckCtx.fillStyle = i % 2 === 0 ? 'rgba(130, 88, 48, 0.2)' : 'rgba(235, 205, 165, 0.2)';
    ckCtx.fillRect((i * 41) % 256, (i * 29) % 160, 3, 2);
  }
  // Pinned sticky notes
  const notes = [
    { x: 24, y: 22, w: 54, h: 48, color: '#fff3c4' },
    { x: 96, y: 18, w: 58, h: 52, color: '#d4eadf' },
    { x: 172, y: 28, w: 56, h: 46, color: '#f7dfd4' },
    { x: 48, y: 88, w: 72, h: 50, color: '#fcfaf5' },
    { x: 142, y: 92, w: 66, h: 44, color: '#e6eff2' },
  ];
  for (const n of notes) {
    ckCtx.fillStyle = 'rgba(40, 28, 18, 0.16)';
    ckCtx.fillRect(n.x + 2, n.y + 3, n.w, n.h);
    ckCtx.fillStyle = n.color;
    ckCtx.fillRect(n.x, n.y, n.w, n.h);
    ckCtx.fillStyle = 'rgba(60, 50, 40, 0.25)';
    ckCtx.fillRect(n.x + 8, n.y + 14, n.w - 18, 3);
    ckCtx.fillRect(n.x + 8, n.y + 22, n.w - 26, 3);
    ckCtx.fillStyle = '#c85a4a';
    ckCtx.beginPath();
    ckCtx.arc(n.x + n.w / 2, n.y + 6, 3.2, 0, Math.PI * 2);
    ckCtx.fill();
  }
  const corkBoard = finalizeColor(new THREE.CanvasTexture(corkCanvas), 1, 1);

  return {
    woodFloor,
    woodFloorBump,
    wallPlaster,
    rugWeave,
    oakDesk,
    contactShadow,
    codeScreen,
    grassGround,
    corkBoard,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
