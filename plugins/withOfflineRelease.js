// Kırmızı çizgi 1: release derlemesinde ağ izni olmayacak.
//
// android/app/src/release/AndroidManifest.xml dosyasına izinleri
// tools:node="remove" ile yazar. Gradle manifest birleştirmesinde build-type
// manifesti ana manifestten ve kütüphanelerden (ör. expo-file-system INTERNET
// ekliyor) önceliklidir; bu yüzden izin release çıktısından tamamen düşer.
// debug manifestine dokunulmaz, Metro bağlantısı çalışmaya devam eder.
//
// Bilerek try/catch yok: bu adım başarısız olursa prebuild da başarısız olmalı.
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withDangerousMod } = require('expo/config-plugins');

const REMOVED_PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
];

const ANDROID_NS = 'http://schemas.android.com/apk/res/android';
const TOOLS_NS = 'http://schemas.android.com/tools';

async function applyOfflineReleaseManifest(manifestPath) {
  const { readAndroidManifestAsync, writeAndroidManifestAsync } = AndroidConfig.Manifest;

  // Şablon ileride bir release manifesti getirirse içeriğini koru, üzerine ekle.
  const androidManifest = fs.existsSync(manifestPath)
    ? await readAndroidManifestAsync(manifestPath)
    : { manifest: { $: { 'xmlns:android': ANDROID_NS } } };

  const root = androidManifest.manifest;
  root.$ = { ...root.$, 'xmlns:tools': TOOLS_NS };

  const kept = (root['uses-permission'] ?? []).filter(
    (item) => !REMOVED_PERMISSIONS.includes(item.$?.['android:name'])
  );
  root['uses-permission'] = [
    ...kept,
    ...REMOVED_PERMISSIONS.map((name) => ({
      $: { 'android:name': name, 'tools:node': 'remove' },
    })),
  ];

  await fs.promises.mkdir(path.dirname(manifestPath), { recursive: true });
  await writeAndroidManifestAsync(manifestPath, androidManifest);
}

const withOfflineRelease = (config) =>
  withDangerousMod(config, [
    'android',
    async (config) => {
      const manifestPath = path.join(
        config.modRequest.platformProjectRoot,
        'app',
        'src',
        'release',
        'AndroidManifest.xml'
      );
      await applyOfflineReleaseManifest(manifestPath);
      return config;
    },
  ]);

module.exports = withOfflineRelease;
