# Belge Karart

Kimlik, ehliyet, kredi kartı, banka dekontu ve PDF belgelerindeki hassas bilgileri cihaz içinde kalıcı siyah bantla ezen, tarihli çapraz bağlam filigranı ekleyip 10 saniyede paylaşmaya yarayan **%100 çevrimdışı** Android uygulaması.

- **Paket adı:** `dev.ertugrul.belgekarart`
- **Gizlilik Politikası:** https://ertugrulunal9-ui.github.io/gizlilik/belge-karart/
- **Lisans:** GNU GPLv3 ([LICENSE](LICENSE))

> **Marka notu:** Kaynak kod GNU GPLv3 lisanslıdır; **Belge Karart** adı ve uygulama ikonu geliştiriciye (Ertuğrul Ünal) aittir ve izinsiz marka/taklit amaçlı kullanılamaz.

---

## Doğrulanabilir Gizlilik ve Güvenlik Garantileri

- **Yayın sürümünde sıfır ağ izni:** [withOfflineRelease.js](plugins/withOfflineRelease.js) release manifestinden `android.permission.INTERNET` ve `android.permission.ACCESS_NETWORK_STATE` izinlerini `tools:node="remove"` ile kaldırır. Release derlemesinde yalnızca `CAMERA` izni bulunur; analitik, reklam, hesap veya takip SDK'sı yoktur.
- **Gerçek piksel ezme (geri döndürülemez):** [redactionEngine.ts](src/core/redactionEngine.ts) karartma kutularını `Skia.Surface.MakeOffscreen` üzerinde opak siyah (`0xff000000`, `BlendMode.Src`, kenar yumuşatma kapalı) ile çizip görüntüyü sıfırdan JPEG (kalite 88) kodlar. Yarı saydam boya veya bulanıklaştırma kullanılmaz.
- **Yapısal EXIF / XMP doğrulaması:** [jpegMetadata.ts](src/core/jpegMetadata.ts) paylaşılan her çıktının JPEG segment yapısını yürür; `APP1` (EXIF/XMP) veya `EOI` sonrası veri taşıyan hiçbir dosya dışarı verilmez.
- **Galeriye ve buluta sıfır yazma:** [cacheManager.ts](src/core/cacheManager.ts) yalnızca uygulamanın önbellek klasöründe (`Paths.cache`) çalışır; `MediaStore` / `DCIM` / galeriye yazmaz, Google Fotoğraflar yedeğine girmez (`allowBackup: false`). Geçici dosyalar açılışta ve her yeni belgede otomatik temizlenir.
- **Çevrimdışı PDF desteği:** [modules/pdf-tools/](modules/pdf-tools/android/src/main/java/dev/ertugrul/belgekarart/pdftools/PdfToolsModule.kt) harici PDF/OCR kütüphanesi eklemeden Android yerleşik `PdfRenderer` ve sistem belge seçicisi (`ACTION_OPEN_DOCUMENT`) ile çalışır; çıktı düzleştirilmiş JPEG olduğundan siyah bant altında gizli kopyalanabilir PDF metin katmanı kalmaz.
- **Çift kontrastlı tarihli filigran:** [watermarkLayout.ts](src/core/watermarkLayout.ts) hem beyaz kimliklerde hem koyu mod banka dekontlarında okunabilen 2 geçişli (`Stroke` + `Fill`) çapraz filigran üretir (`Kira / Emlak`, `Araç Kiralama`, `Ödeme Kanıtı`, `Doğrulama`, `+ Özel`).

---

## Proje Yapısı

```text
├── App.tsx                  # Ekran akışı, Paylaş menüsü (image/* + application/pdf), açılış temizliği
├── app.config.ts            # Expo yapılandırması, izin kısıtları ve özel eklentiler
├── src/
│   ├── core/                # Saf iş mantığı: piksel motoru, EXIF denetimi, koordinatlar, PDF yükleyici, Jest testleri
│   ├── screens/             # HomeScreen, CameraScreen, PdfPagePickerScreen, EditorScreen
│   ├── types/               # Ortak belge ve filigran tipleri
│   └── ui/                  # Tasarım sistemi tokenları, Skia vektör ikonları, erişilebilir UI bileşenleri
├── modules/pdf-tools/       # Yerel Android PdfRenderer + SAF Expo modülü
├── plugins/                 # Offline release manifesti, ML Kit çıkarma, yayın imzası eklentileri
├── patches/                 # expo-share-intent (content:// akışı) ve expo-sharing (kendi hedefini gizleme) yamaları
└── docs/                    # Gizlilik politikası, GitHub Pages HTML ve Play Veri Güvenliği notları
```

---

## Geliştirme ve Doğrulama

```bash
npm ci
npm run typecheck
npm test
npx expo prebuild --platform android
```

Release APK / AAB üretmek için `android/` klasörü içinde:

```bash
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
./gradlew :app:bundleRelease
```

> Yayın imzası (`plugins/withReleaseSigning.js`) depo dışındaki `~/.gradle/gradle.properties` içinden okunur (`BELGE_UPLOAD_*`). Hiçbir anahtar veya parola depoda bulunmaz.

---

## English Summary

**Belge Karart** (`dev.ertugrul.belgekarart`) is a 100% offline Android utility built with Expo, React Native, and Skia for permanently redacting sensitive areas on IDs, cards, bank receipts, and PDFs before sharing. Release builds strip `INTERNET` and `ACCESS_NETWORK_STATE`, never write to the device gallery, verify EXIF/XMP removal structurally, and flatten every output into a freshly encoded JPEG with an optional dual-contrast dated watermark.
