import type { CapacitorConfig } from "@capacitor/cli";

// Configuración del contenedor nativo (D-066).
//
// appId: identificador de DESARROLLO. El definitivo (bundle id de Apple y application id de
// Android) se fija después de la búsqueda de marca del 1-12-2026 (D-065), porque no se puede
// cambiar tras publicar. No publicar nada con este valor.
const config: CapacitorConfig = {
  appId: "com.kantenops.dev",
  appName: "OpskrOn Dev",
  // Salida de `npm run build:app` (next.config.ts, distDir de la exportación estática).
  webDir: "out-app",
  plugins: {
    // Base local cifrada con SQLCipher; la frase la genera la app y la custodia el sistema (src/plataforma/almacen-sqlite-nativo.ts).
    CapacitorSQLite: {
      iosDatabaseLocation: "Library/CapacitorDatabase",
      iosIsEncryption: true,
      iosKeychainPrefix: "kantendev",
      iosBiometric: { biometricAuth: false },
      androidIsEncryption: true,
      androidBiometric: { biometricAuth: false },
    },
  },
};

export default config;
