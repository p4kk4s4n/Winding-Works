import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface PairedTex {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

class ProceduralTextureBank {
  private cache = new Map<string, THREE.CanvasTexture | PairedTex>();

  private memo<T extends THREE.CanvasTexture | PairedTex>(key: string, build: () => T): T {
    const hit = this.cache.get(key);
    if (hit) return hit as T;
    const created = build();
    this.cache.set(key, created);
    return created;
  }

  public getPipCup(): THREE.CanvasTexture {
    return this.memo('pipCup-v2', () => {
      const [c, ctx] = makeCanvas(512, 512);
      const glaze = ctx.createLinearGradient(0, 0, 0, 512);
      glaze.addColorStop(0, '#fcf7ec');
      glaze.addColorStop(0.55, '#f4ecdc');
      glaze.addColorStop(1, '#e5d8c0');
      ctx.fillStyle = glaze;
      ctx.fillRect(0, 0, 512, 512);

      // Subtle ceramic glaze speckle & hairline sheen
      for (let i = 0; i < 600; i++) {
        const x = (i * 83) % 512;
        const y = (i * 149) % 512;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(180,160,130,0.08)';
        ctx.fillRect(x, y, 2, 2);
      }

      // Gold rim sheen band at very top
      ctx.fillStyle = '#d8b25a';
      ctx.fillRect(0, 0, 512, 16);

      // Crisp cobalt upper band matching artwork
      ctx.fillStyle = '#2d4ba6';
      ctx.fillRect(0, 34, 512, 42);

      // Smooth cobalt sine-wave stripe underneath band
      ctx.strokeStyle = '#2d4ba6';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 4) {
        const y = 122 + Math.sin((x / 512) * Math.PI * 10) * 18;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      return finalizeTexture(c, true);
    });
  }

  public getKnit(
    key: string,
    baseHex: string,
    ribHex: string,
    highlightHex: string
  ): PairedTex {
    return this.memo(`knit-v2-${key}`, () => {
      const [dc, dctx] = makeCanvas(512, 512);
      const [bc, bctx] = makeCanvas(512, 512);
      dctx.fillStyle = baseHex;
      dctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#505050';
      bctx.fillRect(0, 0, 512, 512);

      for (let x = 8; x < 512; x += 20) {
        for (let y = 0; y < 512; y += 16) {
          dctx.strokeStyle = ribHex;
          dctx.lineWidth = 4.2;
          dctx.beginPath();
          dctx.moveTo(x - 7, y);
          dctx.lineTo(x, y + 13);
          dctx.lineTo(x + 7, y);
          dctx.stroke();

          dctx.strokeStyle = highlightHex;
          dctx.lineWidth = 2.2;
          dctx.beginPath();
          dctx.moveTo(x - 4, y + 2);
          dctx.lineTo(x, y + 11);
          dctx.lineTo(x + 4, y + 2);
          dctx.stroke();

          bctx.strokeStyle = '#f5f5f5';
          bctx.lineWidth = 5;
          bctx.beginPath();
          bctx.moveTo(x - 5, y + 1);
          bctx.lineTo(x, y + 12);
          bctx.lineTo(x + 5, y + 1);
          bctx.stroke();
        }
      }
      return {
        map: finalizeTexture(dc, true, 2, 2),
        bumpMap: finalizeTexture(bc, false, 2, 2),
      };
    });
  }

  public getBramDial(): THREE.CanvasTexture {
    return this.memo('bramDial-v2', () => {
      const [c, ctx] = makeCanvas(512, 512);
      const rad = ctx.createRadialGradient(256, 256, 40, 256, 256, 256);
      rad.addColorStop(0, '#f8f0dc');
      rad.addColorStop(0.75, '#efe2c8');
      rad.addColorStop(1, '#cdb892');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, 512, 512);

      // Aged paper speckle
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(110,80,45,0.06)' : 'rgba(255,255,255,0.12)';
        ctx.fillRect((i * 97) % 512, (i * 53) % 512, 2, 2);
      }

      // Crisp inner railroad minute ring
      ctx.strokeStyle = 'rgba(56, 40, 24, 0.42)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(256, 256, 212, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(256, 256);
      for (let i = 0; i < 60; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 30);
        if (i % 5 === 0) {
          const major = i % 15 === 0;
          ctx.fillStyle = '#251b12';
          ctx.fillRect(major ? -7 : -4.5, -228, major ? 14 : 9, major ? 34 : 22);
        } else {
          ctx.fillStyle = 'rgba(37, 27, 18, 0.48)';
          ctx.fillRect(-1.5, -222, 3, 10);
        }
        ctx.restore();
      }
      ctx.restore();
      return finalizeTexture(c, true);
    });
  }

  public getBrushedBrassBump(): THREE.CanvasTexture {
    return this.memo('brassBump-v2', () => {
      const [c, ctx] = makeCanvas(512, 512);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 360; i++) {
        const y = (i / 360) * 512;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      return finalizeTexture(c, false, 2, 2);
    });
  }

  public getPlushFur(key: string, hexA: string, hexB: string): PairedTex {
    return this.memo(`fur-v2-${key}`, () => {
      const [dc, dctx] = makeCanvas(512, 512);
      const [bc, bctx] = makeCanvas(512, 512);
      dctx.fillStyle = hexA;
      dctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#686868';
      bctx.fillRect(0, 0, 512, 512);

      for (let i = 0; i < 3600; i++) {
        const x = (i * 73 + (i % 13) * 5) % 512;
        const y = (i * 137 + (i % 11) * 7) % 512;
        const dx = (i % 7) - 3;
        const dy = 7 + (i % 5);
        dctx.strokeStyle =
          i % 4 === 0 ? hexB : i % 3 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,240,255,0.1)';
        dctx.lineWidth = 1.8;
        dctx.beginPath();
        dctx.moveTo(x, y);
        dctx.lineTo(x + dx, y + dy);
        dctx.stroke();

        bctx.strokeStyle = i % 2 === 0 ? '#e5e5e5' : '#323232';
        bctx.lineWidth = 1.8;
        bctx.beginPath();
        bctx.moveTo(x, y);
        bctx.lineTo(x + dx * 0.6, y + dy);
        bctx.stroke();
      }
      return {
        map: finalizeTexture(dc, true, 2, 2),
        bumpMap: finalizeTexture(bc, false, 2, 2),
      };
    });
  }

  public getLumaWing(): THREE.CanvasTexture {
    return this.memo('lumaWing-v2', () => {
      const [c, ctx] = makeCanvas(512, 512);
      ctx.clearRect(0, 0, 512, 512);

      const grad = ctx.createRadialGradient(80, 256, 20, 256, 256, 244);
      grad.addColorStop(0, 'rgba(255, 248, 224, 0.94)');
      grad.addColorStop(0.65, 'rgba(245, 232, 204, 0.72)');
      grad.addColorStop(1, 'rgba(220, 204, 174, 0.45)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(256, 256, 230, 148, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(166, 140, 102, 0.8)';
      ctx.lineWidth = 7;
      ctx.stroke();

      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(40, 256);
      ctx.quadraticCurveTo(230, 195, 472, 240);
      ctx.moveTo(140, 226);
      ctx.quadraticCurveTo(250, 138, 370, 148);
      ctx.moveTo(155, 260);
      ctx.quadraticCurveTo(270, 328, 395, 330);
      ctx.moveTo(265, 224);
      ctx.lineTo(405, 188);
      ctx.moveTo(295, 256);
      ctx.lineTo(425, 286);
      ctx.stroke();
      return finalizeTexture(c, true);
    });
  }

  public getOrigamiPaper(key: string, hex: string): PairedTex {
    return this.memo(`paper-v2-${key}`, () => {
      const [dc, dctx] = makeCanvas(512, 512);
      const [bc, bctx] = makeCanvas(512, 512);
      dctx.fillStyle = hex;
      dctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, 512, 512);

      for (let i = 0; i < 1600; i++) {
        const x = (i * 59) % 512;
        const y = (i * 97) % 512;
        dctx.fillStyle =
          i % 3 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(55,28,14,0.06)';
        dctx.fillRect(x, y, 8, 2);
        bctx.fillStyle = i % 2 === 0 ? '#a4a4a4' : '#5e5e5e';
        bctx.fillRect(x, y, 7, 2);
      }
      return {
        map: finalizeTexture(dc, true, 1, 1),
        bumpMap: finalizeTexture(bc, false, 1, 1),
      };
    });
  }

  public getDenimOveralls(): PairedTex {
    return this.memo('denim-v2', () => {
      const [dc, dctx] = makeCanvas(512, 512);
      const [bc, bctx] = makeCanvas(512, 512);
      dctx.fillStyle = '#425b7d';
      dctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#757575';
      bctx.fillRect(0, 0, 512, 512);

      dctx.strokeStyle = 'rgba(255,255,255,0.09)';
      bctx.strokeStyle = '#a4a4a4';
      dctx.lineWidth = 2.5;
      bctx.lineWidth = 2.5;
      for (let i = -512; i < 1024; i += 9) {
        dctx.beginPath();
        dctx.moveTo(i, 0);
        dctx.lineTo(i + 512, 512);
        dctx.stroke();
        bctx.beginPath();
        bctx.moveTo(i, 0);
        bctx.lineTo(i + 512, 512);
        bctx.stroke();
      }
      // Signature golden double topstitch trim
      dctx.strokeStyle = '#d49a4c';
      dctx.lineWidth = 4;
      dctx.setLineDash([12, 7]);
      dctx.strokeRect(18, 18, 476, 476);

      return {
        map: finalizeTexture(dc, true, 2, 2),
        bumpMap: finalizeTexture(bc, false, 2, 2),
      };
    });
  }

  public getCastIronBump(): THREE.CanvasTexture {
    return this.memo('castIronBump-v2', () => {
      const [c, ctx] = makeCanvas(512, 512);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 3200; i++) {
        const x = (i * 67 + (i % 7) * 3) % 512;
        const y = (i * 113 + (i % 5) * 4) % 512;
        ctx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#585858';
        ctx.beginPath();
        ctx.arc(x, y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      return finalizeTexture(c, false, 2, 2);
    });
  }

  public getWoodGrain(key: string, baseHex: string, grainHex: string): PairedTex {
    return this.memo(`wood-v2-${key}`, () => {
      const [dc, dctx] = makeCanvas(512, 512);
      const [bc, bctx] = makeCanvas(512, 512);
      dctx.fillStyle = baseHex;
      dctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, 512, 512);

      for (let x = 0; x < 512; x += 6) {
        const wobble = Math.sin(x * 0.16) * 7;
        dctx.strokeStyle = grainHex;
        dctx.lineWidth = 1.8;
        dctx.beginPath();
        dctx.moveTo(x, 0);
        dctx.quadraticCurveTo(x + wobble, 256, x, 512);
        dctx.stroke();

        bctx.strokeStyle = x % 12 === 0 ? '#aaaaaa' : '#626262';
        bctx.lineWidth = 1.8;
        bctx.beginPath();
        bctx.moveTo(x, 0);
        bctx.quadraticCurveTo(x + wobble, 256, x, 512);
        bctx.stroke();
      }
      return {
        map: finalizeTexture(dc, true, 1, 1),
        bumpMap: finalizeTexture(bc, false, 1, 1),
      };
    });
  }

  public getJackBox(): PairedTex {
    return this.memo('jackBox-v2', () => {
      const [dc, dctx] = makeCanvas(512, 512);
      const [bc, bctx] = makeCanvas(512, 512);
      dctx.fillStyle = '#4e392c';
      dctx.fillRect(0, 0, 512, 512);
      dctx.fillStyle = '#6f8e80';
      dctx.fillRect(42, 42, 428, 428);

      bctx.fillStyle = '#909090';
      bctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#b4b4b4';
      bctx.fillRect(42, 42, 428, 428);

      // Chipped raw wood spots
      dctx.fillStyle = '#5a4334';
      bctx.fillStyle = '#525252';
      for (const [x, y, w, h] of [
        [56, 62, 86, 134],
        [330, 260, 114, 168],
        [124, 362, 108, 84],
        [306, 56, 132, 72],
      ]) {
        dctx.fillRect(x, y, w, h);
        bctx.fillRect(x, y, w, h);
      }

      // Plank seams
      dctx.strokeStyle = 'rgba(22, 15, 11, 0.65)';
      bctx.strokeStyle = '#2c2c2c';
      dctx.lineWidth = 5;
      bctx.lineWidth = 5;
      for (let x = 128; x < 448; x += 96) {
        dctx.beginPath();
        dctx.moveTo(x, 42);
        dctx.lineTo(x, 470);
        dctx.stroke();
        bctx.beginPath();
        bctx.moveTo(x, 42);
        bctx.lineTo(x, 470);
        bctx.stroke();
      }
      return {
        map: finalizeTexture(dc, true),
        bumpMap: finalizeTexture(bc, false),
      };
    });
  }

  public getCrackedPorcelain(withTempleChip: boolean): PairedTex {
    return this.memo(`porcelain-v2-${withTempleChip}`, () => {
      const [dc, dctx] = makeCanvas(512, 512);
      const [bc, bctx] = makeCanvas(512, 512);

      dctx.fillStyle = '#eae3d8';
      dctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#b0b0b0';
      bctx.fillRect(0, 0, 512, 512);

      const grad = dctx.createRadialGradient(256, 256, 70, 256, 256, 300);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(1, 'rgba(35,30,26,0.38)');
      dctx.fillStyle = grad;
      dctx.fillRect(0, 0, 512, 512);

      dctx.strokeStyle = '#1b1816';
      bctx.strokeStyle = '#1c1c1c';
      dctx.lineWidth = 4.5;
      bctx.lineWidth = 6;

      const cracks: [number, number][][] = [
        [
          [184, 84],
          [196, 156],
          [176, 228],
          [204, 296],
        ],
        [
          [328, 104],
          [316, 172],
          [344, 240],
        ],
        [
          [252, 356],
          [296, 396],
          [324, 448],
        ],
      ];
      for (const line of cracks) {
        dctx.beginPath();
        bctx.beginPath();
        line.forEach(([x, y], idx) => {
          if (idx === 0) {
            dctx.moveTo(x, y);
            bctx.moveTo(x, y);
          } else {
            dctx.lineTo(x, y);
            bctx.lineTo(x, y);
          }
        });
        dctx.stroke();
        bctx.stroke();
      }

      if (withTempleChip) {
        dctx.fillStyle = '#181312';
        bctx.fillStyle = '#0e0e0e';
        for (const ctx of [dctx, bctx]) {
          ctx.beginPath();
          ctx.moveTo(328, 96);
          ctx.lineTo(376, 84);
          ctx.lineTo(384, 132);
          ctx.lineTo(340, 144);
          ctx.closePath();
          ctx.fill();
        }
      }

      return {
        map: finalizeTexture(dc, true),
        bumpMap: finalizeTexture(bc, false),
      };
    });
  }

  public getStitchedPlush(): PairedTex {
    return this.memo('stitchedPlush-v2', () => {
      const [dc, dctx] = makeCanvas(512, 512);
      const [bc, bctx] = makeCanvas(512, 512);
      dctx.fillStyle = '#233437';
      dctx.fillRect(0, 0, 512, 512);
      dctx.fillStyle = '#3a2c3c';
      dctx.fillRect(0, 0, 236, 244);
      dctx.fillRect(268, 256, 244, 256);

      bctx.fillStyle = '#757575';
      bctx.fillRect(0, 0, 512, 512);

      dctx.strokeStyle = '#c8aa7e';
      bctx.strokeStyle = '#efefef';
      dctx.lineWidth = 6;
      bctx.lineWidth = 7;
      for (let i = 16; i < 496; i += 24) {
        for (const ctx of [dctx, bctx]) {
          ctx.beginPath();
          ctx.moveTo(230, i);
          ctx.lineTo(266, i + 7);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(i, 230);
          ctx.lineTo(i + 7, 266);
          ctx.stroke();
        }
      }
      return {
        map: finalizeTexture(dc, true, 2, 2),
        bumpMap: finalizeTexture(bc, false, 2, 2),
      };
    });
  }

  public getWeatheredDress(): THREE.CanvasTexture {
    return this.memo('weatheredDress-v2', () => {
      const [c, ctx] = makeCanvas(512, 512);
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#d2c5b0');
      grad.addColorStop(0.68, '#ab9a84');
      grad.addColorStop(1, '#39302b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      ctx.strokeStyle = 'rgba(42, 33, 28, 0.35)';
      ctx.lineWidth = 6;
      for (let x = 28; x < 512; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }
      // Subtle hem lace pattern
      ctx.strokeStyle = 'rgba(232, 222, 206, 0.25)';
      ctx.lineWidth = 3;
      for (let x = 0; x < 512; x += 24) {
        ctx.beginPath();
        ctx.arc(x + 12, 476, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      return finalizeTexture(c, true);
    });
  }
}

export const proceduralTextures = new ProceduralTextureBank();
