import { describe, expect, it } from '@jest/globals';

import {
  computeContainLayout,
  findBoxAtPoint,
  pixelRectToScreenRect,
  pixelToScreen,
  rectFromPoints,
  screenRectToPixelRect,
  screenToPixel,
} from '../coordinates';

// 360x640 dp telefon ekranında 4000x3000 yatay fotoğraf:
// scale = min(360/4000, 640/3000) = 0.09 → 360x270 dp, üstte ve altta 185 dp boşluk.
const landscape = computeContainLayout({ width: 360, height: 640 }, { width: 4000, height: 3000 });

describe('computeContainLayout', () => {
  it('yatay görüntüyü üst-alt boşluklu yerleştirir', () => {
    expect(landscape.scale).toBeCloseTo(0.09, 10);
    expect(landscape.displayWidth).toBeCloseTo(360, 10);
    expect(landscape.displayHeight).toBeCloseTo(270, 10);
    expect(landscape.offsetX).toBeCloseTo(0, 10);
    expect(landscape.offsetY).toBeCloseTo(185, 10);
  });

  it('dikey görüntüyü sağ-sol boşluklu yerleştirir', () => {
    const layout = computeContainLayout({ width: 400, height: 300 }, { width: 1000, height: 2000 });
    expect(layout.scale).toBeCloseTo(0.15, 10);
    expect(layout.displayWidth).toBeCloseTo(150, 10);
    expect(layout.displayHeight).toBeCloseTo(300, 10);
    expect(layout.offsetX).toBeCloseTo(125, 10);
    expect(layout.offsetY).toBeCloseTo(0, 10);
  });

  it.each([
    [{ width: 0, height: 640 }, { width: 4000, height: 3000 }],
    [{ width: 360, height: 640 }, { width: 4000, height: -1 }],
    [{ width: Number.NaN, height: 640 }, { width: 4000, height: 3000 }],
    [{ width: 360, height: 640 }, { width: Number.POSITIVE_INFINITY, height: 3000 }],
  ])('geçersiz boyutta hata verir (%o, %o)', (view, image) => {
    expect(() => computeContainLayout(view, image)).toThrow(RangeError);
  });
});

describe('screenToPixel / pixelToScreen', () => {
  it('görüntü köşelerini ve merkezini doğru eşler', () => {
    expect(screenToPixel({ x: 0, y: 185 }, landscape)).toEqual({ x: 0, y: 0 });
    const bottomRight = screenToPixel({ x: 360, y: 455 }, landscape);
    expect(bottomRight.x).toBeCloseTo(4000, 6);
    expect(bottomRight.y).toBeCloseTo(3000, 6);
    const center = screenToPixel({ x: 180, y: 320 }, landscape);
    expect(center.x).toBeCloseTo(2000, 6);
    expect(center.y).toBeCloseTo(1500, 6);
  });

  it('gidiş-dönüş aynı noktayı verir', () => {
    const point = { x: 123.4, y: 301.7 };
    const back = pixelToScreen(screenToPixel(point, landscape), landscape);
    expect(back.x).toBeCloseTo(point.x, 9);
    expect(back.y).toBeCloseTo(point.y, 9);
  });
});

describe('rectFromPoints', () => {
  it('sol-üste doğru sürüklemeyi pozitif boyuta çevirir', () => {
    expect(rectFromPoints({ x: 30, y: 210 }, { x: 10, y: 200 })).toEqual({
      x: 10,
      y: 200,
      width: 20,
      height: 10,
    });
  });
});

describe('screenRectToPixelRect', () => {
  it('kesirli sınırları dışa yuvarlar', () => {
    // sol 10/0.09=111.1→111, sağ 30/0.09=333.3→334, üst 15/0.09=166.7→166, alt 25/0.09=277.8→278
    expect(screenRectToPixelRect({ x: 10, y: 200, width: 20, height: 10 }, landscape)).toEqual({
      x: 111,
      y: 166,
      width: 223,
      height: 112,
    });
  });

  it('boşluğa taşan kutuyu görüntü sınırına kırpar', () => {
    // Üst boşluktan (y<185) görüntünün içine ve sağ kenarın dışına uzanan kutu.
    expect(screenRectToPixelRect({ x: 0, y: 100, width: 400, height: 100 }, landscape)).toEqual({
      x: 0,
      y: 0,
      width: 4000,
      height: 167,
    });
  });

  it('tamamen boşluktaki kutu için null döner', () => {
    expect(screenRectToPixelRect({ x: 0, y: 10, width: 360, height: 100 }, landscape)).toBeNull();
    expect(screenRectToPixelRect({ x: 0, y: 500, width: 360, height: 100 }, landscape)).toBeNull();
  });

  it('dokunup bırakmada (sıfır alan) null döner', () => {
    expect(screenRectToPixelRect({ x: 50, y: 300, width: 0, height: 0 }, landscape)).toBeNull();
    expect(screenRectToPixelRect({ x: 50, y: 300, width: 40, height: 0 }, landscape)).toBeNull();
  });

  it('negatif boyutlu dikdörtgeni normalleştirilmiş haliyle aynı çevirir', () => {
    expect(screenRectToPixelRect({ x: 30, y: 210, width: -20, height: -10 }, landscape)).toEqual(
      screenRectToPixelRect({ x: 10, y: 200, width: 20, height: 10 }, landscape)
    );
  });

  it('rastgele kutularda kesin eşlemeyi her zaman tamamen kapsar', () => {
    // Sabit tohumlu LCG: test her çalıştırmada aynı kutuları üretir.
    let seed = 42;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const layouts = [
      landscape,
      computeContainLayout({ width: 411.43, height: 683.43 }, { width: 3024, height: 4032 }),
      computeContainLayout({ width: 392.73, height: 803.64 }, { width: 1080, height: 1920 }),
    ];

    for (const layout of layouts) {
      for (let i = 0; i < 500; i += 1) {
        const a = { x: random() * 420, y: random() * 820 };
        const b = { x: random() * 420, y: random() * 820 };
        const rect = rectFromPoints(a, b);
        const result = screenRectToPixelRect(rect, layout);

        const p1 = screenToPixel(a, layout);
        const p2 = screenToPixel(b, layout);
        const { width: w, height: h } = layout.image;
        const exactLeft = Math.min(Math.max(Math.min(p1.x, p2.x), 0), w);
        const exactRight = Math.min(Math.max(Math.max(p1.x, p2.x), 0), w);
        const exactTop = Math.min(Math.max(Math.min(p1.y, p2.y), 0), h);
        const exactBottom = Math.min(Math.max(Math.max(p1.y, p2.y), 0), h);

        if (result === null) {
          expect(exactRight <= exactLeft || exactBottom <= exactTop).toBe(true);
          continue;
        }
        expect(Number.isInteger(result.x) && Number.isInteger(result.width)).toBe(true);
        expect(Number.isInteger(result.y) && Number.isInteger(result.height)).toBe(true);
        expect(result.x).toBeLessThanOrEqual(exactLeft);
        expect(result.y).toBeLessThanOrEqual(exactTop);
        expect(result.x + result.width).toBeGreaterThanOrEqual(exactRight);
        expect(result.y + result.height).toBeGreaterThanOrEqual(exactBottom);
        expect(result.x).toBeGreaterThanOrEqual(0);
        expect(result.y).toBeGreaterThanOrEqual(0);
        expect(result.x + result.width).toBeLessThanOrEqual(w);
        expect(result.y + result.height).toBeLessThanOrEqual(h);
      }
    }
  });
});

describe('pixelRectToScreenRect', () => {
  it('tam görüntüyü ekrandaki görüntü alanına eşler', () => {
    const rect = pixelRectToScreenRect({ x: 0, y: 0, width: 4000, height: 3000 }, landscape);
    expect(rect.x).toBeCloseTo(0, 9);
    expect(rect.y).toBeCloseTo(185, 9);
    expect(rect.width).toBeCloseTo(360, 9);
    expect(rect.height).toBeCloseTo(270, 9);
  });
});

describe('findBoxAtPoint', () => {
  // landscape scale = 0.09, offsetY = 185.
  // Box1 pixel: (1000, 1000, 500, 500) -> screen: (90, 275, 45, 45)
  // Box2 pixel: (1200, 1200, 500, 500) -> screen: (108, 293, 45, 45)
  const boxes = [
    { id: 'k1', rect: { x: 1000, y: 1000, width: 500, height: 500 } },
    { id: 'k2', rect: { x: 1200, y: 1200, width: 500, height: 500 } },
  ];

  it('kutu içindeki doğrudan dokunuşu bulur', () => {
    expect(findBoxAtPoint({ x: 95, y: 280 }, boxes, landscape)?.id).toBe('k1');
  });

  it('12 dp tolerans içindeki kenar dokunuşunu bulur, dışında null döner', () => {
    expect(findBoxAtPoint({ x: 80, y: 280 }, boxes, landscape, 12)?.id).toBe('k1');
    expect(findBoxAtPoint({ x: 75, y: 280 }, boxes, landscape, 12)).toBeNull();
  });

  it('üst üste binen kutularda en son çizileni (en üsttekini) seçer', () => {
    expect(findBoxAtPoint({ x: 120, y: 300 }, boxes, landscape)?.id).toBe('k2');
  });
});
