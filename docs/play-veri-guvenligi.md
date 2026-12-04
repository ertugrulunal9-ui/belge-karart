# Google Play — Veri güvenliği ve Uygulama içeriği notları (İÇ NOT, YAYINLANMAZ)

Taslaktır, hukuki tavsiye değildir. Play Console formlarının güncel soru metni değişebilir; doldururken ekrandaki sorulara göre kontrol et. "Kullanıcı doğrulamalı" işaretli her madde koddan kesinleşmemiştir.

## 1. Veri güvenliği (Data safety) formu için önerilen yanıtlar

Temel gerekçe: Uygulamada INTERNET izni release'te kaldırılıyor (`plugins/withOfflineRelease.js`), analitik/reklam/hesap/çökme raporlayıcı yok (AGENTS.md Kırmızı Çizgi 1 ve 4), görseller yalnız cihazda işleniyor.

| Soru | Önerilen yanıt | Not |
|---|---|---|
| Uygulama gerekli kullanıcı verisi toplar veya paylaşır mı? | Hayır (veri toplamıyor ve paylaşmıyor) | Play'in tanımında "toplama" = verinin cihazdan geliştirici/üçüncü tarafa aktarılması. Burada aktarım yok. Kullanıcı doğrulamalı: Play'in güncel tanımı ve form akışı. |
| Toplanan veri türleri (fotoğraf, dosya vb.) | Hiçbiri işaretlenmez | Görseller yalnız cihazda işleniyor. |
| Paylaşılan veri | Hiçbiri | Sistem paylaşım penceresiyle gönderim, kullanıcının kendi başlattığı ve seçtiği uygulamaya yapılan bir işlemdir; uygulama sunucuya göndermez. Kullanıcı doğrulamalı: Play'in "kullanıcı başlatımlı paylaşım" istisnasının bu durumu kapsadığı. |
| Veriler aktarımda şifrelenir mi? | Uygulanamaz (veri aktarılmıyor) | "Veri toplanmıyor" seçilince bu soru çıkmaz. Kod ağ iletişimi yapmıyor. Cihaz içinde dosya şifreleme YOK; metinde ve formda "şifreli saklanır" diye bir şey yazma. |
| Kullanıcı veri silme talep edebilir mi? | Uygulanamaz (veri toplanmıyor) | Uygulamada hesap yok. Geçici dosyalar açılışta ve yeni belgede siliniyor (`App.tsx` satır 32-35, `src/core/documentLoader.ts` satır 66, `src/core/cacheManager.ts`). Kullanıcı uygulamayı kaldırarak ya da önbelleği temizleyerek siler. |
| Gizlilik politikası URL'si | `docs/gizlilik-politikasi.md` yayınlanmış adres | Zorunlu. Yayın yeri kullanıcı kararı (aşağıda). |

Dikkat: Formda "veri toplanmıyor" beyanı, uygulamaya ileride ağ erişimi, analitik veya reklam eklenirse yanlış hale gelir. Her sürümde release izinlerini `aapt dump permissions` ile yeniden kontrol et (AGENTS.md "Release denetimi").

## 2. Uygulama içeriği (App content) beyanları için notlar

- Reklamlar: Uygulama reklam içermiyor (reklam SDK'sı yok). Beyan: "Hayır". Kullanıcı doğrulamalı: bağımlılıklar arasında reklam SDK'sı olmadığı (`package.json`).
- Hedef kitle ve içerik: Kararı kullanıcı verir. Uygulama çocuklara yönelik değil; önerilen: yetişkinler/genel kitle, çocuk hedeflenmiyor. 13 yaş altını hedeflemek Play'in Aile politikasını devreye sokar; kullanıcı kararı.
- Gizlilik politikası: Zorunlu; kamuya açık URL gerekir.
- Hassas izin beyanı: Yalnız CAMERA izni var. Play'de CAMERA için ayrıca "izin beyan formu" gerekmediği düşünülüyor; kullanıcı doğrulamalı (Console "Uygulama içeriği" ve uyarılarını izle).
- Hükümet/finans/sağlık/haber uygulaması, reklam kimliği (AD_ID), uygulama erişimi (giriş gereksinimi): Giriş yok, hesap yok; reklam kimliği kullanılmıyor. Kullanıcı doğrulamalı: son manifestte `AD_ID` izninin bulunmadığı (aapt çıktısında yalnız CAMERA beklenir).
- Finansal özellikler: Uygulama ödeme/kredi/bankacılık işlevi sunmuyor; yalnız ödeme belgelerinin görselini karartıyor. Finansal özellikler formunda ilgili seçenek yok işaretlenir. Kullanıcı doğrulamalı.
- İçerik derecelendirmesi anketi: Şiddet/cinsellik vb. içerik yok; kullanıcı anketi kendisi doldurur.

## 3. CAMERA izni gerekçe metni

Kısa (Console/mağaza notu için, Türkçe):

> Uygulama, kullanıcının karartmak istediği belgeyi (ehliyet, kart, dekont vb.) doğrudan fotoğraflayabilmesi için kamera iznini kullanır. Çekilen fotoğraf yalnız cihazda işlenir, galeriye kaydedilmez ve uygulama dışına gönderilmez. İzin verilmezse galeriden görsel seçilerek uygulama kullanılabilir.

İngilizce (inceleme ekibi için):

> The app uses the camera permission only so that users can photograph a document (ID, card, receipt) and redact sensitive areas on it. The photo is processed on the device only, is not saved to the gallery, and is never transmitted; the app has no network permission. Users who decline can still select an image with the system photo picker.

Koddan dayanak: kamera izni `src/screens/CameraScreen.tsx` (`useCameraPermissions`), izin ekranı metni satır 26-29; kamera `mode="picture"`, ses kaydı yok, `RECORD_AUDIO` engelli (`app.config.ts` `blockedPermissions`).

## 4. Kullanıcının karar vermesi / doğrulaması gereken maddeler

1. ~~Gizlilik metninin yayın yeri~~ Karar verildi (2026-12-04): GitHub Pages, `https://ertugrulunal9-ui.github.io/gizlilik/belge-temizleyici/` (depo `ertugrulunal9-ui/gizlilik`, herkese açık, giriş istemez). Play Console'a bu adres girilir.
2. ~~Metindeki yer tutucular~~ Dolduruldu (2026-12-04): Ertuğrul Ünal, `ertugrul@oyunfirsat.com` (Tonu ile aynı), yürürlük 4 Aralık 2026.
3. Geliştirici hesabı türü (bireysel/kurumsal) ve KVKK açısından veri sorumlusu kimliği. Kullanıcı doğrulamalı; hukukçuya sorulmalı.
4. ~~Kesin paket adı~~ Karar verildi (2026-12-04): `dev.ertugrul.belgetemizleyici` (`app.config.ts`). Yayından sonra değiştirilemez.
5. ~~Yayın imza anahtarı~~ Üretildi (2026-12-04): yükleme anahtarı `CN=Belge Temizleyici, C=TR`, imzalı AAB derlendi (AGENTS.md Güncel durum). Play App Signing'i kabul etmek kullanıcıda.
6. Hedef kitle ve çocuk politikası beyanı (bkz. bölüm 2).
7. Veri güvenliği formundaki "paylaşılan veri" yanıtı: Sistem paylaşım penceresinin Play tarafından "paylaşım" sayılıp sayılmayacağı. Kullanıcı doğrulamalı.
8. Doğrulanmadı: Son release APK/AAB'nin manifesti. AGENTS.md (2026-12-03) yalnız x86_64 release için `aapt` çıktısında yalnız CAMERA olduğunu ve `allowBackup=0x0` olduğunu kaydediyor; yayın AAB'si üretilince tekrar denetle.
9. Logcat: Faz 7'de `expo-share-intent` yamasıyla dosya adı/yolu yazan log satırları kaldırıldı (yalnız istisna sınıf adı yazılır). Gizlilik metni yine de "hiçbir kayıt tutulmaz" demez.
10. Boş `SEND_MULTIPLE` filtresi Faz 7'de kaldırıldı; Play beyanını etkilemez.
11. Politikadaki "Kamera izni verilmezse galeriden devam edilir" ifadesi `HomeScreen`/`App.tsx` akışına dayanıyor (galeri Photo Picker ile bağımsız); gerçek cihazda izin reddedilerek denenmedi. Kullanıcı doğrulamalı.
12. Mağaza sayfası metinleri ("kalıcı karartma", "çevrimdışı") bu belgedeki ifadelerle tutarlı tutulmalı; "şifreli", "güvenli saklama", "bulut" gibi kodun yapmadığı vaatlerden kaçın.
13. Hukuki gözden geçirme: gizlilik/KVKK metni, kullanıcı tarafından yayından önce bir hukukçuya gösterilmesi önerilir.
