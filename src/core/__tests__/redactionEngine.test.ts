/**
 * @jest-environment @shopify/react-native-skia/jestEnv.js
 */
/// <reference types="node" />
// Gerçek Skia (CanvasKit, WASM) ile çalışır; pikseller gerçekten okunur.
import '@shopify/react-native-skia/jestSetup.js';

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ImageFormat, Skia } from '@shopify/react-native-skia';
import type { SkFont, SkImage, SkTypeface } from '@shopify/react-native-skia';
import { readFileSync } from 'fs';
import { join } from 'path';

import type { PixelRect, RedactionDocument } from '../../types/document';
import { isExifFree } from '../jpegMetadata';
import {
  RedactionError,
  decodeImage,
  downscaleForPreview,
  encodeJpeg,
  exportRedactedDocument,
  redactToJpeg,
  renderRedacted,
} from '../redactionEngine';
import { WORK_DIR_NAME } from '../cacheManager';
import { scaleBoxToPreview } from '../previewScale';

const CACHE = '/data/user/0/com.belgetemizleyici.app/cache';

// Bellek içi expo-file-system: yalnız bu testin kullandığı kadarı.
jest.mock('expo-file-system', () => {
  const MOCK_CACHE = '/data/user/0/com.belgetemizleyici.app/cache';
  const files = new Map<string, Uint8Array>();
  const toPath = (part: unknown): string => {
    if (typeof part !== 'string') return (part as { path: string }).path;
    const path = part.startsWith('file://') ? part.slice('file://'.length) : part;
    return path.endsWith('/') ? path.slice(0, -1) : path;
  };
  const join = (parts: unknown[]): string =>
    `/${parts.map(toPath).join('/').split('/').filter(Boolean).join('/')}`;

  class File {
    path: string;
    constructor(...parts: unknown[]) {
      this.path = join(parts);
    }
    get uri(): string {
      return `file://${this.path}`;
    }
    async bytes(): Promise<Uint8Array> {
      const data = files.get(this.path);
      if (!data) throw new Error(`dosya yok: ${this.path}`);
      return data;
    }
    async write(content: Uint8Array): Promise<void> {
      files.set(this.path, content);
    }
  }

  class Directory {
    path: string;
    constructor(...parts: unknown[]) {
      this.path = join(parts);
    }
    get uri(): string {
      return `file://${this.path}/`;
    }
    create(): void {}
  }

  return {
    File,
    Directory,
    Paths: {
      get cache() {
        return new Directory(MOCK_CACHE);
      },
    },
    __files: files,
  };
});

const mockFs = jest.requireMock<{ __files: Map<string, Uint8Array> }>('expo-file-system');

const WIDTH = 64;
const HEIGHT = 48;
const BOX: PixelRect = { x: 8, y: 8, width: 24, height: 16 };
const BLACK = [0, 0, 0, 255];
const WHITE = [255, 255, 255, 255];

/** Her 2x2 hücresi farklı renkte desen; istenirse kutunun içine "gizli" bir dikdörtgen. */
function makePatternImage(secret?: { rect: PixelRect; color: number }): SkImage {
  const surface = Skia.Surface.Make(WIDTH, HEIGHT)!;
  const canvas = surface.getCanvas();
  const paint = Skia.Paint();
  for (let y = 0; y < HEIGHT; y += 2) {
    for (let x = 0; x < WIDTH; x += 2) {
      const r = (x * 4) & 0xff;
      const g = (y * 5) & 0xff;
      const b = ((x + y) * 3) & 0xff;
      paint.setColor(Skia.Color((0xff000000 + r * 0x10000 + g * 0x100 + b) >>> 0));
      canvas.drawRect(Skia.XYWHRect(x, y, 2, 2), paint);
    }
  }
  if (secret) {
    paint.setColor(Skia.Color(secret.color));
    canvas.drawRect(
      Skia.XYWHRect(secret.rect.x, secret.rect.y, secret.rect.width, secret.rect.height),
      paint
    );
  }
  return surface.makeImageSnapshot();
}

function pixels(image: SkImage): Uint8Array {
  const data = image.readPixels();
  if (!(data instanceof Uint8Array)) throw new Error('piksel okunamadı');
  return data;
}

function pixelAt(data: Uint8Array, width: number, x: number, y: number): number[] {
  const i = (y * width + x) * 4;
  return Array.from(data.slice(i, i + 4));
}

function inside(rect: PixelRect, x: number, y: number): boolean {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}

function png(image: SkImage): Uint8Array {
  return image.encodeToBytes(ImageFormat.PNG, 100);
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** CanvasKit'in gömülü varsayılan yazı tipi (Türkçe harfleri kapsıyor). */
function testFont(): SkFont {
  const { JsiSkTypeface } = require('@shopify/react-native-skia/lib/module/skia/web/JsiSkTypeface') as {
    JsiSkTypeface: new (canvasKit: unknown, ref: unknown) => SkTypeface;
  };
  const canvasKit = (globalThis as unknown as { CanvasKit: { Typeface: { GetDefault(): unknown } } })
    .CanvasKit;
  return Skia.Font(new JsiSkTypeface(canvasKit, canvasKit.Typeface.GetDefault()), 12);
}

const fixture = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(join(__dirname, 'fixtures', name)));

afterEach(() => {
  jest.restoreAllMocks();
});

describe('renderRedacted', () => {
  it('kutu içini opak siyahla ezer, dışına dokunmaz', () => {
    const source = makePatternImage();
    const before = pixels(source);
    const after = pixels(renderRedacted(source, [BOX]));

    for (let y = 0; y < HEIGHT; y += 1) {
      for (let x = 0; x < WIDTH; x += 1) {
        const expected = inside(BOX, x, y) ? BLACK : pixelAt(before, WIDTH, x, y);
        expect(pixelAt(after, WIDTH, x, y)).toEqual(expected);
      }
    }
  });

  it('üst üste binen birden çok kutuyu da tam siyah yapar', () => {
    const boxes: PixelRect[] = [
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 5, y: 5, width: 20, height: 4 },
      { x: 60, y: 40, width: 4, height: 8 },
    ];
    const after = pixels(renderRedacted(makePatternImage(), boxes));
    for (const box of boxes) {
      for (let y = box.y; y < box.y + box.height; y += 1) {
        for (let x = box.x; x < box.x + box.width; x += 1) {
          expect(pixelAt(after, WIDTH, x, y)).toEqual(BLACK);
        }
      }
    }
  });

  it('Skia.Surface.MakeOffscreen yüzeyini kullanır', () => {
    const spy = jest.spyOn(Skia.Surface, 'MakeOffscreen');
    renderRedacted(makePatternImage(), [BOX]);
    expect(spy).toHaveBeenCalledWith(WIDTH, HEIGHT);
  });

  it('MakeOffscreen null dönerse CPU yüzeyinde aynı sonucu verir', () => {
    jest.spyOn(Skia.Surface, 'MakeOffscreen').mockReturnValueOnce(null);
    const makeSpy = jest.spyOn(Skia.Surface, 'Make');
    const after = pixels(renderRedacted(makePatternImage(), [BOX]));
    expect(makeSpy).toHaveBeenCalledWith(WIDTH, HEIGHT);
    expect(pixelAt(after, WIDTH, BOX.x, BOX.y)).toEqual(BLACK);
  });

  it('saydam kaynağı beyaz zemine oturtur', () => {
    const surface = Skia.Surface.Make(WIDTH, HEIGHT)!;
    surface.getCanvas().clear(Skia.Color(0x00000000));
    const after = pixels(renderRedacted(surface.makeImageSnapshot(), []));
    expect(pixelAt(after, WIDTH, 30, 30)).toEqual(WHITE);
  });

  it.each([
    ['kesirli', { x: 1.5, y: 0, width: 10, height: 10 }],
    ['sıfır genişlik', { x: 0, y: 0, width: 0, height: 10 }],
    ['negatif konum', { x: -1, y: 0, width: 10, height: 10 }],
    ['görüntü dışına taşan', { x: 60, y: 0, width: 10, height: 10 }],
    ['NaN', { x: Number.NaN, y: 0, width: 10, height: 10 }],
  ])('%s kutuda hiçbir şey çizmeden hata verir', (_label, box) => {
    expect(() => renderRedacted(makePatternImage(), [BOX, box])).toThrow(RedactionError);
  });
});

describe('gizli içerik sızmaz', () => {
  const secretA = { rect: { x: 12, y: 10, width: 10, height: 8 }, color: 0xffff0000 };
  const secretB = { rect: { x: 14, y: 12, width: 12, height: 6 }, color: 0xff00ff00 };

  it('yalnız kutu içinde farklı iki kaynak bayt bayt aynı JPEG verir', () => {
    const a = png(makePatternImage(secretA));
    const b = png(makePatternImage(secretB));
    expect(equalBytes(a, b)).toBe(false);

    expect(equalBytes(redactToJpeg(a, [BOX]), redactToJpeg(b, [BOX]))).toBe(true);
    // Kontrol: kutu olmasaydı fark çıktıya yansırdı (test gerçekten hassas).
    expect(equalBytes(redactToJpeg(a, []), redactToJpeg(b, []))).toBe(false);
  });

  it('filigranlıyken de bayt bayt aynı JPEG verir', () => {
    const watermark = { text: 'Kira / Emlak için · 02.12.2026', font: testFont() };
    const a = png(makePatternImage(secretA));
    const b = png(makePatternImage(secretB));
    expect(equalBytes(redactToJpeg(a, [BOX], watermark), redactToJpeg(b, [BOX], watermark))).toBe(true);
  });
});

describe('encodeJpeg', () => {
  it('geçerli, EXIF içermeyen ve aynı boyutta çözülen JPEG üretir', () => {
    const bytes = encodeJpeg(renderRedacted(makePatternImage(), [BOX]));
    expect([bytes[0], bytes[1]]).toEqual([0xff, 0xd8]);
    expect(isExifFree(bytes)).toBe(true);
    const decoded = decodeImage(bytes);
    expect([decoded.width(), decoded.height()]).toEqual([WIDTH, HEIGHT]);
  });

  it('EXIF içeren kaynaktan EXIF taşımayan çıktı üretir', () => {
    const source = fixture('with-exif.jpg');
    expect(isExifFree(source)).toBe(false);
    expect(isExifFree(redactToJpeg(source, [{ x: 0, y: 0, width: 8, height: 8 }]))).toBe(true);
  });

  it('bozuk kaynağı reddeder', () => {
    expect(() => decodeImage(Uint8Array.from([1, 2, 3, 4]))).toThrow(RedactionError);
  });
});

describe('filigran', () => {
  const W = 240;
  const H = 160;
  const whiteImage = (): SkImage => {
    const surface = Skia.Surface.Make(W, H)!;
    surface.getCanvas().clear(Skia.Color(0xffffffff));
    return surface.makeImageSnapshot();
  };

  it('görüntünün dört çeyreğine de yazı düşer', () => {
    const watermark = { text: 'Araç Kiralama için · 02.12.2026', font: testFont() };
    const after = pixels(renderRedacted(whiteImage(), [], watermark));
    const touched = [0, 0, 0, 0];
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        if (pixelAt(after, W, x, y)[0] < 250) touched[(y < H / 2 ? 0 : 2) + (x < W / 2 ? 0 : 1)] += 1;
      }
    }
    for (const count of touched) expect(count).toBeGreaterThan(20);
  });

  it('filigran karartma kutusunun üstüne binmez', () => {
    const box = { x: 40, y: 40, width: 120, height: 60 };
    const watermark = { text: 'Doğrulama için · 02.12.2026', font: testFont() };
    const after = pixels(renderRedacted(whiteImage(), [box], watermark));
    for (let y = box.y; y < box.y + box.height; y += 1) {
      for (let x = box.x; x < box.x + box.width; x += 1) {
        expect(pixelAt(after, W, x, y)).toEqual(BLACK);
      }
    }
  });

  it('koyu zemin üzerinde de çift kontrastlı filigran görünür kalır, kutu siyah kalır', () => {
    const surface = Skia.Surface.Make(W, H)!;
    surface.getCanvas().clear(Skia.Color(0xff121212));
    const darkSource = surface.makeImageSnapshot();
    const box = { x: 40, y: 40, width: 60, height: 40 };
    const watermark = { text: 'Ödeme Kanıtı için · 06.12.2026', font: testFont() };
    const after = pixels(renderRedacted(darkSource, [box], watermark));

    let litPixels = 0;
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        if (inside(box, x, y)) {
          expect(pixelAt(after, W, x, y)).toEqual(BLACK);
        } else if (pixelAt(after, W, x, y)[0] > 0x12 + 15) {
          litPixels += 1;
        }
      }
    }
    expect(litPixels).toBeGreaterThan(80);
    darkSource?.dispose?.();
    surface?.dispose?.();
  });

  it('metni çizemeyen yazı tipinde hata verir', () => {
    const emptyFont = Skia.Font(undefined, 12);
    expect(() => renderRedacted(whiteImage(), [], { text: 'Kira için', font: emptyFont })).toThrow(
      RedactionError
    );
  });
});

describe('exportRedactedDocument', () => {
  const SOURCE_PATH = `${CACHE}/ImagePicker/kaynak.png`;
  const NOW = new Date(2026, 11, 2, 14, 5, 9);

  const doc = (overrides: Partial<RedactionDocument> = {}): RedactionDocument => ({
    source: {
      uri: `file://${SOURCE_PATH}`,
      size: { width: WIDTH, height: HEIGHT },
      source: 'gallery',
      loadedAt: 0,
    },
    boxes: [{ id: 'k1', rect: BOX }],
    watermark: { kind: 'preset', preset: 'real-estate' },
    ...overrides,
  });

  beforeEach(() => {
    mockFs.__files.clear();
    mockFs.__files.set(SOURCE_PATH, png(makePatternImage()));
  });

  it('karartılmış JPEG\'i önbellekteki çalışma klasörüne yazar', async () => {
    const result = await exportRedactedDocument(doc(), testFont(), NOW);

    expect(result.uri.startsWith(`file://${CACHE}/${WORK_DIR_NAME}/belge-20261202-140509-`)).toBe(true);
    expect(result.size).toEqual({ width: WIDTH, height: HEIGHT });
    expect(result.createdAt).toBe(NOW.getTime());

    const written = mockFs.__files.get(result.uri.slice('file://'.length));
    expect(written).toBeDefined();
    expect(isExifFree(written!)).toBe(true);
    const decoded = pixels(decodeImage(written!));
    // JPEG sonrası kutunun ortası hâlâ siyah (kenarlarda sıkıştırma gürültüsü olabilir).
    const center = pixelAt(decoded, WIDTH, BOX.x + 12, BOX.y + 8);
    expect(Math.max(center[0], center[1], center[2])).toBeLessThanOrEqual(8);
  });

  it('filigran istenmiş ama yazı tipi yoksa hiçbir şey yazmaz', async () => {
    await expect(exportRedactedDocument(doc(), null, NOW)).rejects.toThrow(RedactionError);
    expect([...mockFs.__files.keys()]).toEqual([SOURCE_PATH]);
  });

  it('filigransız belgede yazı tipi gerekmez', async () => {
    const result = await exportRedactedDocument(doc({ watermark: { kind: 'none' } }), null, NOW);
    expect(mockFs.__files.has(result.uri.slice('file://'.length))).toBe(true);
  });

  it('kaynak boyutu kayıtlı boyuttan farklıysa hiçbir şey yazmaz', async () => {
    const wrongSize = doc();
    wrongSize.source.size = { width: WIDTH * 2, height: HEIGHT * 2 };
    await expect(exportRedactedDocument(wrongSize, testFont(), NOW)).rejects.toThrow(RedactionError);
    expect([...mockFs.__files.keys()]).toEqual([SOURCE_PATH]);
  });
});

describe('önizleme küçültme', () => {
  it('kaynak sınırdan küçük/eşitse kaynağın kendisini döndürür', () => {
    const source = makePatternImage();
    expect(downscaleForPreview(source, 64)).toBe(source);
    expect(downscaleForPreview(source, 4096)).toBe(source);
  });

  it('küçültür ve ölçeklenmiş kutu önizlemede gizli bölgeyi tamamen ezer', () => {
    const secret = { rect: BOX, color: 0xffff0000 };
    const source = makePatternImage(secret);
    const small = downscaleForPreview(source, 32);
    expect([small.width(), small.height()]).toEqual([32, 24]);

    const previewBox = scaleBoxToPreview(BOX, { width: WIDTH, height: HEIGHT }, {
      width: small.width(),
      height: small.height(),
    });
    const out = renderRedacted(small, [previewBox]);
    const data = pixels(out);
    for (let y = 0; y < small.height(); y += 1) {
      for (let x = 0; x < small.width(); x += 1) {
        if (inside(previewBox, x, y)) expect(pixelAt(data, small.width(), x, y)).toEqual(BLACK);
      }
    }
    // Önizlemede siyah görünen alan gerçek kutunun içinde kalır (çıktı en az bunu karartır).
    expect(previewBox.x * 2).toBeGreaterThanOrEqual(BOX.x);
    expect((previewBox.x + previewBox.width) * 2).toBeLessThanOrEqual(BOX.x + BOX.width);
    // Kutu dışında siyah olmayan piksel var (her şey karartılmadı).
    expect(pixelAt(data, small.width(), 31, 23)).not.toEqual(BLACK);
  });
});
