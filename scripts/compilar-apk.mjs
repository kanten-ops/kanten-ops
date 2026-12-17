#!/usr/bin/env node
// Compila la app de Android de principio a fin y deja el APK de depuración en out-apk/kanten-dev-debug.apk:
//   1. npm run build:app            (la web que va dentro; lee KANTEN_SUPABASE_URL y KANTEN_SUPABASE_ANON_KEY o .env.app.local)
//   2. cap sync android             (copia la web y los plugins al proyecto)
//   3. gradlew assembleDebug        (compila con el SDK de Android)
// Funciona en macOS, Linux y Windows. Busca el SDK en ANDROID_HOME o en la ruta habitual de Android Studio, y el Java de
// Android Studio si JAVA_HOME no está puesto. El APK es de DEPURACIÓN (firmado con la clave de depuración de Android): sirve
// para instalar en un teléfono propio, no para publicar. No se sube a ningún sitio.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = { ...process.env };

const candidatosSdk = [env.ANDROID_HOME, env.ANDROID_SDK_ROOT, join(homedir(), "Library", "Android", "sdk"), join(homedir(), "Android", "Sdk"), join(env.LOCALAPPDATA ?? "", "Android", "Sdk"), "/home/user/android-sdk"].filter(Boolean);
const sdk = candidatosSdk.find((d) => existsSync(join(d, "platforms")));
if (!sdk) {
  console.error("No encuentro el SDK de Android. Instala Android Studio (descarga el SDK la primera vez) o fija ANDROID_HOME. Véase docs/GUIA_APP_EN_TU_MOVIL.md.");
  process.exit(2);
}
env.ANDROID_HOME = sdk;
env.ANDROID_SDK_ROOT = sdk;
if (!env.JAVA_HOME) {
  const jbr = ["/Applications/Android Studio.app/Contents/jbr/Contents/Home", "C:\\Program Files\\Android\\Android Studio\\jbr"].find((d) => existsSync(d));
  if (jbr) env.JAVA_HOME = jbr;
}
const esWin = platform() === "win32";
const ejecutar = (cmd, args, cwd = raiz) => {
  const r = spawnSync(cmd, args, { cwd, env, stdio: "inherit", shell: esWin });
  if (r.status !== 0) { console.error(`\nFalló: ${cmd} ${args.join(" ")}`); process.exit(r.status ?? 1); }
};

// local.properties lo lee Gradle; lo ignora Git (android/.gitignore).
writeFileSync(join(raiz, "android", "local.properties"), `sdk.dir=${sdk.replace(/\\/g, "\\\\")}\n`);

ejecutar(process.execPath, [join(raiz, "scripts", "build-app.mjs")]);
ejecutar(process.execPath, [join(raiz, "node_modules", "@capacitor", "cli", "bin", "capacitor"), "sync", "android"]);
ejecutar(esWin ? "gradlew.bat" : "./gradlew", ["assembleDebug"], join(raiz, "android"));

const apk = join(raiz, "android", "app", "build", "outputs", "apk", "debug", "app-debug.apk");
if (!existsSync(apk)) { console.error("Gradle terminó sin dejar el APK donde se espera."); process.exit(1); }
mkdirSync(join(raiz, "out-apk"), { recursive: true });
const destino = join(raiz, "out-apk", "kanten-dev-debug.apk");
copyFileSync(apk, destino);
const sha = createHash("sha256").update(readFileSync(destino)).digest("hex");
console.log(`\nAPK listo: ${destino}\nTamaño: ${(statSync(destino).size / 1048576).toFixed(1)} MB\nSHA-256: ${sha}`);
