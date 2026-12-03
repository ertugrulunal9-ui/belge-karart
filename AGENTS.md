# Proje Kuralları — Çevrimdışı Belge Temizleyici (Android MVP)

> Çelişki olursa bu bölümdeki proje kuralları, aşağıdaki Expo şablon notlarından önce gelir
> (ör. şablonun önerdiği Expo Router sabit yığında yok).

## Ürün Özeti
Kullanıcıların ehliyet, kredi kartı ve banka dekontu gibi hassas görsellerdeki kritik bilgileri kalıcı olarak silip bağlam filigranı ekleyerek 10 saniyede paylaşmasını sağlayan, tamamen çevrimdışı Android mobil uygulaması.

## Sabit Teknoloji Yığını (Değiştirme)
- Expo (CNG / Prebuild, Development Build) + TypeScript (strict mode)
- Tuval & Piksel İşleme: `@shopify/react-native-skia`
- Jestler: `react-native-gesture-handler`
- Ön İşleme: `expo-image-manipulator`
- Kamera: `expo-camera`
- Galeri Seçimi: `expo-image-picker` (Android Photo Picker, tam galeri izni isteme)
- Paylaşım Giriş/Çıkış: `expo-share-intent` + `expo-sharing`
- Dosya Sistemi: `expo-file-system`
- Test: `jest`

## Kırmızı Çizgiler (Kesin Yasaklar)
1. **Sıfır Ağ İzni:** Hiçbir analitik, telemetry, crash reporter, font CDN veya dış API ekleme. `plugins/withOfflineRelease.js` ile yalnızca `release` manifestinden `INTERNET` ve `ACCESS_NETWORK_STATE` izinlerini `tools:node="remove"` ile kaldır (debug/dev Metro bağlantısını bozma).
2. **Galeriye Sıfır Yazma:** Ham fotoğraf, ara dosya veya çıktı görselini asla `MediaStore` / `DCIM` / galeriye kaydetme. Tüm geçici dosyalar yalnızca `FileSystem.cacheDirectory` içinde tutulur.
3. **Gerçek Piksel Ezme:** Siyah karartma kutularını asla sadece UI katmanı veya yarı saydam boya olarak bırakma. Çıktı alırken `Skia.Surface.MakeOffscreen` üzerinde `#FF000000` ve `BlendMode.Src` ile alttaki pikselleri fiziksel olarak ez ve görüntüyü sıfırdan JPEG (kalite 88) kodla.
4. **Kapsam Dışına Çıkma:** v1'de OCR, PDF desteği, bulut senkronizasyonu, kullanıcı hesabı, ayarlar sayfası, dosya arşivi veya karmaşık fırça/renk paleti ekleme.
5. **Türkçe ve Erişilebilir Arayüz:** Tüm butonlarda kısa ve net Türkçe etiketler kullan (`Geri Al`, `Filigran Yok`, `Araç Kiralama`, `Otel`, `Ödeme Kanıtı`, `Doğrulama`, `+ Özel`, `Temizle ve Gönder`). Dokunma alanları en az 56 dp olmalı.

## Mimari ve Çalışma Disiplini
- Saf hesaplama mantığını (`coordinates.ts`, `watermarkLayout.ts`, `redactionEngine.ts`, `cacheManager.ts`) UI bileşenlerinden tamamen ayır (`src/core/`).
- Koordinat dönüşümlerini (`contain` ölçekli ekran dp değerinden ham piksele) ve EXIF başlık (`0xFF 0xE1`) yokluk kontrolünü birim testlerle doğrula.
- Her fazı tek tek uygula. Bir fazın testleri ve TypeScript derlemesi (`npx tsc --noEmit`) hatasız geçmeden sonraki faza geçme.
- Paylaşım penceresi açıldığı saniye geçici JPEG dosyasını silme (WhatsApp henüz okumamış olabilir). Temizliği uygulama açılışında ve yeni belge yüklendiğinde yap.

## Güncel durum (2026-12-02)
- **Faz 1 (İskelet & Güvenlik Temeli) bitti.**
- **Faz 2 (Saf çekirdek: koordinat + EXIF kontrolü) bitti.** `src/core/coordinates.ts`, `src/core/jpegMetadata.ts`.
- **Faz 3 (Filigran yerleşimi + karartma motoru) bitti.** `src/core/watermarkLayout.ts`, `src/core/redactionEngine.ts`.
- **Faz 4 (Görsel girişi + düzenleme ekranı) bitti, Faz 5'te cihazda doğrulandı.** Saf mantık: `src/core/editorState.ts`, `src/core/documentLoader.ts`. Arayüz: `App.tsx`, `src/screens/{HomeScreen,CameraScreen,EditorScreen}.tsx`, `src/ui/{ActionButton,WatermarkPicker}.tsx`.
- **Faz 5 (Sürüm sertleştirme + cihazda doğrulama) bitti.** Cihazda bulunan çökme (kendi paylaşım penceresinde kendini seçme) expo-sharing yamasıyla giderildi. 119 test geçiyor, `tsc` temiz. Her şey `faz-1-iskelet` dalında, commit edilmedi. İmzalı AAB, Play kaydı ve KVKK metni kapsam dışıydı.
- **Proje yeri:** `C:\Users\ertugrul\Desktop\Projeler\Belge temizleyici\belge-temizleyici` (eski uzun scratch yolundan taşındı; `.git` elle kopyalandı, `npm ci` yapıldı). Burada düz `npm test` çalışıyor.
- **Derleme (Windows uzun yol):** SDK'daki CMake 3.22.1'in Ninja 1.10.2'si Skia'nın uzun nesne yollarında `mkdir` hatası veriyor (LongPathsEnabled=1 olsa da). Çözüm: SDK'ya `cmake/3.31.6` kuruldu (Ninja 1.12.1, `sdkmanager "cmake/3.31.6"`, ~54 MB) ve `android/local.properties` içine `cmake.dir=C\:/Users/ertugrul/AppData/Local/Android/Sdk/cmake/3.31.6` yazıldı. **`expo prebuild` (--clean olmadan da) `local.properties`'i siler; her prebuild'den sonra bu satır yeniden yazılmalı.** `subst` ile kısa sürücü işe yaramadı (expo-modules-autolinking `realpath` ile gerçek yola döner). Geri alma: SDK Manager'dan CMake 3.31.6'yı kaldır, `cmake.dir` satırını sil.
- **Release izinleri doğrulandı** (`./gradlew :app:assembleRelease`, `aapt dump permissions app-release.apk`): sistem izni olarak yalnız `android.permission.CAMERA` (ek olarak AndroidX'in uygulamaya özel `…DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`'ı var; kullanıcıya sorulan bir izin değil). INTERNET ve ACCESS_NETWORK_STATE yok. Release APK Metro olmadan çalışıyor. Release şu an Expo şablonunun debug anahtarıyla imzalanıyor (yayın anahtarı yok).
- **ML Kit APK'dan çıkarıldı (release):** barkod (`expo-camera` eklentisi `barcodeScannerEnabled: false`) ve belge tarayıcı (`plugins/withoutDocumentScanner.js`). İkisi de ancak `package.json > expo.autolinking.android.buildFromSource: ["expo-camera"]` ile işler. Release APK'da ML Kit sınıfı, varlığı ve `MlKitInitProvider` yok; kamera ekranı açılıp kapanıyor. Debug APK'da ML Kit'i `expo-dev-launcher` getiriyor (yalnız debug, sorun değil).
- **MEmu'da (Android 9) uçtan uca denendi:**
  - Debug: Photo Picker izinsiz açıldı; EXIF yönü uygulandı (Orientation=6 → 800x1200 dik); çıktıda EXIF/GPS yok (`isExifFree`); kutu piksele birebir oturdu, içi siyah (kanal ≤ 6), dışı değişmedi; Geri Al ve filigranlar (hazır + özel, Türkçe harfler) çalıştı; "Karartma yok" onayı çıktı; paylaşım penceresi açıldı, kapatınca çıktı silinmedi; açılış temizliği önbelleği boşalttı; Galeri'den sıcak "Paylaş" yeni belge açtı ve eskisini sildi. Kamera ekranı açılıp kapandı (gizlilik için çekim yapılmadı).
  - Release: Galeri'den soğuk "Paylaş" doğrudan düzenleyiciyi açtı; kutu → filigran → Temizle ve Gönder paylaşım penceresini açtı; donanım geri tuşu düzenleyiciyi kapattı; kamera ekranı açılıp kapandı.
- **Giderilen çökme (Faz 5):** Paylaşım penceresinde uygulamanın kendisi ("Belge Temizleyici") listedeydi, Galeri'den bir kez paylaşınca İLK sıradaydı. Ona dokununca uygulama çöküyordu: pencere uygulamanın ikinci bir kopyasını açıyor, expo-share-intent kopya görev kökü olmadığı için intent'i yeniden başlatıyor (aynı SEND 4 kez), bu arada açılış temizliği az önce üretilen JPEG'i siliyor, kütüphanenin `getFileInfo`'su silinmiş dosyayı `onNewIntent` içinde korumasız okuyup `FileNotFoundException` ile uygulamayı düşürüyordu. Kullanıcı kararıyla (2026-12-02) `expo-sharing` yamalandı: paylaşım penceresine `Intent.EXTRA_EXCLUDE_COMPONENTS` ile uygulamanın kendi SEND hedefleri verilir. Release'te doğrulandı: pencerede artık yalnız Quick Share kaldı (MEmu'da tek hedef olduğu için Android 9 onu doğrudan açtı), uygulama başlatılmadı, çökme yok. Galeri'den uygulamaya "Paylaş" çalışmaya devam ediyor.
- **Diğer bulgular (kullanıcı kararı bekliyor):**
  - Sistem `Alert` düğmeleri ~54 dp (101 px), 56 dp kuralının biraz altında ("Karartma yok" onayı ve hata pencereleri).
  - expo-share-intent, sıcak yolda okunamayan bir URI gelirse uygulamayı düşürüyor (kütüphane hatası, giderilen çökmenin de parçasıydı; kendi kendine paylaşım kapandı ama başka bir uygulamadan okunamayan URI gelirse hâlâ olabilir). Soğuk yolda promise'i reddediyor, çökme yok.
  - Manifestte `allowBackup=true` (önbellek yedeklenmiyor ama sertleştirme için kapatılabilir).
  - Yalnız debug: dev-client "Tools" balonu Geri Al'ın sağ yarısını örtüyor; soğuk paylaşım önce DevLauncher'ı açıyor.
- **MEmu notları:** `screencap` boş dönüyor, ekran `uiautomator dump` ile okunur (açılır pencereler için `dumpsys window`). Git Bash'te adb yolları için `MSYS_NO_PATHCONV=1`. `am start` ile verilen SEND intent'inde EXTRA_STREAM izni geçmez; paylaşım testi gerçek Galeri "Paylaş"ıyla yapılmalı. Release APK debuggable değil, `run-as` çalışmaz.
- `PLAN.md` hâlâ yok. Faz kapsamları kullanıcı onayıyla kurallardan çıkarılıyor; sonraki fazlar için de önce PLAN.md istenmeli ya da kapsam kullanıcıya sorulmalı.
- Açık konular:
  - Alt kenar payı yaklaşık: Android kenardan kenara çiziliyor (`edgeToEdgeEnabled=true`), `react-native-safe-area-context` sabit yığında yok. Üstte `StatusBar.currentHeight`, altta sabit 48 dp boşluk var. Hareketli gezinmeli telefonlarda alt boşluk gereğinden büyük olabilir; kesin çözüm o paketi eklemek (kullanıcı kararı).
  - Büyük görselde (4096 px'e kadar) her kutudan sonra tam çözünürlüklü önizleme yeniden çiziliyor; MEmu'da 1200x800 ile hızlıydı, gerçek telefonda büyük fotoğrafla bakılmadı.
  - "Dosyalar" uygulamasından `primary:` (ExternalStorageDocument) yoluyla paylaşılan görselde expo-share-intent önbelleğe kopyalamak yerine dış depolama yolu veriyor; depolama izni bilerek kapalı olduğu için bu durumda "Görsel açılamadı" çıkar. Galeri ve WhatsApp paylaşımları (content:// → önbelleğe kopya) bundan etkilenmez.
  - WhatsApp'a gerçek gönderim denenmedi (MEmu'da WhatsApp yok).

## Kararlar
- Sürümler: Expo SDK 58.1, React Native 0.88.1, TypeScript 6.0, Jest 30.5 + jest-expo 58.
- `expo-share-intent` 9.x (SDK 58 eşi): `scheme: 'belgetemizleyici'` zorunlu, yalnız `ACTION_SEND` + `image/*`, `disableIOS: true`. Paylaşım ALMA yalnız bununla; `expo-sharing` yalnız dışa paylaşım, alma eklentisi bilerek kapalı.
- Android paket adı `com.belgetemizleyici.app` geçici; Play'e çıkmadan kesinleştir.
- `expo-dev-client` eklendi (Development Build).
- Dosya sistemi: SDK 58'in yeni API'si (`File` / `Directory` / `Paths.cache`). Kuraldaki `FileSystem.cacheDirectory` = `Paths.cache`; eski API yalnız `expo-file-system/legacy` altında.
- `cacheManager.purgeTemporaryFiles(keepUris)` önbelleğin TAMAMINI tarar; çünkü expo-image-picker (`ImagePicker/`), expo-image-manipulator (`ImageManipulator/`), expo-camera (`Camera/`) ham görüntüyü önbelleğe bırakıyor, expo-share-intent doğrudan önbellek köküne kopyalıyor. O an kullanılan dosya `keepUris` ile korunur.
- Fazla izinler `android.blockedPermissions` ile tüm varyantlardan kaldırıldı (kullanıcı onayı, 2026-12-02): `RECORD_AUDIO`, `READ/WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW`, `VIBRATE`. Beklenen release izni yalnız `CAMERA`. Galeri seçimi `launchImageLibraryAsync` (Photo Picker) ile izinsiz yapılır; `requestMediaLibraryPermissionsAsync` çağrılmaz.
- `app.json` kaldırıldı; tek yapılandırma `app.config.ts`.
- TypeScript 6 `@types` paketlerini otomatik yüklemediği için testlerde `describe/it/expect/jest`, `@jest/globals`'tan import edilir. Node API'si (`fs`) kullanan testlerin başına `/// <reference types="node" />` konur (`@types/node` jest üzerinden geliyor).
- Koordinatlar: Görüntü `contain` ile yerleşir; dp → ham piksel `(dp - offset) / scale`. PixelRatio hesaba girmez (Skia ve jestler aynı dp biriminde). Karartma kutusu görüntü sınırına kırpılır ve DIŞA yuvarlanır (sol/üst `floor`, sağ/alt `ceil`), böylece kenarda açık piksel kalmaz. Görüntüyle kesişmeyen ya da sıfır alanlı kutu `null` döner. Ham piksel = ön işleme (EXIF yönü uygulanmış) sonrası boyut.
- EXIF kontrolü `src/core/jpegMetadata.ts` içinde (kural listesindeki dosyalara ek, saf modül). `isExifFree(bytes)` ham bayt araması değil, segment yapısını yürür; herhangi bir APP1 (EXIF veya XMP) varsa, dosya okunamıyorsa ya da EOI'den sonra veri varsa `false` döner. Faz 3'te dışa aktarılan her JPEG paylaşımdan önce bununla denetlenmeli.
- Test örnekleri `src/core/__tests__/fixtures/*.jpg`: Pillow ile üretilmiş 24x16 gürültü (baseline, progressive, restart-markers, with-exif).
- **Karartma rengi (Kırmızı çizgi 3):** Kuraldaki `#FF000000` Android ARGB yazımıdır. Skia'ya METİN olarak `'#FF000000'` verilirse CSS gibi #RRGGBBAA okunur ve **tamamen saydam** olur (denendi: piksel [0,0,0,0]). Motor sayı kullanır: `Skia.Color(0xff000000)` → [0,0,0,255]. Bunu metne çevirmek testleri kırar (bilerek).
- Yüzey: `Skia.Surface.MakeOffscreen`; null dönerse (GPU bağlamı yok) `Skia.Surface.Make` (CPU raster) yedeği. İkisi de ekran dışı, pikseller aynı şekilde ezilir. Kullanıcı isterse yedek kaldırılabilir.
- Çizim sırası: beyaz zemin (saydam PNG'ler için) → kaynak → filigran → kutular (`BlendMode.Src`, kenar yumuşatma kapalı). Kutular en son, filigran kutunun üstüne binmez.
- Kapalı başarısızlık: tamsayı olmayan ya da görüntü dışına taşan kutu, kaynak boyutunun kayıtlı boyuttan farklı olması, filigran istenip yazı tipinin olmaması, çıktının `isExifFree` denetimini geçmemesi → hata fırlatılır, hiçbir dosya yazılmaz.
- Filigran metni: hazır bağlamda `<etiket> için · gg.aa.yyyy` (ör. `Araç Kiralama için · 02.12.2026`), özel metinde `<metin> · gg.aa.yyyy` (en fazla 40 karakter, kontrol karakterleri temizlenir). -30° çapraz, tuğla düzeninde tekrarlı, %45 opak gri (`0x73808080`), yazı boyutu kısa kenarın %4,5'i (12–160 px). Bu metin ve görünüm kurallarda yoktu, Faz 3'te seçildi.
- Yazı tipi: motor `SkFont` alır ve boyutunu kendisi ayarlar. Uygulamada sistem yazı tipi kullanılıyor (`EditorScreen`: `matchFont({ fontFamily: 'sans-serif', fontWeight: 'bold' })`, internet gerekmez). Testlerde CanvasKit'in gömülü varsayılan yazı tipi kullanılıyor; Türkçe harfleri kapsıyor.
- Ekran geçişi: Expo Router sabit yığında olmadığı için yok; `App.tsx` içinde basit durum (`home` / `camera` / `editor`). Donanım geri tuşu kamerada ana ekrana, düzenleyicide kapatmaya gider.
- Ön işleme (`documentLoader.ts`): kamera, galeri ve paylaşımdan gelen her görsel expo-image-manipulator ile yeniden çözülür, uzun kenarı en fazla 4096 px'e indirilir (oran korunur) ve JPEG `compress: 1` ile önbelleğe yazılır. Ham piksel koordinatları bu dosyanın boyutudur. Ardından önbellekte yalnız bu dosya bırakılır (yeni belgede temizlik kuralı).
- Açılış temizliği `useShareIntent` bağlanmadan ÖNCE yapılır: expo-share-intent paylaşılan dosyayı ancak JS `getShareIntent` çağırınca önbelleğe kopyalıyor, önce temizlemek bu dosyayı korur. Düzenleyiciyi kapatmak ve paylaşım penceresi dosya silmez.
- Önizleme, dışa aktarımı yapan motorun kendisiyle (`renderRedacted`) aynı ön işlenmiş dosyadan çizilir: ekranda görülen piksel = gönderilen piksel. Sürükleme sırasındaki yarı saydam kutu yalnız taslaktır; parmak kalkınca kutu motorla gerçek siyaha basılır.
- Hiç kutu yokken "Temizle ve Gönder" önce "Karartma yok … Yine de gönderilsin mi?" diye sorar.
- Geri Al: kutu ekleme ve filigran değişikliği aynı geçmişte (en fazla 50 adım). `editorState.ts` alt ajanla yazıldı, ana oturumda okunup testlerle doğrulandı.
- Ek düğme ve metinler (kurallardaki listeye ek): `Fotoğraf Çek`, `Galeriden Seç`, `Çek`, `Vazgeç`, `İzin Ver`, `Kapat`, `Tamam`. Tüm düğme ve çipler en az 56 dp (`MIN_TOUCH`).
- ML Kit (Faz 5, kullanıcı onayı): `expo-camera` kaynaktan derlenir (`package.json > expo.autolinking.android.buildFromSource`), barkod ve belge tarayıcı gradle özellikleri `false` (`expo.camera.barcode-scanner-enabled`, `expo.camera.document-scanner-enabled`). expo-camera bu sınıfları çalışma anında `Class.forName` ile denetliyor; kaldırılmaları kamerayı bozmuyor (release'te denendi).
- expo-sharing yaması (Faz 5, kullanıcı onayı 2026-12-02): `patches/expo-sharing+58.0.24.patch`, `patch-package` (geliştirme bağımlılığı) ve `postinstall: patch-package` ile her `npm install`/`npm ci`'da uygulanır. expo-sharing hazır AAR ile geldiği için yama ancak `buildFromSource` listesinde `expo-sharing` varken APK'ya girer. **expo-sharing sürümü değişirse** yama dosya adı/sürümü uyuşmaz: `npx patch-package` hata verirse `SharingModule.kt`'yi yeniden düzenleyip `npx patch-package expo-sharing` ile yamayı yeniden üret ve paylaşım penceresinde uygulamanın görünmediğini cihazda kontrol et.
- Release derlemesi mimarileri: `./gradlew :app:assembleRelease` dört mimariyi (arm/x86) birlikte derler, APK ~124 MB, ~14 dk. Emülatör denemesi için `-PreactNativeArchitectures=x86_64` yeter (~38 MB). Play'e AAB gideceği için mağaza boyutu mimari başına bölünür.
- Skia testleri: dosya başında `@jest-environment @shopify/react-native-skia/jestEnv.js` ve `import '@shopify/react-native-skia/jestSetup.js'`. `package.json` jest ayarında `@shopify/react-native-skia` dönüştürülen paketlere eklendi (Skia belgesindeki gereklilik).

---

# Expo şablon notları

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
