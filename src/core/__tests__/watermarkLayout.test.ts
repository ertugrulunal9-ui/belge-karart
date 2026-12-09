import { describe, expect, it } from '@jest/globals';

import {
  CUSTOM_TEXT_MAX_LENGTH,
  WATERMARK_PRESET_LABELS,
  buildWatermarkText,
  computeWatermarkLayout,
  formatWatermarkDate,
  sanitizeCustomText,
  watermarkFontSize,
} from '../watermarkLayout';

const DATE = new Date(2026, 11, 2, 9, 30);

describe('etiketler ve metin', () => {
  it('hazır etiketler arayüz kurallarındaki Türkçe metinlerle aynı', () => {
    expect(Object.values(WATERMARK_PRESET_LABELS)).toEqual([
      'Kira / Emlak',
      'Araç Kiralama',
      'Ödeme Kanıtı',
      'Doğrulama',
    ]);
  });

  it('tarihi gg.aa.yyyy biçiminde yazar', () => {
    expect(formatWatermarkDate(DATE)).toBe('02.12.2026');
    expect(formatWatermarkDate(new Date(2027, 0, 31))).toBe('31.01.2027');
  });

  it('hazır bağlam için "<etiket> için · <tarih>" üretir', () => {
    expect(buildWatermarkText({ kind: 'preset', preset: 'car-rental' }, DATE)).toBe(
      'Araç Kiralama için · 02.12.2026'
    );
    expect(buildWatermarkText({ kind: 'preset', preset: 'payment-proof' }, DATE)).toBe(
      'Ödeme Kanıtı için · 02.12.2026'
    );
  });

  it('filigran yoksa null döner', () => {
    expect(buildWatermarkText({ kind: 'none' }, DATE)).toBeNull();
  });

  it('özel metni temizler, boşsa null döner', () => {
    expect(buildWatermarkText({ kind: 'custom', text: '  Emlakçı\n\tAhmet  Bey ' }, DATE)).toBe(
      'Emlakçı Ahmet Bey · 02.12.2026'
    );
    expect(buildWatermarkText({ kind: 'custom', text: ' \n\t ' }, DATE)).toBeNull();
  });

  it('özel metni en fazla 40 karakterde keser, emojiyi bölmez', () => {
    expect(sanitizeCustomText('a'.repeat(60))).toHaveLength(CUSTOM_TEXT_MAX_LENGTH);
    const withEmoji = `${'b'.repeat(39)}😀xyz`;
    expect(Array.from(sanitizeCustomText(withEmoji))).toHaveLength(CUSTOM_TEXT_MAX_LENGTH);
    expect(sanitizeCustomText(withEmoji).endsWith('😀')).toBe(true);
  });
});

describe('watermarkFontSize', () => {
  it.each([
    [{ width: 4000, height: 3000 }, 120],
    [{ width: 1080, height: 1920 }, 43],
    [{ width: 200, height: 100 }, 12],
    [{ width: 8000, height: 8000 }, 144],
  ])('%o → %d', (image, expected) => {
    expect(watermarkFontSize(image)).toBe(expected);
  });
});

describe('computeWatermarkLayout', () => {
  it.each([
    [{ width: 0, height: 100 }, 12, 100],
    [{ width: 100, height: 100 }, 0, 100],
    [{ width: 100, height: 100 }, 12, Number.NaN],
  ])('geçersiz girdide hata verir (%o, %d, %d)', (image, fontSize, textWidth) => {
    expect(() => computeWatermarkLayout(image, 'x', fontSize, textWidth)).toThrow(RangeError);
  });

  it('merkezi görüntü merkezine, açıyı -30°ye koyar', () => {
    const layout = computeWatermarkLayout({ width: 400, height: 300 }, 'x', 14, 120);
    expect(layout.centerX).toBe(200);
    expect(layout.centerY).toBe(150);
    expect(layout.angleDeg).toBe(-30);
  });

  // Döndürülmüş çerçevede her metin kutusunun merkezi; görüntünün her noktası
  // en yakın kutu merkezine yatayda yarım sütun, dikeyde yarım satır adımı
  // içinde olmalı (yani filigransız boş bölge kalmamalı).
  it.each([
    [{ width: 4000, height: 3000 }, 135, 2100],
    [{ width: 1080, height: 1920 }, 49, 760],
    [{ width: 300, height: 200 }, 12, 40],
    [{ width: 5000, height: 400 }, 18, 300],
  ])('%o görüntüyü boşluksuz kaplar', (image, fontSize, textWidth) => {
    const layout = computeWatermarkLayout(image, 'x', fontSize, textWidth);
    const theta = (layout.angleDeg * Math.PI) / 180;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const centers = layout.origins.map((o) => ({ x: o.x + textWidth / 2, y: o.y - fontSize / 2 }));

    expect(layout.origins.length).toBeLessThan(2000);

    for (let i = 0; i <= 20; i += 1) {
      for (let j = 0; j <= 20; j += 1) {
        const qx = (image.width * i) / 20 - layout.centerX;
        const qy = (image.height * j) / 20 - layout.centerY;
        // Görüntü noktasını döndürülmüş çerçeveye taşı: R(-θ)·(q - merkez).
        const px = qx * cos + qy * sin;
        const py = -qx * sin + qy * cos;
        const covered = centers.some(
          (c) =>
            Math.abs(px - c.x) <= layout.colStep / 2 + 1e-6 &&
            Math.abs(py - c.y) <= layout.rowStep / 2 + 1e-6
        );
        expect(covered).toBe(true);
      }
    }
  });
});
