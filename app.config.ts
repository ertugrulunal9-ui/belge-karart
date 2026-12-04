import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Belge Temizleyici',
  slug: 'belge-temizleyici',
  version: '1.0.0',
  // expo-share-intent bir scheme olmadan prebuild'i durdurur.
  scheme: 'belgetemizleyici',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    supportsTablet: true,
  },
  android: {
    // Kesin (2026-12-04, kullanıcı kararı). Play'e yüklendikten sonra değiştirilemez.
    package: 'dev.ertugrul.belgetemizleyici',
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // Hassas belge uygulaması: uygulama verisi hiçbir zaman Google yedeğine/geri yüklemeye girmez.
    allowBackup: false,
    // Şablonun ve kütüphanelerin eklediği, uygulamanın kullanmadığı izinler
    // (tools:node="remove" ile tüm varyantlardan düşer). CAMERA kalır.
    // - RECORD_AUDIO: expo-camera varsayılanı; yalnız fotoğraf çekiyoruz.
    // - READ/WRITE_EXTERNAL_STORAGE: Android 12 ve altında geniş depolama erişimi.
    //   Galeri seçimi Photo Picker ile izinsiz çalışır (launchImageLibraryAsync).
    // - SYSTEM_ALERT_WINDOW, VIBRATE: şablondan geliyor, kullanılmıyor.
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
    ],
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    // Galeri/WhatsApp "Paylaş" menüsünden tek görsel alma: ACTION_SEND + image/*.
    // Paylaşım ALMA yalnızca bu eklentiyle yapılır; expo-sharing sadece dışa paylaşım
    // için kullanılır, onun alma eklentisi bilerek eklenmedi (çift intent filter olmasın).
    [
      'expo-share-intent',
      {
        androidIntentFilters: ['image/*'],
        // androidMultiIntentFilters bilerek yok: boş dizi bile mimeType'sız bir
        // SEND_MULTIPLE filtresi üretir. Yalnız tek görsel (ACTION_SEND) alınır.
        disableIOS: true,
      },
    ],
    // Barkod tarayıcı (Google ML Kit) kullanılmıyor; APK'ya girmesin. Android'de ancak
    // expo-camera kaynaktan derlenince işler: package.json > expo.autolinking.android.buildFromSource.
    ['expo-camera', { barcodeScannerEnabled: false }],
    // Aynı nedenle ML Kit belge tarayıcısı da çıkarılır (eklenti ayarı yok, gradle özelliği).
    './plugins/withoutDocumentScanner.js',
    // Release manifestinden INTERNET ve ACCESS_NETWORK_STATE'i kaldırır (debug'a dokunmaz).
    './plugins/withOfflineRelease.js',
    // Release'i BELGE_UPLOAD_* Gradle özellikleriyle yayın anahtarına imzalatır (yoksa debug imzası + uyarı).
    './plugins/withReleaseSigning.js',
  ],
});
