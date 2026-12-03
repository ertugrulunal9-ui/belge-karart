/**
 * Geçici dosya yönetimi (Kırmızı çizgi 2: galeriye sıfır yazma).
 *
 * - Uygulamanın ürettiği her dosya önbellek klasöründe (Paths.cache) durur;
 *   MediaStore / DCIM / galeriye hiçbir şey yazılmaz.
 * - Kütüphaneler ham fotoğrafları da önbelleğe bırakır: expo-image-picker
 *   `ImagePicker/`, expo-image-manipulator `ImageManipulator/`, expo-camera
 *   `Camera/`, expo-share-intent ise doğrudan önbellek köküne kopyalar.
 *   Bu yüzden temizlik tek bir alt klasörü değil, önbelleğin tamamını tarar.
 * - Paylaşım penceresi açılınca çıktı SİLİNMEZ (alıcı uygulama dosyayı henüz
 *   okumamış olabilir). Temizlik yalnızca uygulama açılışında ve yeni belge
 *   yüklendiğinde `purgeTemporaryFiles` ile yapılır; o an kullanılan dosya
 *   `keepUris` ile korunur.
 */
import { Directory, File, Paths } from 'expo-file-system';

/** Uygulamanın kendi çıktılarının durduğu alt klasör (önbellek kökünün altında). */
export const WORK_DIR_NAME = 'belge-temizleyici';

const OUTPUT_PREFIX = 'belge';
const OUTPUT_EXTENSION = 'jpg';

export type PurgeDecision = 'keep' | 'descend' | 'delete';

export interface PurgeResult {
  deleted: number;
  failed: string[];
}

/**
 * `file:///a/b/`, `file:/a/b` ve `/a/b` biçimlerini karşılaştırılabilir tek
 * bir mutlak yola indirger (kodlanmış karakterleri çözer, sondaki `/`'ı atar).
 */
export function normalizePath(uri: string): string {
  let path = uri.replace(/^file:\/*/, '/');
  try {
    path = decodeURIComponent(path);
  } catch {
    // Geçersiz yüzde kodlaması: yolu olduğu gibi kullan.
  }
  path = path.replace(/\/{2,}/g, '/');
  return path.length > 1 ? path.replace(/\/$/, '') : path;
}

/**
 * Önbellekteki bir girdiye ne yapılacağını belirler.
 * - keep: korunacak dosyanın kendisi
 * - descend: korunacak bir dosyayı içeren klasör; içine girilip ayrı ayrı bakılır
 * - delete: silinir
 */
export function decidePurge(
  entryUri: string,
  isDirectory: boolean,
  keepUris: readonly string[]
): PurgeDecision {
  const entry = normalizePath(entryUri);
  for (const keepUri of keepUris) {
    const keep = normalizePath(keepUri);
    if (keep === entry) return 'keep';
    if (isDirectory && keep.startsWith(`${entry}/`)) return 'descend';
  }
  return 'delete';
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Örnek: `belge-20261202-140509-k3x9qa.jpg` (yerel saat). */
export function buildOutputFileName(now: Date, suffix: string): string {
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${OUTPUT_PREFIX}-${date}-${time}-${suffix}.${OUTPUT_EXTENSION}`;
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8).padEnd(6, '0');
}

/** Çalışma klasörünü (yoksa) oluşturur ve döndürür. */
export function getWorkDir(): Directory {
  const dir = new Directory(Paths.cache, WORK_DIR_NAME);
  dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/**
 * Yeni bir çıktı dosyası referansı döndürür. Dosya henüz oluşturulmaz;
 * JPEG baytlarını kodlayan adım yazar.
 */
export function createOutputFile(now: Date = new Date()): File {
  return new File(getWorkDir(), buildOutputFileName(now, randomSuffix()));
}

function purgeDirectory(dir: Directory, keepUris: readonly string[], result: PurgeResult): void {
  let entries: (Directory | File)[];
  try {
    entries = dir.list();
  } catch {
    result.failed.push(dir.uri);
    return;
  }

  for (const entry of entries) {
    const isDirectory = entry instanceof Directory;
    const decision = decidePurge(entry.uri, isDirectory, keepUris);
    if (decision === 'keep') continue;
    if (decision === 'descend') {
      purgeDirectory(entry as Directory, keepUris, result);
      continue;
    }
    try {
      entry.delete();
      result.deleted += 1;
    } catch {
      result.failed.push(entry.uri);
    }
  }
}

/**
 * Önbellek klasörünün içini boşaltır; `keepUris` içindeki dosyalara dokunmaz.
 * Önbellek kökünün kendisi silinmez. Hata fırlatmaz, silinemeyenleri raporlar.
 */
export function purgeTemporaryFiles(keepUris: readonly string[] = []): PurgeResult {
  const result: PurgeResult = { deleted: 0, failed: [] };
  purgeDirectory(Paths.cache, keepUris, result);
  return result;
}
