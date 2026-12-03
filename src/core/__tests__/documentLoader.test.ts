import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { MAX_SIDE, computePreprocessSize, loadDocument, toFileUri } from '../documentLoader';

const CACHE = 'file:///data/user/0/com.belgetemizleyici.app/cache';

interface FakeRef {
  width: number;
  height: number;
  release: jest.Mock;
  saveAsync: jest.Mock;
}

interface ManipulatorMock {
  ImageManipulator: { manipulate: jest.Mock };
  SaveFormat: { JPEG: string };
  __setOriginal(width: number, height: number): void;
  __refs: FakeRef[];
  __resizeCalls: unknown[];
}

// expo-image-manipulator: manipulate(...).resize(...).renderAsync() zincirini taklit eder.
jest.mock('expo-image-manipulator', () => {
  const MOCK_CACHE = 'file:///data/user/0/com.belgetemizleyici.app/cache';
  const refs: unknown[] = [];
  const resizeCalls: unknown[] = [];
  let original = { width: 0, height: 0 };

  const makeRef = (width: number, height: number) => {
    const ref = {
      width,
      height,
      release: jest.fn(),
      saveAsync: jest.fn(async () => ({
        uri: `${MOCK_CACHE}/ImageManipulator/on-islem-${refs.length}.jpg`,
        width,
        height,
      })),
    };
    refs.push(ref);
    return ref;
  };

  return {
    SaveFormat: { JPEG: 'jpeg' },
    ImageManipulator: {
      manipulate: jest.fn(() => {
        let size = { ...original };
        const context = {
          resize: (target: { width: number; height: number }) => {
            resizeCalls.push(target);
            size = target;
            return context;
          },
          renderAsync: async () => makeRef(size.width, size.height),
        };
        return context;
      }),
    },
    __setOriginal(width: number, height: number) {
      original = { width, height };
      refs.length = 0;
      resizeCalls.length = 0;
    },
    __refs: refs,
    __resizeCalls: resizeCalls,
  };
});

jest.mock('../cacheManager', () => ({ purgeTemporaryFiles: jest.fn() }));

const manipulator = jest.requireMock<ManipulatorMock>('expo-image-manipulator');
const cache = jest.requireMock<{ purgeTemporaryFiles: jest.Mock }>('../cacheManager');

describe('computePreprocessSize', () => {
  it('sınırın altındaki görüntüye dokunmaz', () => {
    expect(computePreprocessSize({ width: 4096, height: 3072 })).toBeNull();
    expect(computePreprocessSize({ width: 1080, height: 1920 })).toBeNull();
  });

  it('yatay görüntüde uzun kenarı 4096 yapar, oranı korur', () => {
    expect(computePreprocessSize({ width: 8000, height: 6000 })).toEqual({ width: 4096, height: 3072 });
  });

  it('dikey görüntüde uzun kenarı 4096 yapar, oranı korur', () => {
    expect(computePreprocessSize({ width: 3024, height: 12000 })).toEqual({ width: 1032, height: 4096 });
  });

  it('çok ince görüntüde kısa kenar en az 1 piksel kalır', () => {
    expect(computePreprocessSize({ width: 100000, height: 3 })).toEqual({ width: 4096, height: 1 });
  });

  it('geçersiz boyutta hata verir', () => {
    expect(() => computePreprocessSize({ width: 0, height: 10 })).toThrow(RangeError);
    expect(() => computePreprocessSize({ width: Number.NaN, height: 10 })).toThrow(RangeError);
  });
});

describe('toFileUri', () => {
  it('şemasız yolu file:// yapar, şemalıyı bırakır', () => {
    expect(toFileUri('/data/user/0/app/cache/a.jpg')).toBe('file:///data/user/0/app/cache/a.jpg');
    expect(toFileUri('file:///data/a.jpg')).toBe('file:///data/a.jpg');
    expect(toFileUri('content://media/external/images/1')).toBe('content://media/external/images/1');
  });
});

describe('loadDocument', () => {
  beforeEach(() => {
    cache.purgeTemporaryFiles.mockClear();
    manipulator.ImageManipulator.manipulate.mockClear();
  });

  it('küçük görüntüyü yeniden boyutlandırmadan JPEG olarak kaydeder', async () => {
    manipulator.__setOriginal(1200, 1600);
    const doc = await loadDocument('/data/user/0/app/cache/paylasilan.png', 'share-intent', 42);

    expect(manipulator.ImageManipulator.manipulate).toHaveBeenCalledWith(
      'file:///data/user/0/app/cache/paylasilan.png'
    );
    expect(manipulator.__resizeCalls).toEqual([]);
    expect(manipulator.__refs[0].saveAsync).toHaveBeenCalledWith({ format: 'jpeg', compress: 1 });
    expect(doc).toEqual({
      uri: `${CACHE}/ImageManipulator/on-islem-1.jpg`,
      size: { width: 1200, height: 1600 },
      source: 'share-intent',
      loadedAt: 42,
    });
    expect(manipulator.__refs[0].release).toHaveBeenCalled();
  });

  it('büyük görüntüyü küçültür ve iki ara görüntüyü de bırakır', async () => {
    manipulator.__setOriginal(8000, 6000);
    const doc = await loadDocument('file:///data/kamera.jpg', 'camera', 1);

    expect(manipulator.__resizeCalls).toEqual([{ width: MAX_SIDE, height: 3072 }]);
    expect(doc.size).toEqual({ width: 4096, height: 3072 });
    expect(manipulator.__refs).toHaveLength(2);
    for (const ref of manipulator.__refs) expect(ref.release).toHaveBeenCalled();
  });

  it('önbellekte yalnız yeni dosyayı bırakarak temizlik yapar', async () => {
    manipulator.__setOriginal(100, 100);
    const doc = await loadDocument('file:///data/galeri.jpg', 'gallery', 1);
    expect(cache.purgeTemporaryFiles).toHaveBeenCalledTimes(1);
    expect(cache.purgeTemporaryFiles).toHaveBeenCalledWith([doc.uri]);
  });

  it('ön işleme başarısız olursa temizlik yapmaz', async () => {
    manipulator.__setOriginal(100, 100);
    manipulator.ImageManipulator.manipulate.mockImplementationOnce(() => ({
      renderAsync: async () => {
        throw new Error('çözülemedi');
      },
    }));
    await expect(loadDocument('file:///data/bozuk.heic', 'gallery')).rejects.toThrow('çözülemedi');
    expect(cache.purgeTemporaryFiles).not.toHaveBeenCalled();
  });
});
