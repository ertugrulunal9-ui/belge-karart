// Kırmızı çizgi 1 ve 4: Google ML Kit belge tarayıcısı APK'ya girmesin.
//
// expo-camera, belge tarayıcıyı (play-services-mlkit-document-scanner) varsayılan olarak
// ekliyor; bu kütüphane açılışta çalışan bir ML Kit başlatıcısı (MlKitInitProvider) da
// getiriyor. Uygulama belge tarayıcı kullanmıyor (v1'de OCR/tarayıcı yok). expo-camera'nın
// kendi eklentisi yalnız barkod için ayar sunuyor; belge tarayıcı için build.gradle'ın
// okuduğu gradle özelliğini burada yazıyoruz. expo-camera Kotlin kodu iki kütüphanenin
// varlığını çalışma anında Class.forName ile denetliyor.
//
// Android'de yalnız expo-camera kaynaktan derlenince işler:
// package.json > expo.autolinking.android.buildFromSource.
const { AndroidConfig, withGradleProperties } = require('expo/config-plugins');

const DOCUMENT_SCANNER_KEY = 'expo.camera.document-scanner-enabled';

module.exports = function withoutDocumentScanner(config) {
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = AndroidConfig.BuildProperties.updateAndroidBuildProperty(
      cfg.modResults,
      DOCUMENT_SCANNER_KEY,
      'false'
    );
    return cfg;
  });
};
