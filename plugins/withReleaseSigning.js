// Yayın (upload) imzası: release derlemesini kullanıcının kendi anahtarıyla imzalar.
//
// android/app/build.gradle şablondan üretildiği için elle değiştirilmez; bu eklenti
// her prebuild'de iki yer ekler:
//   1) signingConfigs içine `release` bloğu (yalnız dört özellik de varsa doldurulur),
//   2) buildTypes > release içindeki `signingConfig signingConfigs.debug` satırı yerine
//      koşullu atama: anahtar varsa release imzası, yoksa debug imzası + Türkçe uyarı.
//
// Değerler Gradle özelliklerinden okunur (kullanıcının ~/.gradle/gradle.properties
// dosyası ya da -P ile); parola, yol ve kullanıcı adı koda yazılmaz:
//   BELGE_UPLOAD_STORE_FILE, BELGE_UPLOAD_STORE_PASSWORD,
//   BELGE_UPLOAD_KEY_ALIAS, BELGE_UPLOAD_KEY_PASSWORD
//
// Bilerek try/catch yok: çapa bulunamazsa prebuild de başarısız olmalı.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = 'withReleaseSigning';

// Groovy tarafında tekrar yazılan özellik listesi (iki blokta da aynı).
const PROP_LIST =
  "['BELGE_UPLOAD_STORE_FILE', 'BELGE_UPLOAD_STORE_PASSWORD', 'BELGE_UPLOAD_KEY_ALIAS', 'BELGE_UPLOAD_KEY_PASSWORD']";

// signingConfigs { debug { ... } } bloğunun kapanışı (girintisiyle birlikte yakalanır).
const DEBUG_SIGNING_ANCHOR = /(signingConfigs\s*\{\s*debug\s*\{[\s\S]*?\n)([ \t]*)\}\n/;
// buildTypes { ... release { ... signingConfig signingConfigs.debug
const RELEASE_ASSIGN_ANCHOR =
  /(buildTypes\s*\{[\s\S]*?\n[ \t]*release\s*\{[\s\S]*?\n)([ \t]*)signingConfig signingConfigs\.debug[ \t]*\n/;

function applyReleaseSigning(contents) {
  if (contents.includes(MARKER)) return contents; // idempotent

  if (!DEBUG_SIGNING_ANCHOR.test(contents)) {
    throw new Error(
      `${MARKER}: build.gradle içinde "signingConfigs { debug { ... } }" bulunamadı; şablon değişmiş olabilir.`
    );
  }
  if (!RELEASE_ASSIGN_ANCHOR.test(contents)) {
    throw new Error(
      `${MARKER}: build.gradle içinde "buildTypes { release { signingConfig signingConfigs.debug" bulunamadı; şablon değişmiş olabilir.`
    );
  }

  // 1) release signingConfig'i (debug bloğundan hemen sonra, aynı girintide).
  let out = contents.replace(DEBUG_SIGNING_ANCHOR, (match, head, indent) => {
    const i = indent; // `}` girintisi = signingConfigs içindeki blok girintisi - 4
    const inner = i + '    ';
    return (
      `${head}${indent}}\n` +
      `${i}// ${MARKER}: yayın anahtarı Gradle özelliklerinden okunur (koda yazılmaz).\n` +
      `${i}release {\n` +
      `${inner}if (${PROP_LIST}.every { findProperty(it) }) {\n` +
      `${inner}    storeFile file(findProperty('BELGE_UPLOAD_STORE_FILE'))\n` +
      `${inner}    storePassword findProperty('BELGE_UPLOAD_STORE_PASSWORD')\n` +
      `${inner}    keyAlias findProperty('BELGE_UPLOAD_KEY_ALIAS')\n` +
      `${inner}    keyPassword findProperty('BELGE_UPLOAD_KEY_PASSWORD')\n` +
      `${inner}}\n` +
      `${i}}\n`
    );
  });

  // 2) release build type'ında koşullu imza.
  out = out.replace(RELEASE_ASSIGN_ANCHOR, (match, head, indent) => {
    const inner = indent + '    ';
    return (
      `${head}${indent}// ${MARKER}: dört BELGE_UPLOAD_* özelliği varsa yayın imzası, yoksa debug imzası.\n` +
      `${indent}if (${PROP_LIST}.every { findProperty(it) }) {\n` +
      `${inner}signingConfig signingConfigs.release\n` +
      `${indent}} else {\n` +
      `${inner}logger.warn('UYARI: yayın anahtarı yok (BELGE_UPLOAD_* özellikleri eksik), release debug imzasıyla imzalanıyor; Play bunu kabul etmez.')\n` +
      `${inner}signingConfig signingConfigs.debug\n` +
      `${indent}}\n`
    );
  });

  return out;
}

const withReleaseSigning = (config) =>
  withAppBuildGradle(config, (config) => {
    config.modResults.contents = applyReleaseSigning(config.modResults.contents);
    return config;
  });

module.exports = withReleaseSigning;
module.exports.applyReleaseSigning = applyReleaseSigning;
