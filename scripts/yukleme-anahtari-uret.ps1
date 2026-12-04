# Belge Temizleyici: Play "yukleme anahtari"ni uretir ve Gradle'a tanitir.
# Parola yalniz bu pencerede yazilir, ekrana basilmaz; repoya ve sohbete girmez.
# Sonuc:
#   %USERPROFILE%\.android-keys\belge-upload.jks   (PKCS12, alias "upload", RSA 2048, 10000 gun)
#   %USERPROFILE%\.gradle\gradle.properties         (sonuna 4 BELGE_UPLOAD_* satiri eklenir)
# Calistirma: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\yukleme-anahtari-uret.ps1
# Var olan anahtarin ya da BELGE_UPLOAD_* satirlarinin ustune yazmaz.
# Dosya bilerek ASCII: Windows PowerShell 5.1 BOM'suz dosyada Turkce harfi bozar.

$ErrorActionPreference = 'Stop'
$keytool   = 'C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe'
$keyDir    = Join-Path $env:USERPROFILE '.android-keys'
$keyFile   = Join-Path $keyDir 'belge-upload.jks'
$gradleDir = Join-Path $env:USERPROFILE '.gradle'
$props     = Join-Path $gradleDir 'gradle.properties'

if (-not (Test-Path $keytool)) { Write-Host "keytool bulunamadi: $keytool"; exit 1 }
if (Test-Path $keyFile) { Write-Host "Anahtar zaten var, ustune yazilmadi: $keyFile"; exit 1 }
if ((Test-Path $props) -and (Select-String -Path $props -Pattern '^BELGE_UPLOAD_' -Quiet)) {
  Write-Host "gradle.properties icinde BELGE_UPLOAD_ satirlari zaten var. Hicbir sey yazilmadi."
  exit 1
}

function Read-Parola([string]$soru) {
  $s = Read-Host -AsSecureString $soru
  $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}

Write-Host ''
Write-Host 'Yukleme anahtari parolasi:'
Write-Host '  - en az 8 karakter'
Write-Host '  - yalniz Ingilizce harf, rakam ve isaret (Turkce harf, bosluk ve \ olmasin;'
Write-Host '    Gradle bunlari farkli okur ve imza parolasi tutmaz)'
Write-Host '  - yazarken ekranda yildiz gorunur; bu parolayi bir parola yoneticisine kaydet'
Write-Host ''
$p1 = Read-Parola 'Parola'
$p2 = Read-Parola 'Parola (tekrar)'
if ($p1 -cne $p2) { Write-Host 'Parolalar ayni degil. Hicbir sey yazilmadi; betigi yeniden calistir.'; exit 1 }
if ($p1.Length -lt 8) { Write-Host 'Parola 8 karakterden kisa. Hicbir sey yazilmadi.'; exit 1 }
if ($p1 -match '[^\x21-\x5B\x5D-\x7E]') {
  Write-Host 'Parolada Turkce harf, bosluk ya da \ var. Hicbir sey yazilmadi.'
  exit 1
}

New-Item -ItemType Directory -Force $keyDir | Out-Null
$env:BELGE_UPLOAD_TMP = $p1
try {
  & $keytool -genkeypair -storetype PKCS12 -keystore $keyFile -alias upload `
    -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Belge Temizleyici, C=TR' `
    -storepass:env BELGE_UPLOAD_TMP -keypass:env BELGE_UPLOAD_TMP
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path $keyFile)) { Write-Host 'keytool basarisiz oldu. gradle.properties degismedi.'; exit 1 }
  Write-Host ''
  Write-Host 'Olusan anahtarin parmak izi (gizli degil, Play Console bunu gosterir):'
  & $keytool -list -keystore $keyFile -alias upload -storepass:env BELGE_UPLOAD_TMP
} finally {
  Remove-Item Env:BELGE_UPLOAD_TMP -ErrorAction SilentlyContinue
}

New-Item -ItemType Directory -Force $gradleDir | Out-Null
$storePath = $keyFile -replace '\\', '/'
# Ilk bos satir: dosya satir sonuyla bitmiyorsa onceki satira yapismasin.
$satirlar = @(
  '',
  '# Belge Temizleyici yukleme anahtari (scripts/yukleme-anahtari-uret.ps1)',
  "BELGE_UPLOAD_STORE_FILE=$storePath",
  "BELGE_UPLOAD_STORE_PASSWORD=$p1",
  'BELGE_UPLOAD_KEY_ALIAS=upload',
  "BELGE_UPLOAD_KEY_PASSWORD=$p1"
)
Add-Content -Path $props -Value $satirlar -Encoding ascii
$p1 = $null; $p2 = $null

Write-Host ''
Write-Host "Tamam. Anahtar: $keyFile"
Write-Host "Gradle ayari eklendi: $props"
Write-Host 'Simdi .jks dosyasini ve parolayi proje disinda yedekle (parola yoneticisi + ayri bir disk).'
Write-Host 'Sonra Claude sohbetine "anahtar tamam" yaz.'
