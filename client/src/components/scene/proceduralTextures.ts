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
    return this.memo('pipCup', () => {
      const [c, ctx] = makeCanvas(512, 256);
      ctx.fillStyle = '#f4ecdc';
      ctx.fillRect(0, 0, 512, 256);

      // Subtle porcelain glaze vertical sheen
      const glaze = ctx.createLinearGradient(0, 0, 0, 256);
      glaze.addColorStop(0, '#fbf6eb');
      glaze.addColorStop(1, '#e8dcc7');
      ctx.fillStyle = glaze;
      ctx.fillRect(0, 0, 512, 256);

      // Crisp cobalt upper band
      ctx.fillStyle = '#334ea8';
      ctx.fillRect(0, 22, 512, 26);

      // Smooth cobalt sine-wave stripe
      ctx.strokeStyle = '#334ea8';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 4) {
        const y = 74 + Math.sin((x / 512) * Math.PI * 10) * 11;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      return finalizeTexture(c, true);
    });
  }

  public getKnit(key: string, baseHex: string, ribHex: string, highlightHex: string): PairedTex {
    return this.memo(`knit-${key}`, () => {
      const [dc, dctx] = makeCanvas(256, 256);
      const [bc, bctx] = makeCanvas(256, 256);
      dctx.fillStyle = baseHex;
      dctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = '#606060';
      bctx.fillRect(0, 0, 256, 256);

      for (let x = 8; x < 256; x += 16) {
        for (let y = 0; y < 256; y += 14) {
          dctx.strokeStyle = ribHex;
          dctx.lineWidth = 3.2;
          dctx.beginPath();
          dctx.moveTo(x - 5, y);
          dctx.lineTo(x, y + 11);
          dctx.lineTo(x + 5, y);
          dctx.stroke();

          dctx.strokeStyle = highlightHex;
          dctx.lineWidth = 1.6;
          dctx.beginPath();
          dctx.moveTo(x - 3, y + 2);
          dctx.lineTo(x, y + 9);
          dctx.lineTo(x + 3, y + 2);
          dctx.stroke();

          bctx.strokeStyle = '#f0f0f0';
          bctx.lineWidth = 4;
          bctx.beginPath();
          bctx.moveTo(x - 4, y + 1);
          bctx.lineTo(x, y + 10);
          bctx.lineTo(x + 4, y + 1);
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
    return this.memo('bramDial', () => {
      const [c, ctx] = makeCanvas(512, 512);
      const rad = ctx.createRadialGradient(256, 256, 40, 256, 256, 256);
      rad.addColorStop(0, '#f7eedb');
      rad.addColorStop(0.82, '#ede0c6');
      rad.addColorStop(1, '#d3c19e');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, 512, 512);

      // Subtle inner minute track ring
      ctx.strokeStyle = 'rgba(72, 52, 30, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(256, 256, 214, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(256, 256);
      for (let i = 0; i < 60; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 30);
        if (i % 5 === 0) {
          const major = i % 15 === 0;
          ctx.fillStyle = '#2b2016';
          ctx.fillRect(major ? -6 : -4, -226, major ? 12 : 8, major ? 32 : 20);
        } else {
          ctx.fillStyle = 'rgba(43, 32, 22, 0.45)';
          ctx.fillRect(-1.5, -220, 3, 9);
        }
        ctx.restore();
      }
      ctx.restore();
      return finalizeTexture(c, true);
    });
  }

  public getBrushedBrassBump(): THREE.CanvasTexture {
    return this.memo('brassBump', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 180; i++) {
        const y = Math.random() * 256;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
      return finalizeTexture(c, false, 2, 2);
    });
  }

  public getPlushFur(key: string, hexA: string, hexB: string): PairedTex {
    return this.memo(`fur-${key}`, () => {
      const [dc, dctx] = makeCanvas(256, 256);
      const [bc, bctx] = makeCanvas(256, 256);
      dctx.fillStyle = hexA;
      dctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = '#707070';
      bctx.fillRect(0, 0, 256, 256);

      for (let i = 0; i < 900; i++) {
        const x = (i * 73) % 256;
        const y = (i * 137) % 256;
        dctx.strokeStyle = i % 3 === 0 ? hexB : 'rgba(255,255,255,0.16)';
        dctx.lineWidth = 1.6;
        dctx.beginPath();
        dctx.moveTo(x, y);
        dctx.lineTo(x + (i % 5) - 2, y + 6);
        dctx.stroke();

        bctx.strokeStyle = i % 2 === 0 ? '#d8d8d8' : '#404040';
        bctx.lineWidth = 1.5;
        bctx.beginPath();
        bctx.moveTo(x, y);
        bctx.lineTo(x + (i % 3) - 1, y + 5);
        bctx.stroke();
      }
      return {
        map: finalizeTexture(dc, true, 2, 2),
        bumpMap: finalizeTexture(bc, false, 2, 2),
      };
    });
  }

  public getLumaWing(): THREE.CanvasTexture {
    return this.memo('lumaWing', () => {
      const [c, ctx] = makeCanvas(512, 512);
      ctx.clearRect(0, 0, 512, 512);

      const grad = ctx.createRadialGradient(100, 256, 30, 256, 256, 240);
      grad.addColorStop(0, 'rgba(255, 246, 222, 0.9)');
      grad.addColorStop(0.65, 'rgba(246, 234, 210, 0.65)');
      grad.addColorStop(1, 'rgba(225, 212, 185, 0.42)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(256, 256, 224, 146, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(176, 152, 118, 0.72)';
      ctx.lineWidth = 7;
      ctx.stroke();

      // Delicate branching wing veins
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(46, 256);
      ctx.quadraticCurveTo(230, 200, 464, 240);
      ctx.moveTo(150, 226);
      ctx.quadraticCurveTo(250, 145, 360, 152);
      ctx.moveTo(165, 260);
      ctx.quadraticCurveTo(270, 320, 390, 325);
      ctx.moveTo(265, 224);
      ctx.lineTo(395, 192);
      ctx.stroke();
      return finalizeTexture(c, true);
    });
  }

  public getOrigamiPaper(key: string, hex: string): PairedTex {
    return this.memo(`paper-${key}`, () => {
      const [dc, dctx] = makeCanvas(256, 256);
      const [bc, bctx] = makeCanvas(256, 256);
      dctx.fillStyle = hex;
      dctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, 256, 256);

      for (let i = 0; i < 420; i++) {
        const x = (i * 59) % 256;
        const y = (i * 97) % 256;
        dctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,30,15,0.05)';
        dctx.fillRect(x, y, 6, 2);
        bctx.fillStyle = i % 2 === 0 ? '#9e9e9e' : '#646464';
        bctx.fillRect(x, y, 5, 2);
      }
      return {
        map: finalizeTexture(dc, true, 1, 1),
        bumpMap: finalizeTexture(bc, false, 1, 1),
      };
    });
  }

  public getDenimOveralls(): PairedTex {
    return this.memo('denim', () => {
      const [dc, dctx] = makeCanvas(256, 256);
      const [bc, bctx] = makeCanvas(256, 256);
      dctx.fillStyle = '#445a7c';
      dctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = '#787878';
      bctx.fillRect(0, 0, 256, 256);

      // Diagonal twill weave
      dctx.strokeStyle = 'rgba(255,255,255,0.08)';
      bctx.strokeStyle = '#9c9c9c';
      dctx.lineWidth = 2;
      bctx.lineWidth = 2;
      for (let i = -256; i < 512; i += 8) {
        dctx.beginPath();
        dctx.moveTo(i, 0);
        dctx.lineTo(i + 256, 256);
        dctx.stroke();
        bctx.beginPath();
        bctx.moveTo(i, 0);
        bctx.lineTo(i + 256, 256);
        bctx.stroke();
      }
      // Golden topstitch border accent
      dctx.strokeStyle = '#d49a4c';
      dctx.lineWidth = 3;
      dctx.setLineDash([8, 5]);
      dctx.strokeRect(10, 10, 236, 236);

      return {
        map: finalizeTexture(dc, true, 2, 2),
        bumpMap: finalizeTexture(bc, false, 2, 2),
      };
    });
  }

  public getCastIronBump(): THREE.CanvasTexture {
    return this.memo('castIronBump', () => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1100; i++) {
        const x = (i * 67) % 256;
        const y = (i * 113) % 256;
        ctx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#585858';
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      return finalizeTexture(c, false, 2, 2);
    });
  }

  public getWoodGrain(key: string, baseHex: string, grainHex: string): PairedTex {
    return this.memo(`wood-${key}`, () => {
      const [dc, dctx] = makeCanvas(256, 256);
      const [bc, bctx] = makeCanvas(256, 256);
      dctx.fillStyle = baseHex;
      dctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, 256, 256);

      for (let x = 0; x < 256; x += 6) {
        const wobble = Math.sin(x * 0.25) * 4;
        dctx.strokeStyle = grainHex;
        dctx.lineWidth = 1.6;
        dctx.beginPath();
        dctx.moveTo(x, 0);
        dctx.quadraticCurveTo(x + wobble, 128, x, 256);
        dctx.stroke();

        bctx.strokeStyle = x % 12 === 0 ? '#a8a8a8' : '#646464';
        bctx.lineWidth = 1.6;
        bctx.beginPath();
        bctx.moveTo(x, 0);
        bctx.quadraticCurveTo(x + wobble, 128, x, 256);
        bctx.stroke();
      }
      return {
        map: finalizeTexture(dc, true, 1, 1),
        bumpMap: finalizeTexture(bc, false, 1, 1),
      };
    });
  }

  public getJackBox(): PairedTex {
    return this.memo('jackBox', () => {
      const [dc, dctx] = makeCanvas(256, 256);
      const [bc, bctx] = makeCanvas(256, 256);
      dctx.fillStyle = '#4e392c';
      dctx.fillRect(0, 0, 256, 256);
      dctx.fillStyle = '#6f8e80';
      dctx.fillRect(22, 22, 212, 212);

      bctx.fillStyle = '#909090';
      bctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = '#b4b4b4';
      bctx.fillRect(22, 22, 212, 212);

      // Chipped raw wood spots
      dctx.fillStyle = '#5a4334';
      bctx.fillStyle = '#555555';
      for (const [x, y, w, h] of [
        [28, 32, 44, 68],
        [166, 132, 58, 86],
        [62, 182, 54, 42],
        [154, 28, 66, 36],
      ]) {
        dctx.fillRect(x, y, w, h);
        bctx.fillRect(x, y, w, h);
      }

      // Plank seams
      dctx.strokeStyle = 'rgba(22, 15, 11, 0.6)';
      bctx.strokeStyle = '#303030';
      dctx.lineWidth = 3;
      bctx.lineWidth = 3;
      for (let x = 64; x < 224; x += 48) {
        dctx.beginPath();
        dctx.moveTo(x, 22);
        dctx.lineTo(x, 234);
        dctx.stroke();
        bctx.beginPath();
        bctx.moveTo(x, 22);
        bctx.lineTo(x, 234);
        bctx.stroke();
      }
      return {
        map: finalizeTexture(dc, true),
        bumpMap: finalizeTexture(bc, false),
      };
    });
  }

  public getCrackedPorcelain(withTempleChip: boolean): PairedTex {
    return this.memo(`porcelain-${withTempleChip}`, () => {
      const [dc, dctx] = makeCanvas(256, 256);
      const [bc, bctx] = makeCanvas(256, 256);

      dctx.fillStyle = '#eae3d8';
      dctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = '#b0b0b0';
      bctx.fillRect(0, 0, 256, 256);

      const grad = dctx.createRadialGradient(128, 128, 40, 128, 128, 150);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(1, 'rgba(40,34,30,0.34)');
      dctx.fillStyle = grad;
      dctx.fillRect(0, 0, 256, 256);

      dctx.strokeStyle = '#1f1c1a';
      bctx.strokeStyle = '#202020';
      dctx.lineWidth = 3.2;
      bctx.lineWidth = 4;

      const cracks: [number, number][][] = [
        [
          [92, 42],
          [98, 78],
          [88, 114],
          [102, 148],
        ],
        [
          [164, 52],
          [158, 86],
          [172, 120],
        ],
        [
          [126, 178],
          [148, 198],
          [162, 224],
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
        dctx.fillStyle = '#1a1514';
        bctx.fillStyle = '#101010';
        for (const ctx of [dctx, bctx]) {
          ctx.beginPath();
          ctx.moveTo(164, 48);
          ctx.lineTo(188, 42);
          ctx.lineTo(192, 66);
          ctx.lineTo(170, 72);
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
    return this.memo('stitchedPlush', () => {
      const [dc, dctx] = makeCanvas(256, 256);
      const [bc, bctx] = makeCanvas(256, 256);
      dctx.fillStyle = '#243538';
      dctx.fillRect(0, 0, 256, 256);
      dctx.fillStyle = '#3a2c3c';
      dctx.fillRect(0, 0, 118, 122);
      dctx.fillRect(134, 128, 122, 128);

      bctx.fillStyle = '#757575';
      bctx.fillRect(0, 0, 256, 256);

      dctx.strokeStyle = '#c4a87e';
      bctx.strokeStyle = '#efefef';
      dctx.lineWidth = 4;
      bctx.lineWidth = 4.5;
      for (let i = 10; i < 246; i += 16) {
        for (const ctx of [dctx, bctx]) {
          ctx.beginPath();
          ctx.moveTo(116, i);
          ctx.lineTo(136, i + 4);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(i, 116);
          ctx.lineTo(i + 4, 134);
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
    return this.memo('weatheredDress', () => {
      const [c, ctx] = makeCanvas(256, 256);
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#cfc2ad');
      grad.addColorStop(0.7, '#a89882');
      grad.addColorStop(1, '#3b322d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      ctx.strokeStyle = 'rgba(42, 33, 28, 0.35)';
      ctx.lineWidth = 4;
      for (let x = 16; x < 256; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
      return finalizeTexture(c, true);
    });
  }
}

export const proceduralTextures = new ProceduralTextureBank();
