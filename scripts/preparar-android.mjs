// Cria o projeto Android (pasta android/) já com as permissões, o ícone e a assinatura do aplicativo.
// É o GitHub que roda isto. A pasta android/ é sempre refeita: não edite nada lá dentro.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID = path.join(RAIZ, 'android');
const PRINCIPAL = path.join(ANDROID, 'app', 'src', 'main');
const RECURSOS = path.join(RAIZ, 'recursos');
const { version } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));

fs.rmSync(ANDROID, { recursive: true, force: true });
execFileSync(process.execPath, [path.join(RAIZ, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor'), 'add', 'android'], { cwd: RAIZ, stdio: 'inherit' });

/** Troca um trecho e reclama se o modelo do Capacitor tiver mudado. */
function editar(arquivo, trocas) {
  let t = fs.readFileSync(arquivo, 'utf8');
  for (const [de, para] of trocas) {
    const novo = t.replace(de, () => para);
    if (novo === t) throw new Error(`Não achei "${de}" em ${path.relative(RAIZ, arquivo)}`);
    t = novo;
  }
  fs.writeFileSync(arquivo, t);
}

// ---------------- PERMISSÕES E LINK DO QR CODE ----------------
editar(path.join(PRINCIPAL, 'AndroidManifest.xml'), [
  ['android:allowBackup="true"', [
    'android:allowBackup="false"',
    'android:usesCleartextTraffic="true"', // conversa com o PC pelo Wi-Fi (http)
    'android:requestLegacyExternalStorage="true"'
  ].join('\n        ')],
  ['android:launchMode="singleTask"', 'android:launchMode="singleTask"\n            android:windowSoftInputMode="adjustResize"'],
  ['</intent-filter>', `</intent-filter>

            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="chaveiropro" />
            </intent-filter>`],
  ['<uses-permission android:name="android.permission.INTERNET" />', `<uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />
    <queries>
        <intent>
            <action android:name="android.media.action.IMAGE_CAPTURE" />
        </intent>
    </queries>`]
]);

// ---------------- VERSÕES E ASSINATURA ----------------
// Android 14 (34): a partir do 35 a barra do sistema passa por cima da tela do aplicativo.
editar(path.join(ANDROID, 'variables.gradle'), [['targetSdkVersion = 35', 'targetSdkVersion = 34']]);
editar(path.join(ANDROID, 'gradle.properties'), [['-Xmx1536m', '-Xmx3g']]);

// Sempre a mesma assinatura: assim a versão nova instala por cima da antiga, sem perder os dados.
const assinatura = JSON.parse(fs.readFileSync(path.join(RAIZ, 'assinatura', 'assinatura.json'), 'utf8'));
fs.copyFileSync(path.join(RAIZ, 'assinatura', assinatura.arquivo), path.join(ANDROID, 'app', 'assinatura.p12'));

// O Android só aceita atualizar para um número maior; minutos desde 1970 sempre crescem.
const numero = Math.floor(Date.now() / 60000);
const montagem = process.env.GITHUB_RUN_NUMBER;
editar(path.join(ANDROID, 'app', 'build.gradle'), [
  ['versionCode 1', `versionCode ${numero}`],
  ['versionName "1.0"', `versionName "${version}${montagem ? `.${montagem}` : ''}"`],
  ['    buildTypes {', `    signingConfigs {
        release {
            storeFile = file('assinatura.p12')
            storeType = 'PKCS12'
            storePassword = '${assinatura.senha}'
            keyAlias = '${assinatura.apelido}'
            keyPassword = '${assinatura.senha}'
        }
    }
    lint {
        checkReleaseBuilds = false
    }
    buildTypes {`],
  ['            minifyEnabled false', '            signingConfig = signingConfigs.release\n            minifyEnabled false']
]);

// ---------------- CÓDIGO E ÍCONES ----------------
const codigo = path.join(PRINCIPAL, 'java', 'com', 'chaveiropro', 'celular');
for (const f of fs.readdirSync(path.join(RECURSOS, 'java'))) fs.copyFileSync(path.join(RECURSOS, 'java', f), path.join(codigo, f));

const res = path.join(PRINCIPAL, 'res');
for (const d of fs.readdirSync(res)) {
  if (/^(drawable|mipmap)/.test(d)) fs.rmSync(path.join(res, d), { recursive: true });
}
fs.rmSync(path.join(res, 'values', 'ic_launcher_background.xml'));
fs.cpSync(path.join(RECURSOS, 'res'), res, { recursive: true });

console.log(`Projeto Android pronto: versão ${version}, número ${numero}.`);
