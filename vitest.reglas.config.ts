import { defineConfig } from "vitest/config";

// Pruebas de `firestore.rules` contra el emulador de Firestore (`npm run test:reglas`). Van aparte de
// `npm test` porque necesitan Java y el emulador levantado; allí se excluyen (ver vitest.config.ts).
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.emulador.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Una sola base de datos de emulador compartida: los archivos no pueden correr en paralelo.
    fileParallelism: false,
  },
});
