import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  WORK_DIR_NAME,
  buildOutputFileName,
  createOutputFile,
  decidePurge,
  normalizePath,
  purgeTemporaryFiles,
} from '../cacheManager';

const CACHE = '/data/user/0/com.belgetemizleyici.app/cache';

type Kind = 'file' | 'dir';

interface MockFs {
  __setTree(paths: Record<string, Kind>): void;
  __paths(): string[];
}

// Bellek içi sahte dosya sistemi: gerçek expo-file-system gibi dizin URI'leri
// sonda `/` taşır, böylece normalizePath de sınanır.
jest.mock('expo-file-system', () => {
  const MOCK_CACHE = '/data/user/0/com.belgetemizleyici.app/cache';
  const entries = new Map<string, 'file' | 'dir'>();

  const toPath = (part: unknown): string =>
    typeof part === 'string'
      ? part.replace(/^file:\/*/, '/').replace(/\/$/, '')
      : (part as { path: string }).path;
  const join = (parts: unknown[]): string => parts.map(toPath).join('/').replace(/\/{2,}/g, '/');
  const parentOf = (path: string): string => path.slice(0, path.lastIndexOf('/'));

  class Entry {
    path: string;
    constructor(...parts: unknown[]) {
      this.path = join(parts);
    }
    get exists(): boolean {
      return entries.has(this.path);
    }
    delete(): void {
      if (!entries.has(this.path)) throw new Error(`yok: ${this.path}`);
      for (const p of [...entries.keys()]) {
        if (p === this.path || p.startsWith(`${this.path}/`)) entries.delete(p);
      }
    }
  }

  class File extends Entry {
    get uri(): string {
      return `file://${this.path}`;
    }
  }

  class Directory extends Entry {
    get uri(): string {
      return `file://${this.path}/`;
    }
    create(): void {
      let current = this.path;
      while (current.startsWith(MOCK_CACHE) && !entries.has(current)) {
        entries.set(current, 'dir');
        current = parentOf(current);
      }
    }
    list(): (Directory | File)[] {
      if (entries.get(this.path) !== 'dir') throw new Error(`dizin değil: ${this.path}`);
      return [...entries.entries()]
        .filter(([p]) => parentOf(p) === this.path)
        .map(([p, kind]) => (kind === 'dir' ? new Directory(p) : new File(p)));
    }
  }

  return {
    File,
    Directory,
    Paths: {
      get cache() {
        return new Directory(MOCK_CACHE);
      },
    },
    __setTree(paths: Record<string, 'file' | 'dir'>) {
      entries.clear();
      entries.set(MOCK_CACHE, 'dir');
      for (const [rel, kind] of Object.entries(paths)) entries.set(`${MOCK_CACHE}/${rel}`, kind);
    },
    __paths() {
      return [...entries.keys()].map((p) => p.slice(MOCK_CACHE.length)).sort();
    },
  };
});

const fs = jest.requireMock<MockFs>('expo-file-system');

describe('normalizePath', () => {
  it('file:// önekini, sondaki / işaretini ve yüzde kodlamasını çözer', () => {
    expect(normalizePath(`file://${CACHE}/ImagePicker/`)).toBe(`${CACHE}/ImagePicker`);
    expect(normalizePath(`file:${CACHE}/a.jpg`)).toBe(`${CACHE}/a.jpg`);
    expect(normalizePath(`${CACHE}/a.jpg`)).toBe(`${CACHE}/a.jpg`);
    expect(normalizePath(`file://${CACHE}/a%20b.jpg`)).toBe(`${CACHE}/a b.jpg`);
  });
});

describe('decidePurge', () => {
  const keep = [`file://${CACHE}/ImagePicker/yeni.jpg`];

  it('korunan dosyayı tutar', () => {
    expect(decidePurge(`${CACHE}/ImagePicker/yeni.jpg`, false, keep)).toBe('keep');
  });

  it('korunan dosyayı içeren klasörün içine girer', () => {
    expect(decidePurge(`file://${CACHE}/ImagePicker/`, true, keep)).toBe('descend');
  });

  it('adı yalnızca önek olarak eşleşen klasörü siler', () => {
    expect(decidePurge(`file://${CACHE}/Image/`, true, keep)).toBe('delete');
  });

  it('korunmayan dosyayı siler', () => {
    expect(decidePurge(`${CACHE}/ImagePicker/eski.jpg`, false, keep)).toBe('delete');
  });
});

describe('buildOutputFileName', () => {
  it('tarih-saat ve son ekle .jpg adı üretir', () => {
    expect(buildOutputFileName(new Date(2026, 11, 2, 14, 5, 9), 'k3x9qa')).toBe(
      'belge-20261202-140509-k3x9qa.jpg'
    );
  });
});

describe('createOutputFile', () => {
  beforeEach(() => fs.__setTree({}));

  it('çıktıyı önbellekteki çalışma klasörüne koyar', () => {
    const file = createOutputFile(new Date(2026, 11, 2, 14, 5, 9));
    expect(file.uri.startsWith(`file://${CACHE}/${WORK_DIR_NAME}/belge-20261202-140509-`)).toBe(true);
    expect(file.uri.endsWith('.jpg')).toBe(true);
    expect(fs.__paths()).toContain(`/${WORK_DIR_NAME}`);
  });
});

describe('purgeTemporaryFiles', () => {
  beforeEach(() =>
    fs.__setTree({
      ImagePicker: 'dir',
      'ImagePicker/eski.jpg': 'file',
      'ImagePicker/yeni.jpg': 'file',
      ImageManipulator: 'dir',
      'ImageManipulator/ara.jpg': 'file',
      [WORK_DIR_NAME]: 'dir',
      [`${WORK_DIR_NAME}/belge-20261201-090000-aaaaaa.jpg`]: 'file',
      'image_1764680000000.jpg': 'file',
    })
  );

  it('yeni yüklenen belge dışındaki her şeyi siler', () => {
    const result = purgeTemporaryFiles([`file://${CACHE}/ImagePicker/yeni.jpg`]);

    expect(fs.__paths()).toEqual(['', '/ImagePicker', '/ImagePicker/yeni.jpg']);
    expect(result).toEqual({ deleted: 4, failed: [] });
  });

  it('koruma listesi boşsa önbelleği tamamen boşaltır ama kökü bırakır', () => {
    const result = purgeTemporaryFiles();

    expect(fs.__paths()).toEqual(['']);
    expect(result.failed).toEqual([]);
  });
});
