import { describe, expect, it } from '@jest/globals';

import { PREVIEW_MAX_EDGE, computePreviewSize, scaleBoxToPreview } from '../previewScale';

describe('computePreviewSize', () => {
  it('sınırdan küçük ya da eşit kaynağı aynen döndürür', () => {
    expect(computePreviewSize({ width: 1000, height: 800 })).toEqual({ width: 1000, height: 800 });
    expect(computePreviewSize({ width: 2048, height: 1500 })).toEqual({ width: 2048, height: 1500 });
  });

  it('uzun kenarı sınıra indirir, oranı korur', () => {
    expect(computePreviewSize({ width: 4096, height: 3072 })).toEqual({ width: 2048, height: 1536 });
    expect(computePreviewSize({ width: 3000, height: 4000 }, 2000)).toEqual({ width: 1500, height: 2000 });
  });

  it('uç en-boy oranında kısa kenar en az 1 olur', () => {
    expect(computePreviewSize({ width: 4096, height: 1 })).toEqual({ width: PREVIEW_MAX_EDGE, height: 1 });
    expect(computePreviewSize({ width: 1, height: 100000 }, 2048)).toEqual({ width: 1, height: 2048 });
  });

  it('geçersiz girdide hata verir', () => {
    expect(() => computePreviewSize({ width: 0, height: 10 })).toThrow(RangeError);
    expect(() => computePreviewSize({ width: 10, height: 10 }, 0)).toThrow(RangeError);
  });
});

describe('scaleBoxToPreview', () => {
  const source = { width: 4000, height: 3000 };
  const preview = { width: 2000, height: 1500 };

  it('tam bölünen kutuyu aynen ölçekler', () => {
    expect(scaleBoxToPreview({ x: 100, y: 200, width: 400, height: 300 }, source, preview)).toEqual({
      x: 50,
      y: 100,
      width: 200,
      height: 150,
    });
  });

  it('içe yuvarlar: sol/üst ceil, sağ/alt floor', () => {
    // x: 101/2=50.5 -> 51, sağ: (101+5)/2=53 -> 53; y: 203/2=101.5 -> 102, alt: (203+6)/2=104.5 -> 104
    const r = scaleBoxToPreview({ x: 101, y: 203, width: 5, height: 6 }, source, preview);
    expect(r).toEqual({ x: 51, y: 102, width: 2, height: 2 });
  });

  it('önizlemede siyah görünen alan her zaman gerçek kutunun içindedir', () => {
    for (let i = 0; i < 500; i += 1) {
      const x = (i * 37) % 3990;
      const y = (i * 53) % 2990;
      const w = 1 + ((i * 11) % (4000 - x));
      const h = 1 + ((i * 17) % (3000 - y));
      const r = scaleBoxToPreview({ x, y, width: w, height: h }, source, preview);
      expect(Number.isInteger(r.x + r.y + r.width + r.height)).toBe(true);
      expect(r.width).toBeGreaterThanOrEqual(1);
      expect(r.height).toBeGreaterThanOrEqual(1);
      // Bir önizleme pikselinden (2 kaynak pikseli) dar eksende tek piksel istisnası var.
      const narrowX = Math.floor((x + w) / 2) <= Math.ceil(x / 2);
      const narrowY = Math.floor((y + h) / 2) <= Math.ceil(y / 2);
      if (!narrowX) {
        expect(r.x * 2).toBeGreaterThanOrEqual(x);
        expect((r.x + r.width) * 2).toBeLessThanOrEqual(x + w);
      } else {
        expect(r.width).toBe(1);
      }
      if (!narrowY) {
        expect(r.y * 2).toBeGreaterThanOrEqual(y);
        expect((r.y + r.height) * 2).toBeLessThanOrEqual(y + h);
      } else {
        expect(r.height).toBe(1);
      }
    }
  });

  it('bir önizleme pikselinden dar kutu kaybolmaz, tek piksel olur', () => {
    // x: 101..103 -> 50.5..51.5 -> içe yuvarlayınca boş -> başlangıcın pikseli 50 (y aynı mantık: 101)
    expect(scaleBoxToPreview({ x: 101, y: 203, width: 2, height: 2 }, source, preview)).toEqual({
      x: 50,
      y: 101,
      width: 1,
      height: 1,
    });
  });

  it('1 piksellik kutu en az 1x1 kalır', () => {
    expect(scaleBoxToPreview({ x: 1, y: 1, width: 1, height: 1 }, source, preview)).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    });
  });

  it('kenara değen kutu önizleme sınırına kırpılır', () => {
    expect(scaleBoxToPreview({ x: 3999, y: 2999, width: 1, height: 1 }, source, preview)).toEqual({
      x: 1999,
      y: 1499,
      width: 1,
      height: 1,
    });
    expect(scaleBoxToPreview({ x: 0, y: 0, width: 4000, height: 3000 }, source, preview)).toEqual({
      x: 0,
      y: 0,
      width: 2000,
      height: 1500,
    });
  });

  it('ölçek yoksa (önizleme = kaynak) kutu aynen kalır', () => {
    const box = { x: 5, y: 6, width: 7, height: 8 };
    expect(scaleBoxToPreview(box, { width: 64, height: 48 }, { width: 64, height: 48 })).toEqual(box);
  });

  it('ondalık gürültü fazladan piksel eklemez', () => {
    const src = { width: 3000, height: 3000 };
    const prev = { width: 1000, height: 1000 };
    expect(scaleBoxToPreview({ x: 300, y: 300, width: 600, height: 600 }, src, prev)).toEqual({
      x: 100,
      y: 100,
      width: 200,
      height: 200,
    });
  });
});
