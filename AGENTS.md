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

## Kurallar ve tuzaklar (derleme / emülatör)
- **Proje yeri:** `C:\Users\ertugrul\Desktop\Projeler\Belge temizleyici\belge-temizleyici` (eski uzun scratch yolundan taşındı; `.git` elle kopyalandı, `npm ci` yapıldı). Burada düz `npm test` çalışıyor.
- **Faz kapsamı:** `PLAN.md` yok. Faz kapsamları kullanıcı onayıyla kurallardan çıkarılır; yeni faza başlamadan kapsam kullanıcıya sorulmalı (ya da PLAN.md istenmeli).
- **Derleme (Windows uzun yol):** SDK'daki CMake 3.22.1'in Ninja 1.10.2'si Skia'nın uzun nesne yollarında `mkdir` hatası veriyor (LongPathsEnabled=1 olsa da). Çözüm: SDK'ya `cmake/3.31.6` kuruldu (Ninja 1.12.1, `sdkmanager "cmake/3.31.6"`, ~54 MB) ve `android/local.properties` içine `cmake.dir=C\:/Users/ertugrul/AppData/Local/Android/Sdk/cmake/3.31.6` yazıldı. **`expo prebuild` (--clean olmadan da) `android/`'i silip yeniden üretir ve `local.properties`'i siler; prebuild'den önce dosyayı yedekle, sonra geri koy.** `subst` ile kısa sürücü işe yaramadı (expo-modules-autolinking `realpath` ile gerçek yola döner). Geri alma: SDK Manager'dan CMake 3.31.6'yı kaldır, `cmake.dir` satırını sil.
- **ReadOnly klasör tuzağı (2026-12-03):** `npm ci` / `expo prebuild` ile node'un açtığı klasörlerin çoğu Windows ReadOnly özniteliği taşıyor. Gradle bunları silemiyor ve derleme `Unable to delete directory … node_modules\…\build\…` hatasıyla düşüyor. Dosya kilidi sanılmasın. Çözüm: derlemeden önce yalnız klasörlerden özniteliği kaldır: `foreach ($s in 'node_modules','android') { Get-ChildItem $s -Directory -Recurse -Force | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReadOnly } | ForEach-Object { $_.Attributes = $_.Attributes -band (-bnot [IO.FileAttributes]::ReadOnly) } }`. Her `npm ci`/`npm install`/prebuild'den sonra yeniden gerekebilir.
- **Release denetimi:** `./gradlew :app:assembleRelease -PreactNativeArchitectures=x86_64` (~5 dk, ~38 MB), sonra `aapt dump permissions app-release.apk` → sistem izni yalnız `android.permission.CAMERA` olmalı (ek olarak AndroidX'in uygulamaya özel `…DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`'ı var; kullanıcıya sorulmaz). INTERNET / ACCESS_NETWORK_STATE olmamalı. `aapt dump xmltree … AndroidManifest.xml` içinde `allowBackup=0x0`. Release şu an Expo şablonunun debug anahtarıyla imzalanıyor (yayın anahtarı yok). Release APK'da ML Kit sınıfı/varlığı ve `MlKitInitProvider` yok.
- **MEmu notları:** adb `127.0.0.1:21503` (`adb connect`). Android 9, x86_64, yoğunluk 300 → 1 dp = 1,875 px (56 dp = 105 px). Gezinme çubuğu penceresi yok (alt pay 0). Emülatör saati gerçek saatin 5 saat ilerisinde (CST). `screencap` boş dönüyor; ekran `uiautomator dump` ile okunur (açılır pencereler için `dumpsys window | mCurrentFocus`). Git Bash'te adb yolları için `MSYS_NO_PATHCONV=1`. `am start` ile verilen SEND intent'inde EXTRA_STREAM okuma izni geçmez (`--grant-read-uri-permission` ile de geçmez: SecurityException); başarılı paylaşım testi gerçek Galeri "Paylaş"ıyla yapılmalı. Bu kısıt, okunamayan URI testi için işe yarar: `adb shell am start -n com.belgetemizleyici.app/.MainActivity -a android.intent.action.SEND -t image/jpeg --eu android.intent.extra.STREAM content://com.belgetemizleyici.app.SharingFileProvider/cached_expo_files/yok.jpg`. Galeri (`com.android.gallery3d`) fotoğrafta araç çubuğunu birkaç saniyede gizler ve yatay moda dönebilir; dokunuş koordinatını her seferinde `uiautomator dump`'tan oku. Release APK debuggable değil, `run-as` çalışmaz. Test görseli: `/sdcard/Pictures/test-kimlik-rot6.jpg` (media id 35).

## Güncel durum
- **Tarih:** 2026-12-03
- **Son yapılan:**
  1. Faz 1–5 yerel commit edildi: `22ec416` (`faz-1-iskelet` dalı, push yok).
  2. **Faz 6 (yayın öncesi sertleştirme)** kullanıcı onayıyla 4 iş, orkestra modunda alt ajanlarla yapıldı ve ana oturumda denetlendi:
     - expo-share-intent çökme yaması (`patches/expo-share-intent+9.0.0.patch`).
     - Kendi onay penceresi `src/ui/MessageDialog.tsx`; `App.tsx`, `CameraScreen`, `EditorScreen`'deki 8 `Alert.alert` kaldırıldı.
     - `allowBackup: false` (`app.config.ts`).
     - `react-native-safe-area-context` ile gerçek sistem çubuğu payları (`App.tsx` > `Frame`).
  3. `expo prebuild` yeniden yapıldı; `cmake.dir` geri yazıldı; ReadOnly klasör tuzağı bulunup giderildi (yukarıda).
  4. Faz 6 yerel commit edildi: `066b2cf` (push yok). Windows PowerShell 5.1'de çift tırnaklı commit mesajı `-m` ile bölünüyor; mesajı dosyaya yazıp `git commit -F <dosya>` kullan.
- **Doğrulandı mı:**
  - `npx tsc --noEmit` temiz, `npm test` 7 suite / 119 test geçti.
  - Release x86_64 derlendi. `aapt` çıktısında sistem izni yalnız CAMERA, `allowBackup=0x0`.
  - MEmu (release):
    - Eski APK sıcak yolda okunamayan paylaşımda `FileNotFoundException` ile çöküyordu. Yeni APK'da çökme yok, "Görsel açılamadı / Paylaşılan dosya okunamadı" penceresi çıkıyor.
    - Soğuk yolda (FileNotFound ve SecurityException) aynı pencere çıkıyor, çökme yok. Eskiden sessizdi.
    - Pencere düğmeleri 105 px (56 dp). Geri tuşu pencereyi kapatıyor ve uygulamayı kapatmıyor.
    - "Karartma yok": geri ve Vazgeç göndermiyor, Gönder paylaşımı açıyor (Quick Share; uygulamanın kendisi listede yok).
    - Photo Picker izinsiz açıldı. Sıcak Galeri "Paylaş" düzenleyiciyi açtı.
    - Galeride uygulamanın yazdığı dosya yok.
    - Kenar payı: içerik durum çubuğunun altında; alt düğmeler kenardan 30–59 px yukarıda.
  - **Doğrulanmadı:**
    - Başarılı **soğuk** Galeri paylaşımı. Galeri arayüz otomasyonu 4 denemede tutmadı; aynı yamalı kod yolu sıcakta çalıştı.
    - Gezinme çubuklu gerçek telefonda alt pay.
    - TalkBack.
    - Kutu çizip gönderme bu turda yeniden denenmedi (Faz 5'te denendi).
- **Açık sorunlar:**
  - Yama ajanının bulguları (dokunulmadı, kullanıcı kararı):
    - `app.config.ts`'teki `androidMultiIntentFilters: []` manifestte mimeType'sız boş bir `SEND_MULTIPLE` filtresi üretiyor; "yalnız ACTION_SEND" kararıyla çelişiyor.
    - Kütüphane `openInputStream` akışını kapatmıyor.
    - Sıcak yolda dosya kopyası ana iş parçacığında (büyük dosyada ANR riski).
    - Yamadaki `Log.w` dosya yolunu logcat'e yazabilir (kütüphane zaten dosya adlarını Log.i ile yazıyor).
  - "Dosyalar" uygulamasından `primary:` yoluyla paylaşılan görselde "Görsel açılamadı" çıkar (depolama izni bilerek kapalı). Galeri ve WhatsApp etkilenmez.
  - Büyük görselde (4096 px'e kadar) her kutudan sonra tam çözünürlüklü önizleme yeniden çiziliyor; gerçek telefonda bakılmadı. WhatsApp'a gerçek gönderim denenmedi.
  - Yalnız debug: dev-client "Tools" balonu Geri Al'ın sağ yarısını örtüyor; soğuk paylaşım önce DevLauncher'ı açıyor.
  - Mağaza hazırlığı yok: yayın anahtarı yok, paket adı `com.belgetemizleyici.app` geçici, KVKK / gizlilik metni yok.
- **Sıradaki adım:**
  1. MEmu'da elle 10 saniyelik kontrol: uygulama kapalıyken Galeri → Paylaş → Belge Temizleyici → düzenleyici açılmalı.
  2. Gerçek telefonda: büyük fotoğrafla kutu çizme hızı, WhatsApp'a gönderim, gezinme çubuğunda alt pay.
  3. Faz 7 kapsamını kullanıcıya sor: boş `SEND_MULTIPLE` filtresini kaldırma + mağaza hazırlığı (yükleme anahtarı, kesin paket adı, KVKK metni, imzalı AAB).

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
- 2026-12-03: Faz 6 kapsamı kullanıcı onayıyla: expo-share-intent çökme yaması, kendi onay penceresi, `allowBackup: false`, react-native-safe-area-context.
- 2026-12-03: `react-native-safe-area-context` (~5.11.1) sabit yığına eklendi (kullanıcı onayı). `App.tsx` > `Frame`, `useSafeAreaInsets()` ile üst/alt payı verir; ek asgari alt pay yok (ekranların 16–24 dp iç dolgusu yeterli). Config eklentisi ve jest mock'u gerekmedi.
- 2026-12-03: Sistem `Alert` kullanılmaz. Tüm uyarı ve onaylar `src/ui/MessageDialog.tsx` (RN `Modal`, `statusBarTranslucent` + `navigationBarTranslucent`, düğmeler `ActionButton` ≥56 dp). Ekran `dialog` durumunu tutar; tek düğmesiz içerikte `Tamam` çıkar. Geri tuşu = iptal; "Karartma yok"da göndermez. Düzenleyicide görsel açılamazsa pencere düzenleyicide kalır, `Tamam`/geri ile düzenleyici kapanır.
- 2026-12-03: expo-share-intent yaması `patches/expo-share-intent+9.0.0.patch` (`postinstall: patch-package` ile uygulanır). Okunamayan URI hem sıcak hem soğuk yolda kütüphanenin `onError` olayına gider (`useShareIntent().error` → App.tsx "Görsel açılamadı"), uygulama çökmez. Kütüphane kaynaktan derleniyor; `buildFromSource` gerekmez. Yamayı yeniden üretirken: `npx patch-package expo-share-intent --exclude '^android.build.|^package.json$'` (yoksa ~180 KB derleme çıktısı yamaya girer; Git Bash'te ters bölü kullanma). Sürüm değişirse yeniden üret ve MEmu'da okunamayan URI testini tekrarla.
- 2026-12-03: `android.allowBackup: false` (`app.config.ts`): hassas belge uygulaması, veri hiçbir zaman Google yedeğine girmez.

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
