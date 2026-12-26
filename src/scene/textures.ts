import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Deterministic pseudo-random for crisp repeatable procedural textures
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface WoodTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Rich oiled oak university physics lab bench texture set.
 */
export function createOakWoodTextures(maxAniso: number): WoodTextureSet {
  const w = 1024;
  const h = 512;
  const [colCanvas, colCtx] = createCanvas(w, h);
  const [bumpCanvas, bumpCtx] = createCanvas(w, h);
  const [roughCanvas, roughCtx] = createCanvas(w, h);
  const rand = mulberry32(4219);

  const planks = 6;
  const plankH = h / planks;

  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    // Slight warm oak hue shift per plank
    const baseR = 112 + Math.floor((rand() - 0.5) * 20);
    const baseG = 76 + Math.floor((rand() - 0.5) * 14);
    const baseB = 46 + Math.floor((rand() - 0.5) * 10);

    colCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    colCtx.fillRect(0, y0, w, plankH);

    bumpCtx.fillStyle = `rgb(132,132,132)`;
    bumpCtx.fillRect(0, y0, w, plankH);

    const roughBase = 152 + Math.floor((rand() - 0.5) * 22);
    roughCtx.fillStyle = `rgb(${roughBase},${roughBase},${roughBase})`;
    roughCtx.fillRect(0, y0, w, plankH);

    // Fine longitudinal wood grain fibers
    const fiberCount = 120;
    const freq = 0.008 + rand() * 0.012;
    const phase = rand() * Math.PI * 2;
    for (let i = 0; i < fiberCount; i++) {
      const fy = y0 + rand() * plankH;
      const dark = rand() > 0.35;
      const alpha = 0.06 + rand() * 0.14;
      colCtx.strokeStyle = dark
        ? `rgba(48, 28, 12, ${alpha})`
        : `rgba(176, 128, 76, ${alpha * 0.7})`;
      colCtx.lineWidth = 0.6 + rand() * 2.2;

      bumpCtx.strokeStyle = dark
        ? `rgba(70, 70, 70, ${alpha * 1.4})`
        : `rgba(180, 180, 180, ${alpha * 0.8})`;
      bumpCtx.lineWidth = colCtx.lineWidth;

      roughCtx.strokeStyle = dark
        ? `rgba(195, 195, 195, ${alpha})`
        : `rgba(120, 120, 120, ${alpha})`;
      roughCtx.lineWidth = colCtx.lineWidth;

      const waveAmp = 1.2 + rand() * 3.8;
      colCtx.beginPath();
      bumpCtx.beginPath();
      roughCtx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const yy = Math.max(
          y0 + 1,
          Math.min(y0 + plankH - 1, fy + Math.sin(x * freq + phase + i * 0.25) * waveAmp),
        );
        if (x === 0) {
          colCtx.moveTo(x, yy);
          bumpCtx.moveTo(x, yy);
          roughCtx.moveTo(x, yy);
        } else {
          colCtx.lineTo(x, yy);
          bumpCtx.lineTo(x, yy);
          roughCtx.lineTo(x, yy);
        }
      }
      colCtx.stroke();
      bumpCtx.stroke();
      roughCtx.stroke();
    }

    // Subtle knot on occasional planks
    if (rand() > 0.55) {
      const kx = 120 + rand() * (w - 240);
      const ky = y0 + 16 + rand() * (plankH - 32);
      const kr = 8 + rand() * 14;
      const g = colCtx.createRadialGradient(kx, ky, 1, kx, ky, kr);
      g.addColorStop(0, 'rgba(38, 20, 8, 0.55)');
      g.addColorStop(0.6, 'rgba(62, 36, 16, 0.22)');
      g.addColorStop(1, 'rgba(62, 36, 16, 0)');
      colCtx.fillStyle = g;
      colCtx.beginPath();
      colCtx.ellipse(kx, ky, kr * 2.2, kr * 0.85, 0, 0, Math.PI * 2);
      colCtx.fill();
    }

    // Dark plank seam
    colCtx.fillStyle = 'rgba(28, 16, 8, 0.65)';
    colCtx.fillRect(0, y0, w, 2);
    bumpCtx.fillStyle = 'rgb(30,30,30)';
    bumpCtx.fillRect(0, y0, w, 2);
    roughCtx.fillStyle = 'rgb(225,225,225)';
    roughCtx.fillRect(0, y0, w, 2);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  return { map, bumpMap, roughnessMap };
}

/**
 * Tileable crinkle-enamel cast iron bump map for heavy lab bases & G-clamp.
 */
export function createCastIronBumpMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const rand = mulberry32(991);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 95 + Math.floor(rand() * 85);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Copper wire winding texture for the electromagnet coil spool.
 */
export function createCopperCoilTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;
  const [colCanvas, colCtx] = createCanvas(w, h);
  const [bumpCanvas, bumpCtx] = createCanvas(w, h);
  const turns = 42;
  const turnH = h / turns;

  for (let i = 0; i < turns; i++) {
    const y = i * turnH;
    const g = colCtx.createLinearGradient(0, y, 0, y + turnH);
    g.addColorStop(0, '#5a230b');
    g.addColorStop(0.25, '#c86a2f');
    g.addColorStop(0.5, '#f0a25e');
    g.addColorStop(0.75, '#b85c24');
    g.addColorStop(1, '#491c09');
    colCtx.fillStyle = g;
    colCtx.fillRect(0, y, w, turnH + 0.5);

    const bg = bumpCtx.createLinearGradient(0, y, 0, y + turnH);
    bg.addColorStop(0, '#181818');
    bg.addColorStop(0.5, '#e8e8e8');
    bg.addColorStop(1, '#181818');
    bumpCtx.fillStyle = bg;
    bumpCtx.fillRect(0, y, w, turnH + 0.5);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

/**
 * Brushed metal linear streak texture (roughness / bump).
 */
export function createBrushedMetalMap(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const [canvas, ctx] = createCanvas(w, h);
  const rand = mulberry32(731);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const shade = 100 + Math.floor(rand() * 65);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, w, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Authentic front-panel decal for the Battery Eliminator (DC Power Supply).
 */
export function createPowerSupplyFaceplate(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const [canvas, ctx] = createCanvas(w, h);

  // Dark anodized slate-charcoal brushed face
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#2a333e');
  grad.addColorStop(1, '#1e252d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed sheen
  const rand = mulberry32(101);
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.025)';
    ctx.fillRect(0, y, w, 1);
  }

  // Crisp inner trim frame
  ctx.strokeStyle = 'rgba(220, 232, 244, 0.35)';
  ctx.lineWidth = 5;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Top header band
  ctx.fillStyle = '#0e141a';
  ctx.fillRect(28, 28, w - 56, 98);
  ctx.fillStyle = '#e8eef5';
  ctx.font = 'bold 42px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BATTERY ELIMINATOR', 56, 84);
  ctx.fillStyle = '#f5b442';
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('DC 2V–12V · 2A', w - 56, 82);

  // Left zone: Power toggle + LED labels
  ctx.fillStyle = '#c9d5e3';
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', 210, 210);
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('ON', 210, 260);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('OFF', 210, 412);

  ctx.fillStyle = '#c9d5e3';
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.fillText('MAINS', 210, 560);

  // Center zone: Rotary voltage dial markings (centered at x=530, y=340)
  const cx = 530;
  const cy = 345;
  const rTick = 128;
  const volts = [2, 4, 6, 8, 10, 12];
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, rTick - 12, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();

  volts.forEach((v, i) => {
    const t = i / (volts.length - 1);
    const angle = Math.PI * 0.75 + t * Math.PI * 1.5;
    const x1 = cx + Math.cos(angle) * (rTick - 22);
    const y1 = cy + Math.sin(angle) * (rTick - 22);
    const x2 = cx + Math.cos(angle) * (rTick + 4);
    const y2 = cy + Math.sin(angle) * (rTick + 4);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const lx = cx + Math.cos(angle) * (rTick + 32);
    const ly = cy + Math.sin(angle) * (rTick + 32) + 8;
    ctx.fillStyle = v === 12 ? '#fca5a5' : '#eef3f8';
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${v}V`, lx, ly);
  });

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('OUTPUT SELECTOR', cx, 558);

  // Right zone: Output terminals (+ / -)
  ctx.fillStyle = '#f87171';
  ctx.font = 'bold 40px "IBM Plex Mono", monospace';
  ctx.fillText('+', 838, 250);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 46px "IBM Plex Mono", monospace';
  ctx.fillText('−', 838, 430);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText('DC OUT', 838, 560);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * High-resolution 0 cm to 150 cm floating lab meter stick texture.
 */
export function createMeterScaleTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 2048;
  const h = 256;
  const [canvas, ctx] = createCanvas(w, h);

  // Warm satin boxwood / anodized cream scale background (calibrated for ACES tone mapping)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#d8c9a8');
  grad.addColorStop(0.5, '#cdbc97');
  grad.addColorStop(1, '#bda982');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Top & bottom thin steel bevel borders
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, w, 8);
  ctx.fillRect(0, h - 8, w, 8);

  // Left & right padding inside canvas for 0..150 cm alignment
  const marginPx = 0; // exact edge-to-edge 0..150 cm mapping!
  const usableW = w - marginPx * 2;
  const totalCm = 150;

  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';

  // Draw ticks from 0 to 1500 mm (draw every 2mm lightly, 5mm medium, 1cm crisp, 5/10cm bold)
  for (let mm = 0; mm <= totalCm * 10; mm += 2) {
    const x = marginPx + (mm / (totalCm * 10)) * usableW;
    const is10cm = mm % 100 === 0;
    const is5cm = mm % 50 === 0;
    const is1cm = mm % 10 === 0;

    let tickH = 26;
    let lw = 1.2;
    if (is10cm) {
      tickH = 92;
      lw = 3.5;
    } else if (is5cm) {
      tickH = 72;
      lw = 2.6;
    } else if (is1cm) {
      tickH = 54;
      lw = 2.0;
    }

    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x, h - 6);
    ctx.lineTo(x, h - 6 - tickH);
    ctx.stroke();

    // Subtle mirror ticks on top edge every cm
    if (is1cm) {
      ctx.lineWidth = is10cm ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.lineTo(x, 6 + (is10cm ? 30 : 18));
      ctx.stroke();
    }

    if (is10cm) {
      const cm = mm / 10;
      ctx.font = 'bold 52px "IBM Plex Mono", monospace';
      // Nudge edge labels slightly inward so they never clip
      const tx = cm === 0 ? x + 22 : cm === 150 ? x - 44 : x;
      ctx.fillText(String(cm), tx, 118);
    } else if (is5cm) {
      const cm = mm / 10;
      ctx.font = '600 32px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#475569';
      ctx.fillText(String(cm), x, 134);
      ctx.fillStyle = '#18202a';
    }
  }

  // Unit stamp
  ctx.font = 'bold 26px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#8b2626';
  ctx.textAlign = 'left';
  ctx.fillText('cm', 68, 66);
  ctx.textAlign = 'right';
  ctx.fillText('0.1 cm div', w - 24, 62);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Subtle university laboratory terrazzo floor tile texture.
 */
export function createLabFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = mulberry32(5521);

  ctx.fillStyle = '#252c36';
  ctx.fillRect(0, 0, size, size);

  // Subtle tile grid (2x2 tiles)
  const half = size / 2;
  const tileColors = ['#29313c', '#262e39', '#272f3a', '#2b333f'];
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      ctx.fillStyle = tileColors[ty * 2 + tx];
      ctx.fillRect(tx * half + 2, ty * half + 2, half - 4, half - 4);
    }
  }

  // Fine mineral flecks
  for (let i = 0; i < 600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 1.8;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(200,210,224,0.06)' : 'rgba(12,16,22,0.12)';
    ctx.fillRect(x, y, r, r);
  }

  // Grout lines
  ctx.strokeStyle = 'rgba(10,14,19,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, half);
  ctx.lineTo(size, half);
  ctx.moveTo(half, 0);
  ctx.lineTo(half, size);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Soft radial disc for contact grounding shadows and sparks.
 */
export function createRadialGlowTexture(
  innerColor: string,
  midColor: string,
  outerColor: string,
): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.45, midColor);
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Draws a crisp sprite label canvas (used for N0, N1, x = 24.5 cm, L/p readouts).
 */
export function drawLabelSpriteCanvas(
  canvas: HTMLCanvasElement,
  primary: string,
  secondary?: string,
  accentHex = '#ef4444',
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Rounded dark plaque with crisp border
  const pad = 6;
  const r = 14;
  ctx.fillStyle = 'rgba(13, 19, 28, 0.9)';
  ctx.beginPath();
  ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, r);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, r);
  ctx.stroke();

  ctx.textAlign = 'center';
  if (secondary) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px "IBM Plex Mono", monospace';
    ctx.fillText(primary, w / 2, h * 0.44);
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 26px "IBM Plex Mono", monospace';
    ctx.fillText(secondary, w / 2, h * 0.78);
  } else {
    ctx.fillStyle = '#f8fafc';
    const fontSize = primary.length > 6 ? 30 : 38;
    ctx.font = `bold ${fontSize}px "IBM Plex Mono", monospace`;
    ctx.fillText(primary, w / 2, h * 0.62, w - pad * 4);
  }
}

export function createLabelSprite(
  primary: string,
  secondary?: string,
  accentHex = '#ef4444',
  width = 256,
  height = 96,
): { sprite: THREE.Sprite; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  const [canvas] = createCanvas(width, height);
  drawLabelSpriteCanvas(canvas, primary, secondary, accentHex);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 15;
  return { sprite, canvas, texture };
}
