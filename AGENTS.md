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
- **ReadOnly klasör tuzağı (2026-12-03):** `npm ci` / `expo prebuild` ile node'un açtığı klasörlerin çoğu Windows ReadOnly özniteliği taşıyor. Gradle bunları silemiyor ve derleme `Unable to delete directory … node_modules\…\build\…` hatasıyla düşüyor. Dosya kilidi sanılmasın. Çözüm: derlemeden önce yalnız klasörlerden özniteliği kaldır: `foreach ($s in 'node_modules','android') { Get-ChildItem $s -Directory -Recurse -Force | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReadOnly } | ForEach-Object { $_.Attributes = $_.Attributes -band (-bnot [IO.FileAttributes]::ReadOnly) } }`. Her `npm ci`/`npm install`/prebuild'den sonra yeniden gerekebilir. Kotlin daemon'ı derleme sırasında da ReadOnly klasör açabiliyor (Faz 7'de `node_modules\expo-share-intent\android\build\kotlin\…`): ilk derleme bu hatayla düşerse özniteliği yeniden kaldırıp tekrar derle (ikinci derleme geçti).
- **Release denetimi:** `./gradlew :app:assembleRelease -PreactNativeArchitectures=x86_64` (~5 dk, ~38 MB), sonra `aapt dump permissions app-release.apk` → sistem izni yalnız `android.permission.CAMERA` olmalı (ek olarak AndroidX'in uygulamaya özel `…DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`'ı var; kullanıcıya sorulmaz). INTERNET / ACCESS_NETWORK_STATE olmamalı. `aapt dump xmltree … AndroidManifest.xml` içinde `allowBackup=0x0` ve uygulama etkinliğinde yalnız `SEND` + `image/*` (SEND_MULTIPLE yok). İmza `apksigner verify --print-certs` ile: yayın anahtarı tanımlı değilse `CN=Android Debug` olur ve derleme günlüğünde `UYARI: yayın anahtarı yok` satırı çıkar. Release APK'da ML Kit sınıfı/varlığı ve `MlKitInitProvider` yok.
- **Yayın anahtarı (kullanıcı kendisi yapar, Claude parolayı görmez):** `plugins/withReleaseSigning.js`, release'i dört Gradle özelliğiyle imzalar: `BELGE_UPLOAD_STORE_FILE`, `BELGE_UPLOAD_STORE_PASSWORD`, `BELGE_UPLOAD_KEY_ALIAS`, `BELGE_UPLOAD_KEY_PASSWORD`. Biri eksikse debug imzası kullanılır ve uyarı basılır. Kısa yol (2026-12-04): `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\yukleme-anahtari-uret.ps1` aşağıdaki 1. ve 2. adımı birlikte yapar: parolayı kendisi sorar (ASCII, en az 8, `\` ve boşluk yok; Gradle bunları farklı okur), `-dname "CN=Belge Temizleyici, C=TR"` ile üretir, var olan anahtarın ya da `BELGE_UPLOAD_*` satırlarının üstüne yazmaz. Claude bunu kullanıcının Terminal panelinde başlatır, parolayı kullanıcı yazar. Elle adımlar:
  1. Anahtarı üret (parolayı keytool sorar): `New-Item -ItemType Directory -Force "$env:USERPROFILE\.android-keys"; & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -storetype PKCS12 -keystore "$env:USERPROFILE\.android-keys\belge-upload.jks" -alias upload -keyalg RSA -keysize 2048 -validity 10000`
  2. `%USERPROFILE%\.gradle\gradle.properties` dosyasına dört satırı yaz (yolda `/` kullan; PKCS12'de iki parola aynı): `BELGE_UPLOAD_STORE_FILE=C:/Users/<kullanıcı>/.android-keys/belge-upload.jks`, `BELGE_UPLOAD_STORE_PASSWORD=<parola>`, `BELGE_UPLOAD_KEY_ALIAS=upload`, `BELGE_UPLOAD_KEY_PASSWORD=<parola>`.
  3. `android` içinde `./gradlew :app:bundleRelease` → `android/app/build/outputs/bundle/release/app-release.aab`. Günlükte `UYARI` satırı çıkmamalı.
  
  Play App Signing ile bu anahtar yalnız "yükleme anahtarı"dır: kaybolursa Play'den sıfırlatılabilir. Yine de `.jks` dosyasını ve parolayı proje dışında yedekle. Repoya ve sohbete asla girmez. Paket adı kesin: `dev.ertugrul.belgetemizleyici` (2026-12-04).
- **MEmu notları:** adb `127.0.0.1:21503` (`adb connect`). Android 9, x86_64, yoğunluk 300 → 1 dp = 1,875 px (56 dp = 105 px). Gezinme çubuğu penceresi yok (alt pay 0). Emülatör saati gerçek saatin 5 saat ilerisinde (CST). `screencap` boş dönüyor; ekran `uiautomator dump` ile okunur (açılır pencereler için `dumpsys window | mCurrentFocus`). Git Bash'te adb yolları için `MSYS_NO_PATHCONV=1`. `am start` ile verilen SEND intent'inde EXTRA_STREAM okuma izni geçmez (`--grant-read-uri-permission` ile de geçmez: SecurityException); başarılı paylaşım testi gerçek Galeri "Paylaş"ıyla yapılmalı. Bu kısıt, okunamayan URI testi için işe yarar: `adb shell am start -n dev.ertugrul.belgetemizleyici/.MainActivity -a android.intent.action.SEND -t image/jpeg --eu android.intent.extra.STREAM content://dev.ertugrul.belgetemizleyici.SharingFileProvider/cached_expo_files/yok.jpg` (2026-12-04'ten önceki kayıtlarda paket `com.belgetemizleyici.app`; MEmu'da o adla kurulu eski sürüm ayrı uygulama olarak durur, `adb uninstall com.belgetemizleyici.app` ile kaldırılabilir). Galeri (`com.android.gallery3d`) fotoğrafta araç çubuğunu birkaç saniyede gizler ve yatay moda dönebilir; dokunuş koordinatını her seferinde `uiautomator dump`'tan oku. İşe yarayan yol (2026-12-03): önce dikeye kilitle (`adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 0`; iş bitince `accelerometer_rotation 1`), görseli `am start -a android.intent.action.VIEW -d content://media/external/images/media/<id> -t image/jpeg -p com.android.gallery3d` ile aç. Araç çubuğu gizliyken TEK dokunuş açar, ikincisi kapatır. Bir kez paylaşım yapıldıktan sonra araç çubuğunda doğrudan "Belge Temizleyici ile paylaş" düğmesi var (dikeyde ~[688,56][794,124]): `adb shell "input tap 450 800 ; sleep 1 ; input tap 741 90"`. Release APK debuggable değil, `run-as` çalışmaz. Test görselleri (`/sdcard/Pictures`): `test-kimlik-rot6.jpg` (id 35), `test-buyuk-4000x3000.jpg` (id 36), `test-iri-6000x4500.jpg` (id 37, 23 MB gürültülü).

## Güncel durum
- **Tarih:** 2026-12-08
- **Son yapılan (2026-12-08, yerel değişiklikler — kullanıcı onayıyla v1'e PDF desteği eklendi, henüz commit/push yok):**
  - **Çevrimdışı PDF desteği (sıfır dış bağımlılık, kullanıcı kararı):** Android yerleşik `PdfRenderer` ve SAF seçicisi (`ACTION_OPEN_DOCUMENT`) için yerel Expo modülü `modules/pdf-tools/` (`PdfToolsModule.kt`) ve `src/core/pdfLoader.ts` eklendi. `app.config.ts` intent filtresi `['image/*', 'application/pdf']` yapıldı; `HomeScreen` içine `Galeri` + `PDF Seç` düğmeleri kondu. Tek sayfalı PDF doğrudan düzenleyiciye girer, çok sayfalı PDF için `PdfPagePickerScreen` küçük önizlemelerle sayfa seçtirir; seçilen sayfa JPEG olarak önbelleğe dökülür, kaynak PDF hemen silinir (`purgeTemporaryFiles`) ve çıktı düzleştirilmiş JPEG olduğundan siyah kutu altında metin katmanı kalmaz. Şifreli PDF'ler `SecurityException` → `PDF_ENCRYPTED` uyarısıyla reddedilir.
  - **Test & Prebuild (2026-12-08):** `src/core/__tests__/pdfLoader.test.ts` eklendi. `npm run typecheck` temiz, `npm test -- --watchAll=false` **9/9 paket, 148/148 test** geçti. `expo prebuild --platform android --clean --no-install` ile manifest `image/*` + `application/pdf` olarak üretildi.
  - **İmzalı release derlemeleri & denetim (2026-12-08):**
    - `android/app/build/outputs/bundle/release/app-release.aab` (89,16 MB, 4 mimari, `UYARI` yok): `jarsigner -verify` → `jar verified.`, `keytool -printcert` → `CN=Belge Temizleyici, C=TR`.
    - `android/app/build/outputs/apk/release/app-release.apk` (35,53 MB, `arm64-v8a`, `UYARI` yok): `apksigner verify` → V2 imza `CN=Belge Temizleyici, C=TR`; `aapt2 dump permissions` → yalnız `android.permission.CAMERA` (+ `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`). Birleşik release manifestinde `allowBackup="false"`, `image/*` + `application/pdf`, `INTERNET`/`ACCESS_NETWORK_STATE`/`SEND_MULTIPLE`/`MlKitInitProvider` yok.
    - Önceki görsel sürüm kablosuz ADB (`192.168.1.34:42803`) ile gerçek telefonda doğrulandı; PDF destekli yeni APK derlendiğinde telefonun kablosuz ADB bağlantısı kapanmış olduğu için yeni APK henüz cihaza aktarılmadı.
- **Önceki (2026-12-06, yerel değişiklikler — henüz commit/push yok):**
  - **Marka & kimlik dönüşümü (`Belge Karart`):** Uygulama adı `Belge Karart`, paket adı `dev.ertugrul.belgekarart`, şema `belgekarart` (`app.config.ts`, `package.json`, `docs/gizlilik-politikasi.md`, `docs/gizlilik/index.html`), `LICENSE` telifi `Ertuğrul Ünal` olarak güncellendi. `.gitattributes` içine `*.patch text eol=lf` eklendi.
  - **Özgün ikonlar:** Expo varsayılan şablonu yerine mat karbon `#141517` zeminli, arşiv beyazı belge + opak siyah karartma bandı + mühür yeşili `#1D7A5C` uçlu adaptive/monokrom ikon seti üretildi (`assets/*.png`) ve görsel olarak doğrulandı.
  - **İsviçre Arşiv & Mühür Tasarım Sistemi (`src/ui/theme.ts`, `src/ui/Icon.tsx`):** Ek font/ikon paketi olmadan Skia vektör ikonları, Arşiv Mühür Yeşili (`#0E513D`), görünmez 56 dp dokunma zarflı 40/38 dp araç çubuğu ve çipler, dikey diyalog butonları, `HomeScreen` güven kartı + `HowItProtectsSheet`, `CameraScreen` koyu krom + ID-1 kılavuzu + fener (`torch`) + `Ayarları Aç` + `AppState` izin tazeleme.
  - **Çekirdek & Editör sertleştirme:** KVKK 2025/2120 uyumu için `hotel` (`Otel`) yerine `real-estate` (`Kira / Emlak`) bağlamı; Skia 2 geçişli çift kontrastlı filigran (`WATERMARK_FILL_ARGB` + `WATERMARK_STROKE_ARGB`); `redactionEngine.ts` ve `EditorScreen.tsx` içinde deterministik `.dispose()` + tam boy kaynağın önizleme sonrası serbest bırakılması; `EditorScreen`'de çift kenarlıklı taslak kutu, dokunarak tek kutu seçip silme (`removeBox`), filigrandan arındırılmış kutu-only `undo`, `requestAnimationFrame` boyama garantisi, paylaşım sonrası 4 sn güven şeridi ve `App.tsx` error yolunda `resetShareIntent()`.
  - **`expo-share-intent` yaması genişletildi:** `getAbsolutePath` içinde tüm `content://` URI'leri (`primary:` ve `isMediaDocument` dahil) ek izin gerektirmeden doğrudan `ContentResolver.openInputStream` ile önbelleğe kopyalanıyor; null akışta `null` dönülüyor (`patches/expo-share-intent+9.0.0.patch`).
  - **Android prebuild:** `npx expo prebuild --platform android --clean --no-install` ile `android/` yeniden üretildi; `local.properties` geri kondu, ReadOnly öznitelikleri temizlendi. Manifest/Gradle denetimleri geçti.
  - **Gizlilik sayfası yayında (2026-12-06):** `docs/gizlilik-politikasi.md`, `docs/gizlilik/index.html` (yürürlük `6 Aralık 2026`) ve `docs/play-veri-guvenligi.md` güncellendi. `ertugrulunal9-ui/gizlilik` GitHub Pages deposunda `belge-karart/index.html`, `belge-temizleyici/index.html` ve `README.md` güncellendi; canlı adres https://ertugrulunal9-ui.github.io/gizlilik/belge-karart/ HTTP 200 ve UTF-8 doğrulandı.
  - **İmzalı release derlemeleri & denetim (2026-12-06):**
    - `android/app/build/outputs/bundle/release/app-release.aab` (89,14 MB, 4 mimari, `UYARI` yok): `jarsigner -verify` → `jar verified`, `keytool -printcert` → `CN=Belge Temizleyici, C=TR` (SHA-256 `50:65:BF:20:...`).
    - `android/app/build/outputs/apk/release/app-release.apk` (35,51 MB, `arm64-v8a`, `UYARI` yok): `apksigner verify` → V2 imza `CN=Belge Temizleyici, C=TR`; `aapt2 dump permissions` → yalnız `android.permission.CAMERA` (+ `dev.ertugrul.belgekarart.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`); `aapt2 dump badging` → `dev.ertugrul.belgekarart`, `application-label:'Belge Karart'`. Birleşik release manifestinde `allowBackup="false"`, `scheme="belgekarart"`, `INTERNET`/`ACCESS_NETWORK_STATE`/`SEND_MULTIPLE`/`MlKitInitProvider` yok.
    - Fiziksel cihaz/emülatör ADB'ye bağlı olmadığı için gerçek telefonda elle doğrulama kullanıcıda.
- **Önceki (2026-12-04, `faz-1-iskelet`'e yerel commit "Play oncesi: paket adi, gizlilik sayfasi, yukleme anahtari", push yok):**
  - Paket adı kesinleşti: `dev.ertugrul.belgetemizleyici` (`app.config.ts`); prebuild ile `android/` yeniden üretildi (`local.properties` yedekten geri kondu, ReadOnly temizlendi). `tsc` temiz, `npm test` 133/133.
  - Gizlilik metni dolduruldu ve yayında: https://ertugrulunal9-ui.github.io/gizlilik/belge-temizleyici/ (HTTP 200, UTF-8, canlı dosya `docs/gizlilik/index.html` ile bayt bayt aynı). Ayrıntı Kararlar 2026-12-04.
  - Yükleme anahtarı üretildi: `scripts/yukleme-anahtari-uret.ps1` kullanıcının Terminal panelinde çalıştı, parolayı kullanıcı yazdı (Claude görmedi). `%USERPROFILE%\.android-keys\belge-upload.jks`, `CN=Belge Temizleyici, C=TR`, SHA-256 `50:65:BF:20:9A:EE:4E:C6:25:44:A9:86:5C:FA:B3:6B:1C:01:56:BB:5F:BD:3D:DF:FF:F0:9C:9E:EB:51:B0:D6`; `gradle.properties`'e dört `BELGE_UPLOAD_*` satırı eklendi.
  - İmzalı AAB derlendi (2026-12-04 18:43): `android/app/build/outputs/bundle/release/app-release.aab`, 94 MB, versionCode 1, dört mimari. İlk deneme ReadOnly tuzağıyla düştü, öznitelik temizlenince geçti (5 dk). Günlükte `UYARI` yok; `keytool -printcert` imza ve SHA-256 yukarıdakiyle aynı, `jarsigner -verify` → `jar verified`. Paket manifesti (`intermediates/bundle_manifest/release`): paket `dev.ertugrul.belgetemizleyici`, sistem izni yalnız CAMERA (+ uygulamaya özel `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`), INTERNET yok, `allowBackup="false"`, `SEND_MULTIPLE` yok, FileProvider yetkileri yeni paket adıyla.
- **Önceki (2026-12-03):**
  1. Faz 1–5 `22ec416`, Faz 6 `066b2cf` yerel commit (`faz-1-iskelet` dalı, push yok). Windows PowerShell 5.1'de çift tırnaklı commit mesajı `-m` ile bölünüyor; mesajı dosyaya yazıp `git commit -F <dosya>` kullan.
  2. **Faz 7 (mağaza öncesi)** kullanıcı onayıyla 4 iş, orkestra modunda alt ajanlarla yapıldı, ana oturumda denetlendi (ayrıntı Kararlar'da):
     - Yayın imzası eklentisi `plugins/withReleaseSigning.js` (+ `app.config.ts` kaydı).
     - expo-share-intent yaması genişletildi: sıcak yolda kopya ana iş parçacığından çıktı, akış kapanıyor, logcat'e dosya yolu yazılmıyor.
     - Boş `SEND_MULTIPLE` filtresi kaldırıldı (`app.config.ts`'ten `androidMultiIntentFilters` satırı silindi).
     - Önizleme küçültme: `src/core/previewScale.ts` (+ test), `redactionEngine.downscaleForPreview`, `EditorScreen`. Ajan kutuyu dışa yuvarlamıştı; ana oturum güvenli yön olan İÇE yuvarlamaya çevirdi.
     - Gizlilik/KVKK taslağı `docs/gizlilik-politikasi.md` + iç not `docs/play-veri-guvenligi.md`.
  3. Faz 7 yerel commit edildi (`faz-1-iskelet`, push yok; "Faz 7: magaza oncesi hazirlik" commit'i).
- **Doğrulandı mı:**
  - `npx tsc --noEmit` temiz, `npm test` 8 suite / 133 test geçti.
  - Prebuild sonrası manifest: yalnız `SEND` + `image/*`, `SEND_MULTIPLE` yok. Release x86_64 APK: sistem izni yalnız CAMERA, `allowBackup=0x0`, anahtar yokken `CN=Android Debug` imzası + `UYARI` satırı.
  - Tam ABI `bundleRelease` atılacak bir TEST anahtarıyla derlendi (94 MB; arm64-v8a, armeabi-v7a, x86, x86_64): imza `CN=Belge Temizleyici TEST`, `jar verified`, uyarı yok. Test AAB'si ve test anahtarı sonra silindi (yanlışlıkla Play'e yüklenmesin).
  - MEmu (release):
    - Okunamayan paylaşım: sıcak ve soğuk yolda "Görsel açılamadı" penceresi, çökme yok. Sıcak yoldaki log satırı ana iş parçacığında değil, executor iş parçacığında.
    - 23 MB 6000×4500 görsel uygulama açıkken Galeri'den paylaşıldı: düzenleyici açıldı, ANR/çökme yok.
    - **Uygulama kapalıyken Galeri'den başarılı paylaşım** (önceden doğrulanmamıştı): düzenleyici açıldı.
    - Büyük görselde kutu çizme, "Otel" filigranı, Temizle ve Gönder (paylaşım penceresi açıldı), iki Geri Al: hepsi çalıştı, çökme yok.
    - Logcat: uygulama sürecinde yalnız `ExpoShareIntent: Cannot read shared file (FileNotFoundException)`; dosya adı/yolu/URI, `FileDirectory`, `System.err` yok.
  - **Doğrulanmadı:**
    - Önizlemenin görünümü (kutunun yeri, filigran): MEmu'da `screencap` boş, masaüstü ekran görüntüsü izni zaman aşımına uğradı. Mantık birim testlerde (CanvasKit) doğrulandı.
    - Büyük görselde hız farkı ölçülmedi (emülatörde anlamlı değil); gerçek telefonda bakılmalı.
    - Gezinme çubuklu gerçek telefonda alt pay, TalkBack, WhatsApp'a gerçek gönderim.
    - Yeni paket adıyla derlenen sürüm cihazda/emülatörde çalıştırılmadı (yalnız derleme ve manifest denetimi).
- **Açık sorunlar:**
  - Yeni açılan klasörlere de ReadOnly geliyor (Kotlin daemon, `mergeReleaseNativeLibs`); derleme düşerse öznitelik temizleyip tekrar derle. Kök neden bilinmiyor.
  - Yama ajanının kapsam dışı bıraktıkları: `getFileInfo` cursor'ı istisnada kapanmıyor; JS `onError` metni URI içerebilir (gösterilmiyor); art arda iki paylaşımda öncekinin önbellek temizliği sonrakinin kopyasını silebilir (sonuç "Görsel açılamadı", çökme değil); büyük kopyada JS'de bekleme göstergesi yok.
  - Satır sonu: `core.autocrlf=true`, `.gitattributes` yok; temiz klonda yama dosyaları CRLF çıkar, patch-package'ın bunu uygulayıp uygulamadığı denenmedi. Öneri: `.gitattributes` içine `*.patch text eol=lf`.
  - "Dosyalar" uygulamasından `primary:` yoluyla paylaşılan görselde "Görsel açılamadı" çıkar (depolama izni bilerek kapalı).
  - Yalnız debug: dev-client "Tools" balonu Geri Al'ın sağ yarısını örtüyor.
  - Mağaza: hedef kitle beyanı kullanıcıda. Gizlilik metni hukukçuya gösterilmedi (öneri duruyor).
- **Sıradaki adım:**
  1. Kullanıcı: `.jks` dosyasını ve parolayı proje dışında yedekle. Play Console'da uygulamayı oluştur, Play App Signing'i kabul et, 2026-12-04 18:43 derlemesi `app-release.aab`'yi kapalı/dahili test kanalına yükle (paket adı yüklemeyle kesinleşir), gizlilik adresi https://ertugrulunal9-ui.github.io/gizlilik/belge-temizleyici/, veri güvenliği yanıtları `docs/play-veri-guvenligi.md`. Yükleme öncesi isteğe bağlı: yeni paket adıyla release'i MEmu'da bir kez aç (eski `com.belgetemizleyici.app` ayrı uygulama olarak durur).
  2. Gerçek telefonda: büyük fotoğrafla kutu çizme hızı ve önizlemenin görünümü, WhatsApp'a gönderim, gezinme çubuğunda alt pay.
  3. İsteğe bağlı: `.gitattributes` içine `*.patch text eol=lf` (temiz klonda yama satır sonu riski).

## Kararlar
- Sürümler: Expo SDK 58.1, React Native 0.88.1, TypeScript 6.0, Jest 30.5 + jest-expo 58.
- `expo-share-intent` 9.x (SDK 58 eşi): `scheme: 'belgetemizleyici'` zorunlu, yalnız `ACTION_SEND` + `image/*`, `disableIOS: true`. Paylaşım ALMA yalnız bununla; `expo-sharing` yalnız dışa paylaşım, alma eklentisi bilerek kapalı.
- Android paket adı `dev.ertugrul.belgetemizleyici` (kesin, 2026-12-04; önceki geçici ad `com.belgetemizleyici.app`). Testlerdeki sahte önbellek yolları eski adı taşır, yalnız metindir.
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
- Önizleme, dışa aktarımı yapan motorun kendisiyle (`renderRedacted`) aynı ön işlenmiş dosyadan çizilir: ekranda görülen piksel = gönderilen piksel (2026-12-03'te değişti: önizleme küçültülmüş kopyadan çizilir, aşağıdaki Faz 7 kararına bak). Sürükleme sırasındaki yarı saydam kutu yalnız taslaktır; parmak kalkınca kutu motorla gerçek siyaha basılır.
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
- 2026-12-03: Faz 7 kapsamı kullanıcı onayıyla: mağaza hazırlığı (yayın imzası ayarı + imzalı AAB + Türkçe gizlilik/KVKK taslağı; anahtarı ve parolayı kullanıcı üretir), paylaşımda donma riski (kopya ana iş parçacığından çıkar, akış kapanır, logcat'e dosya yolu yazılmaz), boş `SEND_MULTIPLE` filtresinin kaldırılması, büyük görselde önizleme hızı. Kesin paket adı ertelendi: mağazaya yüklemeden önce yeniden sorulacak.
- 2026-12-03: Önizleme belge başına bir kez küçültülmüş kopyadan çizilir (uzun kenar ≤ 2048, `src/core/previewScale.ts` > `PREVIEW_MAX_EDGE`; `redactionEngine.downscaleForPreview`), yine aynı motorla (`renderRedacted`). Kutular önizlemeye İÇE yuvarlanır: önizlemede siyah görünen her piksel çıktıda da kesin siyahtır, çıktı en çok bir önizleme pikseli fazla karartır, hiçbir zaman eksik değil. Durumdaki kutular ve çıktı tam çözünürlükte kalır. Bilinen sapma: filigran yazısı 12–160 px ile sınırlı olduğu için kısa kenarı ~3556 px'ten büyük görüntülerde çıktıdaki yazı, önizlemedekinden oransal olarak biraz küçük kalır.
- 2026-12-03: Yayın imzası `plugins/withReleaseSigning.js` ile (prebuild'de `build.gradle`'a eklenir, çapa bulunamazsa prebuild bilerek düşer). Anahtar ve parola yalnız kullanıcının `%USERPROFILE%\.gradle\gradle.properties` dosyasında; repoda, kodda ve sohbette yok.
- 2026-12-03: expo-share-intent yaması genişletildi. Sıcak yolda (OnNewIntent, ana iş parçacığı) dosya okuma/kopya tek iş parçacıklı executor'a alındı, olay sırası korunuyor. Soğuk yol (AsyncFunction kuyruğu) aynı executor'da bekleyerek eski sırayı ve `intent = null` temizliğini koruyor. `BitmapFactory` akışı `use` ile kapanıyor. Logcat'e yalnız istisna sınıf adı yazılıyor; `FileDirectory` Log.i ve `printStackTrace` kaldırıldı. JS'e giden `onError` metni sözleşme gereği hâlâ URI içerebilir; App.tsx bunu göstermez.
- 2026-12-03: Gizlilik taslakları: `docs/gizlilik-politikasi.md` (yayınlanabilir, `[Geliştirici adı]` / `[İletişim e-postası]` / `[Yürürlük tarihi]` yer tutuculu) ve `docs/play-veri-guvenligi.md` (iç not, yayınlanmaz: Veri güvenliği yanıtları, CAMERA gerekçesi, kullanıcı kararları). Hukuki gözden geçirme önerilir.
- 2026-12-04 (kullanıcı kararları): Paket adı `dev.ertugrul.belgetemizleyici` (Tonu'daki `dev.ertugrul.*` önekiyle aynı). Gizlilik metninde veri sorumlusu Ertuğrul Ünal, iletişim `ertugrul@oyunfirsat.com` (Tonu ile aynı), yürürlük 4 Aralık 2026. Yayın yeri GitHub Pages: **https://ertugrulunal9-ui.github.io/gizlilik/belge-temizleyici/** (herkese açık depo `ertugrulunal9-ui/gizlilik`, `main` kökünden yayın; kökteki README diğer uygulamaların politikaları için dizin). Kaynak `docs/gizlilik-politikasi.md`, yayınlanan dosya `docs/gizlilik/index.html` (aynı metin, elle taşınır). Güncellemek: HTML'i düzenle, yürürlük tarihini değiştir, sonra `gh api repos/ertugrulunal9-ui/gizlilik/contents/belge-temizleyici/index.html --jq .sha` ile sha'yı al ve aynı yola `gh api -X PUT ... --input <json>` (`message`, base64 `content`, `sha`) gönder; yerel klon yok. Yayın ~1 dk sürer.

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
