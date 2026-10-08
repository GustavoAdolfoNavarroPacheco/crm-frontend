import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Las pruebas de reglas necesitan el emulador de Firestore: van aparte (`npm run test:reglas`).
    exclude: [...configDefaults.exclude, "src/**/*.emulador.test.ts"],
    // `src/firebase.ts` inicializa Firebase al importarse y Analytics exige `projectId`. El `.env` no existe en CI
    // (está en .gitignore), así que las pruebas usan una configuración ficticia fija: el resultado no depende de la
    // máquina ni de las variables locales. Ningún test necesita los valores reales.
    env: {
      VITE_FIREBASE_API_KEY: "clave-de-pruebas",
      VITE_FIREBASE_AUTH_DOMAIN: "crm-pruebas.firebaseapp.com",
      VITE_FIREBASE_PROJECT_ID: "crm-pruebas",
      VITE_FIREBASE_STORAGE_BUCKET: "crm-pruebas.appspot.com",
      VITE_FIREBASE_MESSAGING_SENDER_ID: "000000000000",
      VITE_FIREBASE_APP_ID: "1:000000000000:web:0000000000000000",
      VITE_FIREBASE_MEASUREMENT_ID: "G-0000000000",
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
