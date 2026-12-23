import * as THREE from 'three';

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export interface BotanicalTextureSet {
  petalVeinBump: THREE.CanvasTexture;
  petalSheenMap: THREE.CanvasTexture;
  poppyCrinkleBump: THREE.CanvasTexture;
  linenBump: THREE.CanvasTexture;
  anemoneEyeMap: THREE.CanvasTexture;
  dustGlowMap: THREE.CanvasTexture;
  petalAlphaMap: THREE.CanvasTexture;
  petalBokehMap: THREE.CanvasTexture;
  leafAlphaMap: THREE.CanvasTexture;
  realPetalMap: THREE.CanvasTexture;
  realPetalSoftMap: THREE.CanvasTexture;
  realLeafMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createBotanicalTextures(): BotanicalTextureSet {
  // 1. Delicate radial petal veins bump map
  const [veinCanvas, vctx] = createCanvas(256);
  vctx.fillStyle = '#808080';
  vctx.fillRect(0, 0, 256, 256);
  for (let i = -18; i <= 18; i++) {
    vctx.beginPath();
    const baseX = 128 + i * 2.1;
    vctx.moveTo(baseX, 256);
    vctx.quadraticCurveTo(128 + i * 5.2, 130, 128 + i * 7.8, 0);
    vctx.strokeStyle = i % 3 === 0 ? 'rgba(210,210,210,0.42)' : 'rgba(65,65,65,0.28)';
    vctx.lineWidth = i % 3 === 0 ? 1.8 : 1.0;
    vctx.stroke();
  }
  const petalVeinBump = new THREE.CanvasTexture(veinCanvas);
  petalVeinBump.wrapS = THREE.ClampToEdgeWrapping;
  petalVeinBump.wrapT = THREE.ClampToEdgeWrapping;

  // 2. Soft velvety base-to-tip botanical tonal gradient (multiplied with material color)
  const [sheenCanvas, sctx] = createCanvas(256);
  const grad = sctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, '#b5a8a4');
  grad.addColorStop(0.24, '#e3dcd9');
  grad.addColorStop(0.75, '#ffffff');
  grad.addColorStop(1.0, '#f3ece8');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 256, 256);
  // Subtle organic mottling
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 28;
    const g = sctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(40,20,20,0.04)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = g;
    sctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const petalSheenMap = new THREE.CanvasTexture(sheenCanvas);
  petalSheenMap.colorSpace = THREE.SRGBColorSpace;

  // 3. Crinkled tissue-paper poppy bump map
  const [poppyCanvas, pctx] = createCanvas(256);
  pctx.fillStyle = '#808080';
  pctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 0.9 - Math.PI * 0.45;
    pctx.beginPath();
    pctx.moveTo(128, 256);
    for (let s = 1; s <= 12; s++) {
      const t = s / 12;
      const jitter = Math.sin(s * 2.1 + i * 1.7) * 5;
      pctx.lineTo(128 + Math.sin(angle) * t * 260 + jitter, 256 - Math.cos(angle) * t * 260);
    }
    pctx.strokeStyle = i % 2 === 0 ? 'rgba(225,225,225,0.38)' : 'rgba(40,40,40,0.34)';
    pctx.lineWidth = 2.4;
    pctx.stroke();
  }
  const poppyCrinkleBump = new THREE.CanvasTexture(poppyCanvas);

  // 4. Fine linen / cotton florist paper weave
  const [linenCanvas, lctx] = createCanvas(128);
  lctx.fillStyle = '#808080';
  lctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    lctx.fillStyle = y % 4 === 0 ? 'rgba(205,205,205,0.30)' : 'rgba(95,95,95,0.22)';
    lctx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 2) {
    lctx.fillStyle = x % 4 === 0 ? 'rgba(200,200,200,0.22)' : 'rgba(95,95,95,0.18)';
    lctx.fillRect(x, 0, 1, 128);
  }
  const linenBump = new THREE.CanvasTexture(linenCanvas);
  linenBump.wrapS = THREE.RepeatWrapping;
  linenBump.wrapT = THREE.RepeatWrapping;
  linenBump.repeat.set(6, 6);

  // 5. Anemone velvet dark indigo-black button eye texture
  const [eyeCanvas, ectx] = createCanvas(128);
  const eg = ectx.createRadialGradient(64, 64, 4, 64, 64, 62);
  eg.addColorStop(0.0, '#12151f');
  eg.addColorStop(0.55, '#1d2233');
  eg.addColorStop(0.78, '#0c0d14');
  eg.addColorStop(1.0, '#2b3248');
  ectx.fillStyle = eg;
  ectx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const rad = 42 + Math.random() * 14;
    ectx.beginPath();
    ectx.arc(64 + Math.cos(a) * rad, 64 + Math.sin(a) * rad, 2.1, 0, Math.PI * 2);
    ectx.fillStyle = 'rgba(235,235,245,0.68)';
    ectx.fill();
  }
  const anemoneEyeMap = new THREE.CanvasTexture(eyeCanvas);
  anemoneEyeMap.colorSpace = THREE.SRGBColorSpace;

  // 6. Soft radial pollen / light mote sprite
  const [dustCanvas, dctx] = createCanvas(64);
  const dg = dctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  dg.addColorStop(0.0, 'rgba(255,252,240,1.0)');
  dg.addColorStop(0.35, 'rgba(255,246,220,0.45)');
  dg.addColorStop(1.0, 'rgba(255,246,220,0.0)');
  dctx.fillStyle = dg;
  dctx.fillRect(0, 0, 64, 64);
  const dustGlowMap = new THREE.CanvasTexture(dustCanvas);

  // 7. Soft organic teardrop petal silhouette alpha (crisp mid-ground swirling petals)
  const [paCanvas, pactx] = createCanvas(128);
  pactx.clearRect(0, 0, 128, 128);
  pactx.fillStyle = '#ffffff';
  pactx.beginPath();
  pactx.moveTo(64, 114);
  pactx.bezierCurveTo(22, 92, 10, 42, 42, 18);
  pactx.bezierCurveTo(56, 8, 74, 10, 88, 22);
  pactx.bezierCurveTo(118, 48, 102, 94, 64, 114);
  pactx.closePath();
  pactx.fill();
  const petalAlphaMap = new THREE.CanvasTexture(paCanvas);

  // 8. Heavily blurred shallow-DoF bokeh petal silhouette (huge foreground fly-by petals)
  const [pbCanvas, pbctx] = createCanvas(128);
  pbctx.clearRect(0, 0, 128, 128);
  pbctx.filter = 'blur(11px)';
  pbctx.fillStyle = 'rgba(255,255,255,0.92)';
  pbctx.beginPath();
  pbctx.moveTo(64, 108);
  pbctx.bezierCurveTo(28, 88, 18, 46, 46, 26);
  pbctx.bezierCurveTo(58, 18, 74, 20, 84, 30);
  pbctx.bezierCurveTo(110, 52, 96, 88, 64, 108);
  pbctx.closePath();
  pbctx.fill();
  pbctx.filter = 'none';
  const petalBokehMap = new THREE.CanvasTexture(pbCanvas);

  // 9. Small botanical leaf silhouette (smilax/olive accent leaves in petal storms)
  const [laCanvas, lactx] = createCanvas(128);
  lactx.clearRect(0, 0, 128, 128);
  lactx.fillStyle = '#ffffff';
  lactx.beginPath();
  lactx.moveTo(64, 112);
  lactx.quadraticCurveTo(18, 72, 64, 14);
  lactx.quadraticCurveTo(110, 72, 64, 112);
  lactx.closePath();
  lactx.fill();
  const leafAlphaMap = new THREE.CanvasTexture(laCanvas);

  // Helper to paint an authentic botanical cupped rose/ranunculus petal shape in white-tinted grayscale
  // so Three.js instanceColor tints it richly into scarlet, blush, poppy, hydrangea, white, or sweet pea!
  const drawRealPetal = (ctx: CanvasRenderingContext2D, blurPx: number) => {
    ctx.clearRect(0, 0, 256, 256);
    if (blurPx > 0) ctx.filter = `blur(${blurPx}px)`;

    // Broad organic slightly ruffled heart-cupped rose/ranunculus petal silhouette
    ctx.beginPath();
    ctx.moveTo(128, 224);
    ctx.bezierCurveTo(64, 210, 26, 148, 36, 92);
    ctx.bezierCurveTo(44, 46, 86, 24, 118, 32);
    ctx.quadraticCurveTo(132, 36, 142, 30);
    ctx.bezierCurveTo(182, 22, 220, 56, 220, 108);
    ctx.bezierCurveTo(220, 166, 182, 212, 128, 224);
    ctx.closePath();

    // Rich botanical shading: slightly deeper velvet claw/base -> luminous upper rim
    const g = ctx.createLinearGradient(128, 228, 128, 28);
    g.addColorStop(0.0, 'rgba(130, 120, 120, 1.0)');
    g.addColorStop(0.28, 'rgba(205, 198, 198, 1.0)');
    g.addColorStop(0.76, 'rgba(255, 252, 252, 1.0)');
    g.addColorStop(1.0, 'rgba(235, 228, 228, 1.0)');
    ctx.fillStyle = g;
    ctx.fill();

    // Delicate fan of translucent botanical veins
    ctx.save();
    ctx.clip();
    for (let i = -9; i <= 9; i++) {
      ctx.beginPath();
      ctx.moveTo(128 + i * 2.8, 228);
      ctx.quadraticCurveTo(128 + i * 8.5, 130, 128 + i * 14.5, 20);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(110,95,95,0.22)' : 'rgba(255,255,255,0.20)';
      ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.2;
      ctx.stroke();
    }
    // Subtle satin highlight on left upper curve
    const h = ctx.createRadialGradient(96, 86, 6, 96, 86, 76);
    h.addColorStop(0, 'rgba(255,255,255,0.24)');
    h.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = h;
    ctx.fillRect(0, 0, 256, 256);
    ctx.restore();

    if (blurPx > 0) ctx.filter = 'none';
  };

  const [rpCanvas, rpctx] = createCanvas(256);
  drawRealPetal(rpctx, 0);
  const realPetalMap = new THREE.CanvasTexture(rpCanvas);
  realPetalMap.colorSpace = THREE.SRGBColorSpace;

  const [rpsCanvas, rpsctx] = createCanvas(256);
  drawRealPetal(rpsctx, 7);
  const realPetalSoftMap = new THREE.CanvasTexture(rpsCanvas);
  realPetalSoftMap.colorSpace = THREE.SRGBColorSpace;

  // Crisp pointed botanical leaf RGBA texture with center midrib vein
  const [rlCanvas, rlctx] = createCanvas(256);
  rlctx.clearRect(0, 0, 256, 256);
  rlctx.beginPath();
  rlctx.moveTo(128, 228);
  rlctx.bezierCurveTo(60, 180, 52, 92, 128, 26);
  rlctx.bezierCurveTo(204, 92, 196, 180, 128, 228);
  rlctx.closePath();
  const lg = rlctx.createLinearGradient(60, 220, 196, 30);
  lg.addColorStop(0, 'rgba(135, 148, 125, 1)');
  lg.addColorStop(0.55, 'rgba(215, 224, 200, 1)');
  lg.addColorStop(1, 'rgba(248, 252, 240, 1)');
  rlctx.fillStyle = lg;
  rlctx.fill();
  rlctx.strokeStyle = 'rgba(85, 100, 75, 0.35)';
  rlctx.lineWidth = 2.6;
  rlctx.beginPath();
  rlctx.moveTo(128, 222);
  rlctx.lineTo(128, 36);
  rlctx.stroke();
  const realLeafMap = new THREE.CanvasTexture(rlCanvas);
  realLeafMap.colorSpace = THREE.SRGBColorSpace;

  return {
    petalVeinBump,
    petalSheenMap,
    poppyCrinkleBump,
    linenBump,
    anemoneEyeMap,
    dustGlowMap,
    petalAlphaMap,
    petalBokehMap,
    leafAlphaMap,
    realPetalMap,
    realPetalSoftMap,
    realLeafMap,
    dispose: () => {
      petalVeinBump.dispose();
      petalSheenMap.dispose();
      poppyCrinkleBump.dispose();
      linenBump.dispose();
      anemoneEyeMap.dispose();
      dustGlowMap.dispose();
      petalAlphaMap.dispose();
      petalBokehMap.dispose();
      leafAlphaMap.dispose();
      realPetalMap.dispose();
      realPetalSoftMap.dispose();
      realLeafMap.dispose();
    },
  };
}
